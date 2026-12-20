from typing import Literal

from fastapi import APIRouter, Depends, Query, Request, Response

from business_logic.audit_service import AuditService
from business_logic.auth_service import AuthService
from business_logic.dashboard_service import DashboardService
from business_logic.game_service import GameService
from business_logic.notification_service import NotificationService
from business_logic.reports import IDataExporter, IReportGenerator
from business_logic.social_service import SocialService
from business_logic.team_service import TeamService
from business_logic.tournament_service import TournamentService
from models import User
from presentation.dependencies import (
    get_audit_service, get_auth_service, get_current_user, get_dashboard_service,
    get_exporters, get_game_service, get_notification_service, get_optional_current_user,
    get_report_generator, get_social_service,
    get_tournament_service, require_roles,
    get_evaluation_service, get_chat_service, get_publisher, get_team_service,
)
from schemas.api_schemas import (
    AuditLogOut, AuditSummaryOut, BattleRoyaleCorrectionRequest, BattleRoyaleRoundOut,
    BattleRoyaleRoundRequest, ChatRoomCreate, ChatRoomOut, CheckInRequest, CommentCreate,
    CommentOut, DashboardOut, FollowOut, FollowUserOut,
    GameCreate, GameOut, LeaderboardRow, LikeOut, LoginRequest, MatchOut, NotificationOut,
    NotificationReadAllOut, PostCreate, PostDetailOut, PostOut, ProfileUpdate, RegisterRequest,
    RegistrationOut, ReportOut, ResultCreate, ResultOut, ScoreCorrectionRequest, StatusChange, TokenResponse,
    TournamentCreate, TournamentDetailOut, TournamentOut, TournamentUpdate, UserHistoryOut,
    UserOut, UserProfileOut,
    RegistrationCreate, ChatCreate, ChatMessageOut, TeamCreate, TeamDetailOut,
    TeamHistoryOut, TeamMemberAdd, TeamMemberOut, TeamOut,
)
from ai_evaluator.schemas import EvaluationResult
from ai_evaluator.service import EvaluationService

from business_logic.chat_service import ChatService
from realtime.publisher import IEventPublisher, NullPublisher

router = APIRouter(prefix="/api")


def _label(request: Request, action: str) -> None:
    """Beri nama pada aktivitas penting agar tercatat jelas di audit log."""
    request.state.action = action


def _audit_details(request: Request, details: dict) -> None:
    """Simpan snapshot before/after dan alasan pada audit_logs.details."""
    request.state.audit_details = details
    
def _emit(publisher: IEventPublisher, tournament_id: int, reason: str, match_id: int | None = None) -> None:
    """Kabari klien yang memantau turnamen ini agar memuat ulang datanya."""
    publisher.publish("tournament_update",
                      {"tournament_id": tournament_id, "reason": reason, "match_id": match_id},
                      rooms=[f"tournament:{tournament_id}"])


# ================= AUTH =================
@router.post("/auth/register", response_model=UserOut, status_code=201, tags=["Auth"])
def register_user(body: RegisterRequest, request: Request,
                  auth: AuthService = Depends(get_auth_service)):
    user = auth.register(body.username, body.email, body.password, body.role)
    _label(request, f"REGISTER_USER user={user.id}")
    return user


@router.post("/auth/login", response_model=TokenResponse, tags=["Auth"])
def login(body: LoginRequest, auth: AuthService = Depends(get_auth_service)):
    return TokenResponse(access_token=auth.login(body.email, body.password))


@router.get("/auth/me", response_model=UserOut, tags=["Auth"])
def me(user: User = Depends(get_current_user)):
    return user


# ================= GAMES =================
@router.get("/games", response_model=list[GameOut], tags=["Games"])
def list_games(svc: GameService = Depends(get_game_service)):
    return svc.list_games()


@router.get("/games/{game_id}", response_model=GameOut, tags=["Games"])
def get_game(game_id: int, svc: GameService = Depends(get_game_service)):
    return svc.get_game(game_id)


@router.post("/games", response_model=GameOut, status_code=201, tags=["Games"])
def create_game(body: GameCreate, request: Request,
                user: User = Depends(require_roles("organizer", "admin")),
                svc: GameService = Depends(get_game_service)):
    game = svc.create_game(**body.model_dump())
    _label(request, f"CREATE_GAME game={game.id}")
    return game


# ================= TOURNAMENTS =================
@router.get("/tournaments", response_model=list[TournamentOut], tags=["Tournaments"])
def list_tournaments(svc: TournamentService = Depends(get_tournament_service)):
    return svc.list_tournaments()


@router.post("/tournaments", response_model=TournamentOut, status_code=201, tags=["Tournaments"])
def create_tournament(body: TournamentCreate, request: Request,
                      user: User = Depends(require_roles("organizer", "admin")),
                      svc: TournamentService = Depends(get_tournament_service)):
    t = svc.create_tournament(user.id, body.game_id, body.name, body.format,
                              body.max_participants, body.description, body.rules)
    _label(request, f"CREATE_TOURNAMENT tournament={t.id}")
    return t


@router.get("/tournaments/{tournament_id}", response_model=TournamentDetailOut, tags=["Tournaments"])
def get_tournament(tournament_id: int, svc: TournamentService = Depends(get_tournament_service)):
    t = svc.get_tournament(tournament_id)
    return TournamentDetailOut(
        **TournamentOut.model_validate(t).model_dump(),
        game=GameOut.model_validate(t.game),
        participants=svc.count_participants(t.id),
    )


@router.patch("/tournaments/{tournament_id}", response_model=TournamentOut, tags=["Tournaments"])
def update_tournament(tournament_id: int, body: TournamentUpdate, request: Request,
                      user: User = Depends(get_current_user),
                      svc: TournamentService = Depends(get_tournament_service)):
    t = svc.update_tournament(tournament_id, user.id, body.model_dump(exclude_unset=True))
    _label(request, f"UPDATE_TOURNAMENT tournament={t.id}")
    return t


@router.delete("/tournaments/{tournament_id}", status_code=204, tags=["Tournaments"])
def delete_tournament(tournament_id: int, request: Request,
                      user: User = Depends(get_current_user),
                      svc: TournamentService = Depends(get_tournament_service)):
    svc.delete_tournament(tournament_id, user.id)
    _label(request, f"DELETE_TOURNAMENT tournament={tournament_id}")
    return Response(status_code=204)


@router.post("/tournaments/{tournament_id}/status", response_model=TournamentOut, tags=["Tournaments"])
def change_status(tournament_id: int, body: StatusChange, request: Request,
                  user: User = Depends(get_current_user),
                  svc: TournamentService = Depends(get_tournament_service),
                  publisher: IEventPublisher = Depends(get_publisher)):
    old_status = svc.get_tournament(tournament_id).status
    t = svc.change_status(tournament_id, user.id, body.status)
    _label(request, f"CHANGE_STATUS tournament={t.id} status={t.status}")
    details = {"old_value": {"status": old_status}, "new_value": {"status": t.status}}
    if user.role == "admin" and t.organizer_id != user.id:
        details["admin_override"] = True
    _audit_details(request, details)
    _emit(publisher, t.id, "status_changed")
    return t


@router.post("/tournaments/{tournament_id}/register", response_model=RegistrationOut,
             status_code=201, tags=["Tournaments"])
def register_to_tournament(tournament_id: int, request: Request,
                           body: RegistrationCreate | None = None,
                           user: User = Depends(get_current_user),
                           svc: TournamentService = Depends(get_tournament_service)):
    reg = svc.register(
        tournament_id,
        user.id,
        body.in_game_id if body else None,
        team_id=body.team_id if body else None,
    )
    _label(request, f"REGISTER_TOURNAMENT tournament={tournament_id}")
    return reg


@router.delete("/tournaments/{tournament_id}/register", status_code=204, tags=["Tournaments"])
def cancel_registration(tournament_id: int, request: Request,
                        team_id: int | None = Query(default=None, gt=0),
                        user: User = Depends(get_current_user),
                        svc: TournamentService = Depends(get_tournament_service)):
    svc.cancel_registration(tournament_id, user.id, team_id=team_id)
    _label(request, f"CANCEL_REGISTRATION tournament={tournament_id}")
    return Response(status_code=204)


@router.post("/tournaments/{tournament_id}/check-in", response_model=RegistrationOut, tags=["Tournaments"])
def check_in_tournament(tournament_id: int, request: Request,
                        body: CheckInRequest | None = None,
                        user: User = Depends(get_current_user),
                        svc: TournamentService = Depends(get_tournament_service)):
    reg = svc.check_in(tournament_id, user.id, team_id=body.team_id if body else None)
    _label(request, f"CHECK_IN tournament={tournament_id}")
    return reg


@router.get("/tournaments/{tournament_id}/registrations", response_model=list[RegistrationOut],
            tags=["Tournaments"])
def list_registrations(tournament_id: int, svc: TournamentService = Depends(get_tournament_service)):
    return svc.list_registrations(tournament_id)


@router.post("/tournaments/{tournament_id}/start", response_model=TournamentOut, tags=["Tournaments"])
def start_tournament(tournament_id: int, request: Request,
                     user: User = Depends(get_current_user),
                     svc: TournamentService = Depends(get_tournament_service),
                     publisher: IEventPublisher = Depends(get_publisher)):
    t = svc.start_tournament(tournament_id, user.id)
    _label(request, f"START_TOURNAMENT tournament={t.id}")
    _emit(publisher, t.id, "started")
    return t

@router.get("/tournaments/{tournament_id}/matches", response_model=list[MatchOut], tags=["Tournaments"])
def list_matches(tournament_id: int, svc: TournamentService = Depends(get_tournament_service)):
    return svc.list_matches(tournament_id)


@router.get("/tournaments/{tournament_id}/leaderboard", response_model=list[LeaderboardRow],
            tags=["Tournaments"])
def leaderboard(tournament_id: int, svc: TournamentService = Depends(get_tournament_service)):
    return svc.leaderboard(tournament_id)


@router.get("/tournaments/{tournament_id}/leaderboard/export", tags=["Reports"])
def export_leaderboard(tournament_id: int,
                       format: Literal["csv", "json"] = Query(default="json"),
                       svc: TournamentService = Depends(get_tournament_service),
                       exporters: dict[str, IDataExporter] = Depends(get_exporters)):
    rows = svc.leaderboard(tournament_id)
    content = exporters[format].export(rows)
    media_type = "text/csv; charset=utf-8" if format == "csv" else "application/json"
    filename = f"leaderboard_tournament_{tournament_id}.{format}"
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/tournaments/{tournament_id}/report", response_model=ReportOut, tags=["Reports"])
def tournament_report(tournament_id: int,
                      svc: TournamentService = Depends(get_tournament_service),
                      generator: IReportGenerator = Depends(get_report_generator)):
    return ReportOut(report=generator.generate(svc.report_data(tournament_id)))


# ================= MATCHES =================
@router.post("/matches/{match_id}/result", response_model=ResultOut, status_code=201, tags=["Matches"])
def report_result(match_id: int, body: ResultCreate, request: Request,
                  user: User = Depends(get_current_user),
                  svc: TournamentService = Depends(get_tournament_service),
                  publisher: IEventPublisher = Depends(get_publisher)):
    result = svc.report_result(match_id, user.id, body.score_p1, body.score_p2, body.evidence_url)
    _label(request, f"REPORT_RESULT match={match_id}")
    _emit(publisher, result.match.tournament_id, "result_reported", match_id)
    return result


@router.post("/matches/{match_id}/verify", response_model=MatchOut, tags=["Matches"])
def verify_result(match_id: int, request: Request,
                  user: User = Depends(get_current_user),
                  svc: TournamentService = Depends(get_tournament_service),
                  publisher: IEventPublisher = Depends(get_publisher)):
    match = svc.verify_result(match_id, user.id)
    _label(request, f"VERIFY_RESULT match={match_id}")
    _audit_details(
        request,
        {
            "old_value": {"status": "reported"},
            "new_value": {
                "status": match.status,
                "winner_id": match.winner_id,
                "winner_team_id": match.winner_team_id,
            },
        },
    )
    _emit(publisher, match.tournament_id, "result_verified", match_id)
    return match


@router.patch("/matches/{match_id}/score", response_model=MatchOut, tags=["Matches"])
def correct_match_score(match_id: int, body: ScoreCorrectionRequest, request: Request,
                        user: User = Depends(get_current_user),
                        svc: TournamentService = Depends(get_tournament_service),
                        publisher: IEventPublisher = Depends(get_publisher)):
    match, details = svc.correct_match_score(
        match_id, user.id, body.score_p1, body.score_p2, body.reason, body.evidence_url
    )
    _label(request, f"CORRECT_SCORE match={match_id}")
    _audit_details(request, details)
    _emit(publisher, match.tournament_id, "score_corrected", match_id)
    return match


@router.post("/matches/{match_id}/placements", response_model=BattleRoyaleRoundOut, tags=["Matches"])
def record_battle_royale_round(match_id: int, body: BattleRoyaleRoundRequest, request: Request,
                               user: User = Depends(get_current_user),
                               svc: TournamentService = Depends(get_tournament_service),
                               publisher: IEventPublisher = Depends(get_publisher)):
    standings = svc.record_battle_royale_round(
        match_id, user.id, [e.model_dump() for e in body.entries])
    _label(request, f"RECORD_BR_ROUND match={match_id}")
    _emit(publisher, svc.get_match(match_id).tournament_id, "round_recorded", match_id)
    return BattleRoyaleRoundOut(match_id=match_id, standings=standings)


@router.patch("/matches/{match_id}/placements", response_model=BattleRoyaleRoundOut, tags=["Matches"])
def correct_battle_royale_placements(match_id: int, body: BattleRoyaleCorrectionRequest,
                                     request: Request,
                                     user: User = Depends(get_current_user),
                                     svc: TournamentService = Depends(get_tournament_service),
                                     publisher: IEventPublisher = Depends(get_publisher)):
    standings, details = svc.correct_battle_royale_round(
        match_id, user.id, [e.model_dump() for e in body.entries], body.reason
    )
    _label(request, f"CORRECT_BR_ROUND match={match_id}")
    _audit_details(request, details)
    _emit(publisher, svc.get_match(match_id).tournament_id, "round_corrected", match_id)
    return BattleRoyaleRoundOut(match_id=match_id, standings=standings)

# ================= DASHBOARD & AUDIT =================
@router.get("/dashboard", response_model=DashboardOut, tags=["Dashboard"])
def dashboard(user: User = Depends(get_current_user),
              svc: DashboardService = Depends(get_dashboard_service)):
    return svc.summary()


@router.get("/audit/summary", response_model=AuditSummaryOut, tags=["Audit"])
def audit_summary(user: User = Depends(require_roles("organizer", "admin")),
                  audit: AuditService = Depends(get_audit_service)):
    return audit.summary()


@router.get("/audit/history", response_model=list[AuditLogOut], tags=["Audit"])
def audit_history(limit: int = Query(50, ge=1, le=200),
                  user: User = Depends(require_roles("organizer", "admin")),
                  audit: AuditService = Depends(get_audit_service)):
    return audit.history(limit)


# ================= AI EVALUATOR =================
@router.post("/registrations/{registration_id}/evaluate", response_model=EvaluationResult,
             tags=["AI Evaluator"])
def evaluate_registration(registration_id: int, request: Request,
                          user: User = Depends(get_current_user),
                          svc: EvaluationService = Depends(get_evaluation_service)):
    result = svc.evaluate_registration(registration_id, user.id)
    _label(request, f"AI_EVALUATE_REGISTRATION registration={registration_id}")
    return result


@router.post("/matches/{match_id}/evaluate", response_model=EvaluationResult,
             tags=["AI Evaluator"])
def evaluate_match_report(match_id: int, request: Request,
                          user: User = Depends(get_current_user),
                          svc: EvaluationService = Depends(get_evaluation_service)):
    result = svc.evaluate_match_report(match_id, user.id)
    _label(request, f"AI_EVALUATE_MATCH match={match_id}")
    return result


# ================= CHAT =================
@router.get("/matches/{match_id}/chat", response_model=list[ChatMessageOut], tags=["Chat"])
def get_chat(match_id: int, limit: int = Query(50, ge=1, le=200),
             user: User = Depends(get_current_user),
             svc: ChatService = Depends(get_chat_service)):
    return svc.list_messages(match_id, user.id, limit)


@router.post("/matches/{match_id}/chat", response_model=ChatMessageOut, status_code=201, tags=["Chat"])
def send_chat(match_id: int, body: ChatCreate, request: Request, response: Response,
              user: User = Depends(get_current_user),
              svc: ChatService = Depends(get_chat_service),
              publisher: IEventPublisher = Depends(get_publisher)):
    message = svc.send_message(match_id, user.id, body.content)
    if not isinstance(publisher, NullPublisher):
        response.headers["X-Realtime-Published"] = "1"
    _label(request, f"SEND_CHAT match={match_id}")
    return message


@router.get("/chat/rooms", response_model=list[ChatRoomOut], tags=["Chat"])
def list_chat_rooms(room_type: Literal["match", "tournament", "team"] | None = Query(default=None),
                    user: User = Depends(get_current_user),
                    svc: ChatService = Depends(get_chat_service)):
    return svc.list_rooms(user.id, room_type=room_type)


@router.post("/chat/rooms", response_model=ChatRoomOut, tags=["Chat"])
def get_or_create_chat_room(body: ChatRoomCreate,
                            user: User = Depends(get_current_user),
                            svc: ChatService = Depends(get_chat_service)):
    return svc.get_or_create_room(
        user.id,
        body.room_type,
        match_id=body.match_id,
        tournament_id=body.tournament_id,
        team_id=body.team_id,
    )


@router.get("/chat/rooms/{room_id}/messages", response_model=list[ChatMessageOut], tags=["Chat"])
def get_room_messages(room_id: int, limit: int = Query(50, ge=1, le=200),
                      user: User = Depends(get_current_user),
                      svc: ChatService = Depends(get_chat_service)):
    return svc.list_room_messages(room_id, user.id, limit)


@router.post("/chat/rooms/{room_id}/messages", response_model=ChatMessageOut, status_code=201, tags=["Chat"])
def send_room_message(room_id: int, body: ChatCreate, request: Request, response: Response,
                      user: User = Depends(get_current_user),
                      svc: ChatService = Depends(get_chat_service),
                      publisher: IEventPublisher = Depends(get_publisher)):
    message = svc.send_room_message(room_id, user.id, body.content)
    if not isinstance(publisher, NullPublisher):
        response.headers["X-Realtime-Published"] = "1"
    _label(request, f"SEND_CHAT room={room_id}")
    return message


# ================= NOTIFICATIONS =================
@router.get("/notifications", response_model=list[NotificationOut], tags=["Notifications"])
def list_notifications(unread_only: bool = Query(default=False),
                       limit: int = Query(50, ge=1, le=200),
                       user: User = Depends(get_current_user),
                       svc: NotificationService = Depends(get_notification_service)):
    return svc.list_notifications(user.id, unread_only=unread_only, limit=limit)


@router.patch("/notifications/read-all", response_model=NotificationReadAllOut, tags=["Notifications"])
def mark_all_notifications_read(user: User = Depends(get_current_user),
                                svc: NotificationService = Depends(get_notification_service)):
    return NotificationReadAllOut(updated=svc.mark_all_read(user.id))


@router.patch("/notifications/{notification_id}/read", response_model=NotificationOut, tags=["Notifications"])
def mark_notification_read(notification_id: int,
                           user: User = Depends(get_current_user),
                           svc: NotificationService = Depends(get_notification_service)):
    return svc.mark_read(notification_id, user.id)


# ================= TEAMS =================
@router.post("/teams", response_model=TeamDetailOut, status_code=201, tags=["Teams"])
def create_team(body: TeamCreate, request: Request,
                user: User = Depends(get_current_user),
                svc: TeamService = Depends(get_team_service)):
    team = svc.create_team(user.id, body.name, body.tag, body.game_id, body.description)
    _label(request, f"CREATE_TEAM team={team['id']}")
    return team


@router.get("/teams", response_model=list[TeamOut], tags=["Teams"])
def list_teams(game_id: int | None = Query(default=None, gt=0),
               svc: TeamService = Depends(get_team_service)):
    return svc.list_teams(game_id=game_id)


@router.get("/teams/{team_id}", response_model=TeamDetailOut, tags=["Teams"])
def get_team(team_id: int, svc: TeamService = Depends(get_team_service)):
    return svc.get_team_detail(team_id)


@router.post("/teams/{team_id}/members", response_model=TeamMemberOut, status_code=201, tags=["Teams"])
def add_team_member(team_id: int, body: TeamMemberAdd, request: Request,
                    user: User = Depends(get_current_user),
                    svc: TeamService = Depends(get_team_service)):
    member = svc.add_member_by_username(team_id, user.id, body.username)
    _label(request, f"ADD_TEAM_MEMBER team={team_id} user={member['user_id']}")
    return member


@router.delete("/teams/{team_id}/members/{target_user_id}", status_code=204, tags=["Teams"])
def remove_team_member(team_id: int, target_user_id: int, request: Request,
                       user: User = Depends(get_current_user),
                       svc: TeamService = Depends(get_team_service)):
    svc.remove_member(team_id, user.id, target_user_id)
    _label(request, f"REMOVE_TEAM_MEMBER team={team_id} user={target_user_id}")
    return Response(status_code=204)


@router.post("/teams/{team_id}/leave", status_code=204, tags=["Teams"])
def leave_team(team_id: int, request: Request,
               user: User = Depends(get_current_user),
               svc: TeamService = Depends(get_team_service)):
    svc.leave_team(team_id, user.id)
    _label(request, f"LEAVE_TEAM team={team_id}")
    return Response(status_code=204)


@router.get("/teams/{team_id}/history", response_model=TeamHistoryOut, tags=["Teams"])
def get_team_history(team_id: int, svc: TeamService = Depends(get_team_service)):
    return svc.get_team_history(team_id)


# ================= USERS =================
@router.patch("/users/me/profile", response_model=UserProfileOut, tags=["Social"])
def update_my_profile(body: ProfileUpdate,
                      user: User = Depends(get_current_user),
                      svc: SocialService = Depends(get_social_service)):
    return svc.update_my_profile(user.id, body.model_dump(exclude_unset=True))


@router.get("/users/{user_id}", response_model=UserProfileOut, tags=["Social"])
def get_user_profile(user_id: int, svc: SocialService = Depends(get_social_service)):
    return svc.get_profile(user_id)


@router.post("/users/{user_id}/follow", response_model=FollowOut, status_code=201, tags=["Social"])
def follow_user(user_id: int,
                user: User = Depends(get_current_user),
                svc: SocialService = Depends(get_social_service)):
    return svc.follow(user.id, user_id)


