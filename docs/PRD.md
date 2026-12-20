# Project Requirement Document (PRD) — BattleHub

**Versi:** 1.3 (Scope Penuh — Final, Baseline `ecc5e05`)  
**Tanggal:** 20 Desember 2026  
**Mata Kuliah:** Tugas Besar Pemrograman Lanjutan (Tubes Pemlan)  
**Repository Kerja (`origin`):** `https://github.com/nauvalrahidan123-lab/tubes-pemlan`  
**Repository Akhir Kelompok (`upstream`):** `https://github.com/MunMun12032006/battlehub`  
**Status Baseline Kode:** Branch `main` @ commit `ecc5e05` (7 branch `feat/*` ter-merge: `feat/audit-log` s/d `feat/websocket`, tag `v1.0.0`) — fondasi backend Materi 1–8 + fondasi WebSocket & match chat Materi 9 (`backend/realtime/publisher.py`, `backend/business_logic/chat_service.py`, `websocket-server/src/app.js`) sudah selesai dan ter-merge via `--no-ff`. Dokumen ini menjadi acuan resmi untuk penyempurnaan backend (social, tim, check-in, koreksi skor, notifikasi persisten, chat multi-room, perluasan WebSocket), `frontend` (Next.js + TypeScript), dokumentasi teknis, pengujian (Pytest + Vitest), dan CI/CD.

---

## 1. Nama Aplikasi

**BattleHub: Platform Social Gaming dan Manajemen Turnamen Esports Multi-Game**

---

## 2. Latar Belakang

Ekosistem esports dan komunitas gaming amatir maupun kampus berkembang pesat di berbagai genre—mulai dari MOBA, FPS, Battle Royale, Fighting, Sports, hingga Strategy/Card Game. Namun, penyelenggaraan turnamen komunitas saat ini masih terpecah di banyak alat: formulir pendaftaran terpisah, bracket di spreadsheet atau layanan pihak ketiga, koordinasi pertandingan di grup chat lain, dan aktivitas komunitas tidak terhubung dengan rekam jejak kompetisi.

BattleHub hadir sebagai aplikasi web terintegrasi yang menggabungkan **manajemen turnamen esports multi-game** dan **fitur sosial komunitas gaming** dalam satu platform. Sistem dirancang *game-agnostic* melalui konfigurasi pada tabel `games`, sehingga mendukung berbagai genre tanpa mengubah kode inti, dengan alur pelaporan hasil manual dan verifikasi oleh organizer.

---

## 3. Permasalahan

1. **Alat yang terfragmentasi:** Organizer dan pemain harus berpindah-pindah antara formulir pendaftaran, pengelola bracket, grup chat, dan media sosial komunitas.
2. **Ketergantungan pada satu jenis game:** Banyak platform turnamen sederhana tidak fleksibel terhadap tipe peserta (individu vs tim) maupun sistem penilaian (menang-kalah, skor ronde, poin placement + kill).
3. **Minimnya transparansi dan jejak audit:** Perubahan status turnamen, verifikasi hasil, dan koreksi skor sering tidak tercatat dengan rapi (*before/after* dan alasan) sehingga rawan sengketa.
4. **Pembaruan informasi yang lambat:** Peserta dan penonton harus me-refresh halaman secara manual untuk melihat perubahan skor, bracket, atau notifikasi terbaru.
5. **Kualitas data pendaftaran dan laporan hasil yang tidak seragam:** Organizer harus memeriksa kelengkapan data (`in_game_id`) dan bukti hasil (`evidence_url`) secara manual.

---

## 4. Tujuan Pengembangan

1. Membangun aplikasi web terintegrasi menggunakan **Python (FastAPI + SQLAlchemy + Alembic + PostgreSQL)**, **Node.js + Socket.IO**, dan **Next.js (App Router) + TypeScript + Tailwind CSS**.
2. Menyediakan sistem turnamen fleksibel berbasis konfigurasi `games` dengan 3 format utama: **Single Elimination**, **Round Robin**, dan **Battle Royale Points**.
3. Menyediakan fitur **social gaming** (profil, follow, feed, komentar, like, tim/squad), **chat room-based** (`match`, `tournament`, `team`), **notifikasi persisten + real-time**, **monitoring pengguna online**, dan **server push berkala setiap 5 detik**.
4. Mengimplementasikan seluruh **10 materi praktikum Tubes Pemlan** secara natural di dalam proses bisnis aplikasi.
5. Menjamin keamanan aplikasi, validasi berlapis, penanganan error yang aman, auditabilitas perubahan data penting, pengujian otomatis (Pytest & Vitest), serta dokumentasi siap **Oral Code Defense**.

---

## 5. Target Pengguna & Kebijakan Peran (RBAC)

| Aktor / Peran | Deskripsi | Hak Akses Utama |
| :--- | :--- | :--- |
| **Guest** | Pengunjung tanpa login. | Melihat katalog game, daftar & detail turnamen publik, bracket, leaderboard, feed publik, profil publik, tim publik, serta halaman `/csr` dan `/ssr`. |
| **Player** | Pengguna terdaftar (`role = "player"`). | Mengelola profil & follow, post/komentar/like, membuat/bergabung tim/squad, mendaftar turnamen (individu/tim) & membatalkan pendaftaran saat `open`, check-in, melapor hasil match sendiri, menggunakan chat room sesuai keanggotaan, menerima notifikasi, melihat riwayat turnamen. |
| **Organizer** | Pengguna terdaftar (`role = "organizer"`). | Membuat game & turnamen, mengelola turnamen **miliknya sendiri**, mengubah status, memicu AI Evaluator, memulai turnamen, memverifikasi hasil, mengoreksi skor saat `ongoing` dengan alasan tercatat, melihat dashboard, laporan, ekspor CSV/JSON, dan audit log. **Boleh mendaftar sebagai peserta di turnamen organizer lain**, tetapi **dilarang mendaftar di turnamen buatannya sendiri**. |
| **Admin** | Pengelola sistem (`role = "admin"`, tidak dapat dipilih lewat registrasi publik). | Memiliki hak supervisi penuh: mengelola game, melakukan aksi organizer pada turnamen mana pun bila diperlukan (seluruh aksi supervisi tetap tercatat di `audit_logs`), melihat dashboard, dan memantau audit log. **Dilarang mendaftar sebagai peserta turnamen (`403 PermissionDeniedError`)**. |

