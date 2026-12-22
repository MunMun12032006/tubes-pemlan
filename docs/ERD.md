# Entity Relationship Diagram (ERD) — BattleHub

**Versi:** 2.0 (Final — Synchronized with Codebase & Alembic Head `e5c9a7b1f636`)  
**Tanggal:** 22 Desember 2026  
**Acuan Utama:** [PRD.md](PRD.md) (v2.0 Final) | [API-Documentation.md](API-Documentation.md) (v2.0 Final)  
**Database Target:** PostgreSQL (`postgresql+psycopg2://...`)  
**Kompatibilitas Uji:** SQLite in-memory (`pytest` melalui `backend/conftest.py`)

Dokumen ini merefleksikan **100% skema relasional aktual** pada `backend/models/entities.py` (**21 tabel**) dan **9 migrasi Alembic** (*single head* `e5c9a7b1f636`).

---

## 1. Ringkasan Kelompok Tabel (21 Tabel)

| Kelompok | Jumlah | Daftar Tabel |
| :--- | :---: | :--- |
| **Baseline (Fase 1)** | 8 | `users`, `games`, `tournaments`, `registrations`, `matches`, `match_results`, `chat_messages`, `audit_logs` |
| **Tim / Squad (Fase 4 + B2)** | 2 | `teams`, `team_members` |
| **Notifikasi & Chat Multi-Room (Fase 6)** | 2 | `notifications`, `chat_rooms` |
| **Social Gaming (Fase 8)** | 5 | `user_profiles`, `follows`, `posts`, `post_comments`, `post_likes` |
| **Operasional Esports (Fase E)** | 4 | `user_game_accounts`, `tournament_staff`, `tournament_announcements`, `content_reports` |
| **Total** | **21** | Seluruh tabel menggunakan penamaan `snake_case` huruf kecil dan `TIMESTAMPTZ`. |

---

## 2. Diagram ERD Lengkap (Mermaid — 21 Tabel)

