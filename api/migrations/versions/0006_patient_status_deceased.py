"""Use practice-relationship statuses: active, inactive, deceased.

"Critical" described acuity, not the patient's standing with the practice, so those
patients become active. Postgres can't drop an enum value, so the type is rebuilt.

Revision ID: 0006
Revises: 0005
"""

from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def rebuild(values: str, mapping: str) -> None:
    op.execute("ALTER TYPE patient_status RENAME TO patient_status_old")
    op.execute(f"CREATE TYPE patient_status AS ENUM ({values})")
    op.execute(
        "ALTER TABLE patients ALTER COLUMN status TYPE patient_status "
        f"USING (CASE status::text {mapping} ELSE status::text END)::patient_status"
    )
    op.execute("DROP TYPE patient_status_old")


def upgrade() -> None:
    rebuild("'active', 'inactive', 'deceased'", "WHEN 'critical' THEN 'active'")


def downgrade() -> None:
    rebuild("'active', 'critical', 'inactive'", "WHEN 'deceased' THEN 'inactive'")
