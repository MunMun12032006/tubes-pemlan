# Dokumentasi API BattleHub

**Versi:** 2.0 (Final — Synchronized with Codebase)  
**Tanggal:** 22 Desember 2026  
**Base URL Lokal:** `http://localhost:8000` (prefix API: `/api`)  
**WebSocket Server Lokal:** `http://localhost:4000`  
**Autentikasi:** **JWT Bearer Token** (`Authorization: Bearer <access_token>`).  
**Format Error Standar:** `{ "error": { "type": "...", "message": "..." } }` (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `502`, `503`, `500`).

---

## 1. Autentikasi & Akun (`/api/auth`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik | Registrasi akun (`player` / `organizer`; `admin` ditolak). Rate limit: 5 req / 60s per IP. | `201`, `409`, `422`, `429` |
| `POST` | `/api/auth/login` | Publik | Login dan mendapatkan JWT `access_token` (menolak akun `is_active=false`). Rate limit: 10 req / 60s per IP+email. | `200`, `401`, `403`, `422`, `429` |
| `GET` | `/api/auth/me` | Bearer | Mengambil profil akun yang sedang login (cek `is_active`). | `200`, `401`, `403` |
| `POST` | `/api/auth/change-password` | Bearer | Mengganti password mandiri (validasi `current_password` & kekuatan `new_password`). | `200`, `401`, `422` |

## 2. Admin & Moderasi (`/api/admin`, `/api/reports`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `PATCH` | `/api/admin/users/{user_id}/status` | `admin` | Aktifkan/nonaktifkan akun (`is_active`). Admin dilarang menonaktifkan diri sendiri. Audit `admin_override: true`. | `200`, `403`, `404`, `409`, `422` |
| `POST` | `/api/reports` | Bearer | Ajukan laporan pelanggaran (`target_type`: `post`, `comment`, `user`, `match`). | `201`, `401`, `404`, `422` |
| `GET` | `/api/admin/reports` | `admin` | Antrean laporan pelanggaran (`?status=open|resolved|dismissed&limit=50&offset=0`). | `200`, `403`, `422` |
| `PATCH` | `/api/admin/reports/{report_id}` | `admin` | Selesaikan atau tolak laporan (`status`, `resolution_note`). Tercatat di audit log. | `200`, `403`, `404`, `422` |

## 3. Game (`/api/games`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/games` | Publik | Daftar seluruh game beserta tipe peserta & sistem skor. | `200` |
| `GET` | `/api/games/{game_id}` | Publik | Detail satu game. | `200`, `404` |
| `POST` | `/api/games` | `organizer` / `admin` | Tambah game baru (`win_loss`, `round_score`, `battle_royale_points`). | `201`, `403`, `409`, `422` |

