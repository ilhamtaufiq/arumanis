import {
    Bell,
    Briefcase,
    Bug,
    Calculator,
    Camera,
    ClipboardCheck,
    Coffee,
    Columns3,
    Command,
    Database,
    Droplets,
    FileSearch,
    FileSpreadsheet,
    Hash,
    Megaphone,
    FileText,
    BookOpen,
    HardDrive,
    History as HistoryIcon,
    Inbox,
    Layers,
    LayoutDashboard,
    ListChecks,
    Map,
    MapPin,
    MessageSquare,
    Newspaper,
    NotebookPen,
    Package,
    Recycle,
    ReceiptText,
    RefreshCw,
    Shield,
    UserCheck,
    UserCog,
    Wallet,
    Gauge,
    StickyNote,
    ScanLine,
    ScanText,
    Sparkles,
} from 'lucide-react'
import { type SidebarData } from '../type'

export const sidebarData: SidebarData = {
    user: {
        name: 'User',
        email: 'user@cianjur.space',
        avatar: '/arumanis.svg',
    },
    teams: [
        {
            name: 'arumanis',
            logo: '/arumanis.svg',
            plan: 'cianjur.space',
            url: '/lounge',
        },
        {
            name: 'arumanis+',
            logo: '/arumanis.svg',
            plan: 'e-Monitoring',
            url: '/plus',
            routePrefix: '/plus',
        },
    ],
    navGroups: [
        {
            title: 'Dashboard',
            items: [
                {
                    title: 'Lounge',
                    url: '/lounge',
                    icon: Coffee,
                },
                {
                    title: 'Dashboard',
                    url: '/dashboard',
                    icon: LayoutDashboard,
                    menuKey: 'dashboard',
                },
                {
                    title: 'Progres Pekerjaan',
                    url: '/dashboard/progres',
                    icon: Gauge,
                    menuKey: 'pekerjaan',
                },
                {
                    title: 'Fisik dan Keuangan',
                    url: '/keuangan',
                    icon: Wallet,
                    menuKey: 'dashboard',
                },
                {
                    title: 'Program',
                    url: '/program',
                    icon: Briefcase,
                    menuKey: 'dashboard',
                },
                {
                    title: 'Catatan',
                    url: '/catatan',
                    icon: StickyNote,
                    menuKey: 'dashboard',
                },
                {
                    title: 'Laporan',
                    url: '/laporan',
                    icon: FileSpreadsheet,
                    menuKey: 'dashboard',
                },
                {
                    title: 'Butuh Tindakan',
                    url: '/action-inbox',
                    icon: Inbox,
                    menuKey: 'dashboard',
                },
                {
                    title: 'Antrian Kualitas Data',
                    url: '/data-quality',
                    icon: ListChecks,
                    menuKey: 'dashboard',
                },
                {
                    title: 'Buat Laporan',
                    url: '/buat-laporan',
                    icon: FileSpreadsheet,
                    menuKey: 'pekerjaan',
                },
                {
                    title: 'Informasi arumanis',
                    url: '/informasi',
                    icon: Megaphone,
                    menuKey: 'dashboard',
                },
                {
                    title: 'Penomoran',
                    url: '/penomoran',
                    icon: Hash,
                    // Gabungan Penomoran Surat (menuKey dashboard) dan
                    // Pengaturan Nomor Surat (menuKey pekerjaan): terlihat
                    // bila pengguna berhak atas salah satu menu lama.
                    menuKey: 'dashboard',
                    menuKeys: ['dashboard', 'pekerjaan'],
                    keywords: ['penomoran surat', 'pengaturan nomor surat', 'jenis dokumen', 'ledger nomor'],
                },
                {
                    title: 'Ekstrak Dokumen',
                    url: '/ocr',
                    icon: ScanText,
                    // menuKey khusus: canAccessMenu deny-by-default, jadi menu ini
                    // hanya terlihat admin sampai admin memberi izin menu
                    // 'ekstrak-dokumen' ke role terkait di Menu Permissions
                    // (daftar menu di sana diturunkan dari sidebar ini).
                    // Sebelumnya menumpang 'dashboard'; user non-admin yang
                    // melihatnya lewat dashboard akan kehilangan menu ini
                    // sampai izin barunya dikonfigurasi. Rute /ocr sendiri
                    // tidak digerbangi menuKey.
                    menuKey: 'ekstrak-dokumen',
                },
                {
                    title: 'Hasil Scan',
                    url: '/doc-scan',
                    icon: ScanLine,
                    // Sengaja tanpa menuKey (seperti Penilaian Penyedia):
                    // /m/scan terbuka untuk semua pengguna login, jadi
                    // daftar hasil scan miliknya sendiri juga harus terlihat
                    // pengguna biasa tanpa grant menuKey baru; admin tetap
                    // melihatnya. Rute di bawah _authenticated dan daftar
                    // dari server hanya berisi milik pengguna.
                    keywords: ['scan dokumen', 'hasil scan', 'doc scan', 'pdf tersimpan'],
                },
                {
                    title: 'Analisa RAB',
                    url: '/rab-analyzer',
                    icon: Calculator,
                    menuKey: 'pekerjaan',
                    mvpTier: 'p2',
                },
                {
                    title: 'Realisasi SP2D',
                    url: '/sp2d-realisasi',
                    icon: FileSpreadsheet,
                    menuKey: 'pekerjaan',
                },
                {
                    title: 'Penganggaran SIPD',
                    url: '/sipd-renja',
                    icon: Database,
                    menuKey: 'pekerjaan',
                    mvpTier: 'p2',
                },
                {
                    title: 'Penunjang',
                    url: '/penunjang',
                    icon: ReceiptText,
                    // MenuKey sama dengan Penganggaran SIPD/pekerjaan: user yang
                    // sudah berhak atas menu itu langsung melihat Penunjang,
                    // tanpa grant menuKey baru.
                    menuKey: 'pekerjaan',
                    keywords: ['penunjang', 'realisasi penunjang', 'belanja penunjang', 'sipd'],
                },
                {
                    title: 'Tiket & Laporan',
                    url: '/tiket',
                    icon: MessageSquare,
                    menuKey: 'tiket',
                },
                {
                    title: 'Penilaian Penyedia',
                    url: '/penilaian-penyedia',
                    icon: ClipboardCheck,
                },
                {
                    title: 'Jurnal Kegiatan',
                    url: '/jurnal-kegiatan',
                    icon: NotebookPen,
                },
                {
                    title: 'Usulan Kegiatan',
                    url: '/usulan-kegiatan',
                    icon: FileText,
                    menuKey: 'usulan_kegiatan',
                },
                {
                    title: 'Kanban',
                    url: '/kanban',
                    icon: Columns3,
                    menuKey: 'kanban',
                    mvpTier: 'p2',
                },
                {
                    title: 'Pusat Notifikasi',
                    url: '/notifications',
                    icon: Bell,
                    menuKey: 'notifications',
                },
            ],
        },
        {
            title: 'Master Data',
            items: [
                {
                    title: 'Program Kegiatan',
                    url: '/kegiatan',
                    icon: Package,
                    menuKey: 'kegiatan',
                },
                {
                    title: 'Master Fase',
                    url: '/master-fase',
                    icon: Layers,
                    menuKey: 'master_fase',
                },
                {
                    title: 'Kecamatan',
                    url: '/kecamatan',
                    icon: MapPin,
                    menuKey: 'kecamatan',
                },
                {
                    title: 'Desa',
                    url: '/desa',
                    icon: Map,
                    menuKey: 'desa',
                },
                {
                    title: 'Pekerjaan',
                    url: '/pekerjaan',
                    icon: Briefcase,
                    menuKey: 'pekerjaan',
                },
                {
                    title: 'SPM Air Minum',
                    url: '/spam-unit',
                    icon: Droplets,
                    menuKey: 'spam_unit',
                    keywords: ['spam', 'spm', 'unit spam', 'air minum'],
                },
                {
                    title: 'SPM Sanitasi',
                    url: '/spm-sanitasi',
                    icon: Recycle,
                    menuKey: 'spm_sanitasi',
                },
                {
                    title: 'Draft Pekerjaan',
                    url: '/draft-pekerjaan',
                    icon: Briefcase,
                    menuKey: 'draft_pekerjaan',
                },
                {
                    title: 'Penyedia',
                    url: '/penyedia',
                    icon: Briefcase,
                    menuKey: 'penyedia',
                },
                {
                    title: 'Kontrak',
                    url: '/kontrak',
                    icon: FileText,
                    menuKey: 'kontrak',
                },
                {
                    title: 'Addendum Kontrak',
                    url: '/kontrak-addendums',
                    icon: HistoryIcon,
                    // menuKey khusus: daftar addendum hanya untuk admin atau
                    // role yang diberi izin menu 'kontrak-addendum' di Menu
                    // Permissions, jadi menu tidak terlihat non-admin yang
                    // tidak berhak membuka daftarnya.
                    menuKey: 'kontrak-addendum',
                    keywords: ['addendum', 'adendum', 'perubahan kontrak'],
                },
                {
                    title: 'Sync SPSE',
                    url: '/procurement-sync',
                    icon: RefreshCw,
                    menuKey: 'procurement_sync',
                },
                {
                    title: 'Register Dokumen',
                    url: '/pekerjaan/register',
                    icon: FileSearch,
                    menuKey: 'pekerjaan',
                },
                {
                    title: 'NPHD',
                    url: '/nphd',
                    icon: FileText,
                    menuKey: 'pekerjaan',
                },
                {
                    title: 'Buku Kontrak',
                    url: '/buku-kontrak',
                    icon: BookOpen,
                    menuKey: 'pekerjaan',
                },
                {
                    title: 'Checklist Pekerjaan',
                    url: '/checklist',
                    icon: UserCheck,
                    menuKey: 'checklist',
                },
                {
                    title: 'Post Pekerjaan',
                    url: '/post-pekerjaan',
                    icon: ClipboardCheck,
                    menuKey: 'post_pekerjaan',
                },
                {
                    title: 'Output',
                    url: '/output',
                    icon: Package,
                    menuKey: 'output',
                },
                {
                    title: 'Penerima',
                    url: '/penerima',
                    icon: UserCheck,
                    menuKey: 'penerima',
                },
                {
                    title: 'Pengawas',
                    url: '/pengawas',
                    icon: UserCog,
                    menuKey: 'pengawas',
                },
            ],
        },
        {
            title: 'Dokumentasi',
            items: [
                {
                    title: 'Foto',
                    url: '/foto',
                    icon: Camera,
                    menuKey: 'foto',
                },
                {
                    title: 'Peta Progress',
                    url: '/map',
                    icon: MapPin,
                    menuKey: 'map',
                },
                {
                    title: 'Peta Perpipaan',
                    url: '/peripaan',
                    icon: Droplets,
                    menuKey: 'peripaan',
                },
                {
                    title: 'Drive Saya',
                    url: '/berkas',
                    icon: HardDrive,
                    menuKey: 'berkas',
                },
            ],
        },
        {
            title: 'Publikasi',
            items: [
                {
                    title: 'Manajemen Publikasi',
                    url: '/manajemen-publikasi',
                    icon: Newspaper,
                    menuKey: 'publikasi',
                },
                {
                    title: 'Komentar Publikasi',
                    url: '/manajemen-publikasi/komentar',
                    icon: MessageSquare,
                    menuKey: 'publikasi',
                },
            ],
        },
        {
            title: 'Akses & Keamanan',
            items: [
                {
                    title: 'Users',
                    url: '/users',
                    icon: UserCog,
                    menuKey: 'users',
                },
                {
                    title: 'Roles',
                    url: '/roles',
                    icon: Shield,
                    menuKey: 'roles',
                },
                {
                    title: 'Permissions',
                    url: '/permissions',
                    icon: Shield,
                    menuKey: 'permissions',
                },
                {
                    title: 'Route Permissions',
                    url: '/route-permissions',
                    icon: Shield,
                    menuKey: 'route_permissions',
                },
                {
                    title: 'API Keys',
                    url: '/api-keys',
                    icon: Shield,
                    menuKey: 'api_keys',
                },
                {
                    title: 'Kegiatan Role',
                    url: '/kegiatan-role',
                    icon: Shield,
                    menuKey: 'kegiatan_role',
                },
                {
                    title: 'Menu Permissions',
                    url: '/menu-permissions',
                    icon: Shield,
                    menuKey: 'menu_permissions',
                },
            ],
        },
        {
            title: 'Pengaturan',
            items: [
                {
                    title: 'Asisten AI',
                    url: '/asisten',
                    icon: Sparkles,
                    menuKey: 'asisten_ai',
                },
                {
                    title: 'Audit Trail',
                    url: '/audit-logs',
                    icon: HistoryIcon,
                    menuKey: 'audit_trail',
                },
                {
                    title: 'Debug Reporting',
                    url: '/error-logs',
                    icon: Bug,
                    menuKey: 'debug_reporting',
                    mvpTier: 'p2',
                },
                {
                    title: 'Pengaturan Aplikasi',
                    url: '/settings',
                    icon: Command,
                    menuKey: 'settings',
                },
                {
                    title: 'Template Dokumen',
                    url: '/template-dokumen',
                    icon: FileSpreadsheet,
                    menuKey: 'settings',
                },
                {
                    title: 'Pengaturan SK',
                    url: '/pengaturan-sk',
                    icon: FileText,
                    menuKey: 'pengaturan_sk',
                },
                {
                    title: 'Assign Pekerjaan',
                    url: '/user-pekerjaan',
                    icon: UserCog,
                    menuKey: 'user_pekerjaan',
                },
                {
                    title: 'Broadcast Notifikasi',
                    url: '/notifications/broadcast',
                    icon: MessageSquare,
                    menuKey: 'broadcast_notification',
                },
            ],
        },
    ],
}
