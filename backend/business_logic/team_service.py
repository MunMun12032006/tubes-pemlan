from business_logic.exceptions import (
    BusinessRuleError,
    InvalidInputError,
    NotFoundError,
    PermissionDeniedError,
)
from business_logic.notifier import INotifier
from models import Team, TeamMember

ACTIVE_TOURNAMENT_STATUSES = ("check_in", "ongoing")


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

    def _team_to_summary(self, team: Team) -> dict:
        return {
            "id": team.id,
            "name": team.name,
            "tag": team.tag,
            "game_id": team.game_id,
            "leader_id": team.leader_id,
            "description": team.description,
            "member_count": self.team_repo.count_members(team.id),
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
            )
        )
        self.team_repo.add(TeamMember(team_id=team.id, user_id=actor_id, role="leader"))
        self.team_repo.commit()
        return self.get_team_detail(team.id)

    def list_teams(self, game_id: int | None = None) -> list[dict]:
        return [self._team_to_summary(t) for t in self.team_repo.list_teams(game_id)]

    def get_team_detail(self, team_id: int) -> dict:
        team = self._get_team(team_id)
        members = [self._member_to_dict(m) for m in self.team_repo.list_members(team.id)]
        summary = self._team_to_summary(team)
        summary["members"] = members
        return summary

    def add_member_by_username(self, team_id: int, actor_id: int, username: str) -> dict:
        team = self._get_team(team_id)
        if team.leader_id != actor_id:
            raise PermissionDeniedError("Hanya kapten tim yang boleh menambahkan anggota")

        username = (username or "").strip()
        if not username:
            raise InvalidInputError("Username wajib diisi")
        target = self.user_repo.get_by_username(username)
        if target is None:
            raise NotFoundError(f"Pengguna '{username}' tidak ditemukan")
        if self.team_repo.get_member(team.id, target.id) is not None:
            raise BusinessRuleError("Pengguna sudah menjadi anggota tim ini")

        member = self.team_repo.add(
            TeamMember(team_id=team.id, user_id=target.id, role="member")
        )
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

        active = self.team_repo.list_active_tournaments_for_team(
            team.id, ACTIVE_TOURNAMENT_STATUSES
        )
        if active:
            game = self.tournament_repo.get_game(team.game_id)
            remaining = self.team_repo.count_members(team.id) - 1
            if game is not None and remaining < game.team_size:
                raise BusinessRuleError(
                    "Tidak dapat mengurangi anggota di bawah ukuran minimum saat tim sedang terdaftar di turnamen aktif"
                )

        self.team_repo.delete(member)
        self.team_repo.commit()
        if actor_id != target_user_id:
            self.notifier.notify(target_user_id, f"Kamu telah dikeluarkan dari tim '{team.name}'")

    def leave_team(self, team_id: int, actor_id: int) -> None:
        self.remove_member(team_id, actor_id, actor_id)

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
