# Rules, Alur Kerja, dan Tahapan Pengerjaan — BattleHub

**Versi:** 1.3 (Scope Penuh — Final, Baseline `ecc5e05`)  
**Acuan Utama:** [PRD.md](PRD.md) (v1.3 — Scope Penuh)  
**Repository Kerja (`origin`):** `https://github.com/nauvalrahidan123-lab/tubes-pemlan`  
**Repository Akhir Kelompok (`upstream`):** `https://github.com/MunMun12032006/battlehub`  
**Baseline:** `main` @ commit `ecc5e05` (tag `v1.0.0`, fondasi backend Materi 1–8 + fondasi WebSocket & match chat Materi 9 selesai)

Dokumen ini mengatur **aturan kerja tim**, **alur pengembangan dual-remote (`origin` → `upstream`)**, dan **tahapan pengerjaan terurut (Fase 1–11)** tanpa ketergantungan terbalik maupun kerja ganda, agar seluruh fitur BattleHub selesai rapi, lolos seluruh 10 materi praktikum, dan siap untuk **Oral Code Defense**.

---

## 1. Aturan Wajib (*Project Rules*)

### 1.1 Aturan Git, Dual-Remote & Kolaborasi (Materi 3)
1. **Model Dual-Remote:**
   - **`origin`** (`https://github.com/nauvalrahidan123-lab/tubes-pemlan.git`) — repository kerja aktif untuk pengembangan harian, branch fitur, PR, dan GitHub Actions CI.
   - **`upstream`** (`https://github.com/MunMun12032006/battlehub.git`) — repository awal milik teman/kelompok tempat **hasil akhir** di-push/PR setelah seluruh fitur & verifikasi selesai.
2. **Dilarang push langsung ke `main` untuk fitur baru.** Semua pekerjaan dilakukan di branch dengan awalan sesuai jenisnya: `feat/<nama>`, `fix/<nama>`, `docs/<nama>`, atau `ci/<nama>`.
3. **Merge wajib memakai `--no-ff`** agar riwayat cabang fitur tetap terlihat rapi sebagai bukti Materi 3.
4. **Dilarang `git push --force` pada branch `main` atau branch bersama.**
5. **Dilarang meng-commit file sensitif/hasil build:** `.env`, `frontend/.env.local`, `.venv/`, `__pycache__/`, `*.pyc`, `node_modules/`, `dist/`, `build/`, `.next/`, `logs/*.json`.
6. **Format pesan commit (Conventional Commits):**
   - `feat:` penambahan fitur baru
   - `fix:` perbaikan bug
   - `docs:` pembaruan dokumentasi
   - `test:` penambahan/perbaikan pengujian
   - `ci:` konfigurasi GitHub Actions / pipeline
   - `chore:` konfigurasi, migrasi, atau perawatan ringan
7. **Sebelum mulai fitur baru:** selalu jalankan `git checkout main`, lalu `git pull origin main`, lalu buat branch baru (`git checkout -b <prefix>/<nama>`).
8. **Migrasi awal ke repo kerja `origin` (dilakukan sekali):** hasil clone awal hanya membuat branch lokal `main`, sementara 7 branch `feat/*` Fase 1 hanya ada di remote-tracking refs. **Materialisasikan dulu 7 branch lokal** dari commit aslinya sebelum push, agar seluruh branch + tag `v1.0.0` (bukti Materi 3) terbawa ke `origin`:
   ```powershell
   git branch feat/audit-log 452ebfee9c043d25067860195a4e2af99525a3ad
   git branch feat/database 3b5de8cfbf97fefe8f0eaa786c938cfd89519f0a
   git branch feat/layered-solid f8686a2d02ed8665d4b7b5513e24c7cb2ae1b027
   git branch feat/api 10233f705b6df48747e8161c1521a3327e42f300
   git branch feat/ai-evaluator 2c298b4574aa3da17a5f85195400f1ecc80579d8
   git branch feat/retry-fallback bad02c30641d146d66d413420796a43eb17f7806
   git branch feat/websocket 6c01e9bd8610981fc93207b7f8528eb38102b28d
   git push origin --all
   git push origin --tags
   ```
   *(Jangan menggabungkan `main` dengan `--all` dalam satu perintah `git push`.)*
9. **Sinkronisasi hasil akhir ke repo teman (`upstream`, dilakukan di Fase 11):** setelah seluruh CI hijau, pengujian selesai, dan dokumentasi lengkap:
   ```powershell
   git checkout main
   git pull origin main
   git push upstream main   # atau buka Pull Request dari origin ke upstream
   ```

### 1.2 Aturan Arsitektur & SOLID (Materi 2 & 4)
1. **Patuhi pemisahan 3 layer backend:**
   - `backend/presentation/` → menerima request, validasi HTTP/Pydantic, dependency injection, menangkap error domain (`handlers.py`). **Tidak boleh berisi query DB atau aturan bisnis kompleks.**
   - `backend/business_logic/` → seluruh aturan bisnis, orkestrasi service, custom exception (`exceptions.py`), strategi/format (`formats/`, `scoring/`).
   - `backend/data_access/` → satu-satunya layer yang berinteraksi langsung dengan SQLAlchemy `Session`.
2. **Jangan merusak prinsip SOLID yang sudah ada:**
   - Format turnamen baru didaftarkan di `FORMAT_REGISTRY` (**OCP**).
   - Strategi skor mengikuti kontrak `IScoringStrategy` tanpa `isinstance()` (**LSP**).
   - Interface laporan (`IReportGenerator`) dan ekspor (`IDataExporter`) tetap dipisah (**ISP**).
   - Dependensi eksternal (`INotifier`, `IAIEvaluator`, `ILogTracker`, emitter WS) disuntikkan lewat constructor / `dependencies.py` (**DIP**).
3. **Error handling konsisten (selaras dengan `backend/presentation/handlers.py`):** lempar subclass `DomainError` dari service:
   - `InvalidInputError` → `422`
   - `BusinessRuleError` → `409`
   - `NotFoundError` → `404`
   - `PermissionDeniedError` → `403`
   - `AuthenticationError` → `401`
   - `EvaluationOutputError` → `502`
   - `ServiceUnavailableError` → `503`
   - `RateLimitError` → `429` (`rate_limited`)
   - `DomainError` (umum) → `400`
   - `Exception` tak tertangani → `500` (tanpa membocorkan detail internal/stack trace)

### 1.3 Aturan Database & Alembic (Materi 5)
1. **Database target:** **PostgreSQL** (`DATABASE_URL=postgresql+psycopg2://...`). Pengujian otomatis `pytest` tetap memakai SQLite in-memory dari `conftest.py` agar cepat dan berjalan di CI tanpa server DB.
2. **Cegah *multiple Alembic heads* saat kerja paralel:**
   - Tetapkan **1 *schema owner*** per iterasi bila dua orang menyentuh model DB bersamaan.
   - Selalu `git pull origin main` sebelum menjalankan `alembic revision --autogenerate`.
   - Sebelum merge ke `main`, pastikan `cd backend; alembic heads; cd ..` hanya menampilkan **1 head** dan `alembic upgrade head` sukses di PostgreSQL.
3. **Kompatibilitas PostgreSQL + SQLite pada constraint:**
   - **`registrations`**: gunakan `UNIQUE(tournament_id, user_id)`, `UNIQUE(tournament_id, team_id)`, serta `CHECK ((user_id IS NOT NULL AND team_id IS NULL) OR (user_id IS NULL AND team_id IS NOT NULL))`.
   - **`chat_rooms`**: dilarang memakai kolom `ref_id` tanpa Foreign Key. Gunakan **3 kolom FK nullable eksplisit** (`match_id` → `matches.id`, `tournament_id` → `tournaments.id`, `team_id` → `teams.id`) masing-masing `UNIQUE`, ditambah `CHECK` agar **tepat satu** FK yang tidak `NULL`.
4. **Dilarang mengubah file migrasi lama** yang sudah di-merge ke `main`.
5. Setiap model baru wajib diekspor di `backend/models/__init__.py`.

### 1.4 Aturan API, Validasi & Keamanan (Materi 6 & Bagian G)
1. Semua request/response memakai skema **Pydantic v2** di `backend/schemas/`.
2. **Validasi URL aman wajib** untuk `avatar_url`, `evidence_url`, dan `image_url`: hanya izinkan skema `http://` atau `https://` (tolak `javascript:` dan `data:`).
3. **RBAC dibaca dari database** (`get_current_user`), bukan dipercaya dari klaim JWT.
4. **Admin supervisory override:** aksi `admin` pada turnamen orang lain tetap dicatat dengan `user_id` dan `details` di `audit_logs`. **`admin` dilarang mendaftar sebagai peserta turnamen (`403`).**
5. **Larangan konflik kepentingan & aturan peserta:**
   - Organizer boleh mendaftar di turnamen organizer lain, tetapi **dilarang mendaftar di turnamen buatannya sendiri**.
   - Format `battle_royale_points` hanya untuk game `scoring_type = "battle_royale_points"`; `single_elimination` & `round_robin` hanya untuk `win_loss` / `round_score`.
   - Transisi `ongoing -> finished` hanya boleh bila semua match berstatus `verified`.
   - Koreksi skor hanya boleh saat status turnamen `ongoing` dengan `reason` wajib.
6. **Komunikasi internal FastAPI ↔ Node.js Socket.IO:**
   - `POST /internal/events` (FastAPI → Node.js) untuk broadcast `tournament_update` dan `notification` (melalui `HttpEventPublisher` & `ResilientPublisher` di `backend/realtime/publisher.py`).
   - `GET /internal/live-stats` (Node.js → FastAPI, **diletakkan di luar prefix `/api/*`** agar `audit_middleware` tidak mencatat polling tiap 5 detik ke `audit_logs`).
   - Keduanya **wajib dilindungi header `X-Internal-Key`** dari environment variable `INTERNAL_API_KEY` (diverifikasi dengan `crypto.timingSafeEqual` di sisi Node.js).
7. **Sanitasi log & error:** password, JWT, `SECRET_TOKEN`, dan `INTERNAL_API_KEY` tidak boleh muncul di log aplikasi, structured log, maupun respons error validasi `422`.
8. **Status HTTP konsisten:** `201` (POST buat data), `200` (GET/PATCH/POST aksi), `204` (DELETE), `400` (`DomainError`), `401` (belum login), `403` (tidak berhak), `404` (tidak ditemukan), `409` (pelanggaran aturan bisnis), `422` (validasi gagal), `429` (`RateLimitError` / `rate_limited`), `502` (`EvaluationOutputError`), `503` (`ServiceUnavailableError`), `500` (server error aman).

### 1.5 Aturan Real-Time, Frontend & Environment Lokal
1. **Stack Frontend:** **Next.js (App Router) + TypeScript + Tailwind CSS**. Token JWT disimpan di **`localStorage`**, sedangkan **SSR** dipakai khusus untuk halaman publik (seperti `/ssr`).
2. **Jangan memakai `dangerouslySetInnerHTML`** di React/Next.js untuk merender konten user (feed, komentar, rules, chat).
3. **Dua lokasi file environment:**
   - **`.env` di root** (disalin dari `.env.example`) dipakai oleh **`backend/` dan `websocket-server/`**: `DATABASE_URL`, `SECRET_TOKEN`, `JWT_SECRET`, `WS_SERVER_URL`, `CORS_ORIGINS`, `ACCESS_TOKEN_MINUTES`, `AI_EVALUATOR_MODE`, `AI_SIMULATED_FAILURES`, `WS_PORT`, `API_BASE_URL`, `INTERNAL_API_KEY`.
   - **`frontend/.env.local`** (disalin dari `frontend/.env.example`) dipakai oleh **`frontend/`**: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL`, dan `API_URL_INTERNAL` (atau `API_BASE_URL` untuk SSR server-side fetch).
   - Setiap menambah env var baru, **wajib memperbarui `.env.example` yang sesuai** dengan nilai placeholder.
4. **Kegagalan WebSocket tidak boleh menggagalkan transaksi FastAPI:** `ResilientPublisher` (`backend/realtime/publisher.py`) membungkus `HttpEventPublisher` dengan `ResilientCaller` dan HTTP timeout pendek serta menangkap error dengan logging aman.
5. **Catatan Windows PowerShell:** gunakan `;` (bukan `&&`) dan aktivasi venv dengan `.venv\Scripts\Activate.ps1`.

### 1.6 Aturan Testing & Oral Code Defense
1. **Semua tes lama harus tetap hijau** sebelum merge ke `main`:
   - Backend: `cd backend; pytest -v`
   - JavaScript/TypeScript (`websocket-server/` & `frontend/`): **Vitest** (`npm test`)
2. Setiap FR baru minimal disertai tes **jalur sukses**, **jalur gagal / otorisasi**, dan **validasi input invalid (`422`)**.
3. Setiap anggota kelompok **wajib membaca dan memahami kode pada branch yang dikerjakan** (serta alur besar modul rekan lain) untuk persiapan Oral Code Defense.

---

## 2. Alur Kerja (*Workflow*)

### 2.1 Alur Pengembangan per Branch Fitur

```mermaid
flowchart LR
    A["Pull main terbaru (origin)"] --> B["Buat branch ci/*, docs/*, atau feat/*"]
    B --> C["Update Model & Migrasi Alembic (cek 1 head)"]
    C --> D["Repository, Service & Exceptions"]
    D --> E["Schema Pydantic, Routes / WS / UI"]
    E --> F["Tulis & Jalankan Pytest / Vitest"]
    F --> G{"Tes hijau & CI / Cek manual OK?"}
    G -- "Belum" --> D
    G -- "Ya" --> H["Update docs/ & Review PR"]
    H --> I["Merge --no-ff ke main & Push origin"]
```

Langkah praktis di terminal (PowerShell) setiap mengerjakan satu branch:

```powershell
# 1. Sinkron main & buat branch baru
git checkout main
git pull origin main
git checkout -b feat/nama-fitur

# 2. Jika ada perubahan model DB (cek tepat 1 head):
cd backend
alembic revision --autogenerate -m "deskripsi_migrasi"
alembic heads
alembic upgrade head
cd ..

# 3. Jalankan pengujian backend (dan Vitest untuk JS/TS bila ada perubahan)
cd backend
pytest -v
cd ..

# 4. Pastikan tidak ada file sensitif ikut commit
git status
git add .
git commit -m "feat: deskripsi singkat perubahan"

# 5. Push branch fitur (untuk PR / CI), lalu merge --no-ff ke main
git push -u origin feat/nama-fitur
git checkout main
git merge --no-ff feat/nama-fitur -m "merge: deskripsi fitur"
git push origin main
```

### 2.2 Alur Komunikasi Sistem (Runtime)

```mermaid
flowchart LR
    UI["Next.js + TS Frontend (:3000)"] -- "REST API (JWT)" --> API["FastAPI Backend (:8000)"]
    UI <-- "Socket.IO (JWT Handshake)" --> WS["Node.js + Socket.IO (:4000)"]
    API -- "ORM (SQLAlchemy)" --> DB[("PostgreSQL (:5432)")]
    API -- "POST /internal/events (X-Internal-Key)" --> WS
    WS -- "GET /internal/live-stats (X-Internal-Key)" --> API
```

> **Prinsip penting:** Node.js Socket.IO **hanya menjadi relay real-time** (broadcast, online counter, `setInterval` 5 detik). Polling statistik memakai `/internal/live-stats` di luar `/api/*` agar tidak mencemari audit log; semua validasi, otorisasi, persistensi database, dan audit log tetap melewati **FastAPI**.

---

## 3. Tahapan Pengerjaan (*Execution Roadmap*)

Urutan fase disusun berdasarkan **ketergantungan data & arsitektur** sehingga tidak ada kerja ganda (*zero rework*), CI backend melindungi `main` sejak awal, dan draf ERD dikunci sebelum migrasi DB baru dimulai:

### Fase 1 — Fondasi Backend Materi 1–8 & WebSocket/Match Chat Materi 9 (`✅ Selesai`)
- **Branch ter-merge:** `feat/audit-log` (tag `v1.0.0`), `feat/database`, `feat/layered-solid`, `feat/api`, `feat/ai-evaluator`, `feat/retry-fallback`, `feat/websocket` (`ecc5e05`).
- **Cakupan:** Audit Log memori + DB, 8 tabel awal + 2 migrasi Alembic, Layered Architecture + SOLID, Auth JWT + bcrypt, CRUD Games/Tournaments/Matches/BR/Leaderboard/Dashboard, AI Evaluator (`GradingSummary`), Retry/Exponential Backoff/Fallback + JSON log, serta fondasi `websocket-server/` (Socket.IO, `POST /internal/events` berheader `X-Internal-Key`, `online_count`, `server_push` 5 detik simulasi, `tournament_update`, `notification`, match chat `GET/POST /api/matches/{id}/chat` + rate limit `429` + read-only post-verified, `backend/realtime/publisher.py`).

---

### Fase 2 — CI Backend Awal (`P0`)
- **Branch:** `ci/backend`
- **Kenapa didahulukan:** melindungi `main` dari regresi sejak Fase 4 hingga akhir proyek.
- **Tahapan Pengerjaan:**
  - [ ] Buat `backend/requirements-dev.txt` berisi `ruff` (gunakan aturan lint minimal agar kode baseline lolos tanpa refactor besar).
  - [ ] Buat `.github/workflows/ci.yml` dengan job backend: **Python 3.12**, install `backend/requirements.txt` & `backend/requirements-dev.txt`, jalankan `ruff check`, dan jalankan `pytest -v`.
  - [ ] Pastikan pipeline otomatis jalan saat `push` dan `pull_request` ke `main`.
- **Definition of Done (DoD):** GitHub Actions backend hijau di repo `nauvalrahidan123-lab/tubes-pemlan`.

---

### Fase 3 — Draf Awal ERD (`P0`)
- **Branch:** `docs/erd-draft`
- **Kenapa didahulukan sebelum migrasi DB:** mengunci seluruh relasi ±17 tabel, FK `chat_rooms`, dan `CHECK` XOR sebelum kode migrasi Alembic ditulis di Fase 4–8.
- **Tahapan Pengerjaan:**
  - [ ] Buat `docs/ERD.md` (diagram Mermaid lengkap) mencakup 8 tabel lama + perluasan (`audit_logs.details`, `registrations.team_id`, `matches.team*_id`) + 9 tabel baru (`teams`, `team_members`, `notifications`, `chat_rooms` dengan FK `match_id`/`tournament_id`/`team_id` + `CHECK` tepat satu terisi, `user_profiles`, `follows`, `posts`, `post_comments`, `post_likes`).
  - [ ] Cantumkan seluruh PK, FK, `UNIQUE`, dan `CHECK` constraint serta pastikan selaras dengan [PRD.md Bagian 12](PRD.md#12-rancangan-skema-database-scope-penuh).
- **DoD:** Draf ERD direview dan disepakati sebagai kontrak skema sebelum Fase 4.

---

### Fase 4 — Tim / Squad & Dukungan `team_id` (`P0 Foundation`)
- **Branch:** `feat/teams`
- **Target FR:** `FR-09`, `FR-10`, `FR-11`, `FR-16`, `FR-17`, `FR-19`, `FR-20`, `FR-21`, `FR-22`, `FR-25`
- **Kenapa didahulukan sebelum Check-in & Chat:** agar check-in, koreksi skor, leaderboard, riwayat, dan `chat_rooms` (`team`) langsung dibangun **sekali jadi** untuk individu **dan** tim.
- **Tahapan Pengerjaan:**
  - [ ] Tambah model `Team`, `TeamMember`, serta kolom nullable `team_id` di `registrations` (`UNIQUE(tournament_id, user_id)`, `UNIQUE(tournament_id, team_id)`, `CHECK` XOR) dan `team1_id`, `team2_id`, `winner_team_id` di `matches` + migrasi Alembic (`alembic heads` = 1).
  - [ ] Endpoint CRUD Tim: buat tim (pembuat otomatis `leader`), list/detail tim, **tambah anggota langsung lewat `username`** (tanpa invite/accept; anggota boleh keluar secara sukarela), keluarkan anggota (guard `team_size` saat terdaftar di turnamen `check_in`/`ongoing`).
  - [ ] Aturan pendaftaran & peserta:
    - **`admin` dilarang mendaftar** sebagai peserta turnamen (`403`).
    - **`team.game_id` wajib sama dengan `tournament.game_id`**.
    - Jumlah anggota tim wajib antara **`game.team_size` s/d `game.team_size + 2`** (maks 2 cadangan).
    - **Game individu menolak `team_id`, game tim menolak pendaftaran individu**.
    - Validasi anti-pemain-rangkap: **1 user tidak boleh terdaftar di >1 tim pada turnamen yang sama**.
  - [ ] Adaptasi `register`, `start_tournament`, `report_result` (anggota terdaftar mana pun dari tim bertanding boleh melapor), `verify_result`, `record_battle_royale_round`, dan `leaderboard` agar mendukung `participant_type = "team"`.
  - [ ] Tambah endpoint `GET /api/teams/{id}/history`.
  - [ ] Tambah unit & API tests alur turnamen tim penuh (termasuk tolak silang, ukuran cadangan, pemain rangkap, dan larangan `admin` mendaftar).
- **DoD:** Migrasi bersih di PostgreSQL, tes individu & tim sama-sama hijau di CI.

---

### Fase 5 — Check-in, Koreksi Skor, Round Robin Seri, Kompatibilitas & Audit Details (`P0`)
- **Branch:** `feat/checkin-score-rr`
- **Target FR:** `FR-13`, `FR-14`, `FR-15`, `FR-16`, `FR-18`, `FR-21`, `FR-23`, `FR-24`, `FR-25`, `FR-33`, `FR-35`, `FR-36`
- **Tahapan Pengerjaan:**
  - [ ] Buat helper validasi URL aman (`http://` / `https://`) di `schemas/` dan terapkan pada `evidence_url`.
  - [ ] Tambah validasi **kompatibilitas format turnamen vs `scoring_type` game** di `create_tournament` (`battle_royale_points` hanya untuk `battle_royale_points`; `single_elimination` & `round_robin` hanya untuk `win_loss` / `round_score`).
  - [ ] Tambah kolom `details` (`JSON`, nullable) pada `audit_logs` + migrasi Alembic; simpan `old_value`, `new_value`, dan `reason` untuk perubahan status, verifikasi, dan koreksi skor.
  - [ ] Perbarui `_require_organizer` agar mendukung *supervisory override* `admin`.
  - [ ] Terapkan aturan: **organizer dilarang mendaftar di turnamen buatannya sendiri** (tetapi boleh di turnamen organizer lain), dan endpoint **`DELETE /api/tournaments/{id}/register`** saat `open` (individu: pemilik, tim: `leader`).
  - [ ] Tambah endpoint **`POST /api/tournaments/{id}/check-in`** (saat `check_in`; individu: pemilik, tim: `leader`); perbarui `start_tournament` agar memfilter `checked_in = true` saat `check_in` dan menolak `409` jika `< 2`.
  - [ ] Dukungan **seri pada Round Robin**: sesuaikan scoring (`allow_draw`), `winner_id`/`winner_team_id = None` saat seri, update `LeaderboardRow` (`draws`, `losses`, poin RR: menang=3, seri=1, kalah=0), dan **adaptasi `backend/ai_evaluator/checks.py`** (`allow_draw=True` agar laporan seri RR tidak kena penalti!).
  - [ ] Terapkan guard transisi **`ongoing -> finished`**: hanya diizinkan bila **seluruh match berstatus `verified`** (`409` jika masih ada yang belum verified).
  - [ ] Tambah endpoint **koreksi skor** (`PATCH /api/matches/{id}/score` untuk 1v1 dan `PATCH /api/matches/{id}/placements` untuk BR): **hanya saat status turnamen `ongoing`**, `reason` wajib (5–300 char), guard `next_match` pada SE (`409` jika sudah `reported`/`verified`), tercatat di `audit_logs.details`.
  - [ ] Tambah endpoint **riwayat user** (`GET /api/users/{id}/history`, individu **dan** tim) serta **ekspor leaderboard CSV/JSON** (`GET /api/tournaments/{id}/leaderboard/export?format=csv|json` memakai `IDataExporter`).
  - [ ] Tambah unit & API tests untuk seluruh skenario baru (termasuk 4 skenario uji Materi 7 dan seri Round Robin pada `checks.py`).
- **DoD:** Migrasi bersih, semua tes hijau di CI, koreksi skor & check-in terekam lengkap di `audit_logs.details`.

---

### Fase 6 — Notifikasi Persisten & Chat Multi-Room (`P0`)
- **Branch:** `feat/notifications-chat`
- **Target FR:** `FR-26`, `FR-27`, `FR-28`, `FR-29`
- **Tahapan Pengerjaan:**
  - [ ] Tambah model `Notification`, `ChatRoom` (**FK nullable eksplisit** `match_id`, `tournament_id`, `team_id`, masing-masing `UNIQUE`, plus `CHECK` tepat satu tidak `NULL` — tanpa `ref_id`), dan refactor `ChatMessage` menggunakan `room_id` FK + migrasi Alembic.
  - [ ] Implementasi `DatabaseNotifier` (mengimplementasikan `INotifier` sesuai DIP) dan **kombinasikan dengan `RealtimeNotifier`** yang sudah ada (`backend/realtime/publisher.py`) agar notifikasi tersimpan di DB sekaligus ter-push real-time (termasuk notifikasi saat user langsung ditambahkan ke tim).
  - [ ] Endpoint notifikasi: `GET /api/notifications`, `PATCH /api/notifications/{id}/read`, `PATCH /api/notifications/read-all`.
  - [ ] Refactor `ChatService`/`ChatMessage` yang sudah ada (`backend/business_logic/chat_service.py`) ke multi-room (`GET /api/chat/rooms`, `POST /api/chat/rooms/{id}/messages`, `GET /api/chat/rooms/{id}/messages?limit=50`) sambil **mempertahankan rate limit 5 pesan / 10 detik (`429 RateLimitError`) dan read-only `match` room setelah `verified` (`409`)**.
  - [ ] Aturan akses untuk **semua 3 tipe room**:
    - `match`: anggota kedua peserta/tim + organizer/admin; **`POST` ditolak `409` (*read-only*) setelah `verified`**, `GET` tetap diizinkan.
    - `tournament`: semua peserta/anggota tim terdaftar + organizer/admin.
    - `team`: semua anggota tim (`team_members`).
  - [ ] Tambah unit & API tests (semua tipe room, non-anggota 403, rate limit `429`, read-only post-verify, FK constraint `chat_rooms`).
- **DoD:** Migrasi bersih, semua tes hijau di CI.

---

### Fase 7 — Perluasan WebSocket Server & Real-Time Monitoring (`P0` — Materi 9)
- **Branch:** `feat/websocket-extend`
- **Target FR:** `FR-28`, `FR-30`, `FR-31`, `FR-32`
- **Tahapan Pengerjaan:**
  - [ ] Tambah endpoint **`GET /internal/live-stats`** di FastAPI **di luar prefix `/api/*`** (agar `audit_middleware` mengabaikannya), dilindungi header **`X-Internal-Key`** (`INTERNAL_API_KEY`).
  - [ ] Perluas `websocket-server/src/app.js` yang sudah ada agar `server_push` (`setInterval(..., 5000)`) mengambil data nyata dari `GET /internal/live-stats` (dengan **fallback ke data simulasi** bila API tidak tersedia).
  - [ ] Tambah dukungan room **`team:{id}`** (perbarui `ROOM_PATTERN` dan handler join/leave) serta dukungan chat multi-room (`tournament` & `team`) pada Socket.IO.
  - [ ] Tambahkan opsional `unique_users` pada payload `online_count` (tetap mempertahankan `count` per koneksi/tab sesuai soal "jumlah klien aktif").
  - [ ] Tambahkan **Vitest** pada `websocket-server/package.json` dan tulis unit test untuk `websocket-server/src/app.js` (validasi `X-Internal-Key`, `online_count`, `server_push`, `ROOM_PATTERN`, rate limit `public_message`).
  - [ ] Uji manual dengan minimal **2 klien/tab browser bersamaan** (lewat demo `websocket-server/public/index.html` atau frontend).
- **DoD:** `online_count` naik/turun akurat, `server_push` diterima tiap 5 detik tanpa menambah baris di `audit_logs`, `POST /internal/events` & `GET /internal/live-stats` menolak key salah (`401`), tes Vitest hijau.

---

### Fase 8 — Social Gaming: Profil, Follow & Feed (`P1`)
- **Branch:** `feat/social`
- **Target FR:** `FR-04`, `FR-05`, `FR-06`, `FR-07`, `FR-08`
- **Tahapan Pengerjaan:**
  - [ ] Tambah model `UserProfile`, `Follow`, `Post`, `PostComment`, `PostLike` + migrasi Alembic.
  - [ ] Endpoint profil (`GET /api/users/{id}`, `PATCH /api/users/me/profile`) dengan validasi URL aman (`avatar_url`).
  - [ ] Endpoint follow (`POST/DELETE /api/users/{id}/follow`, `GET followers/following`) + larangan *self-follow*.
  - [ ] Endpoint feed (`GET/POST/DELETE /api/posts`, filter `game_id`, pagination default 20), komentar (`POST/DELETE`), like/unlike (`POST/DELETE`), dengan validasi panjang teks & URL aman (`image_url`).
  - [ ] Integrasi notifikasi sosial ringan (follow, komentar, like) memakai komposisi `DatabaseNotifier` + `RealtimeNotifier` (`backend/realtime/publisher.py`).
  - [ ] Tambah unit & API tests (pagination, self-follow ditolak, duplicate like dicegah, non-owner tidak bisa hapus post/komentar).
- **DoD:** Migrasi bersih, seluruh CRUD sosial berfungsi aman dengan tes hijau di CI.

---

### Fase 9 — Seed Data Idempotent (`P0`)
- **Branch:** `feat/seed-data`
- **Tahapan Pengerjaan:**
  - [ ] Buat `backend/seed.py` yang *idempotent* (aman dijalankan berkali-kali tanpa duplikat) untuk mengisi:
    - minimal **5 game** lintas tipe (MOBA tim Bo3, FPS tim round score, Battle Royale points, Fighting individu, Sports/Card individu),
    - akun `admin`, `organizer`, dan beberapa `player` (dengan password demo jelas di README, bukan di log/prod),
    - contoh **tim/squad**,
    - minimal **1 turnamen per format** (Single Elimination, Round Robin dengan contoh seri, Battle Royale Points) beserta pendaftaran/match/leaderboard,
    - contoh **post feed & komentar**.
  - [ ] Verifikasi `alembic upgrade head; python seed.py` berjalan bersih dari database PostgreSQL kosong.
- **DoD:** Dataset demo konsisten siap dipakai oleh frontend, `/csr`, `/ssr`, dan audit Lighthouse.

---

### Fase 10 — Frontend Next.js + TypeScript, Monitoring WS & CSR/SSR (`P0` — Materi 9 & 10)
- **Branch:** `feat/frontend`
- **Target FR:** `FR-32`, `FR-37`, `FR-38`
- **Tahapan Pengerjaan:**
  - [ ] Inisialisasi **Next.js (App Router) + TypeScript + Tailwind CSS + `socket.io-client` + Vitest** di `frontend/`.
  - [ ] Buat `frontend/.env.example` dan `frontend/.env.local` berisi `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL`, dan `API_URL_INTERNAL` (untuk SSR).
  - [ ] Buat API client helper + manajemen JWT di **`localStorage`** + navigasi berbasis peran.
  - [ ] Halaman **Auth** (Login, Register).
  - [ ] Halaman **Turnamen** (list, detail, aturan, daftar individu/tim, check-in, bracket/jadwal, lapor hasil, verifikasi/koreksi skor organizer saat `ongoing`, AI Evaluator button, leaderboard + ekspor CSV/JSON, riwayat).
  - [ ] Halaman **Chat Room** (`match`, `tournament`, `team`) terhubung real-time ke Socket.IO.
  - [ ] Halaman **Social** (Feed filter game, post/komentar/like, Profil gamer, Follow, Tim/Squad).
  - [ ] Halaman **Dashboard Organizer, Audit Log & Notifikasi**.
  - [ ] Halaman **Monitoring Real-Time (`/monitoring`)**: status koneksi WS, jumlah klien online (`online_count` & `unique_users`), riwayat pesan/event, dan data `server_push` 5 detik.
  - [ ] Halaman publik perbandingan Materi 10: **`/csr`** (fetch browser, loading state, error handling) dan **`/ssr`** (data awal langsung di HTML server / *View Source* via `API_URL_INTERNAL`) menampilkan daftar turnamen & ringkasan leaderboard yang sebanding.
  - [ ] Tulis tes **Vitest** untuk helper/komponen utama di `frontend/`.
  - [ ] Perbarui `.github/workflows/ci.yml` dengan job **`websocket-server` (Vitest)** dan **`frontend` (lint, Vitest, `npm run build`)**.
  - [ ] Jalankan **Chrome Lighthouse** pada `/csr` dan `/ssr` dengan **throttling Fast 3G diatur eksplisit lewat DevTools** *(bawaan Lighthouse adalah Slow 4G)*; simpan screenshot + tabel FCP, LCP, Performance Score + analisis di `docs/Lighthouse-Report.md`.
- **DoD:** `npm run build`, Vitest, dan seluruh job CI hijau; seluruh halaman + `/csr` + `/ssr` + WS monitoring teruji di browser.

---

### Fase 11 — Dokumentasi Akhir, Oral Defense & Sinkronisasi ke `upstream` (`P0`)
- **Branch:** `docs/final-defense`
- **Tahapan Pengerjaan:**
  - [ ] Finalisasi dokumen di `docs/`:
    - [x] `PRD.md` (v1.3)
    - [x] `RULES-DAN-WORKFLOW.md` (v1.3)
    - [ ] `ERD.md` (final) & `ERD.png`
    - [ ] `UseCase.png` (aktor vs fitur utama)
    - [ ] `ClassDiagram.png` (menunjukkan interface, abstract class & SOLID)
    - [ ] `API-Documentation.md` (seluruh endpoint, method, request/response, status code)
    - [ ] `Lighthouse-Report.md` (tabel CSR vs SSR Fast 3G + screenshot + analisis)
  - [ ] Kumpulkan screenshot bukti: repository GitHub, `git log --oneline --graph`, branch, merge `--no-ff`, tag `v1.0.0`, isi `.gitignore` & `.env.example`, Swagger `201` & `422`, output `check_env.py`, 2 klien WS bersamaan, pipeline GitHub Actions hijau.
  - [ ] Update `README.md` root dengan panduan menjalankan PostgreSQL + `seed.py` + 3 service (`backend`, `websocket-server`, `frontend`) secara lokal, beserta catatan dua file env (`.env` root & `frontend/.env.local`).
  - [ ] Latihan **Oral Code Defense** berdasarkan tabel 12 topik pada [PRD.md Bagian 14](PRD.md#14-pemetaan-kesiapan-oral-code-defense-12-topik-soal).
  - [ ] **Sinkronisasi hasil akhir ke repo teman (`upstream`):** push `main` (atau buka PR dari `origin` ke `upstream`) setelah semua checklist di bawah tercentang.
- **DoD:** Seluruh deliverable soal terpenuhi, CI hijau, demo lokal 3 service mulus, dan hasil akhir sudah masuk ke `upstream`.

---

## 4. Checklist Singkat Sebelum Mengumpulkan / Demo

- [ ] PostgreSQL + migrasi `alembic upgrade head` (1 head) + `python seed.py` berjalan bersih dari DB kosong.
- [ ] FastAPI (`:8000`), Socket.IO (`:4000`), dan Next.js (`:3000`) berjalan serentak tanpa error CORS/env.
- [ ] `.env` root & `frontend/.env.local` terkonfigurasi lokal dan **tidak** ter-commit ke GitHub (bersama `logs/*.json`).
- [ ] `pytest` lulus 100%, **Vitest** lulus 100%, `npm run build` lulus, dan GitHub Actions hijau (backend + WS + frontend).
- [ ] Seluruh screenshot bukti & dokumen `docs/` lengkap, termasuk hasil Lighthouse **Fast 3G** (DevTools).
- [ ] Semua anggota siap menjawab 12 topik Oral Code Defense dan melakukan perubahan kode kecil secara langsung.
- [ ] Hasil akhir sudah disinkronkan ke `upstream` (`https://github.com/MunMun12032006/battlehub`).

---

## 5. Pemetaan Skill & MCP per Fase (Panduan Eksekusi Agent)

Bagian ini menjadi pengingat bagi agent untuk memanggil **skill & MCP yang relevan** tepat pada fase yang membutuhkannya (tanpa memaksakan skill yang tidak relevan dengan stack BattleHub).

| Fase / Aktivitas | Skill yang Wajib/Disarankan Dipakai | MCP yang Dipakai |
| :--- | :--- | :--- |
| **Sebelum mulai tiap branch / fitur baru** | `brainstorming`, `writing-plans`, `executing-plans`, `using-git-worktrees` | `agy-fast_fast` (`batch_search`, `quick_outline`, `read_slices`) |
| **Fase 2: `ci/backend`** | `verification-before-completion` | `agy-fast_fast` (`run_checks`) |
| **Fase 3: `docs/erd-draft`** | `supabase-postgres-best-practices` *(verifikasi FK, `UNIQUE`, `CHECK` XOR, indeks)* | `agy-fast_fast` (`batch_search`, `apply_edits`) |
| **Fase 4–6 & 8: Model DB, Alembic & Backend** (`teams`, `checkin-score-rr`, `notifications-chat`, `social`) | `supabase-postgres-best-practices` *(desain skema, constraint, indeks, migrasi)*, `context7-mcp` *(API terbaru FastAPI / SQLAlchemy / Alembic / Pydantic v2)*, `test-driven-development`, `systematic-debugging` | `context7_context7` (`resolve-library-id`, `query-docs`), `agy-fast_fast` (`apply_edits`, `run_checks`) |
| **Fase 7: `feat/websocket-extend`** (Node.js + Socket.IO + Vitest) | `context7-mcp` *(docs Socket.IO & Vitest)*, `memory-leak-debugging` *(cek cleanup listener/koneksi)*, `systematic-debugging` | `context7_context7`, `agy-fast_fast` |
| **Fase 9: `feat/seed-data`** | `supabase-postgres-best-practices` *(integritas relasi & seeding aman)* | `agy-fast_fast` (`run_checks`) |
| **Fase 10: `feat/frontend` (Desain UI)** | `best-practices` (Mobbin), `search` (Mobbin), `redesign-screen` *(referensi dashboard, bracket, leaderboard, feed, chat)*; **Stitch Design:** `design-md`, `explore-designs`, `edit-design`, `design-critique`, `design-to-code` | `mobbin_mobbin` (`search_screens`, `search_flows`, `search_sections`), `stitch_StitchMCP` |
| **Fase 10: `feat/frontend` (Next.js + TS, `/csr` vs `/ssr`, Vitest, Lighthouse Fast 3G)** | `react-best-practices`, `chrome-devtools`, `inspect-in-devtools`, `troubleshooting`, `debug-optimize-lcp` *(FCP & LCP Materi 10)*, `a11y-debugging`, `cookie-debugging` *(opsional jika kelak pindah ke cookie)* | `chrome-devtools` MCP |
| **Penutupan setiap branch & Fase 11: `docs/final-defense`** | `verification` *(end-to-end browser → API → DB)*, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`, `finishing-a-development-branch`, `slide-decks` *(opsional untuk slide presentasi demo/Oral Defense)* | `agy-fast_fast` (`run_checks`), `stitch_StitchMCP` *(opsional)* |
| **Kerja paralel tugas independen** | `dispatching-parallel-agents`, `subagent-driven-development` | — |
| **Opsional: Hosting Cloud** | `supabase` *(jika pakai PostgreSQL di Supabase)*, `vercel-cli`, `deployments-cicd`, `env-vars`, `cdn-caching` *(jika deploy Next.js ke Vercel)* | `supabase_mcp`, `vercel-plugin_vercel` |

> **Catatan:** Skill yang tidak sesuai stack/scope BattleHub (seperti `botid`, `eve`, `chat-sdk`, `ai-gateway`, `vercel-firewall`, `queues`, `daemons`, `microfrontends`, `theme`, `mcp-app-development`) **tidak perlu** dipanggil dalam alur proyek ini.
