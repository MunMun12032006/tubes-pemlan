from audit_log.interfaces import ILogTracker
from audit_log.log_entry import LogEntry


class AuditService:
    """Catat ke memori (struktur data) sekaligus ke database (permanen)."""

    def __init__(self, tracker: ILogTracker, repository):
        self.tracker = tracker          # bergantung pada abstraksi (DIP)
        self.repository = repository

    def record(self, ip: str, endpoint: str, status_code: int,
               action: str | None = None, user_id: int | None = None,
               details: dict | None = None) -> None:
        entry = LogEntry(ip, endpoint, status_code)
        self.tracker.record_log(entry)
        self.repository.save(entry, action=action, user_id=user_id, details=details)

    def summary(self) -> dict:
        return {
            "total_requests": self.tracker.get_total_requests(),
            "by_status": dict(self.tracker.get_frequency_by_status()),
            "endpoints_by_status": self.tracker.get_endpoints_by_status(),
            "unique_ips": self.tracker.get_unique_ip_count(),
        }

    def history(self, limit: int = 50, user_id: int | None = None):
        return self.repository.list_recent(limit, user_id=user_id)