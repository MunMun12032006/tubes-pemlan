# Entity Relationship Diagram (ERD) — BattleHub

**Versi:** 1.0 (Draf Kontrak Skema — Fase 3)  
**Tanggal:** 20 Desember 2026  
**Acuan Utama:** [PRD.md](PRD.md) (v1.3, Bagian 8 & 12) | [RULES-DAN-WORKFLOW.md](RULES-DAN-WORKFLOW.md) (v1.3, Bagian 1.3 & Fase 3–8)  
**Database Target:** PostgreSQL (`postgresql+psycopg2://...`)  
**Kompatibilitas Uji:** SQLite in-memory (`pytest` melalui `backend/conftest.py`)

Dokumen ini mengunci rancangan skema relasional lengkap (**17 tabel**) sebagai kontrak resmi sebelum migrasi Alembic Fase 4–8 ditulis, guna mencegah perubahan skema ganda (*rework*) dan *multiple Alembic heads*.

---

## 1. Ringkasan Kelompok Tabel (17 Tabel)

| Kelompok | Fase | Jumlah | Daftar Tabel | Catatan Evolusi |
| :--- | :---: | :---: | :--- | :--- |
| **Baseline (Sudah Ada)** | Fase 1 | 8 | `users`, `games`, `tournaments`, `registrations`, `matches`, `match_results`, `chat_messages`, `audit_logs` | Perluasan kolom/constraint pada `registrations` (Fase 4), `matches` (Fase 4), `audit_logs` (Fase 5), dan refactor `chat_messages` → `room_id` (Fase 6). |
| **Tim / Squad** | Fase 4 (`feat/teams`) | 2 | `teams`, `team_members` | Mendukung pendaftaran & turnamen tipe `team` serta riwayat tim. |
| **Notifikasi & Chat Multi-Room** | Fase 6 (`feat/notifications-chat`) | 2 | `notifications`, `chat_rooms` | `chat_rooms` memakai 3 FK nullable eksplisit (`match_id`, `tournament_id`, `team_id`) + `UNIQUE` + `CHECK` tepat satu terisi (tanpa `ref_id`). |
| **Social Gaming** | Fase 8 (`feat/social`) | 5 | `user_profiles`, `follows`, `posts`, `post_comments`, `post_likes` | Profil 1:1, follow searah (`follower_id <> following_id`), feed filter `game_id`, komentar & like. |
| **Total** | — | **17** | — | Seluruh tabel menggunakan penamaan `snake_case` huruf kecil dan `TIMESTAMPTZ` untuk stempel waktu. |

---

## 2. Diagram ERD Lengkap (Mermaid — 17 Tabel)

```mermaid
erDiagram
    users ||--o| user_profiles : "has profile"
    users ||--o{ follows : "follows (follower_id)"
    users ||--o{ follows : "followed by (following_id)"
    users ||--o{ posts : "authors"
    users ||--o{ post_comments : "authors"
    users ||--o{ post_likes : "likes"
    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "triggers"
    users ||--o{ tournaments : "organizes"
    users ||--o{ teams : "leads"
    users ||--o{ team_members : "joins"
    users ||--o{ registrations : "registers (individual)"
    users ||--o{ matches : "player1 / player2 / winner"
    users ||--o{ match_results : "reports / verifies"
    users ||--o{ chat_messages : "sends"

    games ||--o{ tournaments : "configures"
    games ||--o{ teams : "for game"
    games ||--o{ posts : "tags (optional)"
    games ||--o{ user_profiles : "favorite_game_id"

    teams ||--o{ team_members : "contains"
    teams ||--o{ registrations : "registers (team)"
    teams ||--o{ matches : "team1 / team2 / winner_team"
    teams ||--o| chat_rooms : "team room"

    tournaments ||--o{ registrations : "has"
    tournaments ||--o{ matches : "schedules"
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
        timestamptz created_at
    }

    user_profiles {
        int user_id PK,FK
        varchar display_name
        varchar bio
        varchar avatar_url
        int favorite_game_id FK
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
        timestamptz start_at
        timestamptz created_at
    }

    registrations {
        int id PK
        int tournament_id FK
        int user_id FK
        int team_id FK
        varchar token UK
        boolean checked_in
        varchar in_game_id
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
```

---

