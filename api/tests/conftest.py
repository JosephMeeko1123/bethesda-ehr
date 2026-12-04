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

from types import SimpleNamespace  # noqa: E402

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app import ai  # noqa: E402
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


class FakeClaude:
    """Stands in for the Anthropic client: records prompts and replies with `reply`."""

    prompts: list[str] = []
    reply: str | Exception = ""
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
    """A fake Claude with a key set. The default reply is a valid three-part chart summary."""
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setattr(ai, "Anthropic", FakeClaude)
    ai._cache.clear()
    FakeClaude.prompts = []
    FakeClaude.reply = (
        "Snapshot: 75-year-old female, active.\n"
        "Recent course: Swelling reduced on Nov 30, 2026.\n"
        "Follow-up: Nephrology next week."
    )
    FakeClaude.stop_reason = "end_turn"
    return FakeClaude
