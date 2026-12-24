"""rename demo organizer/player accounts to user

Revision ID: d0e5a6b7c181
Revises: c9d4f5a6b070
Create Date: 2026-12-24 11:45:00
"""
from alembic import op
import sqlalchemy as sa

revision = "d0e5a6b7c181"
down_revision = "c9d4f5a6b070"
branch_labels = None
depends_on = None

# (username lama, email lama, username baru, email baru)
RENAMES = [
    (f"player{i}", f"player{i}@battlehub.id", f"user{i}", f"user{i}@battlehub.id")
    for i in range(1, 11)
] + [("organizer1", "organizer@battlehub.id", "user11", "user11@battlehub.id")]


def _rename(old_name: str, old_email: str, new_name: str, new_email: str) -> None:
    # Hanya akun demo (cocok email), dan dilewati bila nama/email tujuan sudah dipakai.
    op.execute(
        sa.text(
            "UPDATE users SET username = :new_name, email = :new_email "
            "WHERE email = :old_email AND NOT EXISTS ("
            "SELECT 1 FROM users u WHERE u.email = :new_email OR lower(u.username) = :new_name)"
        ).bindparams(new_name=new_name, new_email=new_email, old_email=old_email)
    )


def upgrade() -> None:
    for old_name, old_email, new_name, new_email in RENAMES:
        _rename(old_name, old_email, new_name, new_email)
    for i in range(1, 7):
        op.execute(
            sa.text(
                "UPDATE user_profiles SET display_name = :new WHERE display_name = :old"
            ).bindparams(new=f"User {i}", old=f"Pro Player {i}")
        )


def downgrade() -> None:
    for old_name, old_email, new_name, new_email in RENAMES:
        _rename(new_name, new_email, old_name, old_email)
    for i in range(1, 7):
        op.execute(
            sa.text(
                "UPDATE user_profiles SET display_name = :old WHERE display_name = :new"
            ).bindparams(new=f"User {i}", old=f"Pro Player {i}")
        )
