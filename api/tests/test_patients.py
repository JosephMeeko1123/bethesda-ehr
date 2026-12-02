from datetime import date

from migrations.seed_v1 import PATIENT_COUNT

NEW_PATIENT = {
    "first_name": "  Grace ",
    "last_name": "Hopper",
    "dob": "1960-12-09",
    "email": "grace@example.com",
    "phone": "(541) 555-0142",
    "state": "or",
    "postal_code": "97386",
    "blood_type": "O-",
    "allergies": ["Latex", " Latex ", ""],
    "conditions": ["Asthma"],
}


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_list_pages_through_full_dataset(client):
    first = client.get("/patients", params={"page_size": 50}).json()
    second = client.get("/patients", params={"page": 2, "page_size": 50}).json()
    assert first["total"] == PATIENT_COUNT
    assert len(first["items"]) == len(second["items"]) == 50
    assert not {p["id"] for p in first["items"]} & {p["id"] for p in second["items"]}


def test_invalid_paging_is_rejected(client):
    assert client.get("/patients", params={"page_size": 101}).status_code == 422
    assert client.get("/patients", params={"page": 0}).status_code == 422
    assert client.get("/patients", params={"page": 10_001}).status_code == 422


def test_search_matches_first_last_and_full_name(client):
    for term in ("ellison", "Margaret", "margaret ell"):
        names = [
            p["last_name"] for p in client.get("/patients", params={"q": term}).json()["items"]
        ]
        assert "Ellison" in names, term


def test_search_by_last_first_and_date_of_birth(client):
    for term in ("Ellison, Margaret", "ellison, marg", "03/14/1951", "1951-03-14"):
        names = [
            p["last_name"] for p in client.get("/patients", params={"q": term}).json()["items"]
        ]
        assert "Ellison" in names, term


def test_search_matches_what_the_row_shows(client):
    def last_names(term):
        items = client.get("/patients", params={"q": term, "page_size": 100}).json()["items"]
        return {p["last_name"] for p in items}

    today = date.today()
    age = today.year - 1951 - ((today.month, today.day) < (3, 14))
    assert "Ellison" in last_names("mar 14 1951")  # displayed as "Mar 14, 1951"
    assert "Ellison" in last_names(f"ellison {age}")
    assert "Ellison" in last_names("ellison critical")
    statuses = client.get("/patients", params={"q": "critical", "page_size": 100}).json()["items"]
    assert statuses and all(
        p["status"] == "critical" or "ritical" in p["last_name"] for p in statuses
    )


def test_search_treats_wildcards_literally(client):
    items = client.get("/patients", params={"q": "%", "page_size": 100}).json()["items"]
    assert items and all("%" in p["note_match"]["body"] for p in items)
    assert client.get("/patients", params={"q": ","}).json()["total"] == 0


def test_status_filter(client):
    body = client.get("/patients", params={"status": "critical", "page_size": 100}).json()
    assert body["total"] > 0
    assert {p["status"] for p in body["items"]} == {"critical"}


def test_sort_by_last_visit_desc_puts_never_seen_last(client):
    items = client.get(
        "/patients", params={"sort": "last_visit", "order": "desc", "page_size": 100}
    ).json()["items"]
    visits = [p["last_visit"] for p in items]
    seen = [v for v in visits if v]
    assert seen == sorted(seen, reverse=True)
    assert visits[: len(seen)] == seen


def test_unknown_sort_is_rejected(client):
    assert client.get("/patients", params={"sort": "password"}).status_code == 422


def test_seed_patients_have_sex_backfilled(client):
    margaret = client.get("/patients", params={"q": "Ellison, Margaret"}).json()["items"][0]
    assert margaret["sex"] == "female"


def test_create_normalizes_input(client):
    response = client.post("/patients", json=NEW_PATIENT)
    assert response.status_code == 201
    body = response.json()
    assert body["first_name"] == "Grace"
    assert body["state"] == "OR"
    assert body["allergies"] == ["Latex"]
    assert body["status"] == "active"
    assert body["sex"] == "unknown"
    assert client.get(f"/patients/{body['id']}").json() == body


def test_create_rejects_invalid_fields(client):
    bad = {
        **NEW_PATIENT,
        "first_name": " ",
        "dob": "2999-01-01",
        "email": "nope",
        "postal_code": "9",
    }
    response = client.post("/patients", json=bad)
    assert response.status_code == 422
    fields = {err["loc"][-1] for err in response.json()["detail"]}
    assert fields == {"first_name", "dob", "email", "postal_code"}


def test_field_limits_return_422_not_500(client):
    bad = {**NEW_PATIENT, "city": "x" * 101, "phone": "(((---)))"}
    response = client.post("/patients", json=bad)
    assert response.status_code == 422
    assert {err["loc"][-1] for err in response.json()["detail"]} == {"city", "phone"}


def test_update_replaces_patient(client):
    created = client.post("/patients", json=NEW_PATIENT).json()
    updated = client.put(
        f"/patients/{created['id']}", json={**NEW_PATIENT, "status": "critical", "email": ""}
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "critical"
    assert updated.json()["email"] is None


def test_delete_patient(client):
    created = client.post("/patients", json=NEW_PATIENT).json()
    assert client.delete(f"/patients/{created['id']}").status_code == 204
    assert client.get(f"/patients/{created['id']}").status_code == 404


def test_missing_patient_returns_404(client):
    assert client.get("/patients/999999").status_code == 404
    assert client.put("/patients/999999", json=NEW_PATIENT).status_code == 404
    assert client.delete("/patients/999999").status_code == 404
