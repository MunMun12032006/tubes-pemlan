import secrets
from datetime import datetime, timedelta, timezone

from business_logic.exceptions import (
    BusinessRuleError,
    InvalidInputError,
    NotFoundError,
    PermissionDeniedError,
)
from business_logic.notifier import INotifier
from models import Team, TeamGuestMember, TeamJoinRequest, TeamMember

ACTIVE_TOURNAMENT_STATUSES = ("open", "check_in", "ongoing")
REJECT_COOLDOWN = timedelta(hours=24)
_INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


class TeamService:
    """Aturan bisnis tim/squad. Bergantung pada abstraksi notifier (DIP)."""

    def __init__(self, team_repo, user_repo, tournament_repo, notifier: INotifier):
        self.team_repo = team_repo
        self.user_repo = user_repo
        self.tournament_repo = tournament_repo
        self.notifier = notifier

    def _get_team(self, team_id: int) -> Team:
        team = self.team_repo.get_team(team_id)
        if team is None:
            raise NotFoundError(f"Tim {team_id} tidak ditemukan")
        return team

    @staticmethod
    def _member_to_dict(member: TeamMember) -> dict:
        return {
            "user_id": member.user_id,
            "username": member.user.username,
            "role": member.role,
            "joined_at": member.joined_at,
        }

    def _generate_unique_invite_code(self, length: int = 8) -> str:
        for _ in range(10):
            code = "".join(secrets.choice(_INVITE_ALPHABET) for _ in range(length))
            if self.team_repo.find_by_invite_code(code) is None:
                return code
        return "".join(secrets.choice(_INVITE_ALPHABET) for _ in range(length + 4))

    def _team_to_summary(
        self,
        team: Team,
        member_count: int | None = None,
        include_invite_code: bool = False,
    ) -> dict:
        return {
            "id": team.id,
            "name": team.name,
            "tag": team.tag,
            "game_id": team.game_id,
            "leader_id": team.leader_id,
            "description": team.description,
            "invite_code": team.invite_code if include_invite_code else None,
            "member_count": (
                member_count if member_count is not None else self.team_repo.count_members(team.id)
            ),
            "created_at": team.created_at,
        }

    def create_team(
        self,
        actor_id: int,
        name: str,
        tag: str,
        game_id: int,
        description: str | None = None,
    ) -> dict:
        name = (name or "").strip()
        tag = (tag or "").strip()
        description = (description or "").strip() or None
        if len(name) < 3 or len(name) > 80:
            raise InvalidInputError("Nama tim harus 3-80 karakter")
        if len(tag) < 2 or len(tag) > 10:
            raise InvalidInputError("Tag tim harus 2-10 karakter")
        if description is not None and len(description) > 500:
            raise InvalidInputError("Deskripsi tim maksimal 500 karakter")

        if self.user_repo.get_by_id(actor_id) is None:
            raise NotFoundError("Pengguna tidak ditemukan")
        if self.tournament_repo.get_game(game_id) is None:
            raise NotFoundError(f"Game {game_id} tidak ditemukan")
        if self.team_repo.find_by_name_and_game(game_id, name) is not None:
            raise BusinessRuleError("Nama tim sudah digunakan pada game ini")

        team = self.team_repo.add(
            Team(
                name=name,
                tag=tag,
                game_id=game_id,
                leader_id=actor_id,
                description=description,
                invite_code=self._generate_unique_invite_code(),
            )
        )
        self.team_repo.add(TeamMember(team_id=team.id, user_id=actor_id, role="leader"))
        self.team_repo.commit()
        return self.get_team_detail(team.id, viewer_id=actor_id)

    def list_teams(
        self,
        game_id: int | None = None,
        q: str | None = None,
        limit: int = 100,
        offset: int = 0,
        viewer_id: int | None = None,
        viewer_role: str | None = None,
        mine: bool | None = None,
    ) -> list[dict]:
        teams = self.team_repo.list_teams(
            game_id=game_id, q=q, limit=limit, offset=offset, viewer_id=viewer_id, mine=mine
        )
        counts = self.team_repo.count_members_by_team_ids([t.id for t in teams])
        if viewer_id is not None and viewer_role is None:
            viewer = self.user_repo.get_by_id(viewer_id)
            viewer_role = viewer.role if viewer else None
        is_admin = viewer_role == "admin"
        return [
            self._team_to_summary(
                t,
                member_count=counts.get(t.id, 0),
                include_invite_code=is_admin or (viewer_id is not None and t.leader_id == viewer_id),
            )
            for t in teams
        ]

    def get_team_detail(
        self,
        team_id: int,
        viewer_id: int | None = None,
        viewer_role: str | None = None,
    ) -> dict:
        team = self._get_team(team_id)
        if viewer_id is not None and viewer_role is None:
            viewer = self.user_repo.get_by_id(viewer_id)
            viewer_role = viewer.role if viewer else None
        member_rows = self.team_repo.list_members(team.id)
        # Kode sekali pakai hanya untuk kapten (dan admin) agar tidak tersebar sembarangan.
        can_see_invite_code = viewer_role == "admin" or (
            viewer_id is not None and team.leader_id == viewer_id
        )
        guest_rows = self.team_repo.list_guests(team.id)
        summary = self._team_to_summary(
            team,
            member_count=len(member_rows) + len(guest_rows),
            include_invite_code=can_see_invite_code,
        )
        summary["members"] = [self._member_to_dict(m) for m in member_rows]
        summary["guests"] = [self._guest_to_dict(g) for g in guest_rows]
        summary["join_requests"] = []
        summary["my_request_status"] = None
        if viewer_id is not None:
            own = self.team_repo.get_join_request(team.id, viewer_id)
            summary["my_request_status"] = own.status if own else None
            if viewer_id == team.leader_id:
                summary["join_requests"] = [
                    {"user_id": r.user_id, "username": r.user.username}
                    for r in self.team_repo.list_pending_join_requests(team.id)
                ]
        return summary

    @staticmethod
    def _guest_to_dict(guest: TeamGuestMember) -> dict:
        return {
            "id": guest.id,
            "name": guest.name,
            "in_game_id": guest.in_game_id,
            "joined_at": guest.joined_at,
        }

    @staticmethod
    def _max_roster_size(game) -> int:
        """Batas skuad mengikuti format game, bukan hanya ukuran pemain inti."""
        name = (game.name or "").lower()
        if "mobile legends" in name or "mlbb" in name:
            return 10
            return 10  # 5 starter + 5 cadangan
        if "valorant" in name:
            return 7   # 5 starter + 2 cadangan
        return game.team_size + 2

    def _check_active_roster_limit(self, team: Team) -> None:
        # Nama method dipertahankan agar seluruh jalur tambah anggota tetap kompatibel.
        active = self.team_repo.list_active_tournaments_for_team(
            team.id, ACTIVE_TOURNAMENT_STATUSES
        )
        if any(getattr(tournament, "status", None) == "ongoing" for tournament in active):
            raise BusinessRuleError("Roster tim terkunci karena turnamen sudah dimulai")
        game = self.tournament_repo.get_game(team.game_id)
        maximum = self._max_roster_size(game) if game is not None else None
        if game is not None and self.team_repo.count_members(team.id) + 1 > maximum:
            raise BusinessRuleError(
                f"Jumlah anggota tim sudah mencapai batas maksimum {maximum} orang untuk {game.name}"
            )

    def _check_active_roster_minimum(self, team: Team) -> None:
        active = self.team_repo.list_active_tournaments_for_team(
            team.id, ACTIVE_TOURNAMENT_STATUSES
        )
        if any(getattr(tournament, "status", None) == "ongoing" for tournament in active):
            raise BusinessRuleError("Roster tim terkunci karena turnamen sudah dimulai")
        if not active:
            return
        game = self.tournament_repo.get_game(team.game_id)
        if game is not None and self.team_repo.count_members(team.id) - 1 < game.team_size:
            raise BusinessRuleError(
                "Tidak dapat mengurangi anggota di bawah ukuran minimum saat tim sedang terdaftar di turnamen aktif"
            )

    def _clear_join_request(self, team_id: int, user_id: int) -> None:
        request = self.team_repo.get_join_request(team_id, user_id)
        if request is not None:
            self.team_repo.delete(request)

    def request_join(self, team_id: int, actor_id: int) -> None:
        team = self._get_team(team_id)
        actor = self.user_repo.get_by_id(actor_id)
        if actor is None:
            raise NotFoundError("Pengguna tidak ditemukan")
        if self.team_repo.get_member(team.id, actor_id) is not None:
            raise BusinessRuleError("Kamu sudah menjadi anggota tim ini")
        now = datetime.now(timezone.utc)
        request = self.team_repo.get_join_request(team.id, actor_id)
        if request is None:
            self.team_repo.add(
                TeamJoinRequest(team_id=team.id, user_id=actor_id, status="pending", updated_at=now)
            )
        elif request.status == "pending":
            raise BusinessRuleError("Permintaan gabung kamu masih menunggu persetujuan")
        else:
            rejected_at = request.updated_at
            if rejected_at.tzinfo is None:
                rejected_at = rejected_at.replace(tzinfo=timezone.utc)
            if now - rejected_at < REJECT_COOLDOWN:
                raise BusinessRuleError(
                    "Permintaanmu ditolak. Coba lagi 24 jam setelah penolakan"
                )
            request.status = "pending"
            request.updated_at = now
        self.team_repo.commit()
        self.notifier.notify(team.leader_id, f"{actor.username} minta gabung ke tim '{team.name}'")

    def _get_pending_request(self, team: Team, actor_id: int, user_id: int) -> TeamJoinRequest:
        if team.leader_id != actor_id:
            raise PermissionDeniedError("Hanya kapten tim yang boleh memproses permintaan gabung")
        request = self.team_repo.get_join_request(team.id, user_id)
        if request is None or request.status != "pending":
            raise NotFoundError("Permintaan gabung tidak ditemukan")
        return request

    def approve_join_request(self, team_id: int, actor_id: int, user_id: int) -> None:
        team = self._get_team(team_id)
        request = self._get_pending_request(team, actor_id, user_id)
        self._check_active_roster_limit(team)
        self.team_repo.delete(request)
        self.team_repo.add(TeamMember(team_id=team.id, user_id=user_id, role="member"))
        self.team_repo.commit()
        self.notifier.notify(user_id, f"Permintaan gabung ke tim '{team.name}' diterima")

    def reject_join_request(self, team_id: int, actor_id: int, user_id: int) -> None:
        team = self._get_team(team_id)
        request = self._get_pending_request(team, actor_id, user_id)
        request.status = "rejected"
        request.updated_at = datetime.now(timezone.utc)
        self.team_repo.commit()
        self.notifier.notify(user_id, f"Permintaan gabung ke tim '{team.name}' ditolak")

    def add_guest(
        self, team_id: int, actor_id: int, name: str, in_game_id: str | None = None
    ) -> dict:
        team = self._get_team(team_id)
        if team.leader_id != actor_id:
            raise PermissionDeniedError("Hanya kapten tim yang boleh menambahkan anggota")
        name = (name or "").strip()
        in_game_id = (in_game_id or "").strip() or None
        if len(name) < 2 or len(name) > 50:
            raise InvalidInputError("Nama anggota harus 2-50 karakter")
        if any(g.name.lower() == name.lower() for g in self.team_repo.list_guests(team.id)):
            raise BusinessRuleError("Nama anggota manual sudah ada di tim ini")
        self._check_active_roster_limit(team)
        guest = self.team_repo.add(
            TeamGuestMember(team_id=team.id, name=name, in_game_id=in_game_id)
        )
        self.team_repo.commit()
        return self._guest_to_dict(guest)

    def remove_guest(self, team_id: int, actor_id: int, guest_id: int) -> None:
        team = self._get_team(team_id)
        if team.leader_id != actor_id:
            raise PermissionDeniedError("Hanya kapten tim yang boleh mengeluarkan anggota")
        guest = self.team_repo.get_guest(team.id, guest_id)
        if guest is None:
            raise NotFoundError("Anggota tidak ditemukan di tim ini")
        self._check_active_roster_minimum(team)
        self.team_repo.delete(guest)
        self.team_repo.commit()

    def add_member_by_username(self, team_id: int, actor_id: int, username: str) -> dict:
        team = self._get_team(team_id)
        if team.leader_id != actor_id:
            raise PermissionDeniedError("Hanya kapten tim yang boleh menambahkan anggota")

        username = (username or "").strip()
        if not username:
            raise InvalidInputError("Username wajib diisi")
        target = self.user_repo.get_by_username(username)
        # Harus sama persis, termasuk huruf besar/kecil.
        if target is None or target.username != username:
            raise NotFoundError(f"Pengguna '{username}' tidak ditemukan")
        if self.team_repo.get_member(team.id, target.id) is not None:
            raise BusinessRuleError("Pengguna sudah menjadi anggota tim ini")

        self._check_active_roster_limit(team)
        member = self.team_repo.add(
            TeamMember(team_id=team.id, user_id=target.id, role="member")
        )
        self._clear_join_request(team.id, target.id)
        self.team_repo.commit()
        self.notifier.notify(target.id, f"Kamu telah ditambahkan ke tim '{team.name}'")
        return self._member_to_dict(member)

    def remove_member(self, team_id: int, actor_id: int, target_user_id: int) -> None:
        team = self._get_team(team_id)
        if actor_id != team.leader_id and actor_id != target_user_id:
            raise PermissionDeniedError(
                "Hanya kapten tim atau anggota yang bersangkutan yang boleh mengeluarkan anggota"
            )
        if target_user_id == team.leader_id:
            raise BusinessRuleError("Kapten tim tidak dapat keluar atau dikeluarkan dari tim")

        member = self.team_repo.get_member(team.id, target_user_id)
        if member is None:
            raise NotFoundError("Anggota tidak ditemukan di tim ini")

        self._check_active_roster_minimum(team)

        self.team_repo.delete(member)
        self.team_repo.commit()
        if actor_id != target_user_id:
            self.notifier.notify(target_user_id, f"Kamu telah dikeluarkan dari tim '{team.name}'")

    def leave_team(self, team_id: int, actor_id: int) -> None:
        self.remove_member(team_id, actor_id, actor_id)

    def transfer_leader(self, team_id: int, actor_id: int, new_leader_id: int) -> dict:
        team = self._get_team(team_id)
        if team.leader_id != actor_id:
            raise PermissionDeniedError("Hanya kapten tim yang boleh memindahkan kepemimpinan")
        if new_leader_id == actor_id:
            raise InvalidInputError("Pengguna tersebut sudah menjadi kapten tim")
        old_leader = self.team_repo.get_member(team.id, actor_id)
        new_leader = self.team_repo.get_member(team.id, new_leader_id)
        if new_leader is None:
            raise NotFoundError("Calon kapten bukan anggota tim ini")
        if old_leader is not None:
            old_leader.role = "member"
        new_leader.role = "leader"
        team.leader_id = new_leader_id
        self.team_repo.commit()
        self.notifier.notify(new_leader_id, f"Kamu kini menjadi kapten tim '{team.name}'")
        return self.get_team_detail(team.id, viewer_id=actor_id)

    def delete_team(self, team_id: int, actor_id: int) -> bool:
        team = self._get_team(team_id)
        actor = self.user_repo.get_by_id(actor_id)
        is_admin = actor is not None and actor.role == "admin"
        if team.leader_id != actor_id and not is_admin:
            raise PermissionDeniedError("Hanya kapten tim atau admin yang boleh membubarkan tim")
        active = self.team_repo.list_active_tournaments_for_team(
            team.id, ACTIVE_TOURNAMENT_STATUSES
        )
        if active:
            raise BusinessRuleError(
                "Tim tidak dapat dibubarkan karena sedang terdaftar di turnamen aktif"
            )
        if self.team_repo.list_team_matches(team.id):
            raise BusinessRuleError(
                "Tim tidak dapat dibubarkan karena sudah memiliki riwayat pertandingan"
            )
        for reg in self.team_repo.list_team_registrations(team.id):
            self.team_repo.delete(reg)
        self.team_repo.delete(team)
        self.team_repo.commit()
        return is_admin and team.leader_id != actor_id

    def join_by_invite_code(self, actor_id: int, invite_code: str) -> dict:
        code = (invite_code or "").strip().upper()
        if not code:
            raise InvalidInputError("Kode undangan wajib diisi")
        if self.user_repo.get_by_id(actor_id) is None:
            raise NotFoundError("Pengguna tidak ditemukan")
        team = self.team_repo.find_by_invite_code_for_update(code)
        if team is None:
            raise NotFoundError("Kode undangan tim tidak ditemukan")
        if self.team_repo.get_member(team.id, actor_id) is not None:
            raise BusinessRuleError("Kamu sudah menjadi anggota tim ini")

        self._check_active_roster_limit(team)

        self.team_repo.add(TeamMember(team_id=team.id, user_id=actor_id, role="member"))
        self._clear_join_request(team.id, actor_id)
        # Kode sekali pakai: langsung diganti setelah dipakai.
        team.invite_code = self._generate_unique_invite_code()
        self.team_repo.commit()
        actor = self.user_repo.get_by_id(actor_id)
        if actor is not None:
            self.notifier.notify(
                team.leader_id,
                f"{actor.username} bergabung ke tim '{team.name}' via kode undangan",
            )
        return self.get_team_detail(team.id, viewer_id=actor_id)

    def get_team_history(self, team_id: int) -> dict:
        team = self._get_team(team_id)

        tournaments = []
        for reg in self.team_repo.list_team_registrations(team.id):
            t = self.tournament_repo.get_tournament(reg.tournament_id)
            if t is None:
                continue
            tournaments.append(
                {
                    "tournament_id": t.id,
                    "tournament_name": t.name,
                    "game_id": t.game_id,
                    "format": t.format,
                    "status": t.status,
                    "checked_in": reg.checked_in,
                    "registered_at": reg.created_at,
                }
            )

        matches = []
        for m in self.team_repo.list_team_matches(team.id):
            t = self.tournament_repo.get_tournament(m.tournament_id)
            result = self.team_repo.latest_result(m.id)
            score_p1 = result.score_p1 if result else None
            score_p2 = result.score_p2 if result else None
            placement = kills = points = None

            if t is not None and t.format == "battle_royale_points":
                score_p1 = score_p2 = None
                entries = (result.details or {}).get("entries", []) if result else []
                entry = next((e for e in entries if e.get("participant_id") == team.id), None)
                if entry is not None:
                    placement = entry.get("placement")
                    kills = entry.get("kills")
                    points = entry.get("points")
                outcome = "win" if placement == 1 else ("played" if m.status == "verified" else "pending")
            else:
                if m.status != "verified":
                    outcome = "pending"
                elif m.winner_team_id is None:
                    outcome = "draw"
                elif m.winner_team_id == team.id:
                    outcome = "win"
                else:
                    outcome = "loss"

            matches.append(
                {
                    "match_id": m.id,
                    "tournament_id": m.tournament_id,
                    "tournament_name": t.name if t else "",
                    "round_number": m.round_number,
                    "match_number": m.match_number,
                    "status": m.status,
                    "team1_id": m.team1_id,
                    "team2_id": m.team2_id,
                    "winner_team_id": m.winner_team_id,
                    "outcome": outcome,
                    "score_p1": score_p1,
                    "score_p2": score_p2,
                    "placement": placement,
                    "kills": kills,
                    "points": points,
                }
            )

        return {
            "team_id": team.id,
            "team_name": team.name,
            "tag": team.tag,
            "game_id": team.game_id,
            "tournaments": tournaments,
            "matches": matches,
        }
