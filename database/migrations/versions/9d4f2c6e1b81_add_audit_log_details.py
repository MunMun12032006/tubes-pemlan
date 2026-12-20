"""add audit_logs details column and indexes

Revision ID: 9d4f2c6e1b81
Revises: 8c3e1b4f2a90
Create Date: 2026-12-21 00:50:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "9d4f2c6e1b81"
down_revision: Union[str, Sequence[str], None] = "8c3e1b4f2a90"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("audit_logs", sa.Column("details", sa.JSON(), nullable=True))
    op.create_index("idx_audit_logs_user_id", "audit_logs", ["user_id"])
    op.create_index("idx_audit_logs_created_at", "audit_logs", ["created_at"])


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index("idx_audit_logs_created_at", table_name="audit_logs")
    op.drop_index("idx_audit_logs_user_id", table_name="audit_logs")
    op.drop_column("audit_logs", "details")
