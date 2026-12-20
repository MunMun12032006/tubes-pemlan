from business_logic.exceptions import NotFoundError, PermissionDeniedError
from models import Notification


class NotificationService:
    """Layanan pengelolaan notifikasi persisten pengguna."""

    def __init__(self, repo):
        self.repo = repo

    def list_notifications(
        self, user_id: int, unread_only: bool = False, limit: int = 50
    ) -> list[Notification]:
        return self.repo.list_for_user(user_id, unread_only=unread_only, limit=limit)

    def mark_read(self, notification_id: int, actor_id: int) -> Notification:
        notif = self.repo.get_by_id(notification_id)
        if notif is None:
            raise NotFoundError(f"Notifikasi {notification_id} tidak ditemukan")
        if notif.user_id != actor_id:
            raise PermissionDeniedError("Kamu tidak berhak mengubah notifikasi pengguna lain")
        notif.is_read = True
        self.repo.commit()
        return notif

    def mark_all_read(self, actor_id: int) -> int:
        return self.repo.mark_all_read(actor_id)
