"""Seed fictional sample patients.

Seeding as a migration means it runs exactly once per database: Alembic's version
table is the seed marker, so deleting every patient never triggers a re-seed.

Revision ID: 0002
Revises: 0001
"""

from datetime import date

import sqlalchemy as sa
from alembic import op

from migrations.seed_v1 import generate

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    meta = sa.MetaData()
    meta.reflect(bind, only=("patients", "notes"))
    patients, notes = meta.tables["patients"], meta.tables["notes"]

    records = generate(date.today())
    ids = bind.execute(
        patients.insert().returning(patients.c.id, sort_by_parameter_order=True),
        [{k: v for k, v in r.items() if k != "notes"} for r in records],
    ).scalars()
    bind.execute(
        notes.insert(),
        [{"patient_id": pid, **n} for pid, r in zip(ids, records, strict=True) for n in r["notes"]],
    )


def downgrade() -> None:
    raise RuntimeError(
        "Seed data can't be separated from user edits. Reset with `docker compose down -v`."
    )