## 4. Turnamen, Pendaftaran, Approval, Staf & Pengumuman (`/api/tournaments`, `/api/registrations`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/tournaments` | Publik | Daftar turnamen (filter `?game_id=&status=&q=&limit=100&offset=0`). `join_code` selalu diset `null`. | `200`, `422` |
| `POST` | `/api/tournaments` | `organizer` / `admin` | Buat turnamen (validasi format vs `scoring_type`, `start_at`, `registration_close_at`, `total_rounds`, `has_third_place_match`, `is_private`/`join_code`, `require_approval`, `allow_waitlist`, `registration_fields`). | `201`, `403`, `404`, `422` |
| `GET` | `/api/tournaments/{tournament_id}` | Publik / Optional Bearer | Detail turnamen, info game, jumlah peserta `approved`, & `my_staff_role`. `join_code` hanya tampil untuk owner/`co_organizer`/`admin`. | `200`, `404` |
| `PATCH` | `/api/tournaments/{tournament_id}` | Owner / `co_organizer` / `admin` | Ubah metadata turnamen (`draft`/`open`). | `200`, `403`, `404`, `409`, `422` |
| `DELETE` | `/api/tournaments/{tournament_id}` | Owner / `admin` | Hapus turnamen (hanya `draft`). | `204`, `403`, `404`, `409` |
| `POST` | `/api/tournaments/{tournament_id}/status` | Owner / `co_organizer` / `admin` | Ubah status (`draft`, `open`, `check_in`, `ongoing`, `finished`, `cancelled`). Wajib `reason` (5–300 char) saat `cancelled`. Broadcast `tournament_update`. | `200`, `403`, `404`, `409`, `422` |
| `POST` | `/api/tournaments/{tournament_id}/register` | Bearer (non-admin, bukan owner/staf) | Daftar individu (`in_game_id`) atau tim (`team_id`), validasi `join_code` (bila privat) & `custom_answers` wajib. Lock `FOR UPDATE` di PostgreSQL. Mendukung `require_approval` (`pending`) & `allow_waitlist` (`waitlisted`). | `201`, `403`, `404`, `409`, `422` |
| `DELETE` | `/api/tournaments/{tournament_id}/register` | Pemilik / Leader | Batalkan pendaftaran saat `open` (`?team_id=`). Auto-promote peserta `waitlisted` paling awal bila `allow_waitlist=true` & `require_approval=false`. | `204`, `403`, `404`, `409` |
| `POST` | `/api/registrations/{registration_id}/approve` | Owner / `co_organizer` / `admin` | Setujui registrasi `pending`/`waitlisted` → `approved` (cek kuota di bawah lock `FOR UPDATE`). | `200`, `403`, `404`, `409` |
| `POST` | `/api/registrations/{registration_id}/reject` | Owner / `co_organizer` / `admin` | Tolak registrasi `pending`/`waitlisted` → `rejected` (wajib `reason` 5–300 char). | `200`, `403`, `404`, `409`, `422` |
| `POST` | `/api/tournaments/{tournament_id}/check-in` | Pemilik / Leader | Check-in peserta `approved` saat status `check_in` (validasi ulang roster tim). | `200`, `403`, `404`, `409` |
| `GET` | `/api/tournaments/{tournament_id}/registrations` | Publik / Optional Bearer | Daftar registrasi beserta `participant_name`, `approval_status`, `roster_snapshot`. `token` & `custom_answers` hanya tampil bagi pemilik/leader/official/`admin`. | `200`, `404` |
| `GET` | `/api/tournaments/{tournament_id}/staff` | Publik | Daftar staf turnamen (`co_organizer`, `referee`). | `200`, `404` |
| `POST` | `/api/tournaments/{tournament_id}/staff` | Owner / `admin` | Tambah staf turnamen (`username`, `staff_role`). | `201`, `403`, `404`, `409`, `422` |
| `DELETE` | `/api/tournaments/{tournament_id}/staff/{target_user_id}` | Owner / `admin` | Hapus staf turnamen. | `204`, `403`, `404` |
| `GET` | `/api/tournaments/{tournament_id}/announcements` | Publik | Daftar pengumuman panitia (pinned di atas). | `200`, `404` |
| `POST` | `/api/tournaments/{tournament_id}/announcements` | Owner / `co_organizer` / `admin` | Buat pengumuman panitia (`title`, `content`, `is_pinned`) + broadcast `tournament_update` & notifikasi peserta. | `201`, `403`, `404`, `422` |
| `DELETE` | `/api/tournaments/{tournament_id}/announcements/{announcement_id}` | Owner / `co_organizer` / `admin` | Hapus pengumuman panitia. | `204`, `403`, `404` |
| `POST` | `/api/tournaments/{tournament_id}/start` | Owner / `co_organizer` / `admin` | Mulai turnamen, tandai `is_active` peserta check-in, & generate bracket/jadwal (SE fold seeding + juara 3 opsional, RR, BR `total_rounds`). | `200`, `403`, `404`, `409` |
| `GET` | `/api/tournaments/{tournament_id}/matches` | Publik | Daftar match diperkaya (`player*_name`, `team*_name`, `score_p*`, `scheduled_at`, `lobby_info`, `p*_ready`, `is_third_place`). | `200`, `404` |
| `GET` | `/api/tournaments/{tournament_id}/leaderboard` | Publik | Klasemen dengan *tie-breaker* deterministik (SE, RR, BR). | `200`, `404` |
| `GET` | `/api/tournaments/{tournament_id}/leaderboard/export` | Publik | Ekspor klasemen (`?format=csv` atau `?format=json`). | `200`, `404`, `422` |
| `GET` | `/api/tournaments/{tournament_id}/report` | Publik | Ringkasan laporan turnamen (`IReportGenerator`). | `200`, `404` |