## 3. Kamus Tabel & Kolom Lengkap (17 Tabel)

> Kolom bertanda **(Fase X)** merupakan penambahan atau refactor terhadap model baseline `backend/models/entities.py`.

### 3.1 `users` *(Baseline — Fase 1)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier unik pengguna. |
| `username` | `VARCHAR(50)` | NO | — | `UNIQUE` | Username unik untuk login & tambah anggota tim. |
| `email` | `VARCHAR(120)` | NO | — | `UNIQUE` | Email unik pengguna. |
| `password_hash` | `VARCHAR(255)` | NO | — | — | Hash bcrypt (`passlib`), tidak pernah dikirim ke response/log. |
| `role` | `VARCHAR(20)` | NO | `'player'` | — | Nilai: `player`, `organizer`, `admin` (`admin` tidak bisa dipilih di register publik). |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | — | Waktu pembuatan akun. |

### 3.2 `user_profiles` *(Baru — Fase 8)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `user_id` | `INTEGER` | NO | — | `PK`, `FK → users.id` (`ON DELETE CASCADE`) | Relasi 1:1 dengan `users`. |
| `display_name` | `VARCHAR(60)` | YES | `NULL` | — | Nama tampilan publik (≤60 karakter). |
| `bio` | `VARCHAR(300)` | YES | `NULL` | — | Bio singkat gamer (≤300 karakter). |
| `avatar_url` | `VARCHAR(255)` | YES | `NULL` | — | URL tervalidasi `http://` atau `https://` di Pydantic. |
| `favorite_game_id` | `INTEGER` | YES | `NULL` | `FK → games.id` (`ON DELETE SET NULL`) | Game favorit pengguna. |

### 3.3 `follows` *(Baru — Fase 8)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `follower_id` | `INTEGER` | NO | — | `PK`, `FK → users.id` (`ON DELETE CASCADE`) | Pengguna yang mengikuti. |
| `following_id` | `INTEGER` | NO | — | `PK`, `FK → users.id` (`ON DELETE CASCADE`) | Pengguna yang diikuti. |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Waktu follow. |
| *Table Check* | — | — | — | `ck_follows_no_self_follow` | `CHECK (follower_id <> following_id)`. |

### 3.4 `games` *(Baseline — Fase 1)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier game. |
| `name` | `VARCHAR(80)` | NO | — | `UNIQUE` | Nama game (unik). |
| `participant_type` | `VARCHAR(20)` | NO | — | — | `individual` atau `team`. |
| `team_size` | `INTEGER` | NO | `1` | — | Ukuran inti tim (cadangan maks `+2` saat registrasi tim). |
| `scoring_type` | `VARCHAR(30)` | NO | — | — | `win_loss`, `round_score`, atau `battle_royale_points`. |
| `default_best_of` | `INTEGER` | NO | `1` | — | Default Best-of (mis. Bo1, Bo3, Bo5). |
| `points_config` | `JSON` | YES | `NULL` | — | Konfigurasi poin placement & kill untuk Battle Royale. |

### 3.5 `teams` *(Baru — Fase 4)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier tim/squad. |
| `name` | `VARCHAR(80)` | NO | — | `UNIQUE(game_id, name)` | Nama tim (3–80 karakter), unik per game. |
| `tag` | `VARCHAR(10)` | NO | — | — | Singkatan/tag tim (2–10 karakter). |
| `game_id` | `INTEGER` | NO | — | `FK → games.id` | Wajib sama dengan `tournaments.game_id` saat mendaftar. |
| `leader_id` | `INTEGER` | NO | — | `FK → users.id` | Kapten tim (pembuat otomatis menjadi `leader`). |
| `description` | `VARCHAR(500)` | YES | `NULL` | — | Deskripsi tim (≤500 karakter). |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Waktu pembuatan tim. |

### 3.6 `team_members` *(Baru — Fase 4)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `team_id` | `INTEGER` | NO | — | `PK`, `FK → teams.id` (`ON DELETE CASCADE`) | Tim tempat anggota tergabung. |
| `user_id` | `INTEGER` | NO | — | `PK`, `FK → users.id` (`ON DELETE CASCADE`) | Pengguna anggota tim. |
| `role` | `VARCHAR(20)` | NO | `'member'` | `CHECK (role IN ('leader', 'member'))` | Peran di dalam tim. |
| `joined_at` | `TIMESTAMPTZ` | NO | `now()` | — | Waktu bergabung. |

