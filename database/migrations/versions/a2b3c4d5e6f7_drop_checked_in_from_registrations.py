"""drop checked_in from registrations

Revision ID: a2b3c4d5e6f7
Revises: f6a1c2d3e747
Create Date: 2026-12-24 23:27:00
"""
from alembic import op
import sqlalchemy as sa

revision = "a2b3c4d5e6f7"
down_revision = ("f6a1c2d3e747", "b8c3e4f5a969")
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_column("registrations", "checked_in")


def downgrade() -> None:
    op.add_column(
        "registrations",
        sa.Column("checked_in", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
