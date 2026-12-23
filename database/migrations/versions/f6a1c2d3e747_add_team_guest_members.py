"""add team guest members

Revision ID: f6a1c2d3e747
Revises: e5c9a7b1f636
Create Date: 2026-12-23 00:30:00
"""
from alembic import op
import sqlalchemy as sa

revision = "f6a1c2d3e747"
down_revision = "e5c9a7b1f636"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "team_guest_members",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "team_id",
            sa.Integer(),
            sa.ForeignKey("teams.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=50), nullable=False),
        sa.Column("in_game_id", sa.String(length=50), nullable=True),
        sa.Column(
            "joined_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )
    op.create_index("idx_team_guest_members_team_id", "team_guest_members", ["team_id"])


def downgrade() -> None:
    op.drop_index("idx_team_guest_members_team_id", table_name="team_guest_members")
    op.drop_table("team_guest_members")
