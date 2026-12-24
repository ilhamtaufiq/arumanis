export type LineageEra = {
    id: string
    name: string
    repoUrl: string
    repoLabel: string
    period: string
    architecture: string
    summary: string
    status: 'archived' | 'active'
}

export type ChangelogEntry = {
    scope?: string
    text: string
    date?: string
}

export type ChangelogRelease = {
    version: string
    date: string
    summary: string
    repos: {
        arumanis: ChangelogEntry[]
        apiamis: ChangelogEntry[]
        pengawas: ChangelogEntry[]
    }
}

export const PLATFORM_VERSION = '0.8.0'
export const PLATFORM_UPDATED_AT = '24 Desember 2026'

export const LINEAGE_ERAS: LineageEra[] = [
    {
        id: 'sandb',
        name: 'SandB — Pilot Database Sanitasi',
        repoUrl: 'https://github.com/ilhamtaufiq/sandb',
        repoLabel: 'ilhamtaufiq/sandb',
        period: 'Era pilot',
        architecture: 'Laravel monolith (fork cendeka/sandb)',
        summary:
            'Validasi domain data sanitasi dan pola pengelolaan wilayah. Menjadi fondasi konsep sebelum AMS Pro.',
        status: 'archived',
    },
    {
        id: 'amspro',
        name: 'AMS Pro — Prototipe Terpadu',
        repoUrl: 'https://github.com/ilhamtaufiq/amspro',
        repoLabel: 'ilhamtaufiq/amspro',
        period: 'Era prototipe',
        architecture: 'Laravel + Inertia.js + React monolith',
        summary:
            'Aplikasi manajemen proyek air minum dan sanitasi DISPERKIM Cianjur: pekerjaan, kontrak, foto, progress, berkas, dan chat.',
        status: 'archived',
    },
    {
        id: 'platform',
        name: 'Arumanis Platform — Operasional',
        repoUrl: 'https://github.com/ilhamtaufiq/arumanis',
        repoLabel: 'arumanis + apiamis + pengawas',
        period: '2025 — sekarang',
        architecture: 'SPA React + BFF Bun/Hono + APIAMIS Rust/Axum + panel pengawas terpisah',
        summary:
            'Project kolektif dengan sumber terbuka: pemisahan frontend/backend, landing publik, SSO pengawasan dan arsgis, penomoran satu pintu, sinkronisasi SPSE/SIPD, dan ekstraksi dokumen.',
        status: 'active',
    },
]