### 3.7 `tournaments` *(Baseline — Fase 1)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier turnamen. |
| `name` | `VARCHAR(120)` | NO | — | — | Judul turnamen. |
| `description` | `TEXT` | YES | `NULL` | — | Deskripsi umum turnamen. |
| `rules` | `TEXT` | YES | `NULL` | — | Aturan pertandingan / pick-ban / map veto. |
| `game_id` | `INTEGER` | NO | — | `FK → games.id` | Game yang dipertandingkan. |
| `organizer_id` | `INTEGER` | NO | — | `FK → users.id` | Pembuat/penyelenggara turnamen. |
| `format` | `VARCHAR(40)` | NO | — | — | `single_elimination`, `round_robin`, `battle_royale_points`. |
| `status` | `VARCHAR(20)` | NO | `'draft'` | — | `draft`, `open`, `check_in`, `ongoing`, `finished`. |
| `max_participants` | `INTEGER` | NO | `8` | — | Batas peserta (validasi 2–128 di Pydantic). |
| `start_at` | `TIMESTAMPTZ` | YES | `NULL` | — | Jadwal mulai turnamen. |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | — | Waktu pembuatan turnamen. |

### 3.8 `registrations` *(Baseline + Perluasan Fase 4)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier pendaftaran. |
| `tournament_id` | `INTEGER` | NO | — | `FK → tournaments.id` (`ON DELETE CASCADE`) | Turnamen tujuan. |
| `user_id` | `INTEGER` | **YES** *(Fase 4)* | `NULL` | `FK → users.id`, `UNIQUE(tournament_id, user_id)` | Diisi untuk turnamen individu; `NULL` jika tipe tim. |
| `team_id` | `INTEGER` | **YES** *(Fase 4)* | `NULL` | `FK → teams.id`, `UNIQUE(tournament_id, team_id)` | **(Fase 4)** Diisi untuk turnamen tim; `NULL` jika individu. |
| `token` | `VARCHAR(36)` | NO | UUIDv4 | `UNIQUE` | Token pendaftaran unik. |
| `checked_in` | `BOOLEAN` | NO | `FALSE` | — | Status check-in peserta/tim. |
| `in_game_id` | `VARCHAR(50)` | YES | `NULL` | — | ID in-game peserta (sudah ada sejak migrasi `70b14027a766`). |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | — | Waktu pendaftaran. |
| *Table Check* | — | — | — | `ck_registration_participant_xor` | **(Fase 4)** Tepat satu dari `user_id` atau `team_id` wajib terisi. |

### 3.9 `matches` *(Baseline + Perluasan Fase 4)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier pertandingan. |
| `tournament_id` | `INTEGER` | NO | — | `FK → tournaments.id` (`ON DELETE CASCADE`) | Turnamen pemilik match. |
| `round_number` | `INTEGER` | NO | — | — | Nomor ronde/babak. |
| `match_number` | `INTEGER` | NO | — | — | Nomor urut pertandingan dalam ronde. |
| `player1_id` | `INTEGER` | YES | `NULL` | `FK → users.id` | Peserta 1 (individu). |
| `player2_id` | `INTEGER` | YES | `NULL` | `FK → users.id` | Peserta 2 (individu; `NULL` bila *bye*). |
| `winner_id` | `INTEGER` | YES | `NULL` | `FK → users.id` | Pemenang individu (`NULL` saat belum verified atau seri RR). |
| `team1_id` | `INTEGER` | YES | `NULL` | `FK → teams.id` | **(Fase 4)** Tim 1 (turnamen tipe tim). |
| `team2_id` | `INTEGER` | YES | `NULL` | `FK → teams.id` | **(Fase 4)** Tim 2 (turnamen tipe tim; `NULL` bila *bye*). |
| `winner_team_id` | `INTEGER` | YES | `NULL` | `FK → teams.id` | **(Fase 4)** Tim pemenang (`NULL` saat belum verified atau seri RR). |
| `next_match_id` | `INTEGER` | YES | `NULL` | `FK → matches.id` | Self-referencing FK untuk bracket Single Elimination. |
| `status` | `VARCHAR(20)` | NO | `'pending'` | — | `pending`, `reported`, `verified`. |

