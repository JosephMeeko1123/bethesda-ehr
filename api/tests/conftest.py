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

from app.main import app  # noqa: E402

command.upgrade(Config("alembic.ini"), "head")


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c
