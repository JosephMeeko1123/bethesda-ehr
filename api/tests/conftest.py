import os

from sqlalchemy import create_engine, make_url, text

url = make_url(os.environ["DATABASE_URL"])
test_url = url.set(database=f"{url.database}_test")
admin = create_engine(url, isolation_level="AUTOCOMMIT")
with admin.connect() as conn:
    conn.execute(text(f'DROP DATABASE IF EXISTS "{test_url.database}" WITH (FORCE)'))
    conn.execute(text(f'CREATE DATABASE "{test_url.database}"'))
admin.dispose()
os.environ["DATABASE_URL"] = test_url.render_as_string(hide_password=False)

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.db import engine, get_db  # noqa: E402
from app.main import app  # noqa: E402

command.upgrade(Config("alembic.ini"), "head")


@pytest.fixture
def client():
    """Each test runs inside a transaction that is rolled back, so tests never affect each other."""
    with engine.connect() as connection, connection.begin() as transaction:
        session = Session(connection, join_transaction_mode="create_savepoint")
        app.dependency_overrides[get_db] = lambda: session
        with TestClient(app) as c:
            yield c
        app.dependency_overrides.clear()
        session.close()
        transaction.rollback()