## 5. Pertandingan, Skor, Sengketa, WO, Meta, Ready-Up & AI Evaluator (`/api/matches`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/matches/{match_id}/result` | Peserta | Lapor skor 1v1 (`score_p1`, `score_p2`, `evidence_url`). Anti-timpa `409`; skor berbeda dari lawan memicu status `disputed`. | `201`, `403`, `404`, `409`, `422` |
| `POST` | `/api/matches/{match_id}/confirm` | Lawan | Konfirmasi laporan skor yang dikirim pihak lawan. | `200`, `403`, `404`, `409` |
| `POST` | `/api/matches/{match_id}/verify` | Official / `admin` | Verifikasi hasil match & majukan pemenang (SE, termasuk slot juara 3 bila ada). | `200`, `403`, `404`, `409` |
| `POST` | `/api/matches/{match_id}/reject` | Official / `admin` | Tolak laporan `reported`/`disputed` → `pending` (wajib `reason` 5–300 char). | `200`, `403`, `404`, `409`, `422` |
| `POST` | `/api/matches/{match_id}/walkover` | Official / `admin` | Tetapkan pemenang WO (`winner_id` atau `winner_team_id`, wajib `reason`) tanpa memalsukan skor. | `200`, `403`, `404`, `409`, `422` |
| `PATCH` | `/api/matches/{match_id}/score` | Owner / `co_organizer` / `admin` | Koreksi skor 1v1 saat turnamen `ongoing` + wajib `reason` (audit `details` & guard `next_match`). | `200`, `403`, `404`, `409`, `422` |
| `POST` | `/api/matches/{match_id}/placements` | Official / `admin` | Catat placement & kill satu ronde Battle Royale. | `200`, `403`, `404`, `409`, `422` |
| `PATCH` | `/api/matches/{match_id}/placements` | Owner / `co_organizer` / `admin` | Koreksi placement/kill Battle Royale saat `ongoing` + wajib `reason`. | `200`, `403`, `404`, `409`, `422` |
| `PATCH` | `/api/matches/{match_id}/meta` | Official / `admin` | Perbarui `scheduled_at` dan `lobby_info` (`host`, `room_id`, `password`, `server`). | `200`, `403`, `404`, `422` |
| `POST` | `/api/matches/{match_id}/ready` | Peserta / Leader | Tandai kesiapan peserta (`p1_ready` / `p2_ready`) saat match `pending`. | `200`, `403`, `404`, `409` |
| `POST` | `/api/registrations/{registration_id}/evaluate` | Official / `admin` | Evaluasi AI kelayakan pendaftaran (individu & tim-aware, retry + fallback). | `200`, `403`, `404`, `502`, `503` |
| `POST` | `/api/matches/{match_id}/evaluate` | Official / `admin` | Evaluasi AI laporan skor match (`allow_draw` otomatis untuk RR, retry + fallback). | `200`, `403`, `404`, `409`, `502`, `503` |

## 6. Tim & Squad (`/api/teams`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/teams` | Bearer (non-admin) | Buat tim baru untuk game bertipe `team` (auto-generate `invite_code`). | `201`, `403`, `404`, `409`, `422` |
| `GET` | `/api/teams` | Publik | Daftar tim (filter `?game_id=&q=&limit=100&offset=0`). | `200`, `422` |
| `POST` | `/api/teams/join` | Bearer (non-admin) | Bergabung ke tim menggunakan `invite_code`. | `201`, `403`, `404`, `409`, `422` |
| `GET` | `/api/teams/{team_id}` | Publik | Detail tim, `invite_code`, dan daftar anggota. | `200`, `404` |
| `DELETE` | `/api/teams/{team_id}` | Leader / `admin` | Bubarkan tim (ditolak `409` jika terdaftar di turnamen aktif atau punya riwayat match). | `204`, `403`, `404`, `409` |
| `POST` | `/api/teams/{team_id}/transfer-leader` | Leader | Pindahkan kepemimpinan (`new_leader_id`) ke anggota lain + notifikasi. | `200`, `403`, `404`, `409`, `422` |
| `POST` | `/api/teams/{team_id}/members` | Leader | Tambah anggota langsung via `username` + notifikasi. | `201`, `403`, `404`, `409`, `422` |
| `DELETE` | `/api/teams/{team_id}/members/{target_user_id}` | Leader | Keluarkan anggota (terkunci bila roster `< team_size` di turnamen aktif). | `204`, `403`, `404`, `409` |
| `POST` | `/api/teams/{team_id}/leave` | Anggota | Keluar dari tim (non-leader; roster guard berlaku). | `204`, `403`, `404`, `409` |
| `GET` | `/api/teams/{team_id}/history` | Publik | Riwayat turnamen & match tim. | `200`, `404` |

