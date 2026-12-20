# Laporan Audit Performa Lighthouse: CSR vs SSR (Fast 3G)

Audit dijalankan menggunakan **Chrome Lighthouse** (headless Chrome) terhadap build produksi Next.js (`npm run start`) yang terhubung ke backend FastAPI berisi dataset hasil `seed.py`.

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
| **Performance Score** | **89** | **87** | Keduanya kategori Good/Near-Good |
| **First Contentful Paint (FCP)** | **0.8 s** | **0.6 s** | SSR 0.2 s lebih cepat |
| **Largest Contentful Paint (LCP)** | **2.8 s** | **0.6 s** | **SSR 2.2 s (~4.6x) lebih cepat** |
| **Total Blocking Time (TBT)** | **300 ms** | **510 ms** | CSR lebih rendah saat initial hydration |
| **Cumulative Layout Shift (CLS)** | **0** | **0** | Tidak ada pergeseran layout |
| **Speed Index (SI)** | **1.0 s** | **1.2 s** | Sebanding |

## Analisis Teknis

1. **Mengapa LCP `/ssr` jauh lebih cepat (0.6 s vs 2.8 s)?**
   - Pada halaman `/ssr`, Server Component Next.js (`export const dynamic = "force-dynamic"`) mengambil data turnamen dan leaderboard di server via `API_URL_INTERNAL` sebelum mengirim HTML ke browser. Konten utama sudah tersedia pada *View Source* (HTML awal), sehingga elemen terbesar langsung ter-render pada **0.6 s**.
   - Pada halaman `/csr`, browser menerima HTML dengan *loading skeleton* terlebih dahulu, lalu mengunduh serta mengeksekusi bundle JavaScript React, dan baru memulai dua request HTTP sekuensial (`GET /api/tournaments` lalu `GET /api/tournaments/{id}/leaderboard`) melalui jaringan Fast 3G (`rttMs=150`), sehingga LCP tertunda hingga **2.8 s**.
2. **Trade-off TBT & Beban Server:**
   - `/ssr` memindahkan pekerjaan fetch data ke server (ideal untuk halaman publik, SEO, dan koneksi lambat seperti Fast 3G).
   - `/csr` memiliki payload server minimal dan cocok untuk halaman interaktif terautentikasi (`localStorage` JWT), namun bergantung pada kecepatan jaringan klien untuk *initial data paint*.
3. **Zero Layout Shift (`CLS = 0`):**
   - Baik `/csr` maupun `/ssr` mencatat `CLS = 0` karena struktur kartu dan tabel menggunakan dimensi konsisten tanpa pergeseran elemen pasca-render.
