# Dokumentasi API BattleHub

Base URL lokal: `http://localhost:8000` (prefix API: `/api`).  
Autentikasi menggunakan **JWT Bearer Token** (`Authorization: Bearer <access_token>`).

---

## 1. Autentikasi (`/api/auth`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik | Registrasi akun (`player` / `organizer`; `admin` ditolak). | `201`, `409`, `422` |
| `POST` | `/api/auth/login` | Publik | Login dan mendapatkan JWT `access_token`. | `200`, `401` |
| `GET` | `/api/auth/me` | Bearer | Mengambil profil akun yang sedang login. | `200`, `401` |

## 2. Game (`/api/games`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/games` | Publik | Daftar seluruh game beserta tipe peserta & sistem skor. | `200` |
| `GET` | `/api/games/{game_id}` | Publik | Detail satu game. | `200`, `404` |
| `POST` | `/api/games` | `admin` / `organizer` | Tambah game baru (`win_loss`, `round_score`, `battle_royale_points`). | `201`, `403`, `422` |

## 3. Turnamen, Pendaftaran & Check-In (`/api/tournaments`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/tournaments` | Publik | Daftar seluruh turnamen. | `200` |
| `POST` | `/api/tournaments` | `organizer` / `admin` | Buat turnamen (validasi kompatibilitas format vs `scoring_type`). | `201`, `403`, `422` |
| `GET` | `/api/tournaments/{id}` | Publik | Detail turnamen beserta info game dan jumlah peserta. | `200`, `404` |
| `PATCH` | `/api/tournaments/{id}` | Owner / `admin` | Ubah metadata turnamen. | `200`, `403`, `404` |
| `DELETE` | `/api/tournaments/{id}` | Owner / `admin` | Hapus turnamen (`draft`). | `200`, `403`, `409` |
| `POST` | `/api/tournaments/{id}/status` | Owner / `admin` | Ubah status (`draft`, `open`, `check_in`, `ongoing`, `finished`). | `200`, `409`, `422` |
| `POST` | `/api/tournaments/{id}/register` | `player` / `organizer` | Daftar individu (`in_game_id`) atau tim (`team_id`); `admin` & owner ditolak. | `201`, `403`, `409` |
| `DELETE` | `/api/tournaments/{id}/register` | Peserta | Batalkan pendaftaran sebelum turnamen `ongoing`. | `200`, `404`, `409` |
| `POST` | `/api/tournaments/{id}/check-in` | Peserta | Check-in peserta/tim saat status `check_in`. | `200`, `404`, `409` |
| `GET` | `/api/tournaments/{id}/registrations` | Publik | Daftar pendaftaran turnamen. | `200`, `404` |
| `POST` | `/api/tournaments/{id}/start` | Owner / `admin` | Mulai turnamen dan generate bracket/jadwal match. | `200`, `409` |
| `GET` | `/api/tournaments/{id}/matches` | Publik | Daftar match & bracket turnamen. | `200`, `404` |
| `GET` | `/api/tournaments/{id}/leaderboard` | Publik | Klasemen peserta/tim berdasarkan skor terverifikasi. | `200`, `404` |
| `GET` | `/api/tournaments/{id}/leaderboard/export` | Publik | Ekspor leaderboard (`?format=csv` atau `?format=json`). | `200`, `422` |
| `GET` | `/api/tournaments/{id}/report` | Publik | Ringkasan laporan turnamen. | `200`, `404` |

## 4. Pertandingan, Skor, Koreksi & AI Evaluator (`/api/matches`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/matches/{id}/result` | Peserta / Owner / `admin` | Lapor skor 1v1 (`score_p1`, `score_p2`, `evidence_url`). | `201`, `403`, `409`, `422` |
| `POST` | `/api/matches/{id}/verify` | Owner / `admin` | Verifikasi hasil match & majukan pemenang (SE). | `200`, `403`, `409` |
| `PATCH` | `/api/matches/{id}/score` | Owner / `admin` | Koreksi skor saat turnamen `ongoing` + wajib `reason` (audit `details`). | `200`, `403`, `409`, `422` |
| `POST` | `/api/matches/{id}/placements` | Owner / `admin` | Catat placement & kill ronde Battle Royale. | `201`, `403`, `409` |
| `PATCH` | `/api/matches/{id}/placements` | Owner / `admin` | Koreksi placement/kill Battle Royale saat `ongoing` + wajib `reason`. | `200`, `403`, `409` |
| `POST` | `/api/registrations/{id}/evaluate` | Owner / `admin` | Evaluasi AI kelayakan pendaftaran (retry + fallback). | `200`, `403`, `404` |
| `POST` | `/api/matches/{id}/evaluate` | Owner / `admin` | Evaluasi AI anomali laporan skor match (retry + fallback). | `200`, `403`, `404` |