## 7. Chat Multi-Room & Notifikasi

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/matches/{match_id}/chat` | Anggota match / Official / `admin` | Ambil pesan chat match (`?limit=50`). | `200`, `403`, `404` |
| `POST` | `/api/matches/{match_id}/chat` | Anggota match / Official / `admin` | Kirim pesan chat match (rate limit `429`, read-only `409` pasca-verify atau turnamen selesai/batal). | `201`, `403`, `404`, `409`, `422`, `429` |
| `GET` | `/api/chat/rooms` | Bearer | Daftar room (`?room_type=match|tournament|team`) yang dapat diakses user. | `200`, `401` |
| `POST` | `/api/chat/rooms` | Bearer | Buat/ambil room berdasarkan target tunggal (`match_id`, `tournament_id`, atau `team_id`). | `200`, `403`, `404`, `422` |
| `GET` | `/api/chat/rooms/{room_id}/messages` | Anggota room / Official / `admin` | Ambil riwayat pesan room (`?limit=50`). | `200`, `403`, `404` |
| `POST` | `/api/chat/rooms/{room_id}/messages` | Anggota room / Official / `admin` | Kirim pesan ke room + broadcast Socket.IO (`chat_tournament:{id}` untuk lobby turnamen). | `201`, `403`, `404`, `409`, `422`, `429` |
| `GET` | `/api/notifications` | Bearer | Daftar notifikasi milik user (`?unread_only=false&limit=50`). | `200`, `401` |
| `PATCH` | `/api/notifications/read-all` | Bearer | Tandai seluruh notifikasi user telah dibaca. | `200`, `401` |
| `PATCH` | `/api/notifications/{notification_id}/read` | Bearer | Tandai satu notifikasi telah dibaca. | `200`, `401`, `404` |

## 8. Social Gaming, Profil, Game Accounts, Trophies, Feed & Pencarian (`/api/users`, `/api/posts`, `/api/search`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `PATCH` | `/api/users/me/profile` | Bearer | Perbarui `display_name`, `bio`, `avatar_url` (URL aman), `favorite_game_id`. | `200`, `401`, `404`, `422` |
| `PUT` | `/api/users/me/game-accounts/{game_id}` | Bearer | Simpan/perbarui IGN (`in_game_id`, `server_id`) per game. | `200`, `401`, `404`, `422` |
| `GET` | `/api/users/{user_id}/game-accounts` | Publik | Daftar akun game (IGN) milik user. | `200`, `404` |
| `GET` | `/api/users/{user_id}/trophies` | Publik | Daftar podium (rank 1/2/3) user dari turnamen `finished` (individu & tim). | `200`, `404` |
| `GET` | `/api/users/{user_id}` | Publik / Optional Bearer | Profil gamer, statistik, `is_following`, & `trophies`. | `200`, `404` |
| `POST` | `/api/users/{user_id}/follow` | Bearer | Ikuti pengguna lain (larangan self-follow `422`). | `201`, `404`, `409`, `422` |
| `DELETE` | `/api/users/{user_id}/follow` | Bearer | Berhenti mengikuti pengguna. | `204`, `404` |
| `GET` | `/api/users/{user_id}/followers` | Publik | Daftar follower (`?limit=20&offset=0`). | `200`, `404` |
| `GET` | `/api/users/{user_id}/following` | Publik | Daftar pengguna yang diikuti (`?limit=20&offset=0`). | `200`, `404` |
| `GET` | `/api/users/{user_id}/history` | Publik | Riwayat turnamen & match pengguna. | `200`, `404` |
| `GET` | `/api/posts` | Publik / Optional Bearer | Feed postingan (`?game_id=&author_id=&limit=20&offset=0`). | `200` |
| `POST` | `/api/posts` | Bearer | Buat postingan baru (validasi URL aman `image_url`). | `201`, `401`, `404`, `422` |
| `GET` | `/api/posts/{post_id}` | Publik / Optional Bearer | Detail postingan beserta komentar. | `200`, `404` |
| `DELETE` | `/api/posts/{post_id}` | Pemilik / `admin` | Hapus postingan (aksi admin tercatat `DELETE_POST_ADMIN`). | `204`, `403`, `404` |
| `POST` | `/api/posts/{post_id}/comments` | Bearer | Tambah komentar pada postingan. | `201`, `401`, `404`, `422` |
| `DELETE` | `/api/posts/{post_id}/comments/{comment_id}` | Pemilik / `admin` | Hapus komentar (aksi admin tercatat `DELETE_COMMENT_ADMIN`). | `204`, `403`, `404` |
| `POST` | `/api/posts/{post_id}/like` | Bearer | Like postingan. | `201`, `401`, `404`, `409` |
| `DELETE` | `/api/posts/{post_id}/like` | Bearer | Batalkan like postingan. | `204`, `401`, `404` |
| `GET` | `/api/search` | Publik | Pencarian global (`?q=`) untuk turnamen, tim, & user (limit 10 per kategori). | `200`, `422` |

## 9. Dashboard, Audit Log, Health Probes & Endpoint Internal

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard` | `organizer` / `admin` | Ringkasan statistik user, turnamen, pendaftaran, dan match. | `200`, `403` |
| `GET` | `/api/audit/summary` | `organizer` / `admin` | Ringkasan status HTTP, endpoint, dan unique IP dari `MemoryLogTracker`. | `200`, `403` |
| `GET` | `/api/audit/history` | `organizer` / `admin` | Riwayat log request API (`?limit=50`, max 200) & payload JSON `details`. | `200`, `403` |
| `GET` | `/health` | Publik | Liveness probe backend. | `200` |
| `GET` | `/health/ready` | Publik | Readiness probe backend (cek koneksi DB `SELECT 1`). | `200`, `503` |
| `GET` | `/internal/live-stats` | Header `X-Internal-Key` | Statistik live (`live_matches = pending + reported + disputed`) untuk `server_push` WS (di luar `/api/*`). | `200`, `401`, `503` |
| `GET` | `/health` *(WS :4000)* | Publik | Status server WebSocket (`online`, `unique_users`). | `200` |
| `POST` | `/internal/events` *(WS :4000)* | Header `X-Internal-Key` | Menerima relay broadcast (`notification`, `tournament_update`, `chat_message`) dari FastAPI. | `200`, `400`, `401`, `503` |

## 10. Kontrak Room & Event Socket.IO (`websocket-server/src/app.js`)

**Namespace Room (`ROOM_PATTERN = /^(user|tournament|chat_tournament|match|team):\d+$/`):**
- `tournament:{id}` — **Publik** (hanya menerima `tournament_update`).
- `chat_tournament:{id}` — **Privat terverifikasi** (menerima `chat_message` lobby turnamen).
- `match:{id}` — **Privat terverifikasi** (menerima `chat_message` match).
- `team:{id}` — **Privat terverifikasi** (menerima `chat_message` tim).
- `user:{id}` — **Privat terautentikasi** (menerima `notification`).

**Event Client → Server:** `join_tournament`, `leave_tournament`, `join_chat_room` (`{ roomType, targetId }`), `leave_chat_room` (`wsRoom`), `room_chat_send`, `join_team`, `leave_team`, `join_match`, `leave_match`, `chat_send`, `public_message` (string 1–200 char).  
**Event Server → Client:** `init`, `online_count` (`{ count, unique_users, timestamp }`), `server_push` (tiap 5 detik, `{ timestamp, sequence, simulated, data: { online, unique_users, users, tournaments, active_tournaments, live_matches, registrations, uptime_seconds } }`), `tournament_update`, `notification`, `chat_message`, `public_message`.
