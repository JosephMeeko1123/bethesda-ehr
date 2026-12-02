"""Archive patients instead of deleting them, matching how notes are archived.

Revision ID: 0005
Revises: 0004
"""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("patients", sa.Column("archived_at", sa.DateTime(timezone=True)))
    op.create_index("ix_patients_archived_at", "patients", ["archived_at"])


def downgrade() -> None:
    op.drop_index("ix_patients_archived_at", "patients")
    op.drop_column("patients", "archived_at")
