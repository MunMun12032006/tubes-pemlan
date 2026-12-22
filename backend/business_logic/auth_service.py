import re

from business_logic.exceptions import (
    AuthenticationError,
    BusinessRuleError,
    DuplicateUserError,
    InvalidInputError,
    NotFoundError,
    PermissionDeniedError,
)
from models import User
from security import create_access_token, hash_password, verify_password


class AuthService:
    def __init__(self, users):
        self.users = users

    def register(self, username: str, email: str, password: str, role: str = "player") -> User:
        if role not in ("player", "organizer"):        # admin tidak bisa dipilih sendiri
            raise InvalidInputError("Role harus player atau organizer")
        email = email.lower()
        if self.users.get_by_email(email):
            raise DuplicateUserError("Email sudah terdaftar")
        if self.users.get_by_username(username):
            raise DuplicateUserError("Username sudah dipakai")

        user = User(username=username, email=email,
                    password_hash=hash_password(password), role=role)
        self.users.add(user)
        self.users.commit()
        return user

    def login(self, email: str, password: str) -> str:
        user = self.users.get_by_email(email.lower())
        # pesan sama untuk email salah dan password salah (tidak membocorkan akun mana yang ada)
        if user is None or not verify_password(password, user.password_hash):
            raise AuthenticationError("Email atau password salah")
        if not user.is_active:
            raise PermissionDeniedError("Akun kamu sedang dinonaktifkan")
        return create_access_token(user.id)

    def change_password(self, user_id: int, current_password: str, new_password: str) -> None:
        user = self.users.get_by_id(user_id)
        if user is None:
            raise NotFoundError("Pengguna tidak ditemukan")
        if not verify_password(current_password, user.password_hash):
            raise AuthenticationError("Password saat ini salah")
        if current_password == new_password:
            raise InvalidInputError("Password baru tidak boleh sama dengan password lama")
        if (
            len(new_password) < 8
            or not re.search(r"[A-Z]", new_password)
            or not re.search(r"[a-z]", new_password)
            or not re.search(r"\d", new_password)
        ):
            raise InvalidInputError(
                "Password baru minimal 8 karakter dan harus mengandung huruf besar, huruf kecil, dan angka"
            )
        user.password_hash = hash_password(new_password)
        self.users.commit()

    def list_users(
        self, q: str | None = None, limit: int = 100, offset: int = 0
    ) -> list[User]:
        return self.users.list_users(q=q, limit=limit, offset=offset)

    def set_user_active(self, target_user_id: int, actor_id: int, is_active: bool) -> tuple[User, bool]:
        if target_user_id == actor_id and not is_active:
            raise BusinessRuleError("Admin tidak dapat menonaktifkan akunnya sendiri")
        target = self.users.get_by_id(target_user_id)
        if target is None:
            raise NotFoundError(f"Pengguna {target_user_id} tidak ditemukan")
        old_active = target.is_active
        target.is_active = is_active
        self.users.commit()
        return target, old_active