### 3.10 `match_results` *(Baseline — Fase 1)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier laporan/hasil match. |
| `match_id` | `INTEGER` | NO | — | `FK → matches.id` (`ON DELETE CASCADE`) | Match terkait. |
| `reported_by` | `INTEGER` | NO | — | `FK → users.id` | Pelapor (peserta/anggota tim/organizer/admin). |
| `score_p1` | `INTEGER` | NO | `0` | — | Skor peserta/tim 1. |
| `score_p2` | `INTEGER` | NO | `0` | — | Skor peserta/tim 2. |
| `details` | `JSON` | YES | `NULL` | — | Array placement & kills untuk format Battle Royale. |
| `evidence_url` | `VARCHAR(255)` | YES | `NULL` | — | Bukti hasil (validasi `http://` atau `https://` di Pydantic, Fase 5). |
| `verified` | `BOOLEAN` | NO | `FALSE` | — | Status verifikasi organizer/admin. |
| `verified_by` | `INTEGER` | YES | `NULL` | `FK → users.id` | Verifikator (organizer/admin). |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | — | Waktu pelaporan. |

### 3.11 `chat_rooms` *(Baru — Fase 6)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier ruang chat. |
| `room_type` | `VARCHAR(20)` | NO | — | — | `match`, `tournament`, atau `team`. |
| `match_id` | `INTEGER` | YES | `NULL` | `FK → matches.id` (`ON DELETE CASCADE`), `UNIQUE` | Terisi hanya jika `room_type = 'match'`. |
| `tournament_id` | `INTEGER` | YES | `NULL` | `FK → tournaments.id` (`ON DELETE CASCADE`), `UNIQUE` | Terisi hanya jika `room_type = 'tournament'`. |
| `team_id` | `INTEGER` | YES | `NULL` | `FK → teams.id` (`ON DELETE CASCADE`), `UNIQUE` | Terisi hanya jika `room_type = 'team'`. |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Waktu pembuatan room. |
| *Table Check* | — | — | — | `ck_chat_rooms_single_target` | Tepat satu FK terisi dan cocok dengan `room_type`. |

### 3.12 `chat_messages` *(Baseline + Refactor Fase 6)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier pesan. |
| `room_id` | `INTEGER` | NO | — | `FK → chat_rooms.id` (`ON DELETE CASCADE`) | **(Fase 6)** Menggantikan FK langsung `match_id`. |
| `sender_id` | `INTEGER` | NO | — | `FK → users.id` | Pengirim pesan. |
| `content` | `VARCHAR(500)` | NO | — | — | Isi pesan (1–500 karakter). |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | — | Waktu kirim pesan. |

### 3.13 `notifications` *(Baru — Fase 6)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier notifikasi. |
| `user_id` | `INTEGER` | NO | — | `FK → users.id` (`ON DELETE CASCADE`) | Penerima notifikasi. |
| `title` | `VARCHAR(120)` | NO | — | — | Judul singkat notifikasi. |
| `message` | `TEXT` | NO | — | — | Isi pesan notifikasi. |
| `type` | `VARCHAR(40)` | NO | `'general'` | — | Kategori (mis. `tournament`, `match`, `team`, `social`). |
| `is_read` | `BOOLEAN` | NO | `FALSE` | — | Status sudah dibaca. |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Waktu pembuatan notifikasi. |

### 3.14 `posts` *(Baru — Fase 8)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier post feed. |
| `author_id` | `INTEGER` | NO | — | `FK → users.id` (`ON DELETE CASCADE`) | Pembuat post. |
| `game_id` | `INTEGER` | YES | `NULL` | `FK → games.id` (`ON DELETE SET NULL`) | Tag game opsional untuk filter feed. |
| `content` | `VARCHAR(1000)` | NO | — | — | Konten teks (1–1000 karakter). |
| `image_url` | `VARCHAR(255)` | YES | `NULL` | — | URL gambar opsional (`http://` / `https://`). |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Waktu publikasi post. |

### 3.15 `post_comments` *(Baru — Fase 8)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier komentar. |
| `post_id` | `INTEGER` | NO | — | `FK → posts.id` (`ON DELETE CASCADE`) | Post induk. |
| `author_id` | `INTEGER` | NO | — | `FK → users.id` (`ON DELETE CASCADE`) | Pembuat komentar. |
| `content` | `VARCHAR(500)` | NO | — | — | Isi komentar (1–500 karakter). |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Waktu komentar dibuat. |

### 3.16 `post_likes` *(Baru — Fase 8)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `post_id` | `INTEGER` | NO | — | `PK`, `FK → posts.id` (`ON DELETE CASCADE`) | Post yang disukai. |
| `user_id` | `INTEGER` | NO | — | `PK`, `FK → users.id` (`ON DELETE CASCADE`) | Pengguna yang menyukai. |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | — | Waktu like. |

### 3.17 `audit_logs` *(Baseline + Perluasan Fase 5)*
| Kolom | Tipe Data | Nullable | Default | Key / Constraint | Keterangan |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `id` | `INTEGER` | NO | auto-increment | `PK` | Identifier log audit. |
| `ip_address` | `VARCHAR(45)` | NO | — | — | Mendukung IPv4 dan IPv6. |
| `endpoint` | `VARCHAR(255)` | NO | — | — | Path request `/api/*` (tidak mencatat `/internal/live-stats`). |
| `status_code` | `INTEGER` | NO | — | — | Status HTTP respons. |
| `action` | `VARCHAR(100)` | YES | `NULL` | — | Nama aksi bisnis/request. |
| `user_id` | `INTEGER` | YES | `NULL` | `FK → users.id` (`ON DELETE SET NULL`) | Aktor request/override admin. |
| `details` | `JSON` | YES | `NULL` | — | **(Fase 5)** Payload `old_value`, `new_value`, `reason` untuk perubahan status, verifikasi, & koreksi skor. |
| `created_at` | `TIMESTAMPTZ` | YES | `now()` | — | Waktu pencatatan. |

---

## 4. Ringkasan Constraint Integritas (Kompatibel PostgreSQL & SQLite)

### 4.1 `registrations` — Eksklusif Individu vs Tim (XOR)
```sql
CONSTRAINT uq_registration UNIQUE (tournament_id, user_id),
CONSTRAINT uq_registration_team UNIQUE (tournament_id, team_id),
CONSTRAINT ck_registration_participant_xor CHECK (
    (user_id IS NOT NULL AND team_id IS NULL) OR
    (user_id IS NULL AND team_id IS NOT NULL)
)
```
> **Catatan Service Layer:** Pencegahan 1 pengguna terdaftar di lebih dari 1 tim pada turnamen yang sama (pemain rangkap) serta kecocokan `team.game_id = tournament.game_id` dan jumlah anggota `team_size..team_size + 2` divalidasi di `business_logic/` karena melibatkan join lintas tabel.

### 4.2 `chat_rooms` — 3 FK Eksplisit + `UNIQUE` + `CHECK`
```sql
CONSTRAINT uq_chat_rooms_match_id UNIQUE (match_id),
CONSTRAINT uq_chat_rooms_tournament_id UNIQUE (tournament_id),
CONSTRAINT uq_chat_rooms_team_id UNIQUE (team_id),
CONSTRAINT ck_chat_rooms_single_target CHECK (
    (room_type = 'match'      AND match_id IS NOT NULL AND tournament_id IS NULL     AND team_id IS NULL) OR
    (room_type = 'tournament' AND match_id IS NULL     AND tournament_id IS NOT NULL AND team_id IS NULL) OR
    (room_type = 'team'       AND match_id IS NULL     AND tournament_id IS NULL     AND team_id IS NOT NULL)
)
```
> **Kenapa tidak memakai `ref_id` tanpa FK?** Pola polymorphic `ref_id` tanpa Foreign Key menghilangkan integritas referensial di level database (bisa meninggalkan *orphan room* saat data dihapus) dan tidak sejalan dengan standar Materi 5.

### 4.3 `follows` — Larangan Self-Follow
```sql
CONSTRAINT pk_follows PRIMARY KEY (follower_id, following_id),
CONSTRAINT ck_follows_no_self_follow CHECK (follower_id <> following_id)
```