> **Catatan keselarasan kode:** Saat ini `_require_organizer` di `backend/business_logic/tournament_service.py` hanya memeriksa `tournament.organizer_id != actor_id`. Pada implementasi lanjutan (Fase 5), cek akses perlu menerima peran `admin` sebagai *supervisory override*.

---

## 6. Ruang Lingkup Sistem (*In Scope*)

1. **Autentikasi & Otorisasi:** Register (`player`/`organizer`), Login JWT HS256 (disimpan di `localStorage` pada frontend), `/api/auth/me`, RBAC berbasis DB.
2. **Konfigurasi Multi-Game (`games`):** `participant_type` (`individual`/`team`), `team_size`, `scoring_type` (`win_loss`/`round_score`/`battle_royale_points`), `default_best_of`, `points_config` (JSON).
3. **Social Gaming:**
   - Profil gamer (`display_name`, `bio`, `avatar_url`, `favorite_game_id`, ringkasan statistik).
   - Follow / unfollow (+ daftar followers/following, larangan *self-follow*).
   - Gaming feed (buat/lihat/hapus post milik sendiri, filter per `game_id`, komentar, like/unlike, pagination).
   - Tim/squad (buat tim, tambah anggota langsung lewat `username` oleh kapten + notifikasi, keluarkan anggota, keluar tim, profil tim & anggota).
4. **Manajemen Turnamen:**
   - CRUD turnamen, aturan (`rules`), deskripsi, `max_participants`, validasi kompatibilitas format vs `scoring_type`, state machine status.
   - Format: **Single Elimination**, **Round Robin** (mendukung seri), **Battle Royale Points**.
   - Pendaftaran **individu/tim** + UUID `token` + `in_game_id` + pembatalan daftar saat `open`.
   - **Check-in** peserta/tim pada status `check_in` + filter otomatis saat `start_tournament`.
   - Bracket/jadwal otomatis + *bye* otomatis pada Single Elimination.
   - Lapor hasil (+ `evidence_url`), verifikasi organizer, input ronde Battle Royale (`/placements`).
   - **Koreksi skor oleh organizer/admin** (1v1 & Battle Royale, **hanya saat status turnamen `ongoing`**) dengan `reason` wajib dan pencatatan *before/after* di `audit_logs`.
   - Transisi `ongoing -> finished` hanya diizinkan bila **seluruh match sudah `verified`**.
   - Leaderboard (mendukung menang/seri/kalah/poin), laporan ringkasan, ekspor CSV/JSON, dan **riwayat turnamen/pertandingan** per user & per tim.
5. **Chat Room-Based:**
   - `match` room (anggota kedua peserta/tim + organizer/admin; *read-only* untuk `POST` setelah `verified`, tetap bisa `GET` riwayat).
   - `tournament` lobby room (peserta/anggota tim terdaftar + organizer/admin).
   - `team` room (anggota tim/squad).
   - Relasi `chat_rooms` menggunakan FK eksplisit (`match_id`, `tournament_id`, `team_id`) + `CHECK` tepat satu terisi.
   - Batas 1–500 karakter, rate limit sederhana (maks 5 pesan / 10 detik per user), riwayat `limit=50`.
6. **Real-Time & Monitoring (Node.js + Socket.IO):**
   - Fondasi publisher sudah ada di `backend/realtime/publisher.py` (`IEventPublisher`, `HttpEventPublisher`, `ResilientPublisher` dengan `ResilientCaller`, dan `RealtimeNotifier`).
   - Pembaruan bracket/skor (`tournament_update`), notifikasi (`notification`, persisten di DB + push live), pesan chat room (`chat_message`), pesan publik (`public_message`), dan payload awal (`init`) dengan timestamp.
   - Jumlah klien aktif online (`online_count` per koneksi/tab, opsional tambahan `unique_users`) secara real-time saat klien terhubung/terputus.
   - Server push berkala otomatis setiap **5 detik** (`setInterval`, event `server_push`; saat ini masih simulasi, pada Fase 7 ditingkatkan untuk mengambil statistik dari endpoint internal **`GET /internal/live-stats`** di luar `/api/*` agar tidak mengotori audit log, dengan fallback ke simulasi bila API tidak tersedia).
   - Demo standalone sudah tersedia di `websocket-server/public/index.html`; halaman monitoring terintegrasi akan dibuat di Next.js frontend.
7. **AI Evaluator (Mock & Swappable):**
   - Validasi skema Pydantic `GradingSummary` (`grade`: A–D, `similarity_score`: 0.0–1.0, `notes`).
   - Evaluasi kelengkapan pendaftaran dan laporan hasil melalui interface `IAIEvaluator` + DI (adaptasi `allow_draw=True` untuk laporan seri Round Robin).
   - *(Opsional/pengembangan)*: moderasi teks sederhana pada chat room.
8. **Retry, Exponential Backoff & Fallback:**
   - `ResilientCaller`: maks **3 retry** setelah percobaan awal untuk `TransientServiceError`, berhenti langsung pada `PermanentServiceError`.
   - Fallback lokal bertanda (`source: "fallback"`) + pencatatan *structured JSON log* di `logs/*.json`.
9. **Audit Log:**
   - Pencatatan request `/api/*` di `MemoryLogTracker` (`namedtuple`, `Counter`, `defaultdict(list)`, `set`) dan tabel `audit_logs`.
   - Pencatatan eksplisit + payload JSON `details` (`old_value`, `new_value`, `reason`) untuk perubahan status turnamen, verifikasi hasil, dan koreksi skor.
10. **CSR, SSR & Lighthouse:**
    - Rute publik `/csr` dan `/ssr` di Next.js (App Router + TypeScript) dengan data sebanding (daftar turnamen publik & ringkasan leaderboard).
    - Pengukuran Chrome Lighthouse dengan **throttling Fast 3G** (diatur eksplisit melalui DevTools, bukan default Slow 4G) untuk FCP, LCP, dan Performance Score + tabel & analisis.
