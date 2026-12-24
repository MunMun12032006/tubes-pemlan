# Project Requirement Document (PRD) — BattleHub

**Versi:** 2.0 (Final — Synchronized with Codebase)  
**Tanggal:** 22 Desember 2026  
**Mata Kuliah:** Tugas Besar Pemrograman Lanjutan (Tubes Pemlan)  
**Repository Kerja (`origin`):** `https://github.com/nauvalrahidan123-lab/tubes-pemlan`  
**Repository Akhir Kelompok (`upstream`):** `https://github.com/MunMun12032006/battlehub`  
**Status Baseline Kode:** Seluruh **Fase 1–11** dan **Master Correction & Upgrade Blueprint (`updated_v2.md`) Fase A–F** telah selesai diimplementasikan dan terverifikasi. Backend memiliki **21 tabel database**, **9 migrasi Alembic** (*single head* `e5c9a7b1f636`), **201 test Pytest**, unit test **Vitest** (`websocket-server` & `frontend`), pipeline **GitHub Actions** berbasis service container `postgres:16-alpine`, serta kesiapan container produksi (`docker-compose.yml` + `Dockerfile` tiap service).

---

## 1. Nama Aplikasi

**BattleHub: Platform Social Gaming dan Manajemen Turnamen Esports Multi-Game**

---

## 2. Latar Belakang

Ekosistem esports dan komunitas gaming amatir maupun kampus berkembang pesat di berbagai genre—mulai dari MOBA, FPS, Battle Royale, Fighting, Sports, hingga Strategy/Card Game. Namun, penyelenggaraan turnamen komunitas sering kali terpecah di banyak alat: formulir pendaftaran terpisah, bracket di spreadsheet atau layanan pihak ketiga, koordinasi pertandingan di grup chat lain, dan aktivitas komunitas tidak terhubung dengan rekam jejak kompetisi.

BattleHub hadir sebagai aplikasi web terintegrasi yang menggabungkan **manajemen turnamen esports multi-game**, **operasional panitia/wasit dunia nyata**, dan **fitur sosial komunitas gaming** dalam satu platform. Sistem dirancang *game-agnostic* melalui konfigurasi tabel `games`, mendukung berbagai genre tanpa mengubah kode inti, dengan alur pelaporan hasil, konfirmasi lawan, resolusi sengketa (*dispute*), *walkover* (WO), dan verifikasi teraudit oleh panitia.

---

## 3. Permasalahan

1. **Alat yang terfragmentasi:** Organizer, wasit, dan pemain harus berpindah-pindah antara formulir pendaftaran, pengelola bracket, grup chat, pengumuman, dan media sosial komunitas.
2. **Ketergantungan pada satu jenis game:** Banyak platform turnamen sederhana tidak fleksibel terhadap tipe peserta (individu vs tim) maupun sistem penilaian (menang-kalah, skor ronde, poin placement + kill).
3. **Minimnya transparansi dan jejak audit:** Perubahan status turnamen, pembatalan, verifikasi/penolakan hasil, *walkover*, persetujuan pendaftaran, dan koreksi skor sering tidak tercatat (*before/after*, `reason`, dan `admin_override`) sehingga rawan sengketa.
4. **Pembaruan informasi yang lambat dan kebocoran privasi real-time:** Peserta membutuhkan pembaruan live untuk skor, bracket, notifikasi, dan chat tanpa kebocoran ruang chat privat ke pengguna anonim.
5. **Kualitas data pendaftaran dan anti-joki:** Organizer membutuhkan validasi `in_game_id` per game (termasuk *roster snapshot* tim), *approval*/waitlist, *custom registration fields*, dan evaluasi kelengkapan otomatis.

---

## 4. Tujuan Pengembangan

1. Membangun aplikasi web terintegrasi menggunakan **Python (FastAPI + SQLAlchemy 2.x + Alembic + PostgreSQL)**, **Node.js + Socket.IO**, dan **Next.js (App Router) + TypeScript + Tailwind CSS**.
2. Menyediakan sistem turnamen fleksibel berbasis konfigurasi `games` dengan 3 format utama: **Single Elimination** (*standard fold seeding* + perebutan juara 3), **Round Robin** (mendukung seri), dan **Battle Royale Points** (`total_rounds` dinamis 1–12).
3. Menyediakan operasional esports siap pakai: **team captain tools**, **co-organizer & referee (`tournament_staff`)**, **pinned announcement**, **`lobby_info` & `scheduled_at`**, **match ready-up**, **approval/waitlist/custom fields**, **turnamen privat (`join_code`)**, **anti-overwrite/dispute/reject/walkover**, **Trophy Case**, **pencarian global**, dan **moderasi laporan pelanggaran (`content_reports`)**.
4. Menyediakan fitur **social gaming**, **chat multi-room terisolasi** (`match`, `chat_tournament`, `team`), **notifikasi persisten + real-time**, **monitoring pengguna online**, dan **server push berkala setiap 5 detik** dari endpoint internal bebas polusi audit log.
5. Mengimplementasikan seluruh **10 materi praktikum Tubes Pemlan**, keamanan berlapis, pengujian otomatis (Pytest + Vitest), CI/CD PostgreSQL, dan dokumentasi sinkron siap **Oral Code Defense**.

---

## 5. Target Pengguna & Kebijakan Peran (RBAC)

Seluruh hak akses ditegakkan konsisten di Backend (`presentation/routes.py`, `presentation/dependencies.py`, `business_logic/`) dan Frontend:

| Aktor / Peran | Deskripsi | Hak Akses & Batasan Utama |
| :--- | :--- | :--- |
| **Guest** | Pengunjung tanpa login. | Melihat katalog game, daftar & detail turnamen publik, bracket, klasemen, feed publik, profil publik, tim publik, pencarian global, serta `/csr` dan `/ssr`. **Dilarang** melihat UUID `token` pendaftaran peserta, `custom_answers` pribadi, `join_code` turnamen privat, maupun bergabung ke room chat privat `chat_tournament:{id}` / `match:{id}` / `team:{id}`. |
| **Player** | Pengguna terdaftar aktif (`role = "player"`, `is_active = true`). | Mengelola profil (+ Trophy Case & akun game IGN per game), ubah password mandiri, follow/unfollow, post/komentar/like/laporkan pelanggaran (`POST /api/reports`), membuat/gabung (via `invite_code`)/keluar tim, daftar/batal/check-in turnamen (termasuk `join_code` privat, *waitlist*, dan *custom fields*), ready-up/lapor/konfirmasi/sengketa match sendiri, chat room sesuai keanggotaan, notifikasi, riwayat. **Dilarang** mengakses `/api/dashboard` dan `/api/audit/*` (`403`). |
| **Team Captain (`leader`)** | Player/Organizer yang memiliki `team_members.role = "leader"`. | Semua hak Player + kelola tim sendiri (`invite_code`, tambah anggota via `username`, keluarkan anggota selama roster tidak terkunci di turnamen `open`/`check_in`/`ongoing`, transfer kepemimpinan `transfer-leader`, bubarkan tim jika tidak di turnamen aktif & tanpa riwayat match), daftarkan/batalkan/check-in tim ke turnamen. |
| **Co-Organizer / Referee (`tournament_staff`)** | Staf yang ditunjuk oleh Organizer utama atau Admin pada turnamen tertentu. | `referee`: verifikasi hasil, tolak laporan (`reject`), tetapkan WO (`walkover`), atur `lobby_info`/`scheduled_at`, catat ronde BR, akses chat `match`/`tournament` terkait, dan jalankan AI Evaluator (tidak boleh mengubah status/hapus/cancel turnamen). `co_organizer`: seluruh hak operasional turnamen (termasuk ubah status, start, koreksi skor, *approve/reject* pendaftaran & *waitlist*, *pinned announcement*) kecuali menghapus turnamen & mengelola staf. **Dilarang** mendaftar sebagai peserta di turnamen tempat ia bertugas (`403`). |
| **Organizer** (gelar, bukan role) | Setiap akun `role = "user"` yang membuat turnamen. | Semua user boleh membuat game & turnamen (maks. 10 per jam). Pembuat turnamen mengelola turnamennya sendiri (staf, status, `cancelled` dengan alasan), melihat dashboard & riwayat aktivitas miliknya, boleh ikut turnamen orang lain, tetapi **dilarang** mendaftar di turnamen miliknya sendiri (`403`). |
| **Admin** | Pengelola sistem (`role = "admin"`, tidak dapat dipilih lewat registrasi publik). | Supervisi penuh atas seluruh game, tim, & turnamen (seluruh aksi override tercatat konsisten dengan `admin_override: true` di `audit_logs.details`), moderasi komunitas (hapus post/komentar melanggar & tinjau antrean `content_reports`), aktifkan/nonaktifkan akun user (`PATCH /api/admin/users/{id}/status`, dilarang menonaktifkan diri sendiri), dashboard & audit log. **Dilarang** mendaftar sebagai peserta turnamen (`403`). |

---

## 6. Ruang Lingkup Sistem (*In Scope* — Implementasi Aktual)

### 6.1 Autentikasi, Keamanan & Manajemen Akun
- Register (semua akun ber-`role` `user`; `admin` tidak bisa dipilih), Login JWT HS256 (masa berlaku via `ACCESS_TOKEN_MINUTES`), `GET /api/auth/me`, dan ubah password mandiri (`POST /api/auth/change-password`).
- **Rate Limiting Auth:** *Sliding window rate limiter* (interface `IRateLimiter` siap ditukar Redis) pada `POST /api/auth/login` (maks **10 percobaan / 60 detik** per IP+email → `429`) dan `POST /api/auth/register` (maks **5 percobaan / 60 detik** per IP → `429`).
- **Status Akun (`users.is_active`):** Login dan `get_current_user()` menolak akun nonaktif dengan `403 PermissionDeniedError`. Admin mengelola status akun melalui `PATCH /api/admin/users/{user_id}/status`.
- **Handling Token Aman di Frontend:** `get_optional_current_user` mengembalikan `None` saat JWT kedaluwarsa sehingga rute publik tetap berjalan normal. `AuthProvider` hanya menghapus token dari `localStorage` pada respons `401` (bukan saat error jaringan/`503`), dan menyinkronkan logout melalui event `battlehub:unauthorized`.
- **Guard Akun Demo Produksi:** Blok kredensial demo di `/auth/login` hanya ditampilkan bila `NODE_ENV !== "production"` atau `NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS === "true"`.
- **Architectural Trade-Off (JWT di `localStorage`):** Pada rilis v2.0 ini JWT disimpan di `localStorage` demi kesederhanaan arsitektur SPA Next.js terpisah dari API FastAPI lintas port. Risiko XSS dimitigasi dengan auto-escaping React (tanpa `dangerouslySetInnerHTML`), validasi skema URL ketat (`http://`/`https://`), dan sanitasi respons error. Migrasi ke `HttpOnly` Refresh Token Cookie dijadwalkan pada Roadmap v3.0.

### 6.2 Konfigurasi Multi-Game (`games`) & Akun Game (`user_game_accounts`)
- Konfigurasi per game: `participant_type` (`individual`/`team`), `team_size`, `scoring_type` (`win_loss`/`round_score`/`battle_royale_points`), `default_best_of`, dan `points_config` (JSON).
- Pemain menyimpan IGN per game melalui `user_game_accounts` (`GET /api/users/{id}/game-accounts`, `PUT /api/users/me/game-accounts/{game_id}`). IGN otomatis terisi saat mendaftar turnamen individu, dan pada turnamen tim disimpan sebagai `roster_snapshot` (JSON) untuk verifikasi anti-joki/anti-smurf.

### 6.3 Manajemen Turnamen, Registrasi Lanjutan & Operasional Esports
- **Siklus Hidup Lengkap:** `draft -> open -> check_in -> ongoing -> finished`, serta pembatalan (`cancelled`) dari `draft`/`open`/`check_in`/`ongoing`. Transisi `ongoing -> finished` mensyaratkan seluruh match berstatus `verified`. Transisi ke `cancelled` wajib menyertakan `reason` (5–300 karakter), mencatat `old_value`/`new_value`/`reason` ke `audit_logs.details`, memberi notifikasi ke peserta, dan mengunci room chat terkait menjadi *read-only*.
- **Jadwal & Konfigurasi:** Mendukung `start_at`, `registration_close_at`, `total_rounds` dinamis (1–12 untuk Battle Royale), `has_third_place_match` (Single Elimination ≥ 4 peserta), `is_private` + `join_code` (divalidasi dengan `hmac.compare_digest` dan disembunyikan dari non-official).
- **Anti Race-Condition & Registrasi Tingkat Lanjut:**
  - `TournamentRepository.get_tournament_for_update()` mengunci baris turnamen dengan `SELECT ... FOR UPDATE` pada PostgreSQL saat `register()` dan `approve_registration()`.
  - `require_approval`, `allow_waitlist`, dan `registration_fields` (maks 10 field JSON). Status registrasi: `approved`, `pending`, `waitlisted`, `rejected` (`ck_registrations_approval_status`).
  - Auto-promote peserta `waitlisted` paling awal (`created_at ASC, id ASC`) saat peserta `approved` membatalkan pendaftaran ketika `open`, `allow_waitlist=True`, dan `require_approval=False`.
  - Privasi: `token` UUID dan `custom_answers` disembunyikan (`None`) dari Guest & peserta lain pada `GET /api/tournaments/{id}/registrations`.
  - Hanya registrasi `approval_status == "approved"` yang dihitung ke kuota, boleh `check_in`, masuk bracket (`registrations.is_active`), dan masuk chat lobby turnamen.
- **Format & Scoring Akurat:**
  - **Single Elimination:** *standard fold seeding* sehingga *bye* tersebar merata di paruh atas & bawah bracket; dukungan perebutan juara 3 (`matches.is_third_place`).
  - **Round Robin:** mendukung seri; `RoundScoring` membatasi skor seri `score <= best_of // 2` (pada Bo3 maksimal `1-1`; `2-2` dan `3-3` ditolak `422`).
  - **Battle Royale Points:** `total_rounds` dinamis, filter `registrations.is_active == True` dan `approval_status == "approved"`, form input & koreksi placements di UI frontend.
  - **Tie-Breaker Deterministik Leaderboard:** Battle Royale `(-points, -wins, -total_kills, best_placement, participant_id)`; Round Robin / SE `(-points, -wins, -score_diff, -draws, played, participant_id)`.
- **Alur Match 1v1 Profesional:**
  - Anti-timpa: laporan ulang dari pihak yang sama saat `reported` ditolak `409`.
  - Konfirmasi lawan: `POST /api/matches/{id}/confirm` atau laporan skor identik dari lawan.
  - Sengketa (*dispute*): laporan skor berbeda dari lawan mengubah `match.status = "disputed"`, menyimpan laporan kedua agar kedua bukti terlihat panitia, dan mengirim notifikasi prioritas.
  - `POST /api/matches/{id}/reject` (kembali ke `pending` + wajib `reason`) dan `POST /api/matches/{id}/walkover` (`details={"walkover": True, "reason": ...}`, memajukan pemenang di SE).
  - Koreksi skor 1v1 (`PATCH /api/matches/{id}/score`) & BR (`PATCH /api/matches/{id}/placements`) saat `ongoing` dengan `reason` wajib dan guard `next_match`.
  - Match metadata: `scheduled_at` dan `lobby_info` (`PATCH /api/matches/{id}/meta`), serta ready-up peserta (`p1_ready`/`p2_ready`, `POST /api/matches/{id}/ready`).
- **Staf & Pengumuman:** `tournament_staff` (`co_organizer`, `referee`) dan `tournament_announcements` (*pinned announcement* dengan broadcast `tournament_update` + notifikasi peserta).

### 6.4 Tim / Squad
- Buat tim, **invite code** unik 8 karakter (`POST /api/teams/join`), tambah anggota langsung via `username` (+ notifikasi), keluarkan anggota, keluar tim, **transfer kapten** (`POST /api/teams/{id}/transfer-leader`), dan **bubarkan tim** (`DELETE /api/teams/{id}`, ditolak `409` jika terdaftar di turnamen aktif atau memiliki riwayat match historis).
- Roster terkunci pada turnamen status `open`, `check_in`, dan `ongoing` apabila perubahan membuat anggota `< game.team_size`, serta divalidasi ulang saat `check_in()` dan `start_tournament()`.

### 6.5 Social Gaming, Trophy Case, Pencarian Global & Moderasi
- Profil gamer (`display_name`, `bio`, `avatar_url`, `favorite_game_id`, `is_following` dinamis), follow/unfollow (larangan self-follow via DB constraint & service), dan **Trophy Case** (`GET /api/users/{id}/trophies`, podium 1/2/3 turnamen `finished` baik individu maupun tim).
- Gaming feed (`posts`, `post_comments`, `post_likes`) dengan filter `game_id`/`author_id`, pagination, rendering aman `image_url`/`avatar_url`, dan penghapusan moderasi oleh `admin`.
- Pencarian global `GET /api/search?q=` (turnamen, tim, dan user, limit 10 per kategori).
- Antrean laporan pelanggaran (`content_reports`): `POST /api/reports` untuk pengguna terautentikasi, `GET/PATCH /api/admin/reports` untuk `admin`.

### 6.6 Chat Multi-Room Terisolasi, Notifikasi & Real-Time (Socket.IO)
- `chat_rooms` dengan 3 FK eksplisit nullable (`match_id`, `tournament_id`, `team_id`), `UNIQUE` per kolom FK, dan `CHECK ck_chat_rooms_single_target`.
- **Isolasi Room WebSocket:**
  - Broadcast publik turnamen (`tournament_update`): room `tournament:{id}`.
  - Chat privat lobby turnamen (`chat_message`): room **`chat_tournament:{id}`**.
  - Chat privat match & tim: `match:{id}` dan `team:{id}`.
  - Notifikasi personal: `user:{id}`.
- Batas pesan 1–500 karakter, rate limit 5 pesan / 10 detik per user (`429`), *read-only* untuk `POST` pada `match` room setelah `verified` serta pada `match`/`tournament` room ketika turnamen berstatus `finished` atau `cancelled`.
- `online_count` menyiarkan `count` (jumlah tab/koneksi aktif) dan `unique_users` (jumlah user unik terautentikasi).
- `server_push` berjalan otomatis setiap **5 detik** via `setInterval`, mengambil data live dari `GET /internal/live-stats` (di luar `/api/*`, dilindungi `X-Internal-Key`, menghitung `live_matches = pending + reported + disputed`), dengan fallback simulasi otomatis apabila backend tidak tersedia.
- Kontrak frontend `/chat`, `/monitoring`, `/tournaments/[id]`, `/notifications`, dan badge unread di `Navbar` tersinkronisasi 100% dengan event resmi Socket.IO (`join_tournament`, `join_chat_room`, `leave_chat_room`, `tournament_update`, `chat_message`, `notification`, `public_message`, `server_push`, `online_count`).

### 6.7 AI Evaluator, Retry/Fallback, Dashboard, Laporan & Audit Log
- `IAIEvaluator` + `GradingSummary` (Pydantic) + `ResilientCaller` (maks 3 retry exponential backoff untuk `TransientServiceError`) + `LocalRuleFallbackEvaluator` (`source: "fallback"`) + structured JSON log di `logs/*.json`.
- Evaluasi registrasi **tim-aware** (memeriksa `team_name`, `leader_email`, `member_count >= team_size`, dan kelengkapan IGN roster) serta `allow_draw=True` untuk laporan seri Round Robin.
- `GET /api/dashboard` untuk semua user yang login: admin melihat seluruh platform, user hanya turnamen buatannya. Riwayat audit user hanya aktivitasnya sendiri; ringkasan audit khusus `admin`. Ekspor leaderboard CSV/JSON (`IDataExporter`) dan laporan ringkasan (`IReportGenerator`).
- `MemoryLogTracker` + tabel `audit_logs` (termasuk kolom JSON `details` berisi `old_value`, `new_value`, `reason`, dan `admin_override`).

### 6.8 Frontend Web (Next.js App Router + TypeScript + Tailwind CSS)
Halaman terintegrasi penuh tanpa raw `<pre>{JSON.stringify(...)}</pre>`:
- `/` (Landing publik & papan turnamen), `/auth/login`, `/auth/register`.
- `/tournaments` (daftar, pencarian/filter, form buat turnamen sinkron `scoring_type`, konfigurasi BR/SE/privat/approval/waitlist/custom fields).
- `/tournaments/[id]` (OpenGraph `generateMetadata` dinamis di `layout.tsx`, tombol **Salin Link**, *pinned announcement*, live `tournament_update`, tab pendaftaran + tabel peserta + Approve/Reject + custom answers + AI Evaluate, bracket interaktif `BracketTree`, lobby ronde & form input/koreksi placements BR, aksi `Ready`/`Confirm`/`Reject`/`WO`/`Koreksi Skor`/`lobby_info`/`scheduled_at`, manajemen staf, kontrol status kontekstual + `Cancel` dengan alasan, leaderboard + ekspor).
- `/teams` (daftar/filter, buat tim, `invite_code`, gabung via kode, kelola anggota, transfer kapten, bubarkan tim, kartu riwayat).
- `/social` (feed, filter game, render aman `image_url`, komentar, like, lapor pelanggaran, hapus moderasi admin).
- `/profile/[id]` (avatar aman, edit profil + `favorite_game_id`, kelola akun game IGN, ubah password, toggle Follow/Unfollow dinamis, Trophy Case, kartu riwayat).
- `/chat` (multi-room Socket.IO via `join_chat_room`/`leave_chat_room`, indikator read-only).
- `/notifications` (live event `notification`, tandai terbaca satuan/semua, terhubung badge `Navbar`).
- `/monitoring` (live `online_count`, `unique_users`, `server_push` nested `data.*`, mode `Live DB`/`Fallback Simulasi`, `public_message` string dengan ack, kontrol room resmi).
- `/dashboard` (statistik organizer/admin, antrean `content_reports` admin, audit summary & history).
- `/csr` dan `/ssr` (perbandingan Client-Side Rendering vs Server-Side Rendering publik).

### 6.9 Infrastruktur, Health Probe & CI/CD
- `backend/requirements.txt` berformat **UTF-8 (LF)** bersih tanpa BOM dan tanpa paket Windows-only (`colorama`).
- Guard error `DATABASE_URL` kosong yang jelas di `backend/database.py` dan `database/migrations/env.py`.
- `GET /health` (liveness) dan `GET /health/ready` (readiness cek `SELECT 1`, `503` jika DB gagal).
- `docker-compose.yml` (PostgreSQL + Backend + WebSocket Server + Frontend) dan `Dockerfile` untuk setiap service.
- `.github/workflows/ci.yml`: service container `postgres:16-alpine` untuk `alembic upgrade head`, `python seed.py` (2x idempotency), `ruff check .`, `pytest -v`, Vitest `websocket-server`, serta `npm run lint`, `npm test`, dan `npm run build` pada `frontend`.

---

## 7. Batasan Sistem (*Out of Scope* & Roadmap v3.0)

Fitur berikut membutuhkan layanan eksternal pihak ketiga sehingga sengaja berada di luar rilis v2.0 dan dicatat sebagai **Roadmap v3.0**:
1. **Upload file biner/screenshot** langsung ke Object Storage (Cloudflare R2 / AWS S3 / Supabase Storage). Saat ini `avatar_url`, `evidence_url`, dan `image_url` menggunakan URL string tervalidasi `http://` atau `https://`.
2. **Verifikasi Email, OAuth Login (Google/Discord), dan Forgot Password** melalui penyedia SMTP / Resend.
3. **Migrasi sesi ke `HttpOnly` Refresh Token Cookie** serta **Redis Adapter** untuk multi-instance Socket.IO dan rate limiter terdistribusi.
4. **Payment gateway / escrow hadiah uang nyata** serta **integrasi API publisher game eksternal** (pick/ban hero, map veto otomatis).
5. **Format turnamen tambahan** (Double Elimination & Swiss) dan **Direct Message (DM) 1-ke-1**.

---

## 8. Functional Requirements (FR)

Legenda status terhadap codebase aktual: **✅ Selesai & Terverifikasi**

### 8.1 Autentikasi, Profil & Follow
| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-01 | Registrasi akun (`username`, `email`, `password`) dengan bcrypt hash, cek duplikasi, & rate limit 5/60s. | Guest | ✅ |
| FR-02 | Login JWT HS256 berbatas waktu, cek `is_active`, pesan error seragam, & rate limit 10/60s. | Guest | ✅ |
| FR-03 | Endpoint akun aktif (`GET /api/auth/me`). | Authenticated | ✅ |
| FR-04 | Lihat & perbarui profil gamer (`display_name`, `bio`, `avatar_url`, `favorite_game_id`), statistik, `is_following`, & Trophy Case. | Player, Organizer | ✅ |
| FR-05 | Follow/unfollow pemain lain + daftar followers/following dengan pagination dan larangan *self-follow*. | Player, Organizer | ✅ |

### 8.2 Gaming Feed
| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-06 | Buat, lihat daftar (filter `game_id`/`author_id`, pagination), detail, dan hapus post (pemilik atau `admin`). | Player, Organizer, Admin | ✅ |
| FR-07 | Tambah komentar pada post & hapus komentar (pemilik atau `admin`). | Player, Organizer, Admin | ✅ |
| FR-08 | Like/unlike post (`post_id + user_id` unik, counter akurat). | Player, Organizer | ✅ |

### 8.3 Tim / Squad
| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-09 | Buat tim/squad dengan `invite_code` unik otomatis; pembuat otomatis menjadi `leader`. | Player, Organizer | ✅ |
| FR-10 | Tambah anggota via `username`, gabung via `invite_code`, keluarkan anggota, keluar tim, transfer kapten, & bubarkan tim (roster guard pada turnamen `open`/`check_in`/`ongoing`). | Leader / Member | ✅ |
| FR-11 | Daftar (filter `game_id`, `q`, pagination) & detail profil tim beserta daftar anggota. | Guest, Authenticated | ✅ |