### 4.4 `team_members` — Validasi Role Anggota Tim
```sql
CONSTRAINT pk_team_members PRIMARY KEY (team_id, user_id),
CONSTRAINT ck_team_members_role CHECK (role IN ('leader', 'member'))
```

### 4.5 `teams` — Nama Unik per Game
```sql
CONSTRAINT uq_teams_game_name UNIQUE (game_id, name)
```

### 4.6 Aturan `ON DELETE`
- **`ON DELETE CASCADE`**: tabel anak/junction yang tidak bermakna tanpa induk (`registrations` dari `tournaments`, `matches` dari `tournaments`, `match_results` dari `matches`, `chat_rooms` dari `matches`/`tournaments`/`teams`, `chat_messages` dari `chat_rooms`, `team_members` dari `teams`/`users`, `user_profiles`/`follows`/`notifications` dari `users`, `posts` dari `users`, `post_comments`/`post_likes` dari `posts`/`users`).
- **`ON DELETE SET NULL`**: referensi opsional yang tidak boleh menghapus histori (`user_profiles.favorite_game_id`, `posts.game_id`, `audit_logs.user_id`).

---

## 5. Rancangan Indeks PostgreSQL

Mengikuti praktik terbaik PostgreSQL (`supabase-postgres-best-practices`):
- PostgreSQL **tidak otomatis membuat indeks pada kolom Foreign Key**, sehingga kolom FK yang sering di-JOIN atau terdampak `ON DELETE CASCADE` diberi indeks eksplisit.
- Query multi-kolom (filter + sort/pagination) memakai **composite index** dengan kolom *equality* terlebih dahulu dan kolom *range/sort* di akhir.

| Tabel | Nama Indeks | Kolom | Alasan Query / Performa |
| :--- | :--- | :--- | :--- |
| `tournaments` | `idx_tournaments_game_id` | `(game_id)` | FK index & filter turnamen per game. |
| `tournaments` | `idx_tournaments_organizer_id` | `(organizer_id)` | FK index & dashboard organizer. |
| `tournaments` | `idx_tournaments_status_created_at` | `(status, created_at DESC)` | Composite index daftar turnamen berdasarkan status & urutan terbaru. |
| `registrations` | `idx_registrations_user_id` | `(user_id)` | FK index & riwayat turnamen individu (`GET /api/users/{id}/history`). |
| `registrations` | `idx_registrations_team_id` | `(team_id)` | FK index & riwayat turnamen tim (`GET /api/teams/{id}/history`). |
| `matches` | `idx_matches_tournament_round` | `(tournament_id, round_number, match_number)` | Composite index rendering bracket & urutan jadwal. |
| `matches` | `idx_matches_player1_id` | `(player1_id)` | FK index & query riwayat/akses match. |
| `matches` | `idx_matches_player2_id` | `(player2_id)` | FK index & query riwayat/akses match. |
| `matches` | `idx_matches_team1_id` | `(team1_id)` | FK index & riwayat match tim. |
| `matches` | `idx_matches_team2_id` | `(team2_id)` | FK index & riwayat match tim. |
| `matches` | `idx_matches_next_match_id` | `(next_match_id)` | FK index & validasi koreksi skor SE (*next_match* guard). |
| `match_results` | `idx_match_results_match_id` | `(match_id)` | FK index & load hasil/verifikasi match. |
| `teams` | `idx_teams_game_id` | `(game_id)` | FK index & filter tim per game. |
| `teams` | `idx_teams_leader_id` | `(leader_id)` | FK index & cek kepemimpinan tim. |
| `team_members` | `idx_team_members_user_id` | `(user_id)` | FK index & daftar tim milik user (PK sudah mengindeks `team_id`). |
| `notifications` | `idx_notifications_user_unread_created` | `(user_id, is_read, created_at DESC)` | Composite index inbox notifikasi belum terbaca & pagination. |
| `chat_messages` | `idx_chat_messages_room_created` | `(room_id, created_at DESC)` | Composite index riwayat chat `limit=50` per room. |
| `audit_logs` | `idx_audit_logs_user_id` | `(user_id)` | FK index & filter audit per aktor. |
| `audit_logs` | `idx_audit_logs_created_at` | `(created_at DESC)` | Urutan terbaru pada `/api/audit/history`. |
| `follows` | `idx_follows_following_id` | `(following_id)` | FK index untuk daftar *followers* (PK sudah mengindeks `follower_id`). |
| `posts` | `idx_posts_game_created` | `(game_id, created_at DESC)` | Composite index feed terfilter `game_id` + pagination terbaru. |
| `posts` | `idx_posts_created_at` | `(created_at DESC)` | Feed global terbaru + pagination default 20. |
| `posts` | `idx_posts_author_id` | `(author_id)` | FK index & feed profil user. |
| `post_comments` | `idx_post_comments_post_created` | `(post_id, created_at ASC)` | Composite index komentar urut waktu per post. |
| `post_likes` | `idx_post_likes_user_id` | `(user_id)` | FK index & cek daftar post yang disukai user (PK sudah mengindeks `post_id`). |