11. **Dashboard, Laporan & Dokumentasi:**
    - Dashboard statistik, laporan teks (`IReportGenerator`), ekspor CSV/JSON (`IDataExporter`).

---

## 7. Batasan Sistem (*Out of Scope* / Fitur yang Dibuang)

1. **Double Elimination** dan **Swiss** format.
2. **Direct Message (DM) / chat 1-ke-1**, termasuk *unread count*, *typing indicator*, *read receipt*, edit/hapus pesan, dan kirim gambar.
3. **Friend Request** dua arah (digantikan oleh **Follow** satu arah).
4. **Alur undangan/terima anggota tim (invite/accept)** — digantikan penambahan anggota langsung oleh kapten lewat `username` (+ notifikasi, anggota boleh keluar).
5. **Komunitas terpisah per game** (digantikan oleh **filter feed per `game_id`**).
6. **Integrasi API ke server game eksternal** (pick/ban hero, map veto, dll. ditulis di `rules`).
7. **Sistem pembayaran / hadiah uang nyata** dan sistem *achievement* kompleks.
8. **Upload file biner/gambar** (`avatar_url`, `evidence_url`, `image_url` menggunakan URL string tervalidasi `http://` atau `https://`).

---

## 8. Functional Requirements (FR)

Legenda status terhadap repo saat ini (`main` @ `ecc5e05`):
- **✅ Selesai** — sudah diimplementasikan & teruji di backend.
- **🟡 Sebagian** — fondasi ada, perlu penyesuaian skema/aturan/endpoint.
- **❌ Belum** — belum diimplementasikan.

### 8.1 Autentikasi, Profil & Follow

| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-01 | Registrasi akun (`username`, `email`, `password`, `role`: `player`/`organizer`) dengan bcrypt hash & cek duplikasi. | Guest | ✅ |
| FR-02 | Login dengan JWT HS256 berbatas waktu dan pesan error seragam untuk email/password salah. | Guest | ✅ |
| FR-03 | Endpoint akun aktif (`GET /api/auth/me`). | Authenticated | ✅ |
| FR-04 | Lihat & perbarui profil gamer (`display_name` ≤60 char, `bio` ≤300 char, `avatar_url` aman, `favorite_game_id`) serta ringkasan statistik bermain. | Player, Organizer | ❌ |
| FR-05 | Follow/unfollow pemain lain + daftar followers/following dengan pagination. Sistem menolak *self-follow* (`422`/`409`). | Player, Organizer | ❌ |

### 8.2 Gaming Feed

| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-06 | Buat, lihat daftar (urut terbaru, pagination, filter `game_id`), detail, dan hapus post milik sendiri (`content` 1–1000 char, `image_url` opsional aman). | Player, Organizer | ❌ |
| FR-07 | Tambah komentar (`content` 1–500 char) pada post & hapus komentar milik sendiri. | Player, Organizer | ❌ |
| FR-08 | Like/unlike post (unique composite `post_id + user_id`, counter akurat). | Player, Organizer | ❌ |

### 8.3 Tim / Squad

| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-09 | Buat tim/squad (`name` 3–80 char, `tag` 2–10 char, `game_id`, `description` ≤500 char); pembuat otomatis menjadi `leader`. | Player, Organizer | ❌ |
| FR-10 | Kapten **langsung menambahkan anggota berdasarkan `username`** (tanpa alur undangan/terima); anggota yang ditambahkan menerima notifikasi dan boleh keluar secara sukarela. Kapten juga dapat mengeluarkan anggota (keluar/keluarkan dicegah jika tim sedang terdaftar di turnamen `check_in`/`ongoing` dan jumlah anggota menjadi `< game.team_size`). | Player (Leader/Member) | ❌ |
| FR-11 | Daftar & detail profil tim beserta daftar anggota. | Guest, Authenticated | ❌ |

### 8.4 Game & Turnamen

| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-12 | Katalog/detail game & tambah game baru (`participant_type`, `team_size`, `scoring_type`, `default_best_of`, `points_config`). | Organizer, Admin, Guest | ✅ |
| FR-13 | Buat turnamen (`single_elimination`, `round_robin`, `battle_royale_points`), `rules`, `description`, `max_participants` (2–128). **Validasi kompatibilitas format vs `scoring_type`:** format `battle_royale_points` **hanya** untuk game dengan `scoring_type = "battle_royale_points"`; format `single_elimination` dan `round_robin` **hanya** untuk `win_loss` atau `round_score` (ketidakcocokan ditolak `422 InvalidInputError`). | Organizer, Admin | 🟡 *(validasi kompatibilitas format vs `scoring_type` belum ada)* |
| FR-14 | Ubah metadata turnamen saat `draft`/`open`; hapus turnamen hanya saat `draft`. | Organizer, Admin | 🟡 *(organizer ✅, supervisory override `admin` belum di `_require_organizer`)* |
| FR-15 | Ubah status turnamen sesuai state machine (`draft -> open -> check_in -> ongoing -> finished`, atau `open -> ongoing`). Transisi **`ongoing -> finished` hanya diizinkan jika seluruh match dalam turnamen berstatus `verified`** (selain itu `409 BusinessRuleError`). Setiap perubahan status tercatat di `audit_logs.details` (`old_value`, `new_value`). | Organizer, Admin | 🟡 *(guard semua match verified, override `admin`, & log JSON details belum ada)* |
| FR-16 | Pendaftaran individu (`open`, slot belum penuh, belum terdaftar, bukan organizer turnamen sendiri, dan **`admin` dilarang mendaftar `403`**) dengan UUID `token` & `in_game_id`, serta **batal daftar** (`DELETE /api/tournaments/{id}/register`) saat status `open` (**individu: pemilik, tim: `leader`**). | Player, Organizer *(kecuali turnamen sendiri)* | 🟡 *(daftar ✅, larangan org daftar sendiri, larangan admin, & batal daftar ❌)* |
| FR-17 | Pendaftaran tim oleh `leader` (`team_id`) untuk game `participant_type = "team"`: **`team.game_id` wajib sama dengan `tournament.game_id`**, jumlah anggota wajib antara **`game.team_size` hingga `game.team_size + 2`** (maks 2 cadangan), **game individu menolak pendaftaran `team_id` dan game tim menolak pendaftaran individu**, tim tidak duplikat, **tidak ada anggota yang sudah terdaftar di tim lain** pada turnamen yang sama (validasi service layer), dan `admin` dilarang ikut bertanding. | Player / Organizer (`leader`) | ❌ |
| FR-18 | **Check-in** peserta/tim saat status `check_in` (`POST /api/tournaments/{id}/check-in`; **individu: pemilik pendaftaran, tim: `leader`**). Saat `start_tournament`: jika status `check_in`, hanya peserta `checked_in = true` yang masuk bracket/jadwal; jika jumlahnya `< 2`, sistem menolak dengan `409 BusinessRuleError`. | Player / Organizer (pemilik / `leader`), Organizer (start) | 🟡 *(kolom & status ada, endpoint & filter ❌)* |
| FR-19 | `start_tournament` membentuk bracket/jadwal sesuai format + *bye* otomatis pada Single Elimination. | Organizer, Admin | 🟡 *(adaptasi `team_id`, override `admin`, & filter check-in ❌)* |
| FR-20 | Lapor hasil match (`score_p1`, `score_p2`, `evidence_url` aman) saat `ongoing` & match belum `verified`. **Individu: `player1`/`player2`; tim: anggota terdaftar mana pun dari tim yang bertanding**. | Player / Organizer (peserta / anggota tim) | 🟡 *(adaptasi `team_id` & anggota tim ❌)* |
| FR-21 | Verifikasi hasil match 1v1 (`/matches/{id}/verify`). Pada **Single Elimination**, hasil seri ditolak dan pemenang otomatis maju ke `next_match_id`. Pada **Round Robin**, **seri diperbolehkan** (`winner_id = None`, `winner_team_id = None`). | Organizer, Admin | 🟡 *(adaptasi *draw* Round Robin, override `admin`, & `team_id` ❌)* |
| FR-22 | Input ronde Battle Royale (`/matches/{id}/placements`): semua peserta/tim terdaftar muncul tepat 1 kali, placement unik. | Organizer, Admin | 🟡 *(adaptasi `team_id` & override `admin` ❌)* |
| FR-23 | **Koreksi/ubah skor oleh organizer/admin** (**hanya saat status turnamen `ongoing`**) dengan `reason` wajib (5–300 char): `PATCH /api/matches/{id}/score` (untuk 1v1, sebelum/sesudah `verified`) dan `PATCH /api/matches/{id}/placements` (untuk Battle Royale). Pada Single Elimination, koreksi yang **mengubah pemenang** ditolak `409` jika `next_match` sudah `reported`/`verified`. Semua koreksi menyimpan `old_value`, `new_value`, dan `reason` di `audit_logs.details`. | Organizer, Admin | ❌ |
| FR-24 | **Leaderboard** turnamen (`rank`, `participant_id`, `name`, `played`, `wins`, `draws`, `losses`, `points`): SE (+1/menang), Round Robin (menang=3, seri=1, kalah=0), Battle Royale (akumulasi poin placement + kills). | Guest, Authenticated | 🟡 *(field `draws`/`losses` & poin RR perlu dilengkapi)* |
| FR-25 | **Riwayat turnamen & pertandingan** per user (`GET /api/users/{id}/history`) dan per tim (`GET /api/teams/{id}/history`). | Guest, Authenticated | ❌ |

### 8.5 Chat Room-Based

| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-26 | Tabel `chat_rooms` dengan **FK eksplisit nullable** `match_id` (`matches.id`), `tournament_id` (`tournaments.id`), `team_id` (`teams.id`) + `room_type` (`match`/`tournament`/`team`) + **`CHECK` tepat satu FK terisi** + `UNIQUE` per kolom FK (tanpa `ref_id` tanpa FK, demi integritas Materi 5). Tabel `chat_messages` merujuk `room_id` (FK ke `chat_rooms.id`). Akses diverifikasi dari data keanggotaan yang ada. | Authenticated | 🟡 *(saat ini `chat_messages` langsung ke `match_id`)* |
| FR-27 | Kirim pesan (1–500 char, rate limit maks **5 pesan / 10 detik per user** → `429 RateLimitError`) dan baca riwayat (`limit=50`). Pada `match` room setelah match `verified`: **`POST` ditolak `409` (*read-only*)**, sedangkan **`GET` tetap diizinkan**. | Authenticated (Member/Organizer/Admin) | 🟡 *(match chat `GET/POST /api/matches/{id}/chat`, 500 char, rate limit 5/10s `429`, read-only after verified ✅ di `ecc5e05`; perlu migrasi ke multi-room `/api/chat/rooms/{id}/messages` untuk `tournament` & `team`)* |
| FR-28 | Setiap pesan yang tersimpan di FastAPI diteruskan ke Node.js Socket.IO melalui `POST /internal/events` berheader `X-Internal-Key` (`INTERNAL_API_KEY`, dicek dengan `crypto.timingSafeEqual`) untuk di-broadcast ke room terkait beserta timestamp. | Sistem (Backend + WS) | 🟡 *(broadcast `chat_message` di match room & `POST /internal/events` `X-Internal-Key` ✅; perlu perluasan untuk `tournament` & `team` room)* |

### 8.6 Real-Time Monitoring & Notifikasi

| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-29 | Notifikasi persisten di tabel `notifications` (`user_id`, `title`, `message`, `type`, `is_read`, `created_at`) dengan endpoint daftar & tandai terbaca (`PATCH /api/notifications/{id}/read`, `read-all`). | Authenticated | 🟡 *(`RealtimeNotifier` ✅; tabel `notifications` persisten & endpoint read/read-all ❌)* |
| FR-30 | Node.js + Socket.IO memvalidasi JWT saat handshake (via `/api/auth/me`) dan menyediakan `POST /internal/events` berheader `X-Internal-Key` (`INTERNAL_API_KEY`). FastAPI menyediakan **`GET /internal/live-stats` di luar prefix `/api/*`** (agar `audit_middleware` mengabaikannya dan polling berkala tidak mencemari audit log), juga dilindungi `X-Internal-Key` (`INTERNAL_API_KEY`), untuk diambil Node.js tiap 5 detik sebagai data `server_push`. | Sistem | 🟡 *(Socket.IO auth middleware via `/api/auth/me` & `POST /internal/events` `X-Internal-Key` ✅; `GET /internal/live-stats` di luar `/api/*` ❌)* |
| FR-31 | Kontrak event Socket.IO baku: `online_count` (**jumlah klien/tab aktif** sesuai soal "jumlah klien aktif", opsional disertai `unique_users` sebagai informasi tambahan), `server_push` (otomatis setiap **5 detik** via `setInterval`, saat ini simulasi dan akan mengambil `GET /internal/live-stats` + fallback simulasi), `tournament_update`, `notification`, `chat_message`, `public_message`, `init`. Semua payload menyertakan `timestamp` ISO-8601. | Sistem | 🟡 *(`online_count`, `server_push` 5 detik simulasi, `tournament_update`, `notification`, `chat_message` ✅; perlu data nyata `GET /internal/live-stats`, `unique_users` opsional, & room `team:{id}`)* |
| FR-32 | Halaman monitoring real-time di frontend menampilkan status koneksi WebSocket, jumlah klien online (`online_count` & opsional `unique_users`), riwayat event/pesan, dan data `server_push` 5 detik. | Authenticated | 🟡 *(demo standalone `websocket-server/public/index.html` ✅; halaman monitoring terintegrasi di Next.js frontend ❌)* |

### 8.7 AI Evaluator, Retry/Fallback, Dashboard, Laporan & Audit Log

| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-33 | Evaluasi kelengkapan registrasi (`POST /api/registrations/{id}/evaluate`) & laporan match (`POST /api/matches/{id}/evaluate`) lewat `IAIEvaluator` dan validasi Pydantic `GradingSummary` (grade A–D, `similarity_score` 0.0–1.0, `notes`). *(Perlu penyesuaian `allow_draw=True` di `checks.py` untuk laporan seri Round Robin.)* | Organizer, Admin | 🟡 *(adaptasi `allow_draw` RR & override `admin`)* |
| FR-34 | `ResilientCaller` dengan exponential backoff (maks 3 retry hanya untuk `TransientServiceError`), fallback `LocalRuleFallbackEvaluator` bertanda `source: "fallback"`, dan structured JSON log (`logs/*.json`). | Sistem | ✅ |
| FR-35 | Dashboard statistik (`GET /api/dashboard`), laporan ringkasan turnamen (`GET /api/tournaments/{id}/report`), dan endpoint ekspor leaderboard CSV/JSON (`?format=csv|json`) memakai `IDataExporter`. | Authenticated / Organizer | 🟡 *(ekspor endpoint ❌)* |
| FR-36 | Audit log request `/api/*` di memori + DB (`audit_logs` + kolom `details` JSON), endpoint `/api/audit/summary` & `/api/audit/history`. | Organizer, Admin | 🟡 *(kolom `details` JSON ❌)* |

### 8.8 Frontend Web, CSR & SSR

| ID | Kebutuhan Fungsional | Aktor | Status |
| :--- | :--- | :--- | :---: |
| FR-37 | Frontend **Next.js (App Router) + TypeScript + Tailwind CSS** (JWT di `localStorage`, SSR khusus halaman publik) mencakup: Auth, Home/Feed, Profil, Tim, Katalog Game, Turnamen (list, detail, bracket, check-in, lapor/verifikasi/koreksi skor, AI Evaluator, leaderboard + ekspor, riwayat, chat room), Dashboard Organizer, Audit Log, Notifikasi, Monitoring WS. | Guest, Player, Organizer, Admin | ❌ |
| FR-38 | Rute publik `/csr` (Client-Side Rendering: fetch dari browser, wajib ada *loading state* & error handling) dan `/ssr` (Server-Side Rendering: data utama hadir langsung di HTML awal / *View Source*, memanggil backend lewat `API_URL_INTERNAL`) menampilkan **daftar turnamen publik & ringkasan leaderboard** yang sebanding. Audit Chrome Lighthouse dilakukan dengan mengatur throttling **Fast 3G** secara eksplisit di DevTools (bukan default Slow 4G). | Guest, Authenticated | ❌ |

---

## 9. Non-Functional Requirements (NFR) Terukur

1. **Arsitektur & Kualitas Kode:** Pemisahan ketat `presentation/`, `business_logic/`, `data_access/`, `models/`, `schemas/`, menerapkan 5 prinsip SOLID.
2. **Keandalan & Error Handling (selaras dengan `backend/presentation/handlers.py`):**
   - `400` (`DomainError` umum), `401` (`AuthenticationError`), `403` (`PermissionDeniedError`), `404` (`NotFoundError`), `409` (`BusinessRuleError`), `422` (`InvalidInputError` / validasi Pydantic), `429` (`RateLimitError` / `rate_limited`), `502` (`EvaluationOutputError`), `503` (`ServiceUnavailableError`), dan `500` (error sistem ter-sanitasi tanpa membocorkan detail sensitif).
3. **Performa & Pengukuran:**
   - Respons endpoint CRUD standar pada environment lokal target **< 500 ms** (dataset dev/demo).
   - Push berkala Socket.IO berjalan setiap **5 detik** (`setInterval(fn, 5000)`) melalui `GET /internal/live-stats` (bebas polusi audit log).
   - Pagination/batas wajib pada daftar besar (`audit/history` default 50 max 200; `chat messages` default 50; `feed` default 20).
   - Halaman `/csr` dan `/ssr` diaudit menggunakan **Google Chrome Lighthouse dengan throttling Fast 3G diatur eksplisit lewat DevTools** (bukan default Slow 4G); FCP, LCP, dan Performance Score dicatat dalam tabel perbandingan + screenshot + analisis teknis di `docs/Lighthouse-Report.md`.