```mermaid
erDiagram
    users ||--o| user_profiles : "has profile"
    users ||--o{ user_game_accounts : "owns IGN"
    users ||--o{ follows : "follows (follower_id)"
    users ||--o{ follows : "followed by (following_id)"
    users ||--o{ posts : "authors"
    users ||--o{ post_comments : "authors"
    users ||--o{ post_likes : "likes"
    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "triggers"
    users ||--o{ tournaments : "organizes"
    users ||--o{ tournament_staff : "staffs"
    users ||--o{ tournament_announcements : "announces"
    users ||--o{ content_reports : "reports / resolves"
    users ||--o{ teams : "leads"
    users ||--o{ team_members : "joins"
    users ||--o{ registrations : "registers (individual)"
    users ||--o{ matches : "player1 / player2 / winner"
    users ||--o{ match_results : "reports / verifies"
    users ||--o{ chat_messages : "sends"

    games ||--o{ tournaments : "configures"
    games ||--o{ teams : "for game"
    games ||--o{ posts : "tags"
    games ||--o{ user_profiles : "favorite_game_id"
    games ||--o{ user_game_accounts : "game IGN"

    teams ||--o{ team_members : "contains"
    teams ||--o{ registrations : "registers (team)"
    teams ||--o{ matches : "team1 / team2 / winner_team"
    teams ||--o| chat_rooms : "team room"

    tournaments ||--o{ registrations : "has"
    tournaments ||--o{ matches : "schedules"
    tournaments ||--o{ tournament_staff : "assigns"
    tournaments ||--o{ tournament_announcements : "pins"
    tournaments ||--o| chat_rooms : "tournament room"

    matches ||--o{ match_results : "records"
    matches ||--o| matches : "next_match_id"
    matches ||--o| chat_rooms : "match room"

    chat_rooms ||--o{ chat_messages : "contains"

    posts ||--o{ post_comments : "has"
    posts ||--o{ post_likes : "receives"

    users {
        int id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        varchar role
        boolean is_active
        timestamptz created_at
    }

    user_profiles {
        int user_id PK,FK
        varchar display_name
        varchar bio
        varchar avatar_url
        int favorite_game_id FK
    }

    user_game_accounts {
        int id PK
        int user_id FK
        int game_id FK
        varchar in_game_id
        varchar server_id
        timestamptz created_at
        timestamptz updated_at
    }

    follows {
        int follower_id PK,FK
        int following_id PK,FK
        timestamptz created_at
    }

    games {
        int id PK
        varchar name UK
        varchar participant_type
        int team_size
        varchar scoring_type
        int default_best_of
        json points_config
    }

    teams {
        int id PK
        varchar name
        varchar tag
        int game_id FK
        int leader_id FK
        varchar description
        varchar invite_code UK
        timestamptz created_at
    }

    team_members {
        int team_id PK,FK
        int user_id PK,FK
        varchar role
        timestamptz joined_at
    }

    tournaments {
        int id PK
        varchar name
        text description
        text rules
        int game_id FK
        int organizer_id FK
        varchar format
        varchar status
        int max_participants
        int total_rounds
        timestamptz start_at
        timestamptz registration_close_at
        boolean has_third_place_match
        boolean is_private
        varchar join_code
        boolean require_approval
        boolean allow_waitlist
        json registration_fields
        timestamptz created_at
    }

    tournament_staff {
        int tournament_id PK,FK
        int user_id PK,FK
        varchar staff_role
        timestamptz created_at
    }

    tournament_announcements {
        int id PK
        int tournament_id FK
        int author_id FK
        varchar title
        text content
        boolean is_pinned
        timestamptz created_at
    }

    registrations {
        int id PK
        int tournament_id FK
        int user_id FK
        int team_id FK
        varchar token UK
        boolean checked_in
        boolean is_active
        varchar approval_status
        varchar in_game_id
        json custom_answers
        json roster_snapshot
        timestamptz created_at
    }

    matches {
        int id PK
        int tournament_id FK
        int round_number
        int match_number
        int player1_id FK
        int player2_id FK
        int winner_id FK
        int team1_id FK
        int team2_id FK
        int winner_team_id FK
        int next_match_id FK
        varchar status
        timestamptz scheduled_at
        json lobby_info
        boolean p1_ready
        boolean p2_ready
        boolean is_third_place
    }

    match_results {
        int id PK
        int match_id FK
        int reported_by FK
        int score_p1
        int score_p2
        json details
        varchar evidence_url
        boolean verified
        int verified_by FK
        timestamptz created_at
    }

    chat_rooms {
        int id PK
        varchar room_type
        int match_id FK,UK
        int tournament_id FK,UK
        int team_id FK,UK
        timestamptz created_at
    }

    chat_messages {
        int id PK
        int room_id FK
        int sender_id FK
        varchar content
        timestamptz created_at
    }

    notifications {
        int id PK
        int user_id FK
        varchar title
        text message
        varchar type
        boolean is_read
        timestamptz created_at
    }

    posts {
        int id PK
        int author_id FK
        int game_id FK
        varchar content
        varchar image_url
        timestamptz created_at
    }

    post_comments {
        int id PK
        int post_id FK
        int author_id FK
        varchar content
        timestamptz created_at
    }

    post_likes {
        int post_id PK,FK
        int user_id PK,FK
        timestamptz created_at
    }

    audit_logs {
        int id PK
        varchar ip_address
        varchar endpoint
        int status_code
        varchar action
        int user_id FK
        json details
        timestamptz created_at
    }

    content_reports {
        int id PK
        int reporter_id FK
        varchar target_type
        int target_id
        varchar reason
        varchar status
        int resolved_by FK
        varchar resolution_note
        timestamptz created_at
    }
```

---

## 3. Kamus Tabel & Kolom Lengkap (21 Tabel)

