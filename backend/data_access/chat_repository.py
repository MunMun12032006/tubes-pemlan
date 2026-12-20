from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from models import ChatMessage, ChatRoom


class ChatRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_room(self, room_id: int) -> ChatRoom | None:
        return self.db.get(ChatRoom, room_id)

    def find_room_by_match(self, match_id: int) -> ChatRoom | None:
        stmt = select(ChatRoom).where(ChatRoom.match_id == match_id)
        return self.db.scalars(stmt).first()

    def find_room_by_tournament(self, tournament_id: int) -> ChatRoom | None:
        stmt = select(ChatRoom).where(ChatRoom.tournament_id == tournament_id)
        return self.db.scalars(stmt).first()

    def find_room_by_team(self, team_id: int) -> ChatRoom | None:
        stmt = select(ChatRoom).where(ChatRoom.team_id == team_id)
        return self.db.scalars(stmt).first()

    def create_room(self, room: ChatRoom) -> ChatRoom:
        self.db.add(room)
        self.db.flush()
        return room

    def add(self, message: ChatMessage) -> ChatMessage:
        self.db.add(message)
        self.db.flush()
        return message

    def commit(self) -> None:
        self.db.commit()

    def list_for_room(self, room_id: int, limit: int) -> list[ChatMessage]:
        stmt = (
            select(ChatMessage)
            .where(ChatMessage.room_id == room_id)
            .order_by(ChatMessage.id.desc())
            .limit(limit)
        )
        rows = list(self.db.scalars(stmt).all())
        rows.reverse()  # urut lama ke baru
        return rows

    def count_recent_by_sender(self, sender_id: int, seconds: int) -> int:
        cutoff = datetime.now(timezone.utc) - timedelta(seconds=seconds)
        stmt = select(func.count()).select_from(ChatMessage).where(
            ChatMessage.sender_id == sender_id, ChatMessage.created_at >= cutoff)
        return self.db.scalar(stmt) or 0
