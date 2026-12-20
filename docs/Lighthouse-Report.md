# Laporan Audit Performa Lighthouse: CSR vs SSR (Fast 3G)

Audit dijalankan menggunakan **Chrome Lighthouse** (headless Chrome) terhadap build produksi Next.js (`npm run start`) setelah upgrade **Obsidian Arena Signature** yang terhubung ke backend FastAPI berisi dataset hasil `seed.py`.

## Konfigurasi Throttling (Fast 3G Eksplisit)

Sesuai ketentuan Materi 10 (menggantikan default Lighthouse Slow 4G), throttling diatur eksplisit ke profil **Fast 3G**:

- `--throttling-method=simulate`
- `--throttling.rttMs=150`
- `--throttling.throughputKbps=1638.4`
- `--throttling.requestLatencyMs=562.5`
- `--throttling.downloadThroughputKbps=1474.56`
- `--throttling.uploadThroughputKbps=675`
- `--throttling.cpuSlowdownMultiplier=4`

## Hasil Pengukuran (`/csr` vs `/ssr`)

| Metrik | `/csr` (Client-Side Rendering) | `/ssr` (Server-Side Rendering) | Perbandingan |
| :--- | :---: | :---: | :--- |
| **Performance Score** | **87** | **92** | SSR +5 poin (kategori Good) |
| **First Contentful Paint (FCP)** | **0.8 s** | **0.8 s** | Sebanding |
| **Largest Contentful Paint (LCP)** | **3.0 s** | **0.8 s** | **SSR 2.2 s (~3.75x) lebih cepat** |
| **Total Blocking Time (TBT)** | **330 ms** | **340 ms** | Sebanding |
| **Cumulative Layout Shift (CLS)** | **0** | **0** | Zero layout shift |
| **Speed Index (SI)** | **1.8 s** | **1.8 s** | Sebanding |

## Analisis Teknis

1. **Mengapa LCP `/ssr` jauh lebih cepat (0.8 s vs 3.0 s)?**
   - Pada halaman `/ssr`, Server Component Next.js (`export const dynamic = "force-dynamic"`) mengambil data turnamen dan leaderboard di server via `API_URL_INTERNAL` sebelum mengirim HTML ke browser. Konten utama langsung tersedia pada HTML awal (*View Source*), sehingga LCP selesai pada **0.8 s** dengan skor **92**.
   - Pada halaman `/csr`, browser menerima HTML dengan *loading skeleton* terlebih dahulu, lalu mengunduh serta mengeksekusi bundle JavaScript React sebelum memulai dua request HTTP sekuensial (`GET /api/tournaments` lalu `GET /api/tournaments/{id}/leaderboard`) melalui jaringan Fast 3G (`rttMs=150`), sehingga LCP tertunda hingga **3.0 s**.
2. **Stabilitas Visual (`CLS = 0`):**
   - Baik `/csr` maupun `/ssr` mencatat `CLS = 0` karena dimensi container, font `display: "swap"`, dan struktur tabel terjaga konsisten tanpa pergeseran layout.