### 3.1 `users`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `username` | `VARCHAR(50)` | NO | — | `UNIQUE` |
| `email` | `VARCHAR(120)` | NO | — | `UNIQUE` |
| `password_hash` | `VARCHAR(255)` | NO | — | bcrypt hash |
| `role` | `VARCHAR(20)` | NO | `'player'` | `player`/`organizer`/`admin` |
| `is_active` | `BOOLEAN` | NO | `true` | Status akun (suspend/aktif oleh Admin) |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | Waktu pembuatan |

### 3.2 `user_profiles`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `user_id` | `INTEGER` | NO | — | `PK`, `FK → users.id (CASCADE)` |
| `display_name` | `VARCHAR(60)` | YES | `NULL` | Nama tampilan |
| `bio` | `VARCHAR(300)` | YES | `NULL` | Bio gamer |
| `avatar_url` | `VARCHAR(255)` | YES | `NULL` | URL aman `http(s)` |
| `favorite_game_id` | `INTEGER` | YES | `NULL` | `FK → games.id (SET NULL)` |

### 3.3 `user_game_accounts` *(Fase E1)*
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `user_id` | `INTEGER` | NO | — | `FK → users.id (CASCADE)` |
| `game_id` | `INTEGER` | NO | — | `FK → games.id (CASCADE)` |
| `in_game_id` | `VARCHAR(60)` | NO | — | IGN pemain per game |
| `server_id` | `VARCHAR(30)` | YES | `NULL` | Server/region opsional |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu diperbarui |
| *Unique* | — | — | — | `uq_user_game_accounts_user_game (user_id, game_id)` |

### 3.4 `follows`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `follower_id` | `INTEGER` | NO | — | `PK`, `FK → users.id (CASCADE)` |
| `following_id` | `INTEGER` | NO | — | `PK`, `FK → users.id (CASCADE)` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu follow |
| *Check* | — | — | — | `ck_follows_no_self_follow (follower_id <> following_id)` |

### 3.5 `games`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `name` | `VARCHAR(80)` | NO | — | `UNIQUE` |
| `participant_type` | `VARCHAR(20)` | NO | — | `individual`/`team` |
| `team_size` | `INTEGER` | NO | `1` | Ukuran inti tim |
| `scoring_type` | `VARCHAR(30)` | NO | — | `win_loss`/`round_score`/`battle_royale_points` |
| `default_best_of` | `INTEGER` | NO | `1` | Default Best-of |
| `points_config` | `JSON` | YES | `NULL` | Konfigurasi poin BR |

### 3.6 `teams`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `name` | `VARCHAR(80)` | NO | — | `uq_teams_game_name (game_id, name)` |
| `tag` | `VARCHAR(10)` | NO | — | Tag tim |
| `game_id` | `INTEGER` | NO | — | `FK → games.id` |
| `leader_id` | `INTEGER` | NO | — | `FK → users.id` |
| `description` | `VARCHAR(500)` | YES | `NULL` | Deskripsi tim |
| `invite_code` | `VARCHAR(16)` | NO | auto 8-char | `uq_teams_invite_code` (`UNIQUE`) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu dibuat |

