from sqlalchemy import select
from sqlalchemy.orm import Session

from audit_log.log_entry import LogEntry
from models import AuditLog


class AuditLogRepository:
    """Tanggung jawab: simpan dan ambil audit log dari database."""

    def __init__(self, db: Session):
        self.db = db

    def save(self, entry: LogEntry, action: str | None = None,
             user_id: int | None = None, details: dict | None = None) -> AuditLog:
        row = AuditLog(
            ip_address=entry.ip_address,
            endpoint=entry.endpoint,
            status_code=entry.status_code,
            action=action,
            user_id=user_id,
            details=details,
        )
        self.db.add(row)
        self.db.commit()
        self.db.refresh(row)
        return row

    def list_recent(self, limit: int = 50, user_id: int | None = None) -> list[AuditLog]:
        stmt = select(AuditLog).order_by(AuditLog.id.desc()).limit(limit)
        if user_id is not None:
            stmt = stmt.where(AuditLog.user_id == user_id)
        return list(self.db.scalars(stmt).all())