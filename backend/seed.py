"""Skrip seed data idempotent untuk BattleHub (aman dijalankan berulang kali)."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from business_logic.formats import get_format
from business_logic.scoring import get_scoring
from business_logic.scoring.base import ScoreEntry
from database import SessionLocal
from models import (
    ChatMessage,
    ChatRoom,
    Follow,
    Game,
    Match,
    MatchResult,
    Post,
    PostComment,
    PostLike,
    Registration,
    Team,
    TeamMember,
    Tournament,
    User,
    UserProfile,
)
from security import hash_password

DEMO_PASSWORD = "BattleHub123!"


def _get_or_create_game(db: Session, spec: dict) -> Game:
    game = db.scalars(select(Game).where(func.lower(Game.name) == spec["name"].lower())).first()
    if game is not None:
        return game
    game = Game(**spec)
    db.add(game)
    db.flush()
    return game


def _get_or_create_user(
    db: Session, username: str, email: str, role: str, pw_hash: str
) -> User:
    user = db.scalars(select(User).where(User.email == email)).first()
    if user is not None:
        return user
    user = User(username=username, email=email, password_hash=pw_hash, role=role)
    db.add(user)
    db.flush()
    return user


def _ensure_profile(
    db: Session,
    user: User,
    display_name: str,
    bio: str,
    avatar_url: str,
    favorite_game: Game | None,
) -> UserProfile:
    prof = db.get(UserProfile, user.id)
    if prof is not None:
        return prof
    prof = UserProfile(
        user_id=user.id,
        display_name=display_name,
        bio=bio,
        avatar_url=avatar_url,
        favorite_game_id=favorite_game.id if favorite_game else None,
    )
    db.add(prof)
    db.flush()
    return prof


def _ensure_follow(db: Session, follower: User, following: User) -> None:
    exists = db.scalars(
        select(Follow).where(
            Follow.follower_id == follower.id,
            Follow.following_id == following.id,
        )
    ).first()
    if exists is None:
        db.add(Follow(follower_id=follower.id, following_id=following.id))
        db.flush()


def _get_or_create_team(
    db: Session, name: str, tag: str, game: Game, leader: User, members: list[User], desc: str
) -> Team:
    team = db.scalars(
        select(Team).where(Team.game_id == game.id, func.lower(Team.name) == name.lower())
    ).first()
    if team is None:
        team = Team(
            name=name,
            tag=tag,
            game_id=game.id,
            leader_id=leader.id,
            description=desc,
        )
        db.add(team)
        db.flush()

    for m in members:
        existing = db.scalars(
            select(TeamMember).where(TeamMember.team_id == team.id, TeamMember.user_id == m.id)
        ).first()
        if existing is None:
            role = "leader" if m.id == leader.id else "member"
            db.add(TeamMember(team_id=team.id, user_id=m.id, role=role))
            db.flush()
    return team


def _get_or_create_tournament(db: Session, **kwargs) -> Tournament:
    existing = db.scalars(
        select(Tournament).where(func.lower(Tournament.name) == kwargs["name"].lower())
    ).first()
    if existing is not None:
        return existing
    t = Tournament(**kwargs)
    db.add(t)
    db.flush()
    return t


def _ensure_registration(
    db: Session,
    tournament: Tournament,
    user: User | None = None,
    team: Team | None = None,
    checked_in: bool = False,
    in_game_id: str | None = None,
) -> Registration:
    if team is not None:
        existing = db.scalars(
            select(Registration).where(
                Registration.tournament_id == tournament.id,
                Registration.team_id == team.id,
            )
        ).first()
    else:
        existing = db.scalars(
            select(Registration).where(
                Registration.tournament_id == tournament.id,
                Registration.user_id == user.id,
            )
        ).first()
    if existing is not None:
        return existing
    reg = Registration(
        tournament_id=tournament.id,
        user_id=user.id if user is not None else None,
        team_id=team.id if team is not None else None,
        checked_in=checked_in,
        in_game_id=in_game_id,
    )
    db.add(reg)
    db.flush()
    return reg


def _ensure_post(
    db: Session, author: User, content: str, game: Game | None = None, image_url: str | None = None
) -> Post:
    existing = db.scalars(
        select(Post).where(Post.author_id == author.id, Post.content == content)
    ).first()
    if existing is not None:
        return existing
    post = Post(
        author_id=author.id,
        game_id=game.id if game else None,
        content=content,
        image_url=image_url,
    )
    db.add(post)
    db.flush()
    return post


def _ensure_comment(db: Session, post: Post, author: User, content: str) -> None:
    existing = db.scalars(
        select(PostComment).where(
            PostComment.post_id == post.id,
            PostComment.author_id == author.id,
            PostComment.content == content,
        )
    ).first()
    if existing is None:
        db.add(PostComment(post_id=post.id, author_id=author.id, content=content))
        db.flush()


def _ensure_like(db: Session, post: Post, user: User) -> None:
    existing = db.scalars(
        select(PostLike).where(PostLike.post_id == post.id, PostLike.user_id == user.id)
    ).first()
    if existing is None:
        db.add(PostLike(post_id=post.id, user_id=user.id))
        db.flush()


def seed_database(db: Session) -> dict[str, int]:
    """Isi data demo BattleHub secara idempotent (aman dipanggil berkali-kali)."""
    pw_hash = hash_password(DEMO_PASSWORD)

    # 1. Games (5 game lintas tipe & scoring)
    mlbb = _get_or_create_game(
        db,
        {
            "name": "Mobile Legends: Bang Bang",
            "max_roster": 10,
            "participant_type": "team",
            "team_size": 5,
            "scoring_type": "round_score",
            "default_best_of": 3,
        },
    )
    valorant = _get_or_create_game(
        db,
        {
            "name": "Valorant",
            "max_roster": 7,
            "participant_type": "team",
            "team_size": 5,
            "scoring_type": "round_score",
            "default_best_of": 3,
        },
    )
    pubg = _get_or_create_game(
        db,
        {
            "name": "PUBG Mobile",
            "participant_type": "individual",
            "team_size": 1,
            "scoring_type": "battle_royale_points",
            "default_best_of": 1,
            "points_config": {"placement": [15, 12, 10, 8, 6, 4, 2, 1], "per_kill": 1},
        },
    )
    tekken = _get_or_create_game(
        db,
        {
            "name": "Tekken 8",
            "participant_type": "individual",
            "team_size": 1,
            "scoring_type": "win_loss",
            "default_best_of": 1,
        },
    )
    eafc = _get_or_create_game(
        db,
        {
            "name": "EA Sports FC 26",
            "participant_type": "individual",
            "team_size": 1,
            "scoring_type": "win_loss",
            "default_best_of": 1,
        },
    )

    # Katalog tambahan game esports populer lintas platform. Seed tetap idempotent.
    additional_games = [
        ("Dota 2", "team", 5, "round_score", 3),
        ("League of Legends", "team", 5, "round_score", 3),
        ("Counter-Strike 2", "team", 5, "round_score", 3),
        ("Overwatch 2", "team", 5, "round_score", 3),
        ("Rainbow Six Siege", "team", 5, "round_score", 3),
        ("Apex Legends", "team", 3, "battle_royale_points", 1),
        ("Fortnite", "individual", 1, "battle_royale_points", 1),
        ("Free Fire", "team", 4, "battle_royale_points", 1),
        ("Call of Duty: Warzone", "individual", 1, "battle_royale_points", 1),
        ("Call of Duty: Mobile", "team", 5, "round_score", 3),
        ("Honor of Kings", "team", 5, "round_score", 3),
        ("Pokémon Unite", "team", 5, "round_score", 3),
        ("Rocket League", "team", 3, "round_score", 3),
        ("Street Fighter 6", "individual", 1, "win_loss", 3),
        ("Mortal Kombat 1", "individual", 1, "win_loss", 3),
        ("Super Smash Bros. Ultimate", "individual", 1, "win_loss", 3),
        ("Brawlhalla", "individual", 1, "win_loss", 3),
        ("Clash Royale", "individual", 1, "win_loss", 3),
        ("eFootball", "individual", 1, "win_loss", 3),
        ("NBA 2K", "individual", 1, "win_loss", 3),
        ("Chess.com", "individual", 1, "win_loss", 1),
    ]
    for game_name, participant_type, team_size, scoring_type, best_of in additional_games:
        _get_or_create_game(
            db,
            {
                "name": game_name,
                "participant_type": participant_type,
                "team_size": team_size,
                "scoring_type": scoring_type,
                "default_best_of": best_of,
            },
        )

    # 2. Akun Demo (admin + 11 user; user11 dipakai sebagai penyelenggara turnamen demo)
    admin = _get_or_create_user(db, "admin", "admin@battlehub.id", "admin", pw_hash)
    org = _get_or_create_user(db, "user11", "user11@battlehub.id", "user", pw_hash)
    players = [
        _get_or_create_user(db, f"user{i}", f"user{i}@battlehub.id", "user", pw_hash)
        for i in range(1, 11)
    ]

    # 3. Profil & Follow
    _ensure_profile(
        db,
        org,
        "BattleHub Official",
        "Penyelenggara turnamen esports kampus dan komunitas.",
        "https://api.dicebear.com/9.x/identicon/svg?seed=user11",
        mlbb,
    )
    fav_cycle = [mlbb, valorant, tekken, pubg, eafc, mlbb]
    for idx, p in enumerate(players[:6]):
        _ensure_profile(
            db,
            p,
            f"User {idx + 1}",
            f"Pemain kompetitif #{idx + 1} di ekosistem BattleHub.",
            f"https://api.dicebear.com/9.x/identicon/svg?seed={p.username}",
            fav_cycle[idx],
        )
    _ensure_follow(db, players[0], players[1])
    _ensure_follow(db, players[1], players[0])
    _ensure_follow(db, players[2], players[0])
    _ensure_follow(db, players[3], players[1])

    # 4. Tim / Squad
    grd = _get_or_create_team(
        db,
        "Garuda Esports",
        "GRD",
        mlbb,
        players[0],
        players[:5],
        "Squad MLBB utama dengan fokus rotasi objektif cepat.",
    )
    nsf = _get_or_create_team(
        db,
        "Nusantara Five",
        "NSF",
        mlbb,
        players[5],
        players[5:10],
        "Tim MLBB komunitas dengan strategi teamfight late-game.",
    )
    _get_or_create_team(
        db,
        "Valkyrie Tactical",
        "VLK",
        valorant,
        players[0],
        players[:5],
        "Roster Valorant kampus disiplin eksekusi site.",
    )
    _get_or_create_team(
        db,
        "Shadow Strikers",
        "SHD",
        valorant,
        players[5],
        players[5:10],
        "Tim FPS kompetitif siap scrim tiap malam.",
    )

    # 5a. Turnamen Single Elimination (Team — MLBB, ongoing)
    t_se = _get_or_create_tournament(
        db,
        name="BattleHub MLBB Campus Cup",
        description="Turnamen Single Elimination Bo3 antar squad kampus.",
        rules="Format Bo3, sistem draft pick turnamen resmi, bukti screenshot wajib.",
        game_id=mlbb.id,
        organizer_id=org.id,
        format="single_elimination",
        status="ongoing",
        max_participants=8,
    )
    _ensure_registration(db, t_se, team=grd, checked_in=True, in_game_id="GRD#2026")
    _ensure_registration(db, t_se, team=nsf, checked_in=True, in_game_id="NSF#2026")
    se_match = db.scalars(select(Match).where(Match.tournament_id == t_se.id)).first()
    if se_match is None:
        se_match = Match(
            tournament_id=t_se.id,
            round_number=1,
            match_number=1,
            team1_id=grd.id,
            team2_id=nsf.id,
            winner_team_id=grd.id,
            status="verified",
        )
        db.add(se_match)
        db.flush()
        db.add(
            MatchResult(
                match_id=se_match.id,
                reported_by=players[0].id,
                score_p1=2,
                score_p2=1,
                evidence_url="https://example.com/evidence/mlbb-final.png",
                verified=True,
                verified_by=org.id,
            )
        )
        db.flush()

    # 5b. Turnamen Round Robin (Individual — Tekken 8, ongoing, dengan contoh SERI)
    t_rr = _get_or_create_tournament(
        db,
        name="Tekken 8 Round Robin League",
        description="Liga Round Robin mingguan: Menang=3, Seri=1, Kalah=0.",
        rules="Format FT2 / seri diperbolehkan di fase liga.",
        game_id=tekken.id,
        organizer_id=org.id,
        format="round_robin",
        status="ongoing",
        max_participants=8,
    )
    rr_players = players[:4]
    for idx, p in enumerate(rr_players):
        _ensure_registration(db, t_rr, user=p, checked_in=True, in_game_id=f"TK8#{100 + idx}")
    if not db.scalars(select(Match).where(Match.tournament_id == t_rr.id)).all():
        plans = get_format("round_robin").generate_matches([p.id for p in rr_players])
        rr_matches: list[Match] = []
        for plan in plans:
            m = Match(
                tournament_id=t_rr.id,
                round_number=plan.round_number,
                match_number=plan.match_number,
                player1_id=plan.player1_id,
                player2_id=plan.player2_id,
                status="pending",
            )
            db.add(m)
            db.flush()
            rr_matches.append(m)
        # Match 1: verified DRAW (1-1)
        m_draw = rr_matches[0]
        m_draw.status = "verified"
        m_draw.winner_id = None
        db.add(
            MatchResult(
                match_id=m_draw.id,
                reported_by=m_draw.player1_id,
                score_p1=1,
                score_p2=1,
                evidence_url="https://example.com/evidence/tekken-draw.png",
                verified=True,
                verified_by=org.id,
            )
        )
        # Match 2: verified WIN (2-0)
        m_win = rr_matches[1]
        m_win.status = "verified"
        m_win.winner_id = m_win.player1_id
        db.add(
            MatchResult(
                match_id=m_win.id,
                reported_by=m_win.player1_id,
                score_p1=2,
                score_p2=0,
                evidence_url="https://example.com/evidence/tekken-win.png",
                verified=True,
                verified_by=org.id,
            )
        )
        db.flush()

    # 5c. Turnamen Battle Royale Points (Individual — PUBG Mobile, ongoing)
    t_br = _get_or_create_tournament(
        db,
        name="PUBG Mobile Solo Showdown",
        description="3 ronde Battle Royale dengan akumulasi poin placement + kill.",
        rules="Dilarang menggunakan emulator atau teaming.",
        game_id=pubg.id,
        organizer_id=org.id,
        format="battle_royale_points",
        status="ongoing",
        max_participants=16,
    )
    br_players = players[4:8]
    for idx, p in enumerate(br_players):
        _ensure_registration(db, t_br, user=p, checked_in=True, in_game_id=f"PUBG#{200 + idx}")
    if not db.scalars(select(Match).where(Match.tournament_id == t_br.id)).all():
        br_plans = get_format("battle_royale_points").generate_matches([p.id for p in br_players])
        br_matches = []
        for plan in br_plans:
            m = Match(
                tournament_id=t_br.id,
                round_number=plan.round_number,
                match_number=plan.match_number,
                status="pending",
            )
            db.add(m)
            db.flush()
            br_matches.append(m)
        raw_entries = [
            {"participant_id": br_players[0].id, "placement": 1, "kills": 5},
            {"participant_id": br_players[1].id, "placement": 2, "kills": 3},
            {"participant_id": br_players[2].id, "placement": 3, "kills": 4},
            {"participant_id": br_players[3].id, "placement": 4, "kills": 1},
        ]
        strategy = get_scoring("battle_royale_points", pubg)
        pts = strategy.compute_points(
            [
                ScoreEntry(e["participant_id"], placement=e["placement"], kills=e["kills"])
                for e in raw_entries
            ]
        )
        standings = sorted(
            (
                {**e, "points": pts[e["participant_id"]]}
                for e in raw_entries
            ),
            key=lambda row: -row["points"],
        )
        br_matches[0].status = "verified"
        db.add(
            MatchResult(
                match_id=br_matches[0].id,
                reported_by=org.id,
                details={"entries": standings},
                verified=True,
                verified_by=org.id,
            )
        )
        db.flush()

    # 5d. Turnamen OPEN (Individual — EA FC 26, siap untuk demo registrasi live)
    t_open = _get_or_create_tournament(
        db,
        name="EA FC 26 Weekend Open",
        description="Pendaftaran terbuka untuk turnamen akhir pekan EA FC 26.",
        rules="Waktu babak 6 menit, leg tunggal.",
        game_id=eafc.id,
        organizer_id=org.id,
        format="single_elimination",
        status="open",
        max_participants=16,
    )
    _ensure_registration(db, t_open, user=players[0], in_game_id="FC26#001")
    _ensure_registration(db, t_open, user=players[1], in_game_id="FC26#002")

    # 6. Chat Rooms & Pesan Pembuka
    team_room = db.scalars(select(ChatRoom).where(ChatRoom.team_id == grd.id)).first()
    if team_room is None:
        team_room = ChatRoom(room_type="team", team_id=grd.id)
        db.add(team_room)
        db.flush()
    if not db.scalars(select(ChatMessage).where(ChatMessage.room_id == team_room.id)).first():
        db.add(
            ChatMessage(
                room_id=team_room.id,
                sender_id=players[0].id,
                content="Latihan draft pick dimulai jam 20.00 WIB ya tim!",
            )
        )
        db.flush()

    tourn_room = db.scalars(select(ChatRoom).where(ChatRoom.tournament_id == t_se.id)).first()
    if tourn_room is None:
        tourn_room = ChatRoom(room_type="tournament", tournament_id=t_se.id)
        db.add(tourn_room)
        db.flush()
    if not db.scalars(select(ChatMessage).where(ChatMessage.room_id == tourn_room.id)).first():
        db.add(
            ChatMessage(
                room_id=tourn_room.id,
                sender_id=org.id,
                content="Selamat datang di lobby BattleHub MLBB Campus Cup! Mohon upload bukti hasil.",
            )
        )
        db.flush()

    # 7. Social Feed Posts, Comments & Likes
    post1 = _ensure_post(
        db,
        players[0],
        "GGWP Garuda Esports berhasil menang 2-1 di laga pembuka MLBB Campus Cup!",
        game=mlbb,
        image_url="https://example.com/feed/mlbb-win.png",
    )
    post2 = _ensure_post(
        db,
        players[1],
        "Pertandingan Tekken 8 Round Robin berakhir seri 1-1 yang sangat ketat!",
        game=tekken,
    )
    post3 = _ensure_post(
        db,
        players[4],
        "Chicken Dinner ronde 1 di PUBG Mobile Solo Showdown dengan 5 kill!",
        game=pubg,
    )
    _ensure_post(
        db,
        org,
        "EA FC 26 Weekend Open masih membuka slot pendaftaran. Segera daftarkan dirimu!",
        game=eafc,
    )
    _ensure_comment(db, post1, players[5], "Rematch minggu depan bakal lebih seru!")
    _ensure_comment(db, post2, players[0], "Mantap, pertarungan yang sangat imbang!")
    _ensure_comment(db, post3, players[6], "Rotasi zona akhirnya rapi banget!")
    _ensure_like(db, post1, players[1])
    _ensure_like(db, post1, players[5])
    _ensure_like(db, post2, players[2])
    _ensure_like(db, post3, admin)

    db.commit()

    return {
        "users": db.scalar(select(func.count()).select_from(User)) or 0,
        "games": db.scalar(select(func.count()).select_from(Game)) or 0,
        "teams": db.scalar(select(func.count()).select_from(Team)) or 0,
        "tournaments": db.scalar(select(func.count()).select_from(Tournament)) or 0,
        "matches": db.scalar(select(func.count()).select_from(Match)) or 0,
        "posts": db.scalar(select(func.count()).select_from(Post)) or 0,
    }


def main() -> None:
    db = SessionLocal()
    try:
        summary = seed_database(db)
        print(f"Seed selesai (idempotent): {summary}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
