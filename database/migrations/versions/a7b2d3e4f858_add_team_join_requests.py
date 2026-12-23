"""add team join requests

Revision ID: a7b2d3e4f858
Revises: f6a1c2d3e747
Create Date: 2026-12-23 13:10:00
"""
from alembic import op
import sqlalchemy as sa

revision = "a7b2d3e4f858"
down_revision = "f6a1c2d3e747"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "team_join_requests",
        sa.Column(
            "team_id", sa.Integer(), sa.ForeignKey("teams.id", ondelete="CASCADE"), primary_key=True
        ),
        sa.Column(
            "user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
        ),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.CheckConstraint("status IN ('pending', 'rejected')", name="ck_team_join_requests_status"),
    )


def downgrade() -> None:
    op.drop_table("team_join_requests")
