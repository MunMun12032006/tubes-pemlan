"""fase c and d match constraints and indexes

Revision ID: d4b8f6a0e525
Revises: c3a7e5f9d414
Create Date: 2026-12-22 09:40:00.000000

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = "d4b8f6a0e525"
down_revision: Union[str, Sequence[str], None] = "c3a7e5f9d414"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_MIXED_CHECK_SQL = (
    "NOT ((player1_id IS NOT NULL OR player2_id IS NOT NULL OR winner_id IS NOT NULL) "
    "AND (team1_id IS NOT NULL OR team2_id IS NOT NULL OR winner_team_id IS NOT NULL))"
)


def upgrade() -> None:
    """Upgrade schema."""
    with op.batch_alter_table("matches") as batch_op:
        batch_op.create_check_constraint(
            "ck_matches_no_mixed_participants",
            _MIXED_CHECK_SQL,
        )

    op.create_index("idx_tournaments_status_game", "tournaments", ["status", "game_id"])
    op.create_index("idx_match_results_match_id", "match_results", ["match_id", "id"])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("idx_match_results_match_id", table_name="match_results")
    op.drop_index("idx_tournaments_status_game", table_name="tournaments")

    with op.batch_alter_table("matches") as batch_op:
        batch_op.drop_constraint("ck_matches_no_mixed_participants", type_="check")
