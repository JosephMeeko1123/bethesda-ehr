from migrations.seed_v1 import PATIENT_COUNT


def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_seed_loads_full_dataset(client):
    body = client.get("/patients").json()
    assert body["total"] == PATIENT_COUNT
    assert body["page"] == 1 and len(body["items"]) == 20


def test_pages_do_not_overlap(client):
    first = client.get("/patients", params={"page": 1, "page_size": 50}).json()["items"]
    second = client.get("/patients", params={"page": 2, "page_size": 50}).json()["items"]
    assert len(first) == len(second) == 50
    assert not {p["id"] for p in first} & {p["id"] for p in second}


def test_invalid_paging_is_rejected(client):
    assert client.get("/patients", params={"page_size": 101}).status_code == 422
    assert client.get("/patients", params={"page": 0}).status_code == 422