@router.delete("/users/{user_id}/follow", status_code=204, tags=["Social"])
def unfollow_user(user_id: int,
                  user: User = Depends(get_current_user),
                  svc: SocialService = Depends(get_social_service)):
    svc.unfollow(user.id, user_id)
    return Response(status_code=204)


@router.get("/users/{user_id}/followers", response_model=list[FollowUserOut], tags=["Social"])
def list_followers(user_id: int,
                   limit: int = Query(20, ge=1, le=100),
                   offset: int = Query(0, ge=0),
                   svc: SocialService = Depends(get_social_service)):
    return svc.list_followers(user_id, limit=limit, offset=offset)


@router.get("/users/{user_id}/following", response_model=list[FollowUserOut], tags=["Social"])
def list_following(user_id: int,
                   limit: int = Query(20, ge=1, le=100),
                   offset: int = Query(0, ge=0),
                   svc: SocialService = Depends(get_social_service)):
    return svc.list_following(user_id, limit=limit, offset=offset)


@router.get("/users/{user_id}/history", response_model=UserHistoryOut, tags=["Users"])
def get_user_history(user_id: int, svc: TournamentService = Depends(get_tournament_service)):
    return svc.get_user_history(user_id)


# ================= SOCIAL FEED =================
@router.get("/posts", response_model=list[PostOut], tags=["Social"])
def list_posts(game_id: int | None = Query(default=None, gt=0),
               author_id: int | None = Query(default=None, gt=0),
               limit: int = Query(20, ge=1, le=100),
               offset: int = Query(0, ge=0),
               viewer: User | None = Depends(get_optional_current_user),
               svc: SocialService = Depends(get_social_service)):
    return svc.list_posts(
        game_id=game_id,
        author_id=author_id,
        limit=limit,
        offset=offset,
        viewer_id=viewer.id if viewer else None,
    )


@router.post("/posts", response_model=PostOut, status_code=201, tags=["Social"])
def create_post(body: PostCreate, request: Request,
                user: User = Depends(get_current_user),
                svc: SocialService = Depends(get_social_service)):
    post = svc.create_post(user.id, body.content, game_id=body.game_id, image_url=body.image_url)
    _label(request, f"CREATE_POST post={post['id']}")
    return post


@router.get("/posts/{post_id}", response_model=PostDetailOut, tags=["Social"])
def get_post_detail(post_id: int,
                    viewer: User | None = Depends(get_optional_current_user),
                    svc: SocialService = Depends(get_social_service)):
    return svc.get_post_detail(post_id, viewer_id=viewer.id if viewer else None)


@router.delete("/posts/{post_id}", status_code=204, tags=["Social"])
def delete_post(post_id: int,
                user: User = Depends(get_current_user),
                svc: SocialService = Depends(get_social_service)):
    svc.delete_post(post_id, user.id)
    return Response(status_code=204)


@router.post("/posts/{post_id}/comments", response_model=CommentOut, status_code=201, tags=["Social"])
def add_comment(post_id: int, body: CommentCreate,
                user: User = Depends(get_current_user),
                svc: SocialService = Depends(get_social_service)):
    return svc.add_comment(post_id, user.id, body.content)


@router.delete("/posts/{post_id}/comments/{comment_id}", status_code=204, tags=["Social"])
def delete_comment(post_id: int, comment_id: int,
                   user: User = Depends(get_current_user),
                   svc: SocialService = Depends(get_social_service)):
    svc.delete_comment(post_id, comment_id, user.id)
    return Response(status_code=204)


@router.post("/posts/{post_id}/like", response_model=LikeOut, status_code=201, tags=["Social"])
def like_post(post_id: int,
              user: User = Depends(get_current_user),
              svc: SocialService = Depends(get_social_service)):
    return svc.like_post(post_id, user.id)


@router.delete("/posts/{post_id}/like", status_code=204, tags=["Social"])
def unlike_post(post_id: int,
                user: User = Depends(get_current_user),
                svc: SocialService = Depends(get_social_service)):
    svc.unlike_post(post_id, user.id)
    return Response(status_code=204)