# BattleHub — Esports Tournament & Social Gaming Platform

BattleHub adalah platform manajemen turnamen esports dan social gaming full-stack dengan arsitektur **Layered Architecture** (FastAPI + PostgreSQL + Alembic), **Real-Time WebSocket Server** (Node.js + Socket.IO), dan **Frontend Modern** (Next.js App Router + TypeScript + Tailwind CSS).

---

## Arsitektur & Fitur Utama

1. **Backend FastAPI (`backend/`):**
   - Multi-format turnamen: `single_elimination`, `round_robin` (mendukung seri + AI `allow_draw`), dan `battle_royale_points` (placement + kill).
   - Manajemen Tim/Squad, pendaftaran individu & tim (XOR constraint), check-in, koreksi skor saat `ongoing` dengan alasan wajib & audit snapshot *before/after*.
   - AI Evaluator (`IAIEvaluator`) dengan mekanisme retry & fallback ke `logs/*.json`.
   - Notifikasi persisten (`DatabaseNotifier` + `RealtimeNotifier`), Chat Multi-Room (`match`, `tournament`, `team`), serta Social Gaming (profil, follow, feed, komentar, like).
2. **WebSocket Server (`websocket-server/`):**
   - Socket.IO real-time untuk room `match:{id}`, `tournament:{id}`, `team:{id}`, `online_count` (`count` + `unique_users`), dan `server_push` tiap 5 detik dari `GET /internal/live-stats` (dengan fallback simulasi).
3. **Frontend Next.js (`frontend/`):**
   - App Router + TypeScript + Tailwind CSS, JWT `localStorage`, halaman Turnamen, Tim, Chat, Social, Profil, Dashboard/Audit, Notifikasi, Monitoring WS (`/monitoring`), serta halaman publik perbandingan **`/ssr`** vs **`/csr`** (audit Lighthouse Fast 3G).

---

## Konfigurasi Environment (Dua File `.env`)

1. **Root `.env`** (untuk `backend` dan `websocket-server`): salin dari `.env.example` dan sesuaikan `DATABASE_URL`, `SECRET_TOKEN`, `JWT_SECRET`, `INTERNAL_API_KEY`.
2. **`frontend/.env.local`** (untuk Next.js): salin dari `frontend/.env.example`:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8000
   NEXT_PUBLIC_WS_URL=http://localhost:4000
   API_URL_INTERNAL=http://localhost:8000
   ```

---

## Panduan Menjalankan Secara Lokal (3 Service)

### 1. Database PostgreSQL, Migrasi & Seed Data
Pastikan PostgreSQL aktif (port `5432`) dan database `battlehub` sudah dibuat, lalu jalankan:
```powershell
cd backend
..\.venv\Scripts\alembic.exe upgrade head
..\.venv\Scripts\python.exe seed.py
```

**Akun Demo Hasil `seed.py`** (password seluruh akun demo: `BattleHub123!`):
- Admin: `admin`
- User: `user1` s.d. `user11` (login memakai email `user1@battlehub.id` dst.)

### 2. Menjalankan Backend FastAPI (Port `8000`)
```powershell
cd backend
..\.venv\Scripts\uvicorn.exe main:app --reload --port 8000
```

### 3. Menjalankan WebSocket Server (Port `4000`)
```powershell
cd websocket-server
npm install
npm start
```

### 4. Menjalankan Frontend Next.js (Port `3000`)
```powershell
cd frontend
npm install
npm run dev
```

---

## Pengujian & Audit

- **Backend:** `cd backend; ..\.venv\Scripts\ruff.exe check .; ..\.venv\Scripts\pytest.exe -v`
- **WebSocket Server:** `cd websocket-server; npm test`
- **Frontend:** `cd frontend; npm run lint; npm test; npm run build`
- **Dokumentasi:**
  - [PRD](docs/PRD.md)
  - [Rules & Workflow](docs/RULES-DAN-WORKFLOW.md)
  - [ERD](docs/ERD.md)
  - [Dokumentasi API](docs/API-Documentation.md)
  - [Laporan Lighthouse CSR vs SSR (Fast 3G)](docs/Lighthouse-Report.md)