export const CHANGELOG_RELEASES: ChangelogRelease[] = [
    {
        version: 'belum dirilis',
        date: '2026-12-24',
        summary:
            'Perubahan yang sudah ter-merge ke main setelah v0.8.0 dan menunggu rilis versi berikutnya. Deploy dilakukan manual, sehingga ketersediaan di produksi dapat berbeda per layanan.',
        repos: {
            arumanis: [
                { scope: 'legal', text: 'Framing project kolektif sumber terbuka diselaraskan di syarat, privasi, README, dan halaman publik', date: '2026-12-24' },
                { scope: 'kontrak', text: 'Buku kontrak disusun otomatis dari berkas pekerjaan dan generate cover kontrak', date: '2026-12-24' },
                { scope: 'spse', text: 'Import berkas SPSE massal untuk pekerjaan terpilih dengan pagination', date: '2026-12-24' },
                { scope: 'sipd', text: 'Klasifikasi Fisik, Konsultan, dan Penunjang beserta menu Penunjang dan realisasi', date: '2026-12-23' },
                { scope: 'keamanan', text: 'Header keamanan, guard berkas privat, dan perbaikan pratinjau PDF', date: '2026-12-24' },
                { scope: 'penomoran', text: 'Penomoran satu pintu dengan reset per tahun anggaran', date: '2026-12-17' },
                { scope: 'ekstrak', text: 'Ekstrak Dokumen terpadu dan import nego/RAB dari hasil pindai', date: '2026-12-15' },
                { scope: 'plus', text: 'arumanis+ tiga bidang (AMS, PKP, Bangtah) dengan akses sesuai penugasan bidang', date: '2026-12-14' },
                { scope: 'podcast', text: 'Halaman podcast Arumanis dengan feed episode', date: '2026-12-14' },
            ],
            apiamis: [
                { scope: 'keamanan', text: 'Pengerasan otorisasi fail-closed dan guard berkas privat', date: '2026-12-16' },
                { scope: 'penomoran', text: 'Ledger penomoran satu pintu per tahun anggaran', date: '2026-12-17' },
                { scope: 'ekstrak', text: 'OCR dan ekstraksi dokumen untuk nego, RAB, dan SPK', date: '2026-12-15' },
            ],
            pengawas: [
                { scope: 'keamanan', text: 'Header keamanan dan foto lapangan dengan URL bertanda tangan', date: '2026-12-20' },
                { scope: 'lisensi', text: 'Lisensi MIT untuk kode dan panduan kontribusi', date: '2026-12-20' },
            ],
        },
    },
    {
        version: '0.8.0',
        date: '2026-07-18',
        summary:
            'KPI Puspen, ekspor pekerjaan dan progress, docs Fumadocs, backup Google Drive, dan inbox WhatsApp. Detail lengkap tersedia di CHANGELOG.md repositori.',
        repos: {
            arumanis: [
                { scope: 'puspen', text: 'Skor KPI pengawas dan podium capaian', date: '2026-07-18' },
                { scope: 'docs', text: 'Situs dokumentasi Fumadocs dan CMS panduan admin', date: '2026-07-18' },
                { scope: 'settings', text: 'Backup dan unggah Google Drive dari antarmuka', date: '2026-07-16' },
            ],
            apiamis: [
                { scope: 'api', text: '23 commit sejak v0.7.0 (detail di CHANGELOG.md)', date: '2026-07-18' },
            ],
            pengawas: [
                { scope: 'panel', text: '14 commit sejak v0.7.0 (detail di CHANGELOG.md)', date: '2026-07-18' },
            ],
        },
    },
    {
        version: '0.6.0',
        date: '2026-07-13',
        summary:
            'SPM sanitasi, integrasi Instagram, dan penyempurnaan landing publik. Detail lengkap tersedia di CHANGELOG.md repositori.',
        repos: {
            arumanis: [
                { scope: 'spm-sanitasi', text: 'Filter tahun konstruksi dan kelengkapan integrasi per jenis', date: '2026-07-13' },
                { scope: 'instagram', text: 'Integrasi Meta, lightbox postingan, dan pengelolaan token', date: '2026-07-13' },
            ],
            apiamis: [
                { scope: 'api', text: '36 commit sejak v0.5.0 (detail di CHANGELOG.md)', date: '2026-07-13' },
            ],
            pengawas: [
                { scope: 'panel', text: '28 commit sejak v0.5.0 (detail di CHANGELOG.md)', date: '2026-07-13' },
            ],
        },
    },
    {
        version: '0.5.0',
        date: '2026-07-01',
        summary:
            'Drive 3-zona, drive pribadi pengguna, kontrak Excel + ONLYOFFICE, validasi koordinat GPS, dan perbaikan sort/tampilan.',
        repos: {
            arumanis: [
                { scope: 'berkas', text: 'Drive 3-zona (Puspen, Pekerjaan, Users) dengan sort dan toggle grid/list', date: '2026-07-01' },
                { scope: 'kontrak', text: 'Ringkasan kontrak Excel dan pratinjau ONLYOFFICE', date: '2026-07-01' },
                { scope: 'settings', text: 'Template dokumen kontrak dan pratinjau email Sweet News', date: '2026-07-01' },
                { scope: 'foto', text: 'Validasi koordinat GPS saat upload foto', date: '2026-07-01' },
                { scope: 'dashboard', text: 'Presence pengguna online dan sinkron route permission', date: '2026-06-30' },
                { scope: 'public', text: 'SEO: OG injection, sitemap, robots, dan peta SPM responsif', date: '2026-06-30' },
                { scope: 'landing', text: 'Portal landing, kontak publik, dan integrasi Instagram', date: '2026-06-30' },
            ],
            apiamis: [
                { scope: 'user-drive', text: 'API drive pribadi pengguna (folder + unggah file)', date: '2026-07-01' },
                { scope: 'kontrak', text: 'Export ringkasan kontrak Excel', date: '2026-07-01' },
                { scope: 'presence', text: 'API presence pengguna dan sinkron route permission', date: '2026-06-30' },
                { scope: 'email', text: 'Template email Sweet News dan form kontak', date: '2026-06-30' },
                { scope: 'koordinat', text: 'Validasi koordinat foto dalam batas desa pekerjaan', date: '2026-06-23' },
            ],
            pengawas: [
                { scope: 'presence', text: 'Heartbeat presence dan antrean upload foto yang lebih tangguh', date: '2026-06-30' },
                { scope: 'foto', text: 'Validasi koordinat desa dan pemilih lokasi via peta OSM', date: '2026-06-23' },
                { scope: 'progress', text: 'Form input item pekerjaan di tab Progress', date: '2026-06-23' },
                { scope: 'notifikasi', text: 'Broadcast popup dan lonceng di sidebar', date: '2026-06-28' },
            ],
        },
    },
    {
        version: '0.4.0',
        date: '2025-12-28',
        summary:
            'Release stabil setelah migrasi arsitektur: fondasi BFF, modul pekerjaan/foto/progress, dan dashboard awal.',
        repos: {
            arumanis: [
                { text: 'Dashboard, peta, simulasi, dan modul pekerjaan inti', date: '2025-12' },
                { text: 'Embedded foto, progress tab, dan dokumentasi lapangan', date: '2025-12' },
                { text: 'Penerima dengan pagination dan perbaikan route permission', date: '2025-12' },
            ],
            apiamis: [
                { text: 'API pekerjaan, berkas, foto, dan progress', date: '2025-12' },
                { text: 'Dashboard stats dan pengaturan aplikasi', date: '2025-12' },
            ],
            pengawas: [
                { text: 'Panel pengawasan dengan SSO dari Arumanis', date: '2025-12' },
                { text: 'Detail pekerjaan, matrix penerima, dan ekstraksi GPS', date: '2025-12' },
            ],
        },
    },
]

export const REPO_LINKS = [
    { id: 'arumanis', label: 'Arumanis (frontend)', url: 'https://github.com/ilhamtaufiq/arumanis' },
    { id: 'apiamis', label: 'APIAMIS (backend)', url: 'https://github.com/ilhamtaufiq/apiamis' },
    { id: 'pengawas', label: 'Pengawas (lapangan)', url: 'https://github.com/ilhamtaufiq/arumanis-pengawasan' },
] as const