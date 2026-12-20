from abc import ABC, abstractmethod


class INotifier(ABC):
    @abstractmethod
    def notify(self, user_id: int, message: str) -> None:
        ...


class ConsoleNotifier(INotifier):
    def notify(self, user_id: int, message: str) -> None:
        print(f"[NOTIF user={user_id}] {message}")


class InMemoryNotifier(INotifier):
    def __init__(self):
        self.sent: list[tuple[int, str]] = []

    def notify(self, user_id: int, message: str) -> None:
        self.sent.append((user_id, message))


class DatabaseNotifier(INotifier):
    """Menyimpan notifikasi secara persisten ke tabel notifications (DIP)."""

    def __init__(self, repo, default_title: str = "Notifikasi", default_type: str = "general"):
        self.repo = repo
        self.default_title = default_title
        self.default_type = default_type

    def notify(self, user_id: int, message: str) -> None:
        from models import Notification

        self.repo.add(
            Notification(
                user_id=user_id,
                title=self.default_title,
                message=message,
                type=self.default_type,
                is_read=False,
            )
        )
        self.repo.commit()


class CompositeNotifier(INotifier):
    """Menjalankan beberapa INotifier sekaligus (mis. DB persisten + Socket.IO real-time)."""

    def __init__(self, notifiers: list[INotifier]):
        self.notifiers = notifiers

    def notify(self, user_id: int, message: str) -> None:
        for notifier in self.notifiers:
            notifier.notify(user_id, message)