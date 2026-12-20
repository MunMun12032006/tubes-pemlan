"""add notifications and multi-room chat_rooms

Revision ID: a1e5c3d7b292
Revises: 9d4f2c6e1b81
Create Date: 2026-12-21 01:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "a1e5c3d7b292"
down_revision: Union[str, Sequence[str], None] = "9d4f2c6e1b81"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "notifications",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("type", sa.String(length=40), nullable=False),
        sa.Column("is_read", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "idx_notifications_user_unread_created",
        "notifications",
        ["user_id", "is_read", "created_at"],
    )

    op.create_table(
        "chat_rooms",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("room_type", sa.String(length=20), nullable=False),
        sa.Column("match_id", sa.Integer(), nullable=True),
        sa.Column("tournament_id", sa.Integer(), nullable=True),
        sa.Column("team_id", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "(room_type = 'match' AND match_id IS NOT NULL AND tournament_id IS NULL AND team_id IS NULL) OR "
            "(room_type = 'tournament' AND match_id IS NULL AND tournament_id IS NOT NULL AND team_id IS NULL) OR "
            "(room_type = 'team' AND match_id IS NULL AND tournament_id IS NULL AND team_id IS NOT NULL)",
            name="ck_chat_rooms_single_target",
        ),
        sa.ForeignKeyConstraint(["match_id"], ["matches.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["tournament_id"], ["tournaments.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["team_id"], ["teams.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("match_id", name="uq_chat_rooms_match_id"),
        sa.UniqueConstraint("tournament_id", name="uq_chat_rooms_tournament_id"),
        sa.UniqueConstraint("team_id", name="uq_chat_rooms_team_id"),
    )

    op.add_column("chat_messages", sa.Column("room_id", sa.Integer(), nullable=True))

    # Data migration: create match rooms for existing chat_messages rows
    op.execute(
        """
        INSERT INTO chat_rooms (room_type, match_id, tournament_id, team_id)
        SELECT DISTINCT 'match', match_id, NULL, NULL
        FROM chat_messages
        WHERE match_id IS NOT NULL
        """
    )
    op.execute(
        """
        UPDATE chat_messages
        SET room_id = (
            SELECT id FROM chat_rooms
            WHERE chat_rooms.match_id = chat_messages.match_id
        )
        WHERE room_id IS NULL
        """
    )

    with op.batch_alter_table("chat_messages") as batch_op:
        batch_op.alter_column("room_id", existing_type=sa.Integer(), nullable=False)
        batch_op.create_foreign_key(
            "fk_chat_messages_room_id", "chat_rooms", ["room_id"], ["id"], ondelete="CASCADE"
        )
        batch_op.drop_column("match_id")

    op.create_index(
        "idx_chat_messages_room_created",
        "chat_messages",
        ["room_id", "created_at"],
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("idx_chat_messages_room_created", table_name="chat_messages")
    op.add_column("chat_messages", sa.Column("match_id", sa.Integer(), nullable=True))
    op.execute(
        """
        UPDATE chat_messages
        SET match_id = (
            SELECT match_id FROM chat_rooms
            WHERE chat_rooms.id = chat_messages.room_id
        )
        """
    )
    with op.batch_alter_table("chat_messages") as batch_op:
        batch_op.drop_constraint("fk_chat_messages_room_id", type_="foreignkey")
        batch_op.drop_column("room_id")
        batch_op.alter_column("match_id", existing_type=sa.Integer(), nullable=False)
        batch_op.create_foreign_key("chat_messages_match_id_fkey", "matches", ["match_id"], ["id"])

    op.drop_table("chat_rooms")
    op.drop_index("idx_notifications_user_unread_created", table_name="notifications")
    op.drop_table("notifications")