### 8.4 Game & Turnamen
| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-12 | Katalog/detail game & tambah game baru (`participant_type`, `team_size`, `scoring_type`, `default_best_of`, `points_config`). | Organizer, Admin, Guest | ✅ |
| FR-13 | Buat turnamen (`single_elimination`, `round_robin`, `battle_royale_points`) dengan validasi kompatibilitas format vs `scoring_type`. | Organizer, Admin | ✅ |
| FR-14 | Ubah metadata turnamen (termasuk `start_at`, `registration_close_at`, `total_rounds`, `has_third_place_match`, privat/approval/waitlist); hapus saat `draft`. | Organizer, Admin | ✅ |
| FR-15 | State machine lengkap (`draft`, `open`, `check_in`, `ongoing`, `finished`, `cancelled` dengan `reason` wajib) & audit JSON `details` (`old_value`, `new_value`, `reason`, `admin_override`). | Organizer, Co-Org, Admin | ✅ |
| FR-16 | Pendaftaran individu + UUID `token` (tersembunyi dari publik) + `in_game_id` + batal daftar saat `open` (termasuk auto-promote waitlist). | Player, Organizer | ✅ |
| FR-17 | Pendaftaran tim oleh `leader` dengan validasi `game_id`, ukuran roster, anti-rangkap, `roster_snapshot`, dan lock `FOR UPDATE`. | Leader | ✅ |
| FR-18 | Check-in peserta `approved` saat `check_in`, validasi ulang roster tim, & filter `is_active` saat `start_tournament`. | Peserta, Organizer | ✅ |
| FR-19 | `start_tournament` membentuk bracket/jadwal otomatis (SE *balanced fold seeding* + juara 3 opsional, RR, BR `total_rounds` dinamis). | Organizer, Co-Org, Admin | ✅ |
| FR-20 | Lapor hasil match (anti-timpa, konfirmasi lawan, sengketa `disputed` saat skor berbeda) dengan `evidence_url` aman. | Peserta | ✅ |
| FR-21 | Verifikasi hasil match (`verify`), tolak laporan (`reject`), & tetapkan *walkover* (`walkover`). | Official, Admin | ✅ |
| FR-22 | Input ronde Battle Royale (`/matches/{id}/placements`) dari backend & UI frontend. | Official, Admin | ✅ |
| FR-23 | Koreksi skor 1v1 & Battle Royale saat `ongoing` dengan `reason` wajib, guard `next_match`, dan log `audit_logs.details`. | Organizer, Co-Org, Admin | ✅ |
| FR-24 | Leaderboard turnamen dengan *tie-breaker* deterministik (SE, RR menang=3/seri=1/kalah=0, BR placement+kills). | Guest, Authenticated | ✅ |
| FR-25 | Riwayat turnamen & pertandingan per user dan per tim (dirender sebagai kartu UI). | Guest, Authenticated | ✅ |

### 8.5 Chat Room-Based
| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-26 | Tabel `chat_rooms` dengan 3 FK eksplisit nullable (`match_id`, `tournament_id`, `team_id`) + `CHECK ck_chat_rooms_single_target`. | Authenticated | ✅ |
| FR-27 | Kirim pesan (1–500 char, rate limit 5/10s → `429`), riwayat `limit=50`, *read-only* pasca `verified` (match) & `finished`/`cancelled` (turnamen). | Member, Official, Admin | ✅ |
| FR-28 | Broadcast pesan via `POST /internal/events` (`X-Internal-Key`) ke room terisolasi (`match:{id}`, `chat_tournament:{id}`, `team:{id}`). | Sistem | ✅ |

### 8.6 Real-Time Monitoring & Notifikasi
| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-29 | Notifikasi persisten di tabel `notifications`, endpoint daftar/`read`/`read-all`, live push, & badge unread di `Navbar`. | Authenticated | ✅ |
| FR-30 | Handshake auth JWT Socket.IO, `POST /internal/events`, & `GET /internal/live-stats` di luar `/api/*` (`X-Internal-Key`). | Sistem | ✅ |
| FR-31 | Kontrak event baku: `online_count` (`count`, `unique_users`), `server_push` 5s (nested `data.*` + fallback simulasi), `tournament_update`, `notification`, `chat_message`, `public_message`, `init`. | Sistem | ✅ |
| FR-32 | Halaman `/monitoring` terintegrasi menampilkan status koneksi, `online_count`, `unique_users`, mode Live DB/Simulasi, event stream, & kontrol room resmi. | Authenticated | ✅ |

### 8.7 AI Evaluator, Retry/Fallback, Dashboard, Laporan & Audit Log
| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-33 | Evaluasi kelengkapan registrasi (individu & tim-aware) & laporan match (`allow_draw=True` untuk RR) via `IAIEvaluator` + `GradingSummary`. | Official, Admin | ✅ |
| FR-34 | `ResilientCaller` (exponential backoff maks 3 retry untuk `TransientServiceError`), fallback `LocalRuleFallbackEvaluator`, & JSON log `logs/*.json`. | Sistem | ✅ |
| FR-35 | Dashboard statistik (khusus `organizer`/`admin`), laporan ringkasan, & ekspor CSV/JSON leaderboard. | Organizer, Admin | ✅ |
| FR-36 | Audit log request `/api/*` di `MemoryLogTracker` & DB (`audit_logs.details` JSON), endpoint `/api/audit/summary` & `/api/audit/history`. | Organizer, Admin | ✅ |

### 8.8 Frontend Web, CSR & SSR
| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-37 | Frontend Next.js (App Router + TypeScript + Tailwind CSS) lengkap mencakup 14 rute termasuk operasional turnamen, tim, sosial, profil, chat, notifikasi, monitoring WS, & dashboard. | Semua Peran | ✅ |
| FR-38 | Rute publik `/csr` dan `/ssr` dengan data sebanding serta laporan audit Lighthouse Fast 3G di `docs/Lighthouse-Report.md`. | Guest, Authenticated | ✅ |