### 3.7 `team_members`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `team_id` | `INTEGER` | NO | — | `PK`, `FK → teams.id (CASCADE)` |
| `user_id` | `INTEGER` | NO | — | `PK`, `FK → users.id (CASCADE)` |
| `role` | `VARCHAR(20)` | NO | `'member'` | `ck_team_members_role (IN ('leader', 'member'))` |
| `joined_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu gabung |

### 3.8 `tournaments`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `name` | `VARCHAR(120)` | NO | — | Judul turnamen |
| `description` | `TEXT` | YES | `NULL` | Deskripsi |
| `rules` | `TEXT` | YES | `NULL` | Aturan pertandingan |
| `game_id` | `INTEGER` | NO | — | `FK → games.id` |
| `organizer_id` | `INTEGER` | NO | — | `FK → users.id` |
| `format` | `VARCHAR(40)` | NO | — | `single_elimination`/`round_robin`/`battle_royale_points` |
| `status` | `VARCHAR(20)` | NO | `'draft'` | `draft`/`open`/`check_in`/`ongoing`/`finished`/`cancelled` |
| `max_participants` | `INTEGER` | NO | `8` | 2–128 |
| `total_rounds` | `INTEGER` | NO | `3` | Ronde BR dinamis (1–12) |
| `start_at` | `TIMESTAMPTZ` | YES | `NULL` | Jadwal mulai |
| `registration_close_at` | `TIMESTAMPTZ` | YES | `NULL` | Batas tutup registrasi |
| `has_third_place_match` | `BOOLEAN` | NO | `false` | Perebutan juara 3 (SE ≥ 4) |
| `is_private` | `BOOLEAN` | NO | `false` | Mode turnamen privat |
| `join_code` | `VARCHAR(32)` | YES | `NULL` | Kode masuk privat (disembunyikan dari publik) |
| `require_approval` | `BOOLEAN` | NO | `false` | Wajib persetujuan panitia |
| `allow_waitlist` | `BOOLEAN` | NO | `false` | Aktifkan daftar tunggu saat penuh |
| `registration_fields` | `JSON` | YES | `NULL` | Skema custom registration fields (maks 10) |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | Waktu dibuat |

### 3.9 `tournament_staff` *(Fase E2)*
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `tournament_id` | `INTEGER` | NO | — | `PK`, `FK → tournaments.id (CASCADE)` |
| `user_id` | `INTEGER` | NO | — | `PK`, `FK → users.id (CASCADE)` |
| `staff_role` | `VARCHAR(20)` | NO | — | `ck_tournament_staff_role (IN ('co_organizer', 'referee'))` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu penunjukan |

### 3.10 `tournament_announcements` *(Fase E3)*
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `tournament_id` | `INTEGER` | NO | — | `FK → tournaments.id (CASCADE)` |
| `author_id` | `INTEGER` | NO | — | `FK → users.id (CASCADE)` |
| `title` | `VARCHAR(120)` | NO | — | Judul pengumuman |
| `content` | `TEXT` | NO | — | Isi pengumuman |
| `is_pinned` | `BOOLEAN` | NO | `true` | Status sematan |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu dibuat |

### 3.11 `registrations`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `tournament_id` | `INTEGER` | NO | — | `FK → tournaments.id` |
| `user_id` | `INTEGER` | YES | `NULL` | `FK → users.id`, `uq_registration (tournament_id, user_id)` |
| `team_id` | `INTEGER` | YES | `NULL` | `FK → teams.id`, `uq_registration_team (tournament_id, team_id)` |
| `token` | `VARCHAR(36)` | NO | UUIDv4 | `UNIQUE` (disembunyikan dari publik) |
| `checked_in` | `BOOLEAN` | NO | `false` | Status check-in |
| `is_active` | `BOOLEAN` | NO | `true` | Status keikutsertaan aktif pasca check-in |
| `approval_status` | `VARCHAR(20)` | NO | `'approved'` | `ck_registrations_approval_status` |
| `in_game_id` | `VARCHAR(50)` | YES | `NULL` | IGN peserta |
| `custom_answers` | `JSON` | YES | `NULL` | Jawaban custom fields (disembunyikan dari publik) |
| `roster_snapshot` | `JSON` | YES | `NULL` | Snapshot IGN anggota tim (anti-joki) |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | Waktu daftar |
| *Check* | — | — | — | `ck_registration_participant_xor` |

### 3.12 `matches`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `tournament_id` | `INTEGER` | NO | — | `FK → tournaments.id` |
| `round_number` | `INTEGER` | NO | — | Nomor ronde |
| `match_number` | `INTEGER` | NO | — | Nomor match |
| `player1_id` | `INTEGER` | YES | `NULL` | `FK → users.id` |
| `player2_id` | `INTEGER` | YES | `NULL` | `FK → users.id` |
| `winner_id` | `INTEGER` | YES | `NULL` | `FK → users.id` |
| `team1_id` | `INTEGER` | YES | `NULL` | `FK → teams.id` |
| `team2_id` | `INTEGER` | YES | `NULL` | `FK → teams.id` |
| `winner_team_id` | `INTEGER` | YES | `NULL` | `FK → teams.id` |
| `next_match_id` | `INTEGER` | YES | `NULL` | `FK → matches.id` |
| `status` | `VARCHAR(20)` | NO | `'pending'` | `pending`/`reported`/`disputed`/`verified` |
| `scheduled_at` | `TIMESTAMPTZ` | YES | `NULL` | Jadwal tanding |
| `lobby_info` | `JSON` | YES | `NULL` | `host`, `room_id`, `password`, `server` |
| `p1_ready` | `BOOLEAN` | NO | `false` | Ready-up pihak 1 |
| `p2_ready` | `BOOLEAN` | NO | `false` | Ready-up pihak 2 |
| `is_third_place` | `BOOLEAN` | NO | `false` | Penanda perebutan juara 3 |
| *Check* | — | — | — | `ck_matches_no_mixed_participants` |

### 3.13 `match_results`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `match_id` | `INTEGER` | NO | — | `FK → matches.id` |
| `reported_by` | `INTEGER` | NO | — | `FK → users.id` |
| `score_p1` | `INTEGER` | NO | `0` | Skor pihak 1 |
| `score_p2` | `INTEGER` | NO | `0` | Skor pihak 2 |
| `details` | `JSON` | YES | `NULL` | Entries BR / metadata `walkover` |
| `evidence_url` | `VARCHAR(255)` | YES | `NULL` | Bukti `http(s)` |
| `verified` | `BOOLEAN` | NO | `false` | Status verifikasi |
| `verified_by` | `INTEGER` | YES | `NULL` | `FK → users.id` |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | Waktu laporan |

### 3.14 `chat_rooms`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `room_type` | `VARCHAR(20)` | NO | — | `match`/`tournament`/`team` |
| `match_id` | `INTEGER` | YES | `NULL` | `FK → matches.id (CASCADE)`, `uq_chat_rooms_match_id` |
| `tournament_id` | `INTEGER` | YES | `NULL` | `FK → tournaments.id (CASCADE)`, `uq_chat_rooms_tournament_id` |
| `team_id` | `INTEGER` | YES | `NULL` | `FK → teams.id (CASCADE)`, `uq_chat_rooms_team_id` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu dibuat |
| *Check* | — | — | — | `ck_chat_rooms_single_target` |

### 3.15 `chat_messages`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `room_id` | `INTEGER` | NO | — | `FK → chat_rooms.id (CASCADE)` |
| `sender_id` | `INTEGER` | NO | — | `FK → users.id` |
| `content` | `VARCHAR(500)` | NO | — | Isi pesan (1–500 char) |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | Waktu kirim |

### 3.16 `notifications`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `user_id` | `INTEGER` | NO | — | `FK → users.id (CASCADE)` |
| `title` | `VARCHAR(120)` | NO | `'Notifikasi'` | Judul |
| `message` | `TEXT` | NO | — | Pesan |
| `type` | `VARCHAR(40)` | NO | `'general'` | Kategori |
| `is_read` | `BOOLEAN` | NO | `false` | Status terbaca |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu dibuat |

### 3.17 `posts`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `author_id` | `INTEGER` | NO | — | `FK → users.id (CASCADE)` |
| `game_id` | `INTEGER` | YES | `NULL` | `FK → games.id (SET NULL)` |
| `content` | `VARCHAR(1000)` | NO | — | Isi post |
| `image_url` | `VARCHAR(255)` | YES | `NULL` | URL gambar aman `http(s)` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu publikasi |

### 3.18 `post_comments`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `post_id` | `INTEGER` | NO | — | `FK → posts.id (CASCADE)` |
| `author_id` | `INTEGER` | NO | — | `FK → users.id (CASCADE)` |
| `content` | `VARCHAR(500)` | NO | — | Isi komentar |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu dibuat |

### 3.19 `post_likes`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `post_id` | `INTEGER` | NO | — | `PK`, `FK → posts.id (CASCADE)` |
| `user_id` | `INTEGER` | NO | — | `PK`, `FK → users.id (CASCADE)` |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu like |

### 3.20 `audit_logs`
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `ip_address` | `VARCHAR(45)` | NO | — | IPv4/IPv6 |
| `endpoint` | `VARCHAR(255)` | NO | — | Path `/api/*` |
| `status_code` | `INTEGER` | NO | — | Status HTTP |
| `action` | `VARCHAR(100)` | YES | `NULL` | Label aksi bisnis |
| `user_id` | `INTEGER` | YES | `NULL` | `FK → users.id` |
| `details` | `JSON` | YES | `NULL` | `old_value`, `new_value`, `reason`, `admin_override` |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | Waktu dicatat |

### 3.21 `content_reports` *(Fase E5)*
| Kolom | Tipe | Null | Default | Key / Constraint |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `INTEGER` | NO | auto | `PK` |
| `reporter_id` | `INTEGER` | NO | — | `FK → users.id (CASCADE)` |
| `target_type` | `VARCHAR(20)` | NO | — | `ck_content_reports_target_type (IN ('post', 'comment', 'user', 'match'))` |
| `target_id` | `INTEGER` | NO | — | ID target laporan |
| `reason` | `VARCHAR(300)` | NO | — | Alasan laporan |
| `status` | `VARCHAR(20)` | NO | `'open'` | `ck_content_reports_status (IN ('open', 'resolved', 'dismissed'))` |
| `resolved_by` | `INTEGER` | YES | `NULL` | `FK → users.id (SET NULL)` |
| `resolution_note` | `VARCHAR(300)` | YES | `NULL` | Catatan admin |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Waktu laporan |

---

## 4. Ringkasan Constraint Integritas (Kompatibel PostgreSQL & SQLite)

- `registrations`:
  - `uq_registration UNIQUE (tournament_id, user_id)`
  - `uq_registration_team UNIQUE (tournament_id, team_id)`
  - `ck_registration_participant_xor CHECK ((user_id IS NOT NULL AND team_id IS NULL) OR (user_id IS NULL AND team_id IS NOT NULL))`
  - `ck_registrations_approval_status CHECK (approval_status IN ('approved', 'pending', 'waitlisted', 'rejected'))`
- `matches`:
  - `ck_matches_no_mixed_participants CHECK (NOT ((player1_id IS NOT NULL OR player2_id IS NOT NULL OR winner_id IS NOT NULL) AND (team1_id IS NOT NULL OR team2_id IS NOT NULL OR winner_team_id IS NOT NULL)))`
- `chat_rooms`:
  - `uq_chat_rooms_match_id`, `uq_chat_rooms_tournament_id`, `uq_chat_rooms_team_id`
  - `ck_chat_rooms_single_target` (tepat satu FK terisi cocok dengan `room_type`)
- `teams`: `uq_teams_game_name (game_id, name)`, `uq_teams_invite_code (invite_code)`
- `team_members`: `ck_team_members_role (role IN ('leader', 'member'))`
- `follows`: `ck_follows_no_self_follow (follower_id <> following_id)`
- `user_game_accounts`: `uq_user_game_accounts_user_game (user_id, game_id)`
- `tournament_staff`: `ck_tournament_staff_role (staff_role IN ('co_organizer', 'referee'))`
- `content_reports`: `ck_content_reports_target_type`, `ck_content_reports_status`

---

## 5. Indeks Eksplisit Aktual (25 Indeks)

| Tabel | Nama Indeks | Kolom |
| :--- | :--- | :--- |
| `teams` | `idx_teams_game_id` | `(game_id)` |
| `teams` | `idx_teams_leader_id` | `(leader_id)` |
| `team_members` | `idx_team_members_user_id` | `(user_id)` |
| `tournaments` | `idx_tournaments_status_game` | `(status, game_id)` |
| `registrations` | `idx_registrations_user_id` | `(user_id)` |
| `registrations` | `idx_registrations_team_id` | `(team_id)` |
| `registrations` | `idx_registrations_tournament_approval` | `(tournament_id, approval_status)` |
| `matches` | `idx_matches_tournament_round` | `(tournament_id, round_number, match_number)` |
| `matches` | `idx_matches_team1_id` | `(team1_id)` |
| `matches` | `idx_matches_team2_id` | `(team2_id)` |
| `match_results` | `idx_match_results_match_id` | `(match_id, id)` |
| `chat_messages` | `idx_chat_messages_room_created` | `(room_id, created_at)` |
| `notifications` | `idx_notifications_user_unread_created` | `(user_id, is_read, created_at)` |
| `follows` | `idx_follows_following_id` | `(following_id)` |
| `posts` | `idx_posts_game_created` | `(game_id, created_at)` |
| `posts` | `idx_posts_created_at` | `(created_at)` |
| `posts` | `idx_posts_author_id` | `(author_id)` |
| `post_comments` | `idx_post_comments_post_created` | `(post_id, created_at)` |
| `post_likes` | `idx_post_likes_user_id` | `(user_id)` |
| `audit_logs` | `idx_audit_logs_user_id` | `(user_id)` |
| `audit_logs` | `idx_audit_logs_created_at` | `(created_at)` |
| `user_game_accounts` | `idx_user_game_accounts_user_id` | `(user_id)` |
| `tournament_staff` | `idx_tournament_staff_user_id` | `(user_id)` |
| `tournament_announcements` | `idx_tournament_announcements_tourn_pin_created` | `(tournament_id, is_pinned, created_at)` |
| `content_reports` | `idx_content_reports_status_created` | `(status, created_at)` |

---

## 6. Riwayat Migrasi Alembic (*Single Head*: `e5c9a7b1f636`)

| No | Status | Revision | `down_revision` | Cakupan Perubahan |
| :---: | :---: | :--- | :--- | :--- |
| 1 | ✅ | `5fb0e8a89e42` | `None` | Membuat 8 tabel awal (`games`, `users`, `audit_logs`, `tournaments`, `matches`, `registrations`, `chat_messages`, `match_results`). |
| 2 | ✅ | `70b14027a766` | `5fb0e8a89e42` | Menambah kolom `registrations.in_game_id`. |
| 3 | ✅ | `8c3e1b4f2a90` | `70b14027a766` | Membuat `teams`, `team_members`; menambah `team_id` & `ck_registration_participant_xor` di `registrations`; menambah `team1_id`/`team2_id`/`winner_team_id` di `matches`; indeks FK terkait. |
| 4 | ✅ | `9d4f2c6e1b81` | `8c3e1b4f2a90` | Menambah kolom `audit_logs.details` (`JSON`) + indeks `user_id`, `created_at`. |
| 5 | ✅ | `a1e5c3d7b292` | `9d4f2c6e1b81` | Membuat `notifications` & `chat_rooms` (`ck_chat_rooms_single_target`); migrasi data `chat_messages.match_id` → `room_id`. |
| 6 | ✅ | `b2f6d4e8c303` | `a1e5c3d7b292` | Membuat `user_profiles`, `follows` (`ck_follows_no_self_follow`), `posts`, `post_comments`, `post_likes` + indeks. |
| 7 | ✅ | `c3a7e5f9d414` | `b2f6d4e8c303` | **Fase A–B:** `users.is_active`, `tournaments.registration_close_at` & `total_rounds`, `registrations.is_active`, `teams.invite_code` (+ backfill unik & `uq_teams_invite_code`). |
| 8 | ✅ | `d4b8f6a0e525` | `c3a7e5f9d414` | **Fase C–D:** `ck_matches_no_mixed_participants`, `idx_tournaments_status_game`, `idx_match_results_match_id`. |
| 9 | ✅ | `e5c9a7b1f636` | `d4b8f6a0e525` | **Fase E:** kolom operasional di `tournaments`/`registrations`/`matches`, `ck_registrations_approval_status`, `idx_registrations_tournament_approval`, serta tabel `user_game_accounts`, `tournament_staff`, `tournament_announcements`, dan `content_reports`. |