## 5. Tim & Squad (`/api/teams`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/teams` | Bearer (non-admin) | Buat tim baru untuk game bertipe `team`. | `201`, `403`, `409` |
| `GET` | `/api/teams` | Publik | Daftar seluruh tim. | `200` |
| `GET` | `/api/teams/{id}` | Publik | Detail tim dan daftar anggota. | `200`, `404` |
| `POST` | `/api/teams/{id}/members` | Leader | Tambah anggota tim langsung via `username`. | `201`, `403`, `404`, `409` |
| `DELETE` | `/api/teams/{id}/members/{user_id}` | Leader | Keluarkan anggota dari tim. | `200`, `403`, `404` |
| `POST` | `/api/teams/{id}/leave` | Anggota | Keluar dari tim (non-leader). | `200`, `403`, `409` |
| `GET` | `/api/teams/{id}/history` | Publik | Riwayat turnamen & match tim. | `200`, `404` |

## 6. Chat Multi-Room & Notifikasi

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/matches/{id}/chat` | Anggota match / Owner | Ambil pesan chat match. | `200`, `403` |
| `POST` | `/api/matches/{id}/chat` | Anggota match / Owner | Kirim pesan chat match (rate limit `429`, read-only `409` pasca-verify). | `201`, `403`, `409`, `429` |
| `GET` | `/api/chat/rooms` | Bearer | Daftar room (`match`, `tournament`, `team`) yang dapat diakses user. | `200`, `401` |
| `POST` | `/api/chat/rooms` | Bearer | Buat atau ambil room berdasarkan target tunggal (`match_id`/`tournament_id`/`team_id`). | `200`, `403`, `422` |
| `GET` | `/api/chat/rooms/{id}/messages` | Anggota room | Ambil riwayat pesan (`?limit=50`). | `200`, `403` |
| `POST` | `/api/chat/rooms/{id}/messages` | Anggota room | Kirim pesan ke room + broadcast Socket.IO. | `201`, `403`, `409`, `429` |
| `GET` | `/api/notifications` | Bearer | Daftar notifikasi milik user login. | `200`, `401` |
| `PATCH` | `/api/notifications/{id}/read` | Bearer | Tandai satu notifikasi telah dibaca. | `200`, `404` |
| `PATCH` | `/api/notifications/read-all` | Bearer | Tandai seluruh notifikasi milik user telah dibaca. | `200` |

## 7. Social Gaming: Profil, Follow, Feed & Riwayat (`/api/users`, `/api/posts`)

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/users/{id}` | Publik | Profil gamer + statistik follower/following/turnamen. | `200`, `404` |
| `PATCH` | `/api/users/me/profile` | Bearer | Perbarui `display_name`, `bio`, `avatar_url`, `favorite_game_id`. | `200`, `422` |
| `POST` | `/api/users/{id}/follow` | Bearer | Ikuti pengguna lain (larangan self-follow `422`). | `201`, `409`, `422` |
| `DELETE` | `/api/users/{id}/follow` | Bearer | Berhenti mengikuti pengguna. | `200`, `404` |
| `GET` | `/api/users/{id}/followers` | Publik | Daftar follower pengguna. | `200` |
| `GET` | `/api/users/{id}/following` | Publik | Daftar pengguna yang diikuti. | `200` |
| `GET` | `/api/users/{id}/history` | Publik | Riwayat turnamen & match pengguna. | `200`, `404` |
| `GET` | `/api/posts` | Publik/Bearer | Feed postingan (filter `?game_id=`, pagination `?limit=20&offset=0`). | `200` |
| `POST` | `/api/posts` | Bearer | Buat postingan baru (validasi URL aman `image_url`). | `201`, `422` |
| `GET` | `/api/posts/{id}` | Publik/Bearer | Detail postingan beserta komentar. | `200`, `404` |
| `DELETE` | `/api/posts/{id}` | Pemilik / `admin` | Hapus postingan. | `200`, `403`, `404` |
| `POST` | `/api/posts/{id}/comments` | Bearer | Tambah komentar pada postingan. | `201`, `404` |
| `DELETE` | `/api/posts/{id}/comments/{cid}` | Pemilik / `admin` | Hapus komentar. | `200`, `403`, `404` |
| `POST` | `/api/posts/{id}/like` | Bearer | Like postingan. | `200`, `409` |
| `DELETE` | `/api/posts/{id}/like` | Bearer | Batalkan like postingan. | `200`, `404` |

## 8. Dashboard, Audit Log & Endpoint Internal

| Method | Endpoint | Auth | Deskripsi | Status Code |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard` | `organizer` / `admin` | Ringkasan statistik user, turnamen, pendaftaran, dan match. | `200`, `403` |
| `GET` | `/api/audit/summary` | `organizer` / `admin` | Ringkasan status HTTP, endpoint, dan unique IP dari audit log. | `200`, `403` |
| `GET` | `/api/audit/history` | `organizer` / `admin` | Riwayat log request API & `details` koreksi skor. | `200`, `403` |
| `GET` | `/internal/live-stats` | Header `X-Internal-Key` | Statistik live untuk `server_push` WebSocket server (di luar `/api/*`). | `200`, `401` |
| `POST` | `/internal/events` *(WS :4000)* | Header `X-Internal-Key` | Menerima event broadcast dari FastAPI ke room Socket.IO. | `200`, `401` |