### 8.9 Upgrade Operasional Esports & Keamanan v2 (Fase A–E)
| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-39 | Isolasi namespace WebSocket (`tournament:{id}` publik vs `chat_tournament:{id}` privat) + pengujian otomatis anti-kebocoran. | Sistem | ✅ |
| FR-40 | Ubah password mandiri (`POST /api/auth/change-password`) & suspend/aktifkan akun user (`PATCH /api/admin/users/{id}/status`). | Authenticated / Admin | ✅ |
| FR-41 | Privasi data registrasi (`token` & `custom_answers` disembunyikan dari publik) dan `join_code` disembunyikan dari non-official. | Guest / Official | ✅ |
| FR-42 | `user_game_accounts` (IGN per game, auto-fill registrasi individu, & `roster_snapshot` tim). | Player, Official | ✅ |
| FR-43 | Manajemen staf turnamen `tournament_staff` (`co_organizer`, `referee`) lintas service (`TournamentService`, `ChatService`, `EvaluationService`). | Organizer, Staff, Admin | ✅ |
| FR-44 | *Pinned announcement* (`tournament_announcements`) dengan broadcast `tournament_update` & notifikasi peserta. | Organizer, Co-Org, Admin | ✅ |
| FR-45 | Jadwal & info lobby per match (`scheduled_at`, `lobby_info`) + Match Ready-Up (`p1_ready`, `p2_ready`). | Official / Peserta | ✅ |
| FR-46 | Perebutan juara 3 (`has_third_place_match` / `is_third_place`) pada Single Elimination ≥ 4 peserta. | Organizer, Admin | ✅ |
| FR-47 | Turnamen privat (`is_private` + `join_code` via `hmac.compare_digest`). | Organizer, Peserta | ✅ |
| FR-48 | Registrasi lanjutan: `require_approval`, `allow_waitlist` (auto-promote saat batal), `registration_fields` & `custom_answers`. | Organizer, Co-Org, Peserta | ✅ |
| FR-49 | Pencarian global (`GET /api/search?q=`), OpenGraph `generateMetadata` & copy link pada `/tournaments/[id]`. | Guest, Authenticated | ✅ |
| FR-50 | Antrean laporan pelanggaran (`content_reports`) & moderasi hapus post/komentar oleh Admin + panel `/dashboard`. | Authenticated / Admin | ✅ |

---

## 9. Non-Functional Requirements (NFR) Terukur

1. **Arsitektur & Kualitas Kode:** Pemisahan ketat 3-tier (`presentation/`, `business_logic/`, `data_access/`, `models/`, `schemas/`) dengan penerapan 5 prinsip SOLID.
2. **Keandalan & Error Handling (`backend/presentation/handlers.py`):** `400`, `401`, `403`, `404`, `409`, `422`, `429`, `502`, `503`, dan `500` ter-sanitasi tanpa stack trace.
3. **Performa & Eliminasi N+1:** Batch lookup / `selectinload`/`joinedload` pada `SocialRepository`, `TournamentService.leaderboard`, dan `list_matches_enriched`; pagination wajib pada daftar besar (`tournaments`, `teams`, `posts`, `audit/history`, `chat messages`); composite index & FK index eksplisit di PostgreSQL.
4. **Pengujian & CI/CD:** `ruff check .`, `alembic upgrade head`, `seed.py` (2x idempotency pada PostgreSQL), `pytest -v` (201/201 lulus), Vitest `websocket-server` (7/7 lulus), Vitest `frontend` (12/12 lulus), `npm run lint`, dan `npm run build` lulus **100%**.

---

## 10. Detail Khusus Materi 7 (AI Evaluator) & Materi 8 (Retry/Fallback)

- **Rubrik Pendaftaran Individu:** `username` tidak kosong, `email` tidak kosong, `in_game_id` tidak kosong, `len(in_game_id) >= 4`.
- **Rubrik Pendaftaran Tim (`is_team=True`):** `team_name` tidak kosong, `leader_email` tidak kosong, `member_count >= team_size`, serta kelengkapan IGN roster.
- **Rubrik Laporan Hasil:** skor valid `int >= 0`, skor tidak seri (dilewati bila `allow_draw=True` untuk Round Robin), `evidence_url` tidak kosong, dan cocok pola `http://`/`https://`.
- **Retry & Fallback:** `RetryPolicy` exponential backoff (`base_delay = 0.5`), maks 3 retry (total 4 percobaan) hanya untuk `TransientServiceError`; fallback `LocalRuleFallbackEvaluator` bertanda `source: "fallback"` dan tercatat di `logs/*.json`.

---

## 11. Keamanan Sistem & Mitigasi Risiko

1. Validasi input ketat Pydantic (skema URL aman `http://`/`https://`, kekuatan password, batas `registration_fields`, batas pesan).
2. Hashing password `bcrypt` (`passlib`) + JWT HS256 berbatas waktu + `hmac.compare_digest` (`join_code`) + `crypto.timingSafeEqual` (`X-Internal-Key`).
3. Sliding-window rate limit pada `/api/auth/login`, `/api/auth/register`, dan chat.
4. RBAC berbasis DB + `users.is_active` + `tournament_staff` + `admin_override: true` pada `audit_logs.details`.
5. Isolasi namespace WebSocket (`tournament:{id}` publik vs `chat_tournament:{id}` privat).
6. Redaksi privasi `token` UUID, `custom_answers`, dan `join_code` dari respons publik.
7. Lock `SELECT ... FOR UPDATE` pada transaksi pendaftaran & approval di PostgreSQL.
8. Sanitasi error `422`/`500` dan guard tampilan akun demo pada build produksi.
9. CORS terbatas `CORS_ORIGINS`; kredensial di `.env` (masuk `.gitignore`).

---

## 12. Rancangan Skema Database Aktual (21 Tabel)

PostgreSQL dipilih karena integritas relasional kuat (FK, UNIQUE, CHECK kompatibel PostgreSQL & SQLite), dukungan tipe `JSON` native, transaksi ACID + row-level lock `FOR UPDATE`, dan integrasi matang dengan SQLAlchemy 2.x + Alembic.

- **Baseline (8):** `users`, `games`, `tournaments`, `registrations`, `matches`, `match_results`, `chat_messages`, `audit_logs`.
- **Tim (2):** `teams`, `team_members`.
- **Notifikasi & Chat Multi-Room (2):** `notifications`, `chat_rooms`.
- **Social Gaming (5):** `user_profiles`, `follows`, `posts`, `post_comments`, `post_likes`.
- **Operasional Esports Fase E (4):** `user_game_accounts`, `tournament_staff`, `tournament_announcements`, `content_reports`.

Detail lengkap kolom, constraint, indeks, dan rantai 9 migrasi Alembic (*single head* `e5c9a7b1f636`) tersedia di [ERD.md](ERD.md).

---

## 13. Roadmap Pengembangan (Seluruh Fase Selesai)

| Fase | Cakupan Utama | Status |
| :---: | :--- | :---: |
| 1–11 | Fondasi backend Materi 1–8, WebSocket & match chat, CI, ERD, Tim, Check-in/RR/Koreksi Skor, Notifikasi & Multi-Room Chat, Social, Seed, Frontend Next.js + `/csr` & `/ssr`, Dokumentasi Defense | ✅ Selesai |
| A | Keamanan WS (`chat_tournament:{id}`), perbaikan kontrak Socket.IO frontend, privasi `token`/RBAC `/api/dashboard`/expired JWT, rate limit auth, `change-password`, moderasi admin, `users.is_active` | ✅ Selesai |
| B | Status `cancelled` + jadwal, lock `FOR UPDATE`, `invite_code`/transfer/disband tim, anti-timpa/`confirm`/`disputed`/`reject`/`walkover`, fold seeding SE, `RoundScoring` seri, `total_rounds` BR dinamis, tie-breaker | ✅ Selesai |
| C | `MatchOut` diperkaya nama/skor/meta/ready, `StatusBadge` akurat, `BracketTree` 1v1 & BR, hapus dead control `Set ongoing` & raw JSON dump, form approval/BR/tim/profil/sosial lengkap | ✅ Selesai |
| D | `requirements.txt` UTF-8 LF tanpa `colorama`, config guard `DATABASE_URL`, `ck_matches_no_mixed_participants`, eliminasi N+1, pagination/filter, CI PostgreSQL 16 + Alembic + seed 2x, `GET /health/ready`, Docker Compose | ✅ Selesai |
| E | `user_game_accounts` + `roster_snapshot`, `tournament_staff`, `tournament_announcements`, `lobby_info`/`scheduled_at`/ready-up, *3rd place match*, `join_code` privat, Trophy Case, global search, `content_reports`, OpenGraph, approval/waitlist/custom fields | ✅ Selesai |
| F | Sinkronisasi final `PRD.md` v2.0, `API-Documentation.md`, `ERD.md`, dan audit verifikasi Bagian 8 (*Definition of Done*) | ✅ Selesai |

---

## 14. Pemetaan Kesiapan Oral Code Defense (12 Topik Soal)

| No | Topik Pertanyaan | Bukti Lokasi di BattleHub |
| :---: | :--- | :--- |
| 1 | `namedtuple`, `Counter`, `defaultdict`, `set` | `backend/audit_log/log_entry.py`, `backend/audit_log/memory_tracker.py` |
| 2 | Lima prinsip SOLID | `formats/` (OCP), `scoring/` (LSP), `reports.py` (ISP), `notifier.py` & `TournamentService` (SRP/DIP) |
| 3 | Interface & Dependency Injection | `ILogTracker`, `ITournamentFormat`, `IScoringStrategy`, `INotifier`, `IAIEvaluator`, `IRateLimiter`, `presentation/dependencies.py` |
| 4 | Git branch, commit, merge `--no-ff`, tag | Riwayat `main`, branch fitur, tag `v1.0.0`, dual remote `origin` & `upstream` |
| 5 | Presentation vs Business Logic vs Data Access | `backend/presentation/`, `backend/business_logic/`, `backend/data_access/` |
| 6 | Desain DB & koneksi ke backend | `backend/models/entities.py`, `backend/database.py`, `database/migrations/`, `docs/ERD.md` |
| 7 | Validasi FastAPI & Pydantic | `backend/schemas/api_schemas.py`, `backend/presentation/handlers.py` |
| 8 | AI Evaluator & validasi data | `backend/ai_evaluator/checks.py`, `mock_evaluator.py`, `schemas.py`, `service.py` |
| 9 | Mekanisme retry & fallback | `backend/retry_fallback/caller.py`, `policy.py`, `event_log.py`, `fallback_evaluator.py` |
| 10 | WebSocket real-time & isolasi room | `websocket-server/src/app.js`, `backend/realtime/publisher.py`, `POST /internal/events`, `GET /internal/live-stats` |
| 11 | Perbedaan CSR dan SSR | `frontend/src/app/csr/page.tsx` vs `frontend/src/app/ssr/page.tsx` |
| 12 | Fungsi LCP dan FCP dalam performa | `docs/Lighthouse-Report.md` (audit Chrome Lighthouse Fast 3G) |

---

## 15. Acceptance Criteria Ringkas (Definisi Selesai)

- Seluruh 10 materi praktikum dan seluruh item `updated_v2.md` Bagian 8 berstatus **PASS**.
- Seluruh endpoint menghasilkan status HTTP tepat (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `422`, `429`, `502`, `503`, `500` aman).
- Isolasi WS `tournament:{id}` vs `chat_tournament:{id}` teruji otomatis; seluruh halaman real-time menerima update live tanpa refresh manual.
- `ruff check .`, `alembic upgrade head` (PostgreSQL), `seed.py` (2x idempotent di PostgreSQL), `pytest -v` (201/201), `npm test` (`websocket-server` & `frontend`), `npm run lint`, dan `npm run build` lulus **100%**.
- `docs/PRD.md` (v2.0 Final), `docs/API-Documentation.md`, dan `docs/ERD.md` (21 tabel, head `e5c9a7b1f636`) sinkron 100% dengan codebase aktual.
