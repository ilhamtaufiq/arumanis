<img src="public/arumanis.svg" alt="arumanis" width="72" />

# arumanis

arumanis adalah project kolektif dengan sumber terbuka untuk mendukung pemantauan air minum dan sanitasi di Kabupaten Cianjur, dan bukan kanal resmi Pemerintah Kabupaten Cianjur. Data yang ditampilkan mengacu pada instansi terkait dan hanya dapat digunakan sesuai kewenangan, izin, serta tujuan instansi tersebut. Data yang belum diterbitkan untuk publik tidak diperkenankan disebarluaskan tanpa izin instansi terkait. Permintaan informasi publik diajukan melalui [PPID Kabupaten Cianjur](https://ppid.cianjurkab.go.id/), sedangkan dataset yang telah diterbitkan untuk publik tersedia melalui [Open Data Kabupaten Cianjur](https://opendata.cianjurkab.go.id/).

Repo ini berisi portal arumanis (frontend React dan BFF Bun/Hono) untuk perencanaan, pelaksanaan, dan pemantauan program air minum, sanitasi, perumahan, serta bangunan gedung; data dan otorisasi dikelola backend [APIAMIS](https://github.com/ilhamtaufiq/apiamis).

Produksi: [arumanis.cianjur.space](https://arumanis.cianjur.space) · Panduan pengguna: [arumanis.cianjur.space/docs](https://arumanis.cianjur.space/docs) · Catatan perubahan: [CHANGELOG.md](CHANGELOG.md)

## Fitur utama

- **Portal operasional** — kegiatan, pekerjaan, kontrak, penyedia, penerima manfaat, foto progres lapangan, berkas, checklist, tiket, dan laporan.
- **arumanis+ (`/plus`)** — dashboard pemantauan untuk tiga bidang: AMS (Air Minum dan Sanitasi), PKP (Perumahan dan Permukiman), dan Bangtah (Bangunan Gedung dan Pertanahan). Berisi ringkasan, daftar pekerjaan dan kontrak, input progres, laporan dan rekap, kualitas data, SP2D dan keuangan, sinkronisasi SIPD dan SPSE, tiket, usulan kegiatan, jurnal, penilaian penyedia, dan buku kontrak. Pengguna hanya melihat bidang yang ditugaskan kepadanya; admin melihat ketiganya.
- **Data SPAM dan SPM** — unit SPAM, capaian SPM air minum dan sanitasi, serta peta sebaran.
- **Dokumen dan integrasi** — berkas dan arsip, editor dokumen OnlyOffice, sinkronisasi SIPD Renja, dan impor data pengadaan SPSE.
- **Halaman publik** — publikasi, capaian SPM, dan panduan pengguna di `/docs`.
- **Administrasi** — pengguna dan peran, penugasan pengawas lapangan, audit log, dan pengaturan akses per bidang.

## Arsitektur

Frontend adalah SPA yang memanggil APIAMIS langsung dari browser (`VITE_API_BASE_URL`) dengan cookie sesi httpOnly; token tidak disimpan di browser storage. BFF terutama menyajikan berkas statis hasil build dan panduan `/docs`, menangani SEO dan gambar pratinjau publikasi, serta proxy khusus di `/bff/*` (antara lain SIPD, OnlyOffice, dan handoff antar-aplikasi). APIAMIS adalah sumber kebenaran data dan otorisasi.

```mermaid
flowchart LR
    Browser["Browser (SPA React)"]
    BFF["BFF Bun/Hono<br/>server/"]
    API["APIAMIS (Rust)<br/>apiamis.cianjur.space"]
    SIPD["SIPD lite"]
    Office["OnlyOffice"]

    Browser -->|"halaman, /docs, /bff/*"| BFF
    Browser -->|"REST langsung, cookie httpOnly"| API
    BFF -->|"proxy SIPD"| SIPD
    BFF -->|"proxy dokumen"| Office
    BFF -->|"endpoint auth khusus"| API
```

Saat pengembangan lokal, Vite mem-proxy `/api` ke APIAMIS (`VITE_API_PROXY_TARGET`) agar cookie sesi tetap satu origin, dan `/bff` ke BFF lokal.

## Stack

| Bagian | Teknologi |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 6, TanStack Router dan Query, Zustand, Tailwind CSS 4, Radix UI |
| Peta dan grafik | Leaflet, Recharts |
| BFF | Bun, Hono 4 |
| Panduan | Fumadocs (`docs-site/`, dibangun ke `dist/docs`) |
| Pengujian | Vitest, ESLint |

Versi persis dependensi ada di `package.json` dan `bun.lock`. Image Docker memakai Bun 1.2.17 dan Node 22 untuk build.

## Menjalankan lokal

Prasyarat: [Bun](https://bun.sh/), Git, dan APIAMIS yang dapat diakses (lokal atau staging) untuk login dan data.

```bash
git clone https://github.com/ilhamtaufiq/arumanis.git
cd arumanis
bun install
cp .env.example .env
# sesuaikan APIAMIS_BASE_URL dan VITE_API_PROXY_TARGET di .env

bun run dev
```

| Layanan | Alamat |
| --- | --- |
| SPA (Vite) | <http://localhost:5173> |
| BFF | <http://localhost:8787> |
| Health check BFF | <http://localhost:8787/health/live> |

Proses dapat dijalankan terpisah dengan `bun run dev:client` (Vite saja) dan `bun run dev:server` (BFF dengan watch). Panduan pengguna dijalankan dengan `bun run docs:dev`.

## Variabel lingkungan

Salin `.env.example` menjadi `.env`. Nama variabel berikut yang dipakai; nilai produksi diatur di server, bukan di repo.

Server (BFF, dibaca saat runtime):

| Variabel | Keterangan |
| --- | --- |
| `APIAMIS_BASE_URL` | Base URL REST APIAMIS |
| `SIPD_BASE_URL`, `SIPD_SERVICE_TOKEN` | Layanan SIPD lite dan token layanannya |
| `PORT`, `HOST`, `BUN_ENV` | Alamat dengar dan mode BFF |
| `SESSION_COOKIE_NAME`, `SESSION_COOKIE_SECURE` | Cookie sesi |
| `PUBLIC_SITE_URL` | URL publik untuk SEO dan sitemap |
| `ONLYOFFICE_DOCUMENT_SERVER_URL` | Server dokumen OnlyOffice |

Client (diawali `VITE_`, tertanam di bundle saat build — jangan isi rahasia):

| Variabel | Keterangan |
| --- | --- |
| `VITE_API_BASE_URL` | Base URL APIAMIS yang dipanggil browser |
| `VITE_API_PROXY_TARGET` | Target proxy `/api` saat pengembangan lokal |
| `VITE_PENGAWAS_APP_BASE_URL` | Alamat panel pengawas lapangan |
| `VITE_ESURVEY_URL`, `VITE_SIPD_WEB_URL` | Tautan aplikasi terkait |
| `VITE_REVERB_APP_KEY`, `VITE_REVERB_HOST`, `VITE_REVERB_PORT`, `VITE_REVERB_SCHEME` | Realtime |
| `VITE_UMAMI_SCRIPT_URL`, `VITE_UMAMI_WEBSITE_ID`, `VITE_UMAMI_DOMAINS` | Analitik Umami |
| `VITE_GIPHY_API_KEY` | Pemilih GIF |

Mengubah variabel `VITE_*` memerlukan build ulang.

## Struktur direktori

```text
.
├── src/
│   ├── features/     # modul per domain (pekerjaan, kontrak, plus, sipd-renja, ...)
│   ├── routes/       # rute TanStack Router, termasuk /plus
│   ├── components/   # komponen UI bersama
│   ├── lib/          # api-client dan utilitas bersama
│   └── stores/       # state global Zustand
├── server/           # BFF Hono: statis, SEO, proxy khusus
├── docs-site/        # panduan pengguna Fumadocs
├── docs/             # sumber panduan dan runbook
├── public/           # aset statis dan logo
└── scripts/          # skrip dev, build docs, dan pemeriksaan
```

Panggilan HTTP ke backend melalui `src/lib/api-client.ts`. Modul domain baru ditempatkan di `src/features/<nama>/`.

## Verifikasi lokal

Tidak ada CI; perubahan diverifikasi lokal sebelum merge.

```bash
bun run lint                    # ESLint
bunx vitest run <file.test.ts>  # test Vitest yang terkait perubahan
bun run build:spa               # build SPA saja
bun run build                   # build SPA + panduan ke dist/
```

Setelah build, `bun run smoke` memeriksa artefak hasil build dan `bun run audit:routes` mengaudit izin rute. Skrip `test` dan `test:e2e` di `package.json` saat ini placeholder yang melewati pengujian; jalankan Vitest langsung untuk file terkait.

## Deployment

Produksi berjalan sebagai image Docker dari `Dockerfile` (build SPA dan panduan, lalu BFF menyajikan `dist/`). Deploy dilakukan manual setelah perubahan masuk `main`: build image, atur variabel runtime BFF dan build arg `VITE_*`, lalu jalankan container. Health check tersedia di `/health/live`. Build arg `SKIP_DOCS=true` dapat dipakai untuk melewati build panduan dalam keadaan darurat.

Tanpa Docker:

```bash
bun run build
bun run start   # BFF menyajikan dist/ pada PORT
```

## Repo terkait

| Repo | Peran | Produksi |
| --- | --- | --- |
| [arumanis](https://github.com/ilhamtaufiq/arumanis) | Portal utama dan dashboard arumanis+ | arumanis.cianjur.space |
| [apiamis](https://github.com/ilhamtaufiq/apiamis) | Backend API dan sumber kebenaran data | apiamis.cianjur.space |
| [arumanis-pengawasan](https://github.com/ilhamtaufiq/arumanis-pengawasan) | Panel pengawas lapangan | pengawasan.arumanis.cianjur.space |
| [arsgis](https://github.com/ilhamtaufiq/arsgis) | WebGIS perpipaan SPAM | arsgis.cianjur.space |

## Kontribusi

Baca [CONTRIBUTING.md](CONTRIBUTING.md) untuk alur branch, verifikasi lokal, dan cara membuka pull request. Judul dan isi PR dapat di-generate otomatis dari commit dan file yang berubah dengan `node scripts/git-pr.mjs --dry-run`; keterangan merge di-generate dengan `node scripts/git-merge.mjs <nomor-pr>`.

## Lisensi

[MIT](LICENSE). Lisensi MIT mencakup kode, bukan data, kredensial, domain, atau nama dan logo arumanis. Daftar dependensi pihak ketiga beserta lisensinya ada di [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
