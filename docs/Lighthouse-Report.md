# Laporan Audit Performa Lighthouse: CSR vs SSR (Fast 3G)

Audit dijalankan menggunakan **Chrome Lighthouse** (headless Chrome) terhadap build produksi Next.js (`npm run start`) setelah redesign **Obsidian Precision** yang terhubung ke backend FastAPI berisi dataset hasil `seed.py`.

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
| **Performance Score** | **88** | **92** | SSR +4 poin (kategori Good) |
| **First Contentful Paint (FCP)** | **0.8 s** | **0.7 s** | SSR 0.1 s lebih cepat |
| **Largest Contentful Paint (LCP)** | **2.7 s** | **0.7 s** | **SSR 2.0 s (~3.9x) lebih cepat** |
| **Total Blocking Time (TBT)** | **350 ms** | **350 ms** | Seimbang |
| **Cumulative Layout Shift (CLS)** | **0** | **0.022** | Keduanya di bawah batas baik (`< 0.1`) |
| **Speed Index (SI)** | **1.7 s** | **1.6 s** | SSR sedikit lebih cepat |

## Analisis Teknis

1. **Mengapa LCP `/ssr` jauh lebih cepat (0.7 s vs 2.7 s)?**
   - Pada halaman `/ssr`, Server Component Next.js (`export const dynamic = "force-dynamic"`) mengambil data turnamen dan leaderboard di server via `API_URL_INTERNAL` sebelum mengirim HTML ke browser. Konten utama sudah tersedia pada *View Source* (HTML awal), sehingga elemen terbesar langsung ter-render pada **0.7 s** dengan skor **92**.
   - Pada halaman `/csr`, browser menerima HTML dengan *loading skeleton* terlebih dahulu, lalu mengunduh serta mengeksekusi bundle JavaScript React, dan baru memulai dua request HTTP sekuensial (`GET /api/tournaments` lalu `GET /api/tournaments/{id}/leaderboard`) melalui jaringan Fast 3G (`rttMs=150`), sehingga LCP tertunda hingga **2.7 s**.
2. **Dampak Redesign Obsidian Precision:**
   - Penggunaan CSS monokrom, monogram berbasis teks/CSS tanpa gambar eksternal, serta `next/font/google` dengan `display: "swap"` menjaga payload tetap ringan dan meningkatkan skor performa `/ssr` dari **87** menjadi **92** (dan menurunkan TBT `/ssr` dari **510 ms** menjadi **350 ms**).
