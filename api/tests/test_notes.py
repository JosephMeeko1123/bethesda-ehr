from datetime import UTC, datetime, timedelta


def ellison_id(client):
    return client.get("/patients", params={"q": "Ellison, Margaret"}).json()["items"][0]["id"]


def test_notes_are_listed_newest_first(client):
    notes = client.get(f"/patients/{ellison_id(client)}/notes").json()
    assert len(notes) == 5
    times = [n["taken_at"] for n in notes]
    assert times == sorted(times, reverse=True)


def test_add_note_defaults_to_now_and_trims(client):
    pid = ellison_id(client)
    response = client.post(f"/patients/{pid}/notes", json={"body": "  BP 128/80 today.  "})
    assert response.status_code == 201
    note = response.json()
    assert note["body"] == "BP 128/80 today."
    assert abs(datetime.fromisoformat(note["taken_at"]) - datetime.now(UTC)) < timedelta(minutes=1)
    assert client.get(f"/patients/{pid}/notes").json()[0]["id"] == note["id"]


def test_add_note_with_timestamp(client):
    pid = ellison_id(client)
    taken = "2026-01-15T09:30:00-08:00"
    note = client.post(
        f"/patients/{pid}/notes", json={"taken_at": taken, "body": "Backdated."}
    ).json()
    assert datetime.fromisoformat(note["taken_at"]) == datetime.fromisoformat(taken)


def test_add_note_rejects_bad_input(client):
    pid = ellison_id(client)
    future = (datetime.now(UTC) + timedelta(days=1)).isoformat()
    for body in (
        {"body": "   "},
        {"body": "x", "taken_at": future},
        {"body": "x", "taken_at": "2026-01-01T09:00:00"},
    ):
        assert client.post(f"/patients/{pid}/notes", json=body).status_code == 422, body
    assert client.post("/patients/999999/notes", json={"body": "x"}).status_code == 404


def test_archived_notes_leave_the_chart_and_search_but_are_kept(client):
    pid = ellison_id(client)
    note = client.post(f"/patients/{pid}/notes", json={"body": "Zephyrine trial started."}).json()
    assert client.get("/patients", params={"q": "zephyrine"}).json()["total"] == 1
    assert client.delete(f"/patients/{pid}/notes/{note['id']}").status_code == 204
    assert note["id"] not in [n["id"] for n in client.get(f"/patients/{pid}/notes").json()]
    assert client.get("/patients", params={"q": "zephyrine"}).json()["total"] == 0
    archived = client.get(f"/patients/{pid}/notes", params={"include_archived": True}).json()
    assert next(n for n in archived if n["id"] == note["id"])["archived_at"]


def test_delete_note_requires_matching_patient(client):
    pid = ellison_id(client)
    note = client.post(f"/patients/{pid}/notes", json={"body": "Delete me"}).json()
    other = client.get("/patients", params={"q": "Okafor"}).json()["items"][0]["id"]
    assert client.delete(f"/patients/{other}/notes/{note['id']}").status_code == 404
    assert client.delete(f"/patients/{pid}/notes/{note['id']}").status_code == 204
    assert client.delete(f"/patients/{pid}/notes/{note['id']}").status_code == 404


def test_archiving_a_patient_keeps_their_notes(client):
    patient = {"first_name": "Temp", "last_name": "Patient", "dob": "1990-01-01", "sex": "male"}
    pid = client.post("/patients", json=patient).json()["id"]
    client.post(f"/patients/{pid}/notes", json={"body": "Note"})
    client.delete(f"/patients/{pid}")
    assert len(client.get(f"/patients/{pid}/notes").json()) == 1


def test_archived_and_deceased_charts_are_read_only(client):
    patient = {"first_name": "Temp", "last_name": "Patient", "dob": "1990-01-01", "sex": "male"}
    pid = client.post("/patients", json=patient).json()["id"]
    note = client.post(f"/patients/{pid}/notes", json={"body": "Note"}).json()

    client.put(f"/patients/{pid}", json={**patient, "status": "deceased"})
    assert client.post(f"/patients/{pid}/notes", json={"body": "Late"}).status_code == 409
    assert client.delete(f"/patients/{pid}/notes/{note['id']}").status_code == 409

    client.put(f"/patients/{pid}", json={**patient, "status": "active"})
    client.delete(f"/patients/{pid}")
    assert client.post(f"/patients/{pid}/notes", json={"body": "Late"}).status_code == 409

    client.post(f"/patients/{pid}/restore")
    assert client.post(f"/patients/{pid}/notes", json={"body": "Back"}).status_code == 201


def test_search_finds_patients_by_note_and_explains_why(client):
    items = client.get("/patients", params={"q": "wildfire smoke"}).json()["items"]
    whitaker = next(p for p in items if p["last_name"] == "Whitaker")
    assert "wildfire smoke" in whitaker["note_match"]["body"]


def test_name_matches_carry_no_note_explanation(client):
    items = client.get("/patients", params={"q": "Ellison"}).json()["items"]
    assert items[0]["note_match"] is None


def test_explanation_uses_the_note_with_the_unexplained_word(client):
    pid = ellison_id(client)
    client.post(
        f"/patients/{pid}/notes",
        json={"body": "Mentions pulseberry once.", "taken_at": "2026-01-02T09:00:00-08:00"},
    )
    client.post(f"/patients/{pid}/notes", json={"body": "Ellison follow-up, nothing new."})
    items = client.get("/patients", params={"q": "ellison pulseberry"}).json()["items"]
    assert "pulseberry" in items[0]["note_match"]["body"]
