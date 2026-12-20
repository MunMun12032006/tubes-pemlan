from business_logic.exceptions import (
    BusinessRuleError,
    InvalidInputError,
    NotFoundError,
    PermissionDeniedError,
)
from business_logic.notifier import INotifier
from models import Follow, Post, PostComment, PostLike, UserProfile


class SocialService:
    """Aturan bisnis fitur sosial: profil, follow, feed, komentar, dan like."""

    def __init__(self, social_repo, user_repo, tournament_repo, notifier: INotifier):
        self.social_repo = social_repo
        self.user_repo = user_repo
        self.tournament_repo = tournament_repo
        self.notifier = notifier

    # ---------- helpers ----------
    def _require_user(self, user_id: int):
        user = self.user_repo.get_by_id(user_id)
        if user is None:
            raise NotFoundError(f"Pengguna {user_id} tidak ditemukan")
        return user

    def _require_post(self, post_id: int) -> Post:
        post = self.social_repo.get_post(post_id)
        if post is None:
            raise NotFoundError(f"Post {post_id} tidak ditemukan")
        return post

    def _post_to_dict(self, post: Post, viewer_id: int | None = None) -> dict:
        liked_by_me = (
            self.social_repo.get_like(post.id, viewer_id) is not None
            if viewer_id is not None
            else False
        )
        return {
            "id": post.id,
            "author_id": post.author_id,
            "author_username": post.author.username,
            "game_id": post.game_id,
            "game_name": post.game.name if post.game is not None else None,
            "content": post.content,
            "image_url": post.image_url,
            "likes_count": self.social_repo.count_likes(post.id),
            "comments_count": self.social_repo.count_comments(post.id),
            "liked_by_me": liked_by_me,
            "created_at": post.created_at,
        }

    @staticmethod
    def _comment_to_dict(comment: PostComment) -> dict:
        return {
            "id": comment.id,
            "post_id": comment.post_id,
            "author_id": comment.author_id,
            "author_username": comment.author.username,
            "content": comment.content,
            "created_at": comment.created_at,
        }

    # ---------- profile ----------
    def get_profile(self, user_id: int) -> dict:
        user = self._require_user(user_id)
        profile = self.social_repo.get_profile(user_id)
        fav_game_name = None
        if profile is not None and profile.favorite_game_id is not None:
            game = self.tournament_repo.get_game(profile.favorite_game_id)
            fav_game_name = game.name if game is not None else None
        return {
            "user_id": user.id,
            "username": user.username,
            "role": user.role,
            "display_name": profile.display_name if profile else None,
            "bio": profile.bio if profile else None,
            "avatar_url": profile.avatar_url if profile else None,
            "favorite_game_id": profile.favorite_game_id if profile else None,
            "favorite_game_name": fav_game_name,
            "followers_count": self.social_repo.count_followers(user.id),
            "following_count": self.social_repo.count_following(user.id),
            "posts_count": self.social_repo.count_user_posts(user.id),
            "tournaments_played": self.social_repo.count_user_tournaments(user.id),
            "wins": self.social_repo.count_user_wins(user.id),
            "created_at": user.created_at,
        }

    def update_my_profile(self, user_id: int, changes: dict) -> dict:
        self._require_user(user_id)
        if "favorite_game_id" in changes and changes["favorite_game_id"] is not None:
            if self.tournament_repo.get_game(changes["favorite_game_id"]) is None:
                raise NotFoundError(f"Game {changes['favorite_game_id']} tidak ditemukan")

        profile = self.social_repo.get_profile(user_id)
        if profile is None:
            profile = self.social_repo.add(UserProfile(user_id=user_id))
        for field in ("display_name", "bio", "avatar_url", "favorite_game_id"):
            if field in changes:
                setattr(profile, field, changes[field])
        self.social_repo.commit()
        return self.get_profile(user_id)

    # ---------- follow ----------
    def follow(self, actor_id: int, target_user_id: int) -> dict:
        if actor_id == target_user_id:
            raise InvalidInputError("Tidak dapat mengikuti akun sendiri")
        actor = self._require_user(actor_id)
        self._require_user(target_user_id)
        if self.social_repo.get_follow(actor_id, target_user_id) is not None:
            raise BusinessRuleError("Kamu sudah mengikuti pengguna ini")
        row = self.social_repo.add(Follow(follower_id=actor_id, following_id=target_user_id))
        self.social_repo.commit()
        self.notifier.notify(target_user_id, f"{actor.username} mulai mengikuti kamu")
        return {
            "follower_id": row.follower_id,
            "following_id": row.following_id,
            "created_at": row.created_at,
        }

    def unfollow(self, actor_id: int, target_user_id: int) -> None:
        row = self.social_repo.get_follow(actor_id, target_user_id)
        if row is None:
            raise NotFoundError("Kamu belum mengikuti pengguna ini")
        self.social_repo.delete(row)
        self.social_repo.commit()

    def list_followers(self, user_id: int, limit: int = 20, offset: int = 0) -> list[dict]:
        self._require_user(user_id)
        rows = self.social_repo.list_followers(user_id, limit=limit, offset=offset)
        result = []
        for f in rows:
            u = f.follower
            prof = self.social_repo.get_profile(u.id)
            result.append(
                {
                    "user_id": u.id,
                    "username": u.username,
                    "display_name": prof.display_name if prof else None,
                    "avatar_url": prof.avatar_url if prof else None,
                    "followed_at": f.created_at,
                }
            )
        return result

    def list_following(self, user_id: int, limit: int = 20, offset: int = 0) -> list[dict]:
        self._require_user(user_id)
        rows = self.social_repo.list_following(user_id, limit=limit, offset=offset)
        result = []
        for f in rows:
            u = f.following
            prof = self.social_repo.get_profile(u.id)
            result.append(
                {
                    "user_id": u.id,
                    "username": u.username,
                    "display_name": prof.display_name if prof else None,
                    "avatar_url": prof.avatar_url if prof else None,
                    "followed_at": f.created_at,
                }
            )
        return result

    # ---------- posts ----------
    def create_post(
        self,
        author_id: int,
        content: str,
        game_id: int | None = None,
        image_url: str | None = None,
    ) -> dict:
        self._require_user(author_id)
        content = (content or "").strip()
        if not content:
            raise InvalidInputError("Konten post tidak boleh kosong")
        if len(content) > 1000:
            raise InvalidInputError("Konten post maksimal 1000 karakter")
        if game_id is not None and self.tournament_repo.get_game(game_id) is None:
            raise NotFoundError(f"Game {game_id} tidak ditemukan")

        post = self.social_repo.add(
            Post(author_id=author_id, game_id=game_id, content=content, image_url=image_url)
        )
        self.social_repo.commit()
        return self._post_to_dict(post, viewer_id=author_id)

    def list_posts(
        self,
        game_id: int | None = None,
        author_id: int | None = None,
        limit: int = 20,
        offset: int = 0,
        viewer_id: int | None = None,
    ) -> list[dict]:
        posts = self.social_repo.list_posts(
            game_id=game_id, author_id=author_id, limit=limit, offset=offset
        )
        return [self._post_to_dict(p, viewer_id=viewer_id) for p in posts]

    def get_post_detail(self, post_id: int, viewer_id: int | None = None) -> dict:
        post = self._require_post(post_id)
        data = self._post_to_dict(post, viewer_id=viewer_id)
        data["comments"] = [
            self._comment_to_dict(c) for c in self.social_repo.list_comments(post.id)
        ]
        return data

    def delete_post(self, post_id: int, actor_id: int) -> None:
        post = self._require_post(post_id)
        if post.author_id != actor_id:
            raise PermissionDeniedError("Hanya pemilik post yang boleh menghapus post ini")
        self.social_repo.delete(post)
        self.social_repo.commit()

    # ---------- comments ----------
    def add_comment(self, post_id: int, author_id: int, content: str) -> dict:
        post = self._require_post(post_id)
        author = self._require_user(author_id)
        content = (content or "").strip()
        if not content:
            raise InvalidInputError("Komentar tidak boleh kosong")
        if len(content) > 500:
            raise InvalidInputError("Komentar maksimal 500 karakter")

        comment = self.social_repo.add(
            PostComment(post_id=post.id, author_id=author_id, content=content)
        )
        self.social_repo.commit()
        if author_id != post.author_id:
            self.notifier.notify(post.author_id, f"{author.username} mengomentari post kamu")
        return self._comment_to_dict(comment)

    def delete_comment(self, post_id: int, comment_id: int, actor_id: int) -> None:
        self._require_post(post_id)
        comment = self.social_repo.get_comment(comment_id)
        if comment is None or comment.post_id != post_id:
            raise NotFoundError(f"Komentar {comment_id} tidak ditemukan")
        if comment.author_id != actor_id:
            raise PermissionDeniedError("Hanya pemilik komentar yang boleh menghapus komentar ini")
        self.social_repo.delete(comment)
        self.social_repo.commit()

    # ---------- likes ----------
    def like_post(self, post_id: int, user_id: int) -> dict:
        post = self._require_post(post_id)
        actor = self._require_user(user_id)
        if self.social_repo.get_like(post.id, user_id) is not None:
            raise BusinessRuleError("Kamu sudah menyukai post ini")
        self.social_repo.add(PostLike(post_id=post.id, user_id=user_id))
        self.social_repo.commit()
        if user_id != post.author_id:
            self.notifier.notify(post.author_id, f"{actor.username} menyukai post kamu")
        return {
            "post_id": post.id,
            "likes_count": self.social_repo.count_likes(post.id),
            "liked": True,
        }

    def unlike_post(self, post_id: int, user_id: int) -> None:
        self._require_post(post_id)
        like = self.social_repo.get_like(post_id, user_id)
        if like is None:
            raise NotFoundError("Kamu belum menyukai post ini")
        self.social_repo.delete(like)
        self.social_repo.commit()