---

## 6. Rencana Urutan Migrasi Alembic (*Single-Head Roadmap*)

Untuk menjaga `alembic heads` selalu bernilai **1 head** (aturan `RULES-DAN-WORKFLOW.md` Bagian 1.3):

| No | Status / Fase | Branch | Revision / Cakupan Migrasi |
| :---: | :---: | :--- | :--- |
| 1 | ✅ Baseline | `feat/database` | `5fb0e8a89e42` — Membuat 8 tabel awal (`games`, `users`, `audit_logs`, `tournaments`, `matches`, `registrations`, `chat_messages`, `match_results`). *(Immutable)* |
| 2 | ✅ Baseline | `feat/ai-evaluator` | `70b14027a766` — Menambah kolom `registrations.in_game_id`. *(Immutable)* |
| 3 | ⬜ Fase 4 | `feat/teams` | Membuat `teams`, `team_members`; mengubah `registrations.user_id` menjadi nullable, menambah `team_id`, `uq_registration_team`, `ck_registration_participant_xor`; menambah `matches.team1_id`, `team2_id`, `winner_team_id`; menambah indeks FK terkait. |
| 4 | ⬜ Fase 5 | `feat/checkin-score-rr` | Menambah kolom `audit_logs.details` (`JSON`, nullable) dan indeks `audit_logs`. |
| 5 | ⬜ Fase 6 | `feat/notifications-chat` | Membuat `notifications` dan `chat_rooms` (3 FK eksplisit, `UNIQUE`, `ck_chat_rooms_single_target`); migrasi data `chat_messages.match_id` ke `chat_rooms`, mengganti kolom menjadi `room_id` FK, menghapus `match_id`; menambah indeks `notifications` & `chat_messages`. |
| 6 | ⬜ Fase 8 | `feat/social` | Membuat `user_profiles`, `follows` (`ck_follows_no_self_follow`), `posts`, `post_comments`, `post_likes` beserta indeks FK & composite index feed/komentar. |

> **Catatan Alembic & SQLite:** Saat mengubah kolom/constraint di `registrations` dan `chat_messages`, gunakan `op.batch_alter_table(...)` agar migrasi tetap aman jika dijalankan terhadap SQLite. Pada PostgreSQL, tambahkan constraint secara eksplisit tanpa `ADD CONSTRAINT IF NOT EXISTS` (tidak didukung sintaks PostgreSQL).

---

## 7. Alasan Pemilihan PostgreSQL (Materi 5.1)

Selaras dengan [PRD.md Bagian 12.1](PRD.md#121-alasan-pemilihan-postgresql-materi-51), PostgreSQL dipilih sebagai database relasional utama BattleHub karena:
1. **Integritas relasional kuat:** dukungan penuh terhadap *Foreign Key*, *Unique Constraint*, dan *Check Constraint* (`ck_registration_participant_xor`, `ck_chat_rooms_single_target`, `ck_follows_no_self_follow`).
2. **Dukungan kolom `JSON` native:** sesuai untuk `games.points_config`, `match_results.details` (placement/kill Battle Royale), dan `audit_logs.details` (snapshot *before/after* & alasan koreksi skor).
3. **Keandalan transaksional (ACID) & konkurensi:** aman saat pendaftaran turnamen, check-in, pelaporan skor, chat, dan like terjadi bersamaan.
4. **Ekosistem Python/ORM matang:** terintegrasi langsung dengan SQLAlchemy 2.x, `psycopg2-binary`, dan Alembic migrations.