4. **Pengujian & CI/CD:**
   - **Backend (Pytest):** seluruh **8 kategori unit test wajib** (proses sukses, proses gagal, validasi input, custom exception, implementasi SOLID, database, API, retry/fallback) lulus **100%**.
   - **JavaScript/TypeScript (Vitest):** unit test untuk helper/logika `websocket-server/` dan komponen/utilitas `frontend/` lulus **100%**.
   - **GitHub Actions** (`.github/workflows/ci.yml`): menggunakan **Python 3.12** dan **`ruff`** (didaftarkan di `backend/requirements-dev.txt` dengan aturan lint minimal agar kode baseline lolos), menjalankan `pytest`, tes **Vitest**, dan build Next.js (`npm run build`) pada setiap push/PR ke `main`.
   - Pengujian WebSocket diverifikasi dengan minimal **2 klien/tab browser bersamaan**.

---

## 10. Detail Khusus Materi 7 (AI Evaluator) & Materi 8 (Retry/Fallback)

### 10.1 Rubrik `MockAIEvaluator` (Materi 7 — selaras dengan `backend/ai_evaluator/checks.py`)
Setiap jenis evaluasi menjalankan **4 pemeriksaan** bernilai sama (`score = round(passed / 4, 2)`):
- **Evaluasi Pendaftaran (`registration_checks`):**
  1. `username` tidak kosong
  2. `email` tidak kosong
  3. `in_game_id` tidak kosong
  4. `len(in_game_id) >= 4`
- **Evaluasi Laporan Hasil (`match_report_checks`):**
  1. Skor valid (`score_p1`, `score_p2` bertipe `int` dan `>= 0`)
  2. Skor tidak seri (`score_p1 != score_p2`) — **dilewati/diadaptasi saat `allow_draw=True` untuk format Round Robin** agar laporan seri yang sah tidak kena penalti
  3. `evidence_url` tidak kosong
  4. `evidence_url` cocok pola URL `http://` atau `https://`
- **Ambang Grade (`score_to_grade`):** **A** ≥ `0.9`, **B** ≥ `0.7`, **C** ≥ `0.5`, **D** < `0.5`.
- **Kontrak Output:** seluruh respons evaluator—baik utama maupun fallback—**wajib lolos validasi `GradingSummary`** sebelum dikembalikan API; output cacat dilempar sebagai `EvaluationOutputError` (`502`, atau diperlakukan sebagai `TransientServiceError` pada alur resilient).
- **4 Skenario Uji Wajib Materi 7:**
  1. Evaluasi berhasil dan mengembalikan nilai yang masuk akal.
  2. Output sesuai skema Pydantic `GradingSummary` (`grade` A–D, `similarity_score` 0.0–1.0, `notes`).
  3. Output tidak valid ditolak (`EvaluationOutputError` / HTTP `502` atau memicu retry → fallback).
  4. Pergantian implementasi `IAIEvaluator` tanpa mengubah kode internal `EvaluationService` (DI).

### 10.2 Skenario Uji Wajib Retry & Fallback (Materi 8)
Parameter default `RetryPolicy`: *exponential backoff* (`base_delay = 0.5`), maks **3 retry** setelah percobaan awal (total maks 4 percobaan), hanya untuk `TransientServiceError`:
1. Layanan berhasil pada percobaan pertama (`attempts = 1`, `source = "ai"`).
2. Layanan gagal sementara lalu berhasil pada retry berikutnya (`attempts > 1`, `source = "ai"`).
3. Layanan gagal hingga seluruh retry habis (`attempts = 4`).
4. Fallback berhasil memberikan hasil bertanda (`source = "fallback"`, `fallback_activated = true` di `logs/*.json`).

---

## 11. Keamanan Sistem & Mitigasi Risiko

### 11.1 Pemenuhan 10 Ketentuan Keamanan Minimal
1. Validasi input backend via Pydantic (termasuk **validasi skema URL aman** hanya `http://` atau `https://`, menolak `javascript:`/`data:`).
2. Password hashing dengan `bcrypt` (`passlib`).
3. Autentikasi JWT (`HS256`) dengan masa berlaku (`ACCESS_TOKEN_MINUTES`) + handshake auth pada Socket.IO.
4. Otorisasi berbasis peran (`require_roles`) dan kepemilikan/keanggotaan (`_require_organizer`, anggota tim/room); peran dibaca dari DB.
5. Pencegahan SQL Injection via SQLAlchemy ORM (*parameterized query*).
6. Konfigurasi CORS terbatas pada `CORS_ORIGINS`.
7. Kredensial disimpan di `.env` root (backend & websocket-server) dan `frontend/.env.local` (frontend).
8. `.env`, `frontend/.env.local`, dan `logs/*.json` masuk `.gitignore`.
9. Password, JWT, dan `SECRET_TOKEN` tidak pernah ditulis ke log maupun error response.
10. Error handler global menyembunyikan stack trace (`500`) dan field `input` (`422`).

### 11.2 Risiko Keamanan Utama & Mitigasi

| No | Risiko | Dampak | Mitigasi |
| :---: | :--- | :--- | :--- |
| 1 | **Privilege Escalation / Broken Access Control** | Player mengubah role, organizer mengedit turnamen lain, atau non-anggota membaca chat room privat. | Role `admin` ditolak pada register publik; RBAC dibaca ulang dari DB; verifikasi kepemilikan/keanggotaan di service layer; `admin` dilarang ikut bertanding. |
| 2 | **Brute Force, Spoofing Event WS & Kebocoran Token** | Pengambilalihan akun, injeksi broadcast palsu, atau akses endpoint internal tanpa izin. | bcrypt + pesan login seragam + JWT expiry + header rahasia `X-Internal-Key` (`INTERNAL_API_KEY`, dicek dengan `crypto.timingSafeEqual`) pada **`POST /internal/events`** dan **`GET /internal/live-stats`**. |
| 3 | **XSS (Feed/Chat/URL), SQL Injection & Error Leakage** | Eksekusi skrip di browser pengguna, kebocoran data DB, atau ekspos detail server. | ORM parameterized query, validasi URL hanya `http/https`, auto-escaping React/Next.js (tanpa `dangerouslySetInnerHTML`), sanitasi error `422`/`500`. |
| 4 | **Manipulasi Hasil & Konflik Kepentingan Turnamen** | Kecurangan pemenang dan leaderboard tidak valid. | Organizer dilarang ikut turnamen sendiri; pemain terkunci setelah `verified`; koreksi skor hanya saat `ongoing`, wajib `reason` + log *before/after* di `audit_logs.details`; guard *next_match* pada SE. |

---

## 12. Rancangan Skema Database (Scope Penuh)

### 12.1 Alasan Pemilihan PostgreSQL (Materi 5.1)
PostgreSQL dipilih sebagai database relasional utama BattleHub karena:
1. **Integritas relasional kuat:** dukungan penuh terhadap *Foreign Key*, *Unique Constraint*, dan *Check Constraint* (mis. XOR eksklusif pada `registrations` dan `chat_rooms`, serta larangan *self-follow*).
2. **Dukungan kolom `JSON` native:** sangat cocok untuk konfigurasi skor fleksibel per game (`games.points_config`), detail placement/kill Battle Royale (`match_results.details`), serta snapshot *before/after* audit (`audit_logs.details`).
3. **Keandalan transaksional & konkurensi:** mendukung transaksi ACID yang aman saat banyak pengguna mendaftar turnamen, check-in, melapor hasil, mengirim chat, atau melakukan like secara bersamaan.
4. **Ekosistem Python/ORM matang:** terintegrasi mulus dengan SQLAlchemy 2.x, `psycopg2-binary`, dan Alembic migrations.

### 12.2 Tabel Baseline & Tambahan

**Tabel yang sudah ada (8 tabel):** `users`, `games`, `tournaments`, `registrations` (+ `in_game_id`), `matches`, `match_results`, `chat_messages`, `audit_logs`.

**Perubahan / tabel tambahan (migrasi Alembic berikutnya):**
- `audit_logs`: tambah kolom `details` (`JSON`, nullable) untuk `old_value`, `new_value`, `reason`.
- `registrations`: tambah `team_id` (nullable FK ke `teams.id`); `user_id` nullable bila tipe tim; gunakan `UNIQUE(tournament_id, user_id)`, `UNIQUE(tournament_id, team_id)`, serta `CHECK ((user_id IS NOT NULL AND team_id IS NULL) OR (user_id IS NULL AND team_id IS NOT NULL))` (kompatibel PostgreSQL & SQLite) + validasi service layer mencegah 1 user di >1 tim pada turnamen yang sama.
- `matches`: tambah `team1_id`, `team2_id`, `winner_team_id` (nullable FK ke `teams.id`).
- `user_profiles`: `user_id` (PK/FK), `display_name`, `bio`, `avatar_url`, `favorite_game_id`.
- `follows`: `follower_id`, `following_id`, `created_at` (composite PK/unique + `CHECK (follower_id != following_id)`).
- `posts`: `id`, `author_id`, `game_id` (nullable), `content`, `image_url` (nullable), `created_at`.
- `post_comments`: `id`, `post_id`, `author_id`, `content`, `created_at`.
- `post_likes`: `post_id`, `user_id`, `created_at` (composite PK/unique).
- `teams`: `id`, `name`, `tag`, `game_id`, `leader_id`, `description`, `created_at`.
- `team_members`: `team_id`, `user_id`, `role`, `joined_at` (composite PK/unique).
- `notifications`: `id`, `user_id`, `title`, `message`, `type`, `is_read`, `created_at`.
- `chat_rooms`: `id`, `room_type` (`match`/`tournament`/`team`), **`match_id`** (nullable FK `matches.id`, unique), **`tournament_id`** (nullable FK `tournaments.id`, unique), **`team_id`** (nullable FK `teams.id`, unique), `created_at`, plus **`CHECK` tepat satu FK tidak NULL** (`(match_id IS NOT NULL) + (tournament_id IS NOT NULL) + (team_id IS NOT NULL) = 1`, atau bentuk `CASE`/`OR` standar SQL kompatibel PostgreSQL & SQLite).
- `chat_messages`: refactor agar merujuk `room_id` (FK ke `chat_rooms.id`), menggantikan FK langsung `match_id`.

---

## 13. Prioritas & Roadmap Pengembangan Kelompok

Urutan pengerjaan menggunakan branch fitur (`ci/*`, `docs/*`, `feat/*`) yang di-merge ke `main` dengan `--no-ff` (detail checklist & aturan lihat [RULES-DAN-WORKFLOW.md](RULES-DAN-WORKFLOW.md)):

