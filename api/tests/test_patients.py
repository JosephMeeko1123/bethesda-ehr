from datetime import date, timedelta

from app import clinic
from migrations.seed_v1 import PATIENT_COUNT

NEW_PATIENT = {
    "first_name": "  Grace ",
    "last_name": "Hopper",
    "dob": "1960-12-09",
    "sex": "female",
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
    assert "Ellison" in last_names("ellison active")
    statuses = client.get("/patients", params={"q": "inactive", "page_size": 100}).json()["items"]
    assert statuses and all(
        p["status"] == "inactive" or "nactive" in p["last_name"] for p in statuses
    )


def test_search_treats_wildcards_literally(client):
    items = client.get("/patients", params={"q": "%", "page_size": 100}).json()["items"]
    assert items and all("%" in p["note_match"]["body"] for p in items)
    assert client.get("/patients", params={"q": ","}).json()["total"] == 0


def test_status_filter(client):
    body = client.get("/patients", params={"status": "inactive", "page_size": 100}).json()
    assert body["total"] > 0
    assert {p["status"] for p in body["items"]} == {"inactive"}


def test_sort_by_last_visit_desc_puts_never_seen_last(client):
    items = client.get(
        "/patients", params={"sort": "last_visit", "order": "desc", "page_size": 100}
    ).json()["items"]
    visits = [p["last_visit"] for p in items]
    seen = [v for v in visits if v]
    assert seen == sorted(seen, reverse=True)
    assert visits[: len(seen)] == seen


def test_sort_by_last_visit_asc_puts_never_seen_last(client):
    visits = []
    for page in (1, 2):
        params = {"sort": "last_visit", "order": "asc", "page_size": 100, "page": page}
        visits += [p["last_visit"] for p in client.get("/patients", params=params).json()["items"]]
    seen = [v for v in visits if v]
    assert visits == seen + [None] * (len(visits) - len(seen)) and len(seen) < len(visits)
    assert seen == sorted(seen)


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
    assert body["sex"] == "female"
    assert body["phone"] == "(541) 555-0142"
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


def test_validation_rejects_implausible_input(client):
    def errors(**fields):
        response = client.post("/patients", json={**NEW_PATIENT, **fields})
        return {err["loc"][-1] for err in response.json().get("detail", [])}

    assert errors(first_name="R2D2", last_name="Smith!", city="Salem 2") == {
        "first_name",
        "last_name",
        "city",
    }
    assert errors(dob="12/09/1960") == {"dob"}  # ISO dates only
    assert errors(dob=0) == {"dob"}  # no timestamps
    assert errors(dob="1860-01-01") == {"dob"}
    assert errors(dob="2000-02-30") == {"dob"}
    assert errors(last_visit="1950-01-01") == {"last_visit"}  # before date of birth
    assert errors(phone="555-0142", state="XX", email="a@b") == {"phone", "state", "email"}
    assert errors(sex="other") == {"sex"}
    assert errors(first_name="A²", city="Salem٣") == {"first_name", "city"}  # no digits, any script
    assert errors(phone="5٤١٥٥٥٠١٤٢", postal_code="١٢٣٤٥") == {"phone", "postal_code"}  # ASCII
    today = clinic.today()
    cutoff = date(today.year - 130, today.month, min(today.day, 28 if today.month == 2 else 31))
    assert errors(dob=str(cutoff - timedelta(days=1))) == {"dob"}
    assert errors(sex=None) == {"sex"}


def test_validation_accepts_real_names_and_normalizes(client):
    body = client.post(
        "/patients",
        json={
            **NEW_PATIENT,
            "first_name": "José  María",
            "last_name": "O’Brien-St. John",
            "city": "Coeur d'Alene",
            "state": "id",
            "phone": "+1 541.555.0142",
        },
    ).json()
    assert (body["first_name"], body["last_name"]) == ("José María", "O’Brien-St. John")
    hindi = client.post("/patients", json={**NEW_PATIENT, "first_name": "अनिता"})
    assert hindi.status_code == 201
    assert (body["city"], body["state"], body["phone"]) == ("Coeur d'Alene", "ID", "(541) 555-0142")


def test_field_limits_return_422_not_500(client):
    bad = {**NEW_PATIENT, "city": "x" * 101, "phone": "(((---)))"}
    response = client.post("/patients", json=bad)
    assert response.status_code == 422
    assert {err["loc"][-1] for err in response.json()["detail"]} == {"city", "phone"}


def test_update_replaces_patient(client):
    created = client.post("/patients", json=NEW_PATIENT).json()
    updated = client.put(
        f"/patients/{created['id']}", json={**NEW_PATIENT, "status": "deceased", "email": ""}
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "deceased"
    assert updated.json()["email"] is None


def test_delete_archives_and_restore_brings_back(client):
    pid = client.post("/patients", json=NEW_PATIENT).json()["id"]

    def listed(**params):
        items = client.get("/patients", params={"q": "hopper", **params}).json()["items"]
        return [x["id"] for x in items]

    assert client.delete(f"/patients/{pid}").status_code == 204
    assert client.get(f"/patients/{pid}").json()["archived_at"]
    assert pid not in listed() and pid in listed(archived=True)
    assert client.delete(f"/patients/{pid}").status_code == 404
    restored = client.post(f"/patients/{pid}/restore")
    assert restored.status_code == 200 and restored.json()["archived_at"] is None
    assert pid in listed()


def test_last_visit_is_validated(client):
    future = {**NEW_PATIENT, "last_visit": "2999-01-01"}
    before_birth = {**NEW_PATIENT, "last_visit": "1950-01-01"}
    for body in (future, before_birth):
        errors = client.post("/patients", json=body).json()["detail"]
        assert [e["loc"][-1] for e in errors] == ["last_visit"]


def test_search_covers_contact_and_clinical_fields(client):
    def last_names(term):
        items = client.get("/patients", params={"q": term, "page_size": 100}).json()["items"]
        return {p["last_name"] for p in items}

    assert "Ellison" in last_names("margaret.ellison@example")
    assert "Ellison" in last_names("ellison lebanon")
    assert "Ellison" in last_names("ellison kidney")
    assert "Ellison" in last_names("ellison penicillin")
    assert "Ellison" in last_names("ellison A-")
    phone = client.get("/patients", params={"q": "ellison"}).json()["items"][0]["phone"]
    assert "Ellison" in last_names("".join(c for c in phone if c.isdigit()))
    males = client.get("/patients", params={"q": "male", "page_size": 100}).json()["items"]
    assert males and {p["sex"] for p in males} == {"male"}


def test_missing_patient_returns_404(client):
    assert client.get("/patients/999999").status_code == 404
    assert client.put("/patients/999999", json=NEW_PATIENT).status_code == 404
    assert client.delete("/patients/999999").status_code == 404


def test_request_logs_carry_route_templates_not_ids_or_queries(client, caplog):
    caplog.set_level("INFO", logger="bethesda.requests")
    client.get("/patients/1")
    client.get("/patients", params={"q": "Ellison"})
    lines = [r.getMessage() for r in caplog.records if r.name == "bethesda.requests"]
    assert lines[0].startswith("GET /patients/{patient_id} 200")
    assert lines[1].startswith("GET /patients 200")
    assert "Ellison" not in " ".join(lines)
