"""merge player and organizer roles into user

Revision ID: c9d4f5a6b070
Revises: a7b2d3e4f858
Create Date: 2026-12-24 11:30:00
"""
from alembic import op

revision = "c9d4f5a6b070"
down_revision = "a7b2d3e4f858"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("UPDATE users SET role = 'user' WHERE role IN ('player', 'organizer')")


def downgrade() -> None:
    # Pembuat turnamen kembali jadi organizer, sisanya player.
    op.execute(
        "UPDATE users SET role = 'organizer' WHERE role = 'user' "
        "AND id IN (SELECT organizer_id FROM tournaments WHERE organizer_id IS NOT NULL)"
    )
    op.execute("UPDATE users SET role = 'player' WHERE role = 'user'")
