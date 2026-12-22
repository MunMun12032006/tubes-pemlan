"""fase a and b security and tournament flow

Revision ID: c3a7e5f9d414
Revises: b2f6d4e8c303
Create Date: 2026-12-22 03:45:00.000000

"""
import secrets
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "c3a7e5f9d414"
down_revision: Union[str, Sequence[str], None] = "b2f6d4e8c303"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _gen_code(used: set[str]) -> str:
    while True:
        code = "".join(secrets.choice(_INVITE_ALPHABET) for _ in range(8))
        if code not in used:
            used.add(code)
            return code


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "users",
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.add_column(
        "tournaments",
        sa.Column("registration_close_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "tournaments",
        sa.Column("total_rounds", sa.Integer(), nullable=False, server_default="3"),
    )
    op.add_column(
        "registrations",
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.add_column(
        "teams",
        sa.Column("invite_code", sa.String(length=16), nullable=True),
    )

    conn = op.get_bind()
    teams_tbl = sa.table(
        "teams",
        sa.column("id", sa.Integer),
        sa.column("invite_code", sa.String),
    )
    existing_codes = {
        row[0]
        for row in conn.execute(
            sa.select(teams_tbl.c.invite_code).where(teams_tbl.c.invite_code.is_not(None))
        ).all()
    }
    missing_ids = [
        row[0]
        for row in conn.execute(
            sa.select(teams_tbl.c.id).where(teams_tbl.c.invite_code.is_(None))
        ).all()
    ]
    for tid in missing_ids:
        conn.execute(
            teams_tbl.update()
            .where(teams_tbl.c.id == tid)
            .values(invite_code=_gen_code(existing_codes))
        )

    with op.batch_alter_table("teams") as batch_op:
        batch_op.alter_column("invite_code", existing_type=sa.String(length=16), nullable=False)
        batch_op.create_unique_constraint("uq_teams_invite_code", ["invite_code"])


def downgrade() -> None:
    """Downgrade schema."""
    with op.batch_alter_table("teams") as batch_op:
        batch_op.drop_constraint("uq_teams_invite_code", type_="unique")
        batch_op.drop_column("invite_code")

    with op.batch_alter_table("registrations") as batch_op:
        batch_op.drop_column("is_active")

    with op.batch_alter_table("tournaments") as batch_op:
        batch_op.drop_column("total_rounds")
        batch_op.drop_column("registration_close_at")

    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_column("is_active")
