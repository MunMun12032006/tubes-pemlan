"""add advanced bracket columns

Revision ID: a9f1c7d2e505
Revises: d0e5a6b7c181
"""
from alembic import op
import sqlalchemy as sa

revision = "a9f1c7d2e505"
down_revision = "d0e5a6b7c181"
branch_labels = None
depends_on = None

COLUMNS = (
    ("bracket", sa.String(20)),
    ("group_no", sa.Integer()),
    ("next_slot", sa.Integer()),
    ("loser_next_match_id", sa.Integer()),
    ("loser_slot", sa.Integer()),
)


def upgrade() -> None:
    for name, kind in COLUMNS:
        op.add_column("matches", sa.Column(name, kind, nullable=True))


def downgrade() -> None:
    for name, _ in reversed(COLUMNS):
        op.drop_column("matches", name)
