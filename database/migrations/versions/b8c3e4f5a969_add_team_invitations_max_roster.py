"""add team invitations and games.max_roster"""
import sqlalchemy as sa
from alembic import op

revision = "b8c3e4f5a969"
down_revision = "a9f1c7d2e505"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("games", sa.Column("max_roster", sa.Integer(), nullable=True))
    op.execute("UPDATE games SET max_roster = 10 WHERE lower(name) LIKE '%mobile legends%' OR lower(name) LIKE '%mlbb%'")
    op.execute("UPDATE games SET max_roster = 7 WHERE lower(name) LIKE '%valorant%'")
    op.create_table(
        "team_invitations",
        sa.Column("team_id", sa.Integer(), sa.ForeignKey("teams.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="pending"),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("status IN ('pending', 'rejected')", name="ck_team_invitations_status"),
    )


def downgrade() -> None:
    op.drop_table("team_invitations")
    op.drop_column("games", "max_roster")
