"""fase e esports operations

Revision ID: e5c9a7b1f636
Revises: d4b8f6a0e525
Create Date: 2026-12-22 10:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "e5c9a7b1f636"
down_revision: Union[str, Sequence[str], None] = "d4b8f6a0e525"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Tournament columns (E4 & E6)
    op.add_column(
        "tournaments",
        sa.Column("has_third_place_match", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "tournaments",
        sa.Column("is_private", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "tournaments",
        sa.Column("join_code", sa.String(length=32), nullable=True),
    )
    op.add_column(
        "tournaments",
        sa.Column("require_approval", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "tournaments",
        sa.Column("allow_waitlist", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "tournaments",
        sa.Column("registration_fields", sa.JSON(), nullable=True),
    )

    # Registration columns + constraint + index (E1 & E6)
    with op.batch_alter_table("registrations") as batch_op:
        batch_op.add_column(
            sa.Column(
                "approval_status",
                sa.String(length=20),
                nullable=False,
                server_default="approved",
            )
        )
        batch_op.add_column(sa.Column("custom_answers", sa.JSON(), nullable=True))
        batch_op.add_column(sa.Column("roster_snapshot", sa.JSON(), nullable=True))
        batch_op.create_check_constraint(
            "ck_registrations_approval_status",
            "approval_status IN ('approved', 'pending', 'waitlisted', 'rejected')",
        )
    op.create_index(
        "idx_registrations_tournament_approval",
        "registrations",
        ["tournament_id", "approval_status"],
    )

    # Match columns (E3 & E4)
    op.add_column(
        "matches",
        sa.Column("scheduled_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "matches",
        sa.Column("lobby_info", sa.JSON(), nullable=True),
    )
    op.add_column(
        "matches",
        sa.Column("p1_ready", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "matches",
        sa.Column("p2_ready", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "matches",
        sa.Column("is_third_place", sa.Boolean(), nullable=False, server_default=sa.false()),
    )

    # E1: user_game_accounts
    op.create_table(
        "user_game_accounts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "game_id",
            sa.Integer(),
            sa.ForeignKey("games.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("in_game_id", sa.String(length=60), nullable=False),
        sa.Column("server_id", sa.String(length=30), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.UniqueConstraint("user_id", "game_id", name="uq_user_game_accounts_user_game"),
    )
    op.create_index("idx_user_game_accounts_user_id", "user_game_accounts", ["user_id"])

    # E2: tournament_staff
    op.create_table(
        "tournament_staff",
        sa.Column(
            "tournament_id",
            sa.Integer(),
            sa.ForeignKey("tournaments.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "user_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("staff_role", sa.String(length=20), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "staff_role IN ('co_organizer', 'referee')",
            name="ck_tournament_staff_role",
        ),
    )
    op.create_index("idx_tournament_staff_user_id", "tournament_staff", ["user_id"])

    # E3: tournament_announcements
    op.create_table(
        "tournament_announcements",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "tournament_id",
            sa.Integer(),
            sa.ForeignKey("tournaments.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "author_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("is_pinned", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index(
        "idx_tournament_announcements_tourn_pin_created",
        "tournament_announcements",
        ["tournament_id", "is_pinned", "created_at"],
    )

    # E5: content_reports
    op.create_table(
        "content_reports",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "reporter_id",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("target_type", sa.String(length=20), nullable=False),
        sa.Column("target_id", sa.Integer(), nullable=False),
        sa.Column("reason", sa.String(length=300), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="open"),
        sa.Column(
            "resolved_by",
            sa.Integer(),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("resolution_note", sa.String(length=300), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "target_type IN ('post', 'comment', 'user', 'match')",
            name="ck_content_reports_target_type",
        ),
        sa.CheckConstraint(
            "status IN ('open', 'resolved', 'dismissed')",
            name="ck_content_reports_status",
        ),
    )
    op.create_index("idx_content_reports_status_created", "content_reports", ["status", "created_at"])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("idx_content_reports_status_created", table_name="content_reports")
    op.drop_table("content_reports")

    op.drop_index(
        "idx_tournament_announcements_tourn_pin_created", table_name="tournament_announcements"
    )
    op.drop_table("tournament_announcements")

    op.drop_index("idx_tournament_staff_user_id", table_name="tournament_staff")
    op.drop_table("tournament_staff")

    op.drop_index("idx_user_game_accounts_user_id", table_name="user_game_accounts")
    op.drop_table("user_game_accounts")

    with op.batch_alter_table("matches") as batch_op:
        batch_op.drop_column("is_third_place")
        batch_op.drop_column("p2_ready")
        batch_op.drop_column("p1_ready")
        batch_op.drop_column("lobby_info")
        batch_op.drop_column("scheduled_at")

    op.drop_index("idx_registrations_tournament_approval", table_name="registrations")
    with op.batch_alter_table("registrations") as batch_op:
        batch_op.drop_constraint("ck_registrations_approval_status", type_="check")
        batch_op.drop_column("roster_snapshot")
        batch_op.drop_column("custom_answers")
        batch_op.drop_column("approval_status")

    with op.batch_alter_table("tournaments") as batch_op:
        batch_op.drop_column("registration_fields")
        batch_op.drop_column("allow_waitlist")
        batch_op.drop_column("require_approval")
        batch_op.drop_column("join_code")
        batch_op.drop_column("is_private")
        batch_op.drop_column("has_third_place_match")
