"""Add administrative sex to patients.

Real patients are never inferred: every existing row starts as "unknown". The only exception is
the fictional sample data from 0002, recognized by its full seed fingerprint (name, phone and
address exactly as generated), which gets the sex the sample data was written with.

Revision ID: 0003
Revises: 0002
"""

from datetime import date

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

from migrations.seed_v1 import generate

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

SEX = postgresql.ENUM("female", "male", "other", "unknown", name="patient_sex")

SEED_FEMALE = """Ava Olivia Emma Charlotte Amelia Sophia Mia Harper Evelyn Abigail Ella Grace
Nora Hazel Ruth Iris Clara Naomi Lydia Esther Margaret Rosa""".split()
SEED_MALE = """Liam Noah Elijah James Benjamin Lucas Henry Theodore Jack Levi Owen Samuel
Caleb Isaac Wyatt Ezra Silas Micah Asher Jonah Daniel""".split()
FINGERPRINT = ("first_name", "last_name", "phone", "address_line", "postal_code")


def seed_sexes() -> dict[tuple, str]:
    """Sample-data fingerprints → sex. Names, phones and addresses don't depend on the date."""
    sexes = {}
    for record in generate(date.today()):
        name = record["first_name"]
        sex = "female" if name in SEED_FEMALE else "male" if name in SEED_MALE else None
        if sex:
            sexes[tuple(record[c] for c in FINGERPRINT)] = sex
    return sexes


def upgrade() -> None:
    SEX.create(op.get_bind())
    op.add_column("patients", sa.Column("sex", SEX, nullable=False, server_default="unknown"))

    patients = sa.table(
        "patients", sa.column("id"), sa.column("sex", SEX), *map(sa.column, FINGERPRINT)
    )
    bind = op.get_bind()
    sexes = seed_sexes()
    updates = [
        {"row_id": row.id, "new_sex": sexes[key]}
        for row in bind.execute(sa.select(patients.c.id, *(patients.c[c] for c in FINGERPRINT)))
        if (key := tuple(row[1:])) in sexes
    ]
    if updates:
        bind.execute(
            patients.update()
            .where(patients.c.id == sa.bindparam("row_id"))
            .values(sex=sa.bindparam("new_sex")),
            updates,
        )


def downgrade() -> None:
    op.drop_column("patients", "sex")
    SEX.drop(op.get_bind())
