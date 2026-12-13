import {
    Banknote,
    BookOpen,
    CheckSquare,
    ClipboardList,
    FileSignature,
    FileText,
    Inbox,
    LayoutGrid,
    ListChecks,
    Medal,
    MessageSquare,
    NotebookPen,
    RefreshCw,
    Send,
    TrendingUp,
    UserCog,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/**
 * Struktur navigasi arumanis+ berkelompok seksi.
 *
 * Seksi: Utama, Monitoring (termasuk Penilaian Penyedia), Lapangan
 * (Tiket/Usulan/Jurnal/Checklist), Keuangan & Pengadaan (SP2D, Sync SIPD,
 * Sync SPSE khusus admin), Admin (Pengaturan Bidang, Buku Kontrak).
 * Seksi tanpa item yang boleh dilihat user tidak dirender.
 *
 * `adminOnly` menyembunyikan item dari non-admin di sidebar; penolakan
 * route-nya sendiri tetap wajib ada di halaman tujuan (menu tersembunyi
 * bukan pengaman).
 */
export type NavPlusItem = {
    key: string
    href: string
    label: string
    /** Label pendek untuk bottom-nav seluler (maks. 5 item inti). */
    labelPendek?: string
    icon: LucideIcon
    adminOnly?: boolean
}

export type SeksiNavPlus = {
    key: string
    label: string
    items: NavPlusItem[]
}

export const SEKSI_NAV_PLUS: SeksiNavPlus[] = [
    {
        key: 'utama',
        label: 'Utama',
        items: [
            { key: 'ringkasan', href: '/plus', label: 'Ringkasan', labelPendek: 'Ringkasan', icon: LayoutGrid },
            {
                key: 'pekerjaan',
                href: '/plus/pekerjaan',
                label: 'Daftar Pekerjaan',
                labelPendek: 'Pekerjaan',
                icon: ClipboardList,
            },
            {
                key: 'kontrak',
                href: '/plus/kontrak',
                label: 'Daftar Kontrak',
                labelPendek: 'Kontrak',
                icon: FileSignature,
            },
        ],
    },
    {
        key: 'monitoring',
        label: 'Monitoring',
        items: [
            {
                key: 'butuh-tindakan',
                href: '/plus/butuh-tindakan',
                label: 'Butuh Tindakan',
                labelPendek: 'Tindakan',
                icon: Inbox,
            },
            {
                key: 'progres',
                href: '/plus/progres',
                label: 'Input Progres',
                labelPendek: 'Progres',
                icon: TrendingUp,
            },
            {
                key: 'laporan',
                href: '/plus/laporan',
                label: 'Laporan & Rekap',
                labelPendek: 'Laporan',
                icon: FileText,
            },
            {
                key: 'kualitas-data',
                href: '/plus/kualitas-data',
                label: 'Kualitas Data',
                labelPendek: 'Kualitas',
                icon: ListChecks,
            },
            {
                key: 'penilaian-penyedia',
                href: '/plus/penilaian-penyedia',
                label: 'Penilaian Penyedia',
                labelPendek: 'Penilaian',
                icon: Medal,
            },
        ],
    },
    {
        key: 'lapangan',
        label: 'Lapangan',
        items: [
            {
                key: 'tiket',
                href: '/plus/tiket',
                label: 'Tiket & Laporan',
                labelPendek: 'Tiket',
                icon: MessageSquare,
            },
            {
                key: 'usulan-kegiatan',
                href: '/plus/usulan-kegiatan',
                label: 'Usulan Kegiatan',
                labelPendek: 'Usulan',
                icon: Send,
            },
            {
                key: 'jurnal-kegiatan',
                href: '/plus/jurnal-kegiatan',
                label: 'Jurnal Kegiatan',
                labelPendek: 'Jurnal',
                icon: NotebookPen,
            },
            {
                key: 'checklist',
                href: '/plus/checklist',
                label: 'Checklist Pekerjaan',
                labelPendek: 'Checklist',
                icon: CheckSquare,
            },
        ],
    },
    {
        key: 'keuangan-pengadaan',
        label: 'Keuangan & Pengadaan',
        items: [
            {
                key: 'keuangan',
                href: '/plus/keuangan',
                label: 'SP2D & Keuangan',
                labelPendek: 'Keuangan',
                icon: Banknote,
            },
            { key: 'sipd', href: '/plus/sipd', label: 'Sync SIPD', labelPendek: 'SIPD', icon: RefreshCw },
            {
                // Sync SPSE global (sesi bersama, tarik semua paket PPK,
                // staging tanpa dimensi bidang) — khusus admin di plus.
                key: 'spse',
                href: '/plus/spse',
                label: 'Sync SPSE',
                labelPendek: 'SPSE',
                icon: RefreshCw,
                adminOnly: true,
            },
        ],
    },
    {
        key: 'admin',
        label: 'Admin',
        items: [
            {
                key: 'pengaturan-bidang',
                href: '/plus/pengaturan-bidang',
                label: 'Pengaturan Bidang',
                icon: UserCog,
                adminOnly: true,
            },
            {
                // Klasiknya pun khusus admin (route requireAdmin).
                key: 'buku-kontrak',
                href: '/plus/buku-kontrak',
                label: 'Buku Kontrak',
                icon: BookOpen,
                adminOnly: true,
            },
        ],
    },
]

/** Kunci item navigasi yang dikenal sidebar (untuk prop `nav` PlusSide). */
export type SideNav =
    | 'ringkasan'
    | 'pekerjaan'
    | 'kontrak'
    | 'butuh-tindakan'
    | 'progres'
    | 'laporan'
    | 'kualitas-data'
    | 'penilaian-penyedia'
    | 'tiket'
    | 'usulan-kegiatan'
    | 'jurnal-kegiatan'
    | 'checklist'
    | 'keuangan'
    | 'sipd'
    | 'spse'
    | 'pengaturan-bidang'
    | 'buku-kontrak'

/**
 * Item inti bottom-nav seluler (di luar tautan keluar "Arumanis").
 * Dibatasi 4 agar total dengan tautan keluar tetap ≤5.
 */
export const NAV_BAWAH_PLUS: SideNav[] = ['ringkasan', 'pekerjaan', 'kontrak', 'butuh-tindakan']

/** Seksi + item yang boleh dilihat user ini (item adminOnly hanya untuk admin). */
export function seksiNavTerlihat(isAdmin: boolean): SeksiNavPlus[] {
    return SEKSI_NAV_PLUS.map((seksi) => ({
        ...seksi,
        items: seksi.items.filter((item) => !item.adminOnly || isAdmin),
    })).filter((seksi) => seksi.items.length > 0)
}

/** Item bottom-nav yang boleh dilihat user ini, urut sesuai NAV_BAWAH_PLUS. */
export function navBawahTerlihat(isAdmin: boolean): NavPlusItem[] {
    const semua = SEKSI_NAV_PLUS.flatMap((seksi) => seksi.items)
    return NAV_BAWAH_PLUS.map((key) => semua.find((item) => item.key === key)).filter(
        (item): item is NavPlusItem => Boolean(item) && (!item?.adminOnly || isAdmin),
    )
}
