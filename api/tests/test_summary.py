import unicodedata
from types import SimpleNamespace

import pytest
from anthropic import APITimeoutError

from app import summary

REPLY = (
    "Snapshot: 75-year-old female, active.\n"
    "Recent course: Swelling reduced on Nov 30, 2026.\n"
    "Follow-up: Nephrology next week."
)


def ellison_id(client):
    return client.get("/patients", params={"q": "Ellison, Margaret"}).json()["items"][0]["id"]


class FakeClaude:
    """Stands in for the Anthropic client: records prompts and replies with `reply`."""

    prompts: list[str] = []
    reply: str | Exception = REPLY
    stop_reason = "end_turn"

    def __init__(self, **_):
        self.messages = self

    def create(self, **request):
        FakeClaude.prompts.append(request["messages"][0]["content"])
        if isinstance(FakeClaude.reply, Exception):
            raise FakeClaude.reply
        return SimpleNamespace(
            content=[SimpleNamespace(type="text", text=FakeClaude.reply)],
            stop_reason=FakeClaude.stop_reason,
        )


@pytest.fixture
def claude(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setattr(summary, "Anthropic", FakeClaude)
    summary._written.clear()
    FakeClaude.prompts = []
    FakeClaude.reply = REPLY
    FakeClaude.stop_reason = "end_turn"
    return FakeClaude


def test_without_a_key_the_template_writes_the_summary(client, monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    body = client.get(f"/patients/{ellison_id(client)}/summary").json()
    assert body["source"] == "template" and body["model"] is None
    assert body["name"] == "Margaret Ellison"
    assert body["note_count"] == 5
    assert {"Penicillin", "Latex"} <= set(body["allergies"])
    assert body["fallback_reason"] == "no_key"
    snapshot, course, follow = body["narrative"].split("\n")
    assert snapshot.startswith("Snapshot: ") and "Penicillin" in snapshot
    assert course.startswith("Recent course: 5 notes since")
    assert follow.startswith("Follow-up: ") and "scheduled next week" in follow


def test_claude_writes_the_narrative_from_clinical_facts_only(client, claude):
    body = client.get(f"/patients/{ellison_id(client)}/summary").json()
    assert (body["source"], body["narrative"]) == ("ai", REPLY)
    assert body["model"] == summary.MODEL
    assert body["notes_sent"] == 5
    (prompt,) = claude.prompts
    for private in ("Margaret", "Ellison", "1951", "555", "@", "Elm St", "97355"):
        assert private not in prompt


def test_note_text_is_masked_before_it_reaches_claude(client, claude):
    pid = ellison_id(client)
    body = "Margaret ELLISON called from (541) 555-0199, email m.e@example.com. BP 138/86."
    client.post(f"/patients/{pid}/notes", json={"body": body})
    client.get(f"/patients/{pid}/summary")
    prompt = claude.prompts[-1]
    assert "[name] called from [phone], email [email]. BP 138/86." in prompt


def test_masking_handles_names_ending_in_punctuation_and_clinical_tags(client, claude):
    patient = {"first_name": "Ann", "last_name": "St. John.", "dob": "2000-01-01", "sex": "female"}
    patient |= {"allergies": ["Contact at a@b.example"], "conditions": ["Phone 541-555-0142"]}
    pid = client.post("/patients", json=patient).json()["id"]
    client.post(f"/patients/{pid}/notes", json={"body": "Ann St. John. called."})
    client.get(f"/patients/{pid}/summary")
    prompt = claude.prompts[-1]
    assert "[name] called." in prompt
    assert "Contact at [email]" in prompt and "Phone [phone]" in prompt
    assert "St. John" not in prompt


def test_masking_matches_names_however_accents_are_encoded(client, claude):
    patient = {"first_name": "José", "last_name": "Control", "dob": "2000-01-01", "sex": "male"}
    pid = client.post("/patients", json=patient).json()["id"]
    decomposed = unicodedata.normalize("NFD", "José")
    client.post(f"/patients/{pid}/notes", json={"body": f"{decomposed} Control called."})
    client.get(f"/patients/{pid}/summary")
    assert "[name] called." in claude.prompts[-1]


@pytest.mark.parametrize(
    "reply",
    [
        APITimeoutError(request=None),
        "   ",
        "Snapshot: 75-year-old female.\nRecent course: Weight down 3 l",
        "Snapshot: Active.\nRecent course: A test was scheduled.\nFollow-up: Spirometry on De",
    ],
)
def test_failures_and_empty_replies_fall_back_to_the_template(client, claude, reply):
    claude.reply = reply
    body = client.get(f"/patients/{ellison_id(client)}/summary").json()
    assert (body["source"], body["fallback_reason"]) == ("template", "unavailable")
    assert body["narrative"].startswith("Snapshot: ")


def test_summary_is_reused_until_the_chart_changes(client, claude):
    pid = ellison_id(client)
    client.get(f"/patients/{pid}/summary")
    client.get(f"/patients/{pid}/summary")
    assert len(claude.prompts) == 1
    note = client.post(f"/patients/{pid}/notes", json={"body": "Follow-up booked."}).json()
    client.get(f"/patients/{pid}/summary")
    assert len(claude.prompts) == 2 and "Follow-up booked." in claude.prompts[-1]
    client.delete(f"/patients/{pid}/notes/{note['id']}")
    assert client.get(f"/patients/{pid}/summary").json()["note_count"] == 5


def test_patient_without_notes_and_missing_patient(client, monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    patient = {"first_name": "New", "last_name": "Patient", "dob": "2000-01-01", "sex": "female"}
    pid = client.post("/patients", json=patient).json()["id"]
    body = client.get(f"/patients/{pid}/summary").json()
    assert "Recent course: No chart notes yet." in body["narrative"]
    assert "Allergies: none recorded" in body["narrative"]
    assert (body["note_count"], body["last_note_at"]) == (0, None)
    assert client.get("/patients/999999/summary").status_code == 404


def test_cut_off_replies_fall_back_and_are_not_cached(client, claude):
    claude.stop_reason = "max_tokens"
    pid = ellison_id(client)
    assert client.get(f"/patients/{pid}/summary").json()["source"] == "template"
    claude.stop_reason = "end_turn"
    assert client.get(f"/patients/{pid}/summary").json()["source"] == "ai"


def test_lone_names_that_are_words_or_months_stay_readable(client, claude):
    patient = {"first_name": "May", "last_name": "Completed", "dob": "2000-01-01", "sex": "female"}
    pid = client.post("/patients", json=patient).json()["id"]
    body = "May Completed: blood test was completed today. Next visit May 14, 2027."
    client.post(f"/patients/{pid}/notes", json={"body": body})
    client.get(f"/patients/{pid}/summary")
    assert "[name]: blood test was completed today. Next visit May 14, 2027." in claude.prompts[-1]