| Fase | Prioritas | Branch | Cakupan Utama | Status |
| :---: | :---: | :--- | :--- | :---: |
| 1 | P0 | `feat/audit-log` → `feat/websocket` | Fondasi backend Materi 1–8 + WebSocket server & match chat Materi 9 (`ecc5e05`, tag `v1.0.0`) | ✅ Selesai |
| 2 | P0 | `ci/backend` | GitHub Actions Python 3.12 + `backend/requirements-dev.txt` (`ruff` minimal) + `pytest -v` | ⬜ |
| 3 | P0 | `docs/erd-draft` | Draf awal ERD lengkap (`docs/ERD.md` Mermaid, ±17 tabel, FK `chat_rooms`, `CHECK` XOR) sebelum migrasi DB | ⬜ |
| 4 | P0 | `feat/teams` | Tabel `teams` & `team_members`, CRUD tim (tambah langsung via `username`), validasi `game_id`, ukuran `team_size..team_size+2`, tolak silang individu/tim, `admin` dilarang bertanding, `team_id` di `registrations`/`matches`, anti-pemain-rangkap, `GET /api/teams/{id}/history` | ⬜ |
| 5 | P0 | `feat/checkin-score-rr` | Helper URL aman, kompatibilitas format vs `scoring_type`, `audit_logs.details` JSON, admin override, larangan organizer ikut turnamen sendiri, batal daftar, check-in + filter start, Round Robin seri + `checks.py` (`allow_draw`), `ongoing -> finished` wajib semua verified, koreksi skor 1v1 & BR (saat `ongoing`), riwayat user, ekspor CSV/JSON | ⬜ |
| 6 | P0 | `feat/notifications-chat` | Tabel `notifications` + `DatabaseNotifier` (dikombinasikan dengan `RealtimeNotifier` yang sudah ada), `chat_rooms` (FK eksplisit + `CHECK` tepat satu terisi), refactor `ChatService`/`ChatMessage` ke multi-room sambil mempertahankan rate limit `429` & read-only match verified yang sudah ada | ⬜ |
| 7 | P0 | `feat/websocket-extend` | Perluasan `websocket-server/` yang sudah ada: tambah `GET /internal/live-stats` (di luar `/api/*`, `X-Internal-Key`) agar `server_push` pakai data nyata + fallback simulasi, tambah dukungan room `team:{id}` & multi-room chat (`tournament`/`team`), opsional `unique_users` pada `online_count`, serta unit test Vitest untuk `websocket-server/src/app.js` | ⬜ |
| 8 | P1 | `feat/social` | Tabel `user_profiles`, `follows`, `posts`, `post_comments`, `post_likes` + validasi URL aman + pagination + notifikasi sosial | ⬜ |
| 9 | P0 | `feat/seed-data` | Skrip `backend/seed.py` (*idempotent*) untuk game, akun demo, tim, turnamen 3 format, dan post feed | ⬜ |
| 10 | P0 | `feat/frontend` | Next.js (App Router) + **TypeScript** + Tailwind CSS, `frontend/.env.example` & `.env.local`, JWT `localStorage`, seluruh halaman, monitoring WS, `/csr` & `/ssr` publik, tes Vitest, audit Lighthouse **Fast 3G** (DevTools), job frontend + WS di CI | ⬜ |
| 11 | P0 | `docs/final-defense` | Finalisasi `ERD.png`, `UseCase.png`, `ClassDiagram.png`, `API-Documentation.md`, `Lighthouse-Report.md`, screenshot bukti, update `README.md`, latihan Oral Code Defense, dan sinkronisasi hasil akhir ke `upstream` | ⬜ |

---

## 14. Pemetaan Kesiapan Oral Code Defense (12 Topik Soal)

| No | Topik Pertanyaan | Bukti Lokasi di BattleHub |
| :---: | :--- | :--- |
| 1 | `namedtuple`, `Counter`, `defaultdict`, `set` | `backend/audit_log/log_entry.py`, `backend/audit_log/memory_tracker.py` |
| 2 | Lima prinsip SOLID | `formats/` (OCP), `scoring/` (LSP), `reports.py` (ISP), `notifier.py` & `TournamentService` (SRP/DIP) |
| 3 | Interface & Dependency Injection | `ILogTracker`, `ITournamentFormat`, `IScoringStrategy`, `INotifier`, `IAIEvaluator`, `presentation/dependencies.py` |
| 4 | Git branch, commit, merge `--no-ff`, tag | Riwayat `main`, 7 branch `feat/*`, tag `v1.0.0`, dual remote `origin` & `upstream` |
| 5 | Presentation vs Business Logic vs Data Access | `backend/presentation/`, `backend/business_logic/`, `backend/data_access/` |
| 6 | Desain DB & koneksi ke backend | `backend/models/entities.py`, `backend/database.py`, `database/migrations/`, `docs/ERD.md` |
| 7 | Validasi FastAPI & Pydantic | `backend/schemas/api_schemas.py`, `backend/presentation/handlers.py` |
| 8 | Cara AI Evaluator menghasilkan & memvalidasi data | `backend/ai_evaluator/checks.py`, `mock_evaluator.py`, `schemas.py`, `service.py` |
| 9 | Mekanisme retry & fallback | `backend/retry_fallback/caller.py`, `policy.py`, `event_log.py`, `fallback_evaluator.py` |
| 10 | Cara WebSocket memperbarui info real-time | `websocket-server/src/app.js`, `backend/realtime/publisher.py`, `POST /internal/events`, `GET /internal/live-stats`, Socket.IO rooms & `setInterval(5000)` |
| 11 | Perbedaan CSR dan SSR | `frontend/` rute `/csr` vs `/ssr` |
| 12 | Fungsi LCP dan FCP dalam pengukuran performa | Hasil audit Chrome Lighthouse Fast 3G (DevTools) pada `/csr` vs `/ssr` |

---

## 15. Acceptance Criteria Ringkas (Definisi Selesai)

- Seluruh 10 materi praktikum dapat didemonstrasikan langsung tanpa error.
- Semua endpoint menghasilkan status HTTP yang tepat (`201`, `200`, `204`, `400`, `401`, `403`, `404`, `409`, `422`, `429`, `502`, `503`, `500` aman).
- Seluruh format (**Single Elimination**, **Round Robin** dengan seri tanpa penalti AI Evaluator, **Battle Royale Points**) berjalan dari pendaftaran → check-in → start → lapor/input → verifikasi/koreksi skor (`ongoing`) → `finished` (semua verified) → leaderboard → riwayat.
- Chat `match` room menjadi *read-only* untuk `POST` setelah `verified` namun tetap bisa dibaca, dan pesan tersiar real-time via Socket.IO.
- Pengujian 2 klien Socket.IO membuktikan `online_count` naik/turun dan `server_push` diterima otomatis setiap 5 detik tanpa mencemari `audit_logs`.
- `pytest` (8 kategori wajib), tes **Vitest**, dan `npm run build` lulus 100% serta pipeline GitHub Actions hijau.
- Tabel & screenshot Lighthouse **Fast 3G** (DevTools) untuk `/csr` vs `/ssr`, alasan pemilihan PostgreSQL, serta seluruh dokumen (`PRD`, Use Case, Class Diagram, ERD, API Doc) lengkap di `docs/` dan hasil akhir disinkronkan ke `upstream`.
