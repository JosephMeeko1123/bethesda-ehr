import json
from datetime import timedelta
from types import SimpleNamespace

from app import clinic, vocabulary
from app.dashboard import AGE_BANDS, MIN_SHARED, Profile, Tally, briefing_template, common
from migrations.seed_v1 import PATIENT_COUNT


def test_counts_cover_every_patient_once(client):
    counts = client.get("/dashboard").json()["counts"]
    assert set(counts) == {"active", "inactive", "deceased", "archived"}
    assert sum(counts.values()) == PATIENT_COUNT
    by_filter = client.get("/patients", params={"status": "inactive"}).json()["total"]
    assert counts["inactive"] == by_filter


def test_archiving_moves_a_patient_between_counts(client):
    before = client.get("/dashboard").json()["counts"]
    pid = client.get("/patients", params={"status": "active"}).json()["items"][0]["id"]
    client.delete(f"/patients/{pid}")
    after = client.get("/dashboard").json()["counts"]
    assert (after["active"], after["archived"]) == (before["active"] - 1, before["archived"] + 1)


def test_recent_notes_are_newest_first_and_skip_archived(client):
    patient = {"first_name": "Dash", "last_name": "Board", "dob": "1990-01-01", "sex": "male"}
    pid = client.post("/patients", json=patient).json()["id"]
    note = client.post(f"/patients/{pid}/notes", json={"body": "Just now."}).json()
    first = client.get("/dashboard").json()["recent_notes"][0]
    assert (first["note"]["id"], first["patient"]["last_name"]) == (note["id"], "Board")
    times = [r["note"]["taken_at"] for r in client.get("/dashboard").json()["recent_notes"]]
    assert times == sorted(times, reverse=True)
    client.delete(f"/patients/{pid}/notes/{note['id']}")
    ids = [r["note"]["id"] for r in client.get("/dashboard").json()["recent_notes"]]
    assert note["id"] not in ids


def test_due_counts_active_patients_not_seen_for_a_year(client):
    before = client.get("/dashboard").json()["due_count"]
    new_before = client.get("/dashboard").json()["new_count"]
    long_ago = str(clinic.today() - timedelta(days=400))
    recent = str(clinic.today() - timedelta(days=364))
    a_year = str(clinic.today() - timedelta(days=365))
    base = {"first_name": "Due", "dob": "1980-01-01", "sex": "female"}
    for last_name, extra in [
        ("Never", {}),
        ("Old", {"last_visit": long_ago}),
        ("Recent", {"last_visit": recent}),
        ("Year", {"last_visit": a_year}),
        ("Gone", {"status": "inactive", "last_visit": long_ago}),
    ]:
        client.post("/patients", json={**base, "last_name": last_name, **extra})
    body = client.get("/dashboard").json()
    assert body["due_count"] == before + 2  # Old, Year (365 days); not Never, Recent or Gone
    assert all(p["last_visit"] for p in body["due"])
    assert body["new_count"] == new_before + 1
    assert body["new"][0]["last_name"] == "Never"  # never seen: its own list, newest first


def test_due_card_matches_the_first_rows_of_see_all(client):
    due = [p["id"] for p in client.get("/dashboard").json()["due"]]
    params = {"status": "active", "sort": "last_visit", "order": "asc", "page_size": len(due)}
    assert due == [p["id"] for p in client.get("/patients", params=params).json()["items"]]


def test_profile_describes_current_patients(client):
    body = client.get("/dashboard").json()
    profile = body["profile"]
    current = sum(v for k, v in body["counts"].items() if k != "archived")
    assert profile["total"] == current
    for key in ("ages", "sexes", "blood_types"):
        assert sum(t["count"] for t in profile[key]) == current, key
    assert sum(p["count"] for p in profile["places"]) <= current
    assert [t["label"] for t in profile["ages"]][0] == "0–17"
    assert profile["allergies"][0]["count"] >= profile["allergies"][-1]["count"]


def test_common_items_match_case_insensitively_once_per_patient():
    tallies = common([["Latex"], ["latex", " LATEX"], ["Pollen"]])
    assert [(t.label, t.count) for t in tallies] == [("Latex", 2), ("Pollen", 1)]


def test_briefing_uses_aggregates_only(client, claude):
    claude.reply = "The practice serves mostly older adults with hypertension and diabetes."
    body = client.get("/dashboard/briefing").json()
    assert (body["source"], body["fallback_reason"]) == ("ai", None)
    prompt = claude.prompts[-1]
    assert "Ellison" not in prompt and "Margaret" not in prompt and "@" not in prompt


def test_briefing_falls_back_to_a_template(client, monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    body = client.get("/dashboard/briefing").json()
    assert (body["source"], body["fallback_reason"]) == ("template", "no_key")
    assert body["text"].startswith("The practice has ")


def test_briefing_never_sends_rare_free_text_labels(client, claude):
    patient = {"first_name": "Rare", "last_name": "Label", "dob": "1990-01-01", "sex": "female"}
    pid = client.post("/patients", json=patient).json()["id"]
    one_off = {
        "conditions": ["Private note for Janesample Reviewcase"],
        "allergies": ["Latex (jane.qa@example.invalid)"],
    }
    client.put(f"/patients/{pid}", json={**patient, **one_off})
    claude.reply = "The practice serves mostly older adults with hypertension and diabetes."
    client.get("/dashboard/briefing")
    prompt = claude.prompts[-1]
    assert "Janesample" not in prompt and "example.invalid" not in prompt


def test_briefing_never_sends_shared_free_text_labels(client, claude):
    condition = "Ask caregiver Janesample Reviewcase at jane.qa@example.invalid or (541) 555-0199"
    allergy = "Latex confirmed by Janesample Reviewcase"
    for i in range(MIN_SHARED):
        patient = {"first_name": "Shared", "last_name": f"Label{'abcde'[i]}", "dob": "1990-01-01"}
        extra = {"sex": "male", "conditions": [condition, "Asthma"], "allergies": [allergy]}
        client.post("/patients", json={**patient, **extra})
    claude.reply = "The practice serves mostly older adults with hypertension and diabetes."
    client.get("/dashboard/briefing")
    facts = json.loads(claude.prompts[-1])
    sent = facts["most_common_conditions"] + facts["most_common_allergies"]
    assert "Janesample" not in claude.prompts[-1] and "555-0199" not in claude.prompts[-1]
    assert all(
        vocabulary.approved(t["label"], vocabulary.CONDITIONS | vocabulary.ALLERGIES) for t in sent
    )
    assert any(t["label"] == "Asthma" for t in facts["most_common_conditions"])


def test_empty_practice_briefing_ranks_no_age():
    empty = Profile(
        total=0,
        ages=[Tally(label=label, count=0) for _, _, label in AGE_BANDS],
        sexes=[],
        blood_types=[],
        allergies=[],
        conditions=[],
        places=[],
    )
    d = SimpleNamespace(profile=empty, counts={"active": 0}, due_count=0, new_count=0)
    text = briefing_template(d)
    assert "no current patients" in text and "aged" not in text


def test_view_all_lists_match_the_overdue_and_new_cards(client):
    body = client.get("/dashboard").json()
    for visit, count, card in [("overdue", "due_count", "due"), ("new", "new_count", "new")]:
        params = {"status": "active", "visit": visit, "page_size": 100}
        listed = client.get("/patients", params=params).json()
        assert listed["total"] == body[count], visit
        assert {p["id"] for p in body[card]} <= {p["id"] for p in listed["items"]}, visit
