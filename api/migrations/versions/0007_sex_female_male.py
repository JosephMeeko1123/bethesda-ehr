"""Record sex as female or male. Anything else becomes "not recorded" (NULL).

The API now requires sex on every create and update, so NULL only marks older rows
until someone edits them.

Revision ID: 0007
Revises: 0006
"""

from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("ALTER TABLE patients ALTER COLUMN sex DROP DEFAULT, ALTER COLUMN sex DROP NOT NULL")
    op.execute("ALTER TYPE patient_sex RENAME TO patient_sex_old")
    op.execute("CREATE TYPE patient_sex AS ENUM ('female', 'male')")
    op.execute(
        "ALTER TABLE patients ALTER COLUMN sex TYPE patient_sex USING "
        "(CASE WHEN sex::text IN ('female', 'male') THEN sex::text END)::patient_sex"
    )
    op.execute("DROP TYPE patient_sex_old")


def downgrade() -> None:
    op.execute("ALTER TYPE patient_sex RENAME TO patient_sex_old")
    op.execute("CREATE TYPE patient_sex AS ENUM ('female', 'male', 'other', 'unknown')")
    op.execute(
        "ALTER TABLE patients ALTER COLUMN sex TYPE patient_sex USING "
        "COALESCE(sex::text, 'unknown')::patient_sex"
    )
    op.execute("DROP TYPE patient_sex_old")
    op.execute(
        "ALTER TABLE patients ALTER COLUMN sex SET DEFAULT 'unknown', ALTER COLUMN sex SET NOT NULL"
    )
