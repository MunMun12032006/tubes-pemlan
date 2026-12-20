"""add teams and team_id support

Revision ID: 8c3e1b4f2a90
Revises: 70b14027a766
Create Date: 2026-12-21 00:35:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "8c3e1b4f2a90"
down_revision: Union[str, Sequence[str], None] = "70b14027a766"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "teams",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("tag", sa.String(length=10), nullable=False),
        sa.Column("game_id", sa.Integer(), nullable=False),
        sa.Column("leader_id", sa.Integer(), nullable=False),
        sa.Column("description", sa.String(length=500), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["game_id"], ["games.id"]),
        sa.ForeignKeyConstraint(["leader_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("game_id", "name", name="uq_teams_game_name"),
    )
    op.create_index("idx_teams_game_id", "teams", ["game_id"])
    op.create_index("idx_teams_leader_id", "teams", ["leader_id"])

    op.create_table(
        "team_members",
        sa.Column("team_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("role", sa.String(length=20), nullable=False),
        sa.Column(
            "joined_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.CheckConstraint("role IN ('leader', 'member')", name="ck_team_members_role"),
        sa.ForeignKeyConstraint(["team_id"], ["teams.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("team_id", "user_id"),
    )
    op.create_index("idx_team_members_user_id", "team_members", ["user_id"])

    with op.batch_alter_table("registrations") as batch_op:
        batch_op.alter_column("user_id", existing_type=sa.Integer(), nullable=True)
        batch_op.add_column(sa.Column("team_id", sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            "fk_registrations_team_id", "teams", ["team_id"], ["id"]
        )
        batch_op.create_unique_constraint(
            "uq_registration_team", ["tournament_id", "team_id"]
        )
        batch_op.create_check_constraint(
            "ck_registration_participant_xor",
            "(user_id IS NOT NULL AND team_id IS NULL) OR (user_id IS NULL AND team_id IS NOT NULL)",
        )
    op.create_index("idx_registrations_user_id", "registrations", ["user_id"])
    op.create_index("idx_registrations_team_id", "registrations", ["team_id"])

    with op.batch_alter_table("matches") as batch_op:
        batch_op.add_column(sa.Column("team1_id", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("team2_id", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("winner_team_id", sa.Integer(), nullable=True))
        batch_op.create_foreign_key("fk_matches_team1_id", "teams", ["team1_id"], ["id"])
        batch_op.create_foreign_key("fk_matches_team2_id", "teams", ["team2_id"], ["id"])
        batch_op.create_foreign_key(
            "fk_matches_winner_team_id", "teams", ["winner_team_id"], ["id"]
        )
    op.create_index(
        "idx_matches_tournament_round",
        "matches",
        ["tournament_id", "round_number", "match_number"],
    )
    op.create_index("idx_matches_team1_id", "matches", ["team1_id"])
    op.create_index("idx_matches_team2_id", "matches", ["team2_id"])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("idx_matches_team2_id", table_name="matches")
    op.drop_index("idx_matches_team1_id", table_name="matches")
    op.drop_index("idx_matches_tournament_round", table_name="matches")
    with op.batch_alter_table("matches") as batch_op:
        batch_op.drop_constraint("fk_matches_winner_team_id", type_="foreignkey")
        batch_op.drop_constraint("fk_matches_team2_id", type_="foreignkey")
        batch_op.drop_constraint("fk_matches_team1_id", type_="foreignkey")
        batch_op.drop_column("winner_team_id")
        batch_op.drop_column("team2_id")
        batch_op.drop_column("team1_id")

    op.drop_index("idx_registrations_team_id", table_name="registrations")
    op.drop_index("idx_registrations_user_id", table_name="registrations")
    with op.batch_alter_table("registrations") as batch_op:
        batch_op.drop_constraint("ck_registration_participant_xor", type_="check")
        batch_op.drop_constraint("uq_registration_team", type_="unique")
        batch_op.drop_constraint("fk_registrations_team_id", type_="foreignkey")
        batch_op.drop_column("team_id")
        batch_op.alter_column("user_id", existing_type=sa.Integer(), nullable=False)

    op.drop_index("idx_team_members_user_id", table_name="team_members")
    op.drop_table("team_members")

    op.drop_index("idx_teams_leader_id", table_name="teams")
    op.drop_index("idx_teams_game_id", table_name="teams")
    op.drop_table("teams")
