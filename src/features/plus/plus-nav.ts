import {
    Banknote,
    ClipboardList,
    FileSignature,
    FileText,
    Inbox,
    LayoutGrid,
    ListChecks,
    RefreshCw,
    TrendingUp,
    UserCog,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/**
 * Struktur navigasi arumanis+ berkelompok seksi.
 *
 * Fondasi untuk paket fitur berikutnya: seksi baru (mis. "Lapangan" untuk
 * Tiket/Usulan/Jurnal/Checklist) cukup ditambahkan sebagai entri di
 * `SEKSI_NAV_PLUS` — seksi tanpa item yang boleh dilihat user tidak
 * dirender, jadi seksi kosong tidak perlu didaftarkan lebih dulu.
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
    | 'keuangan'
    | 'sipd'
    | 'pengaturan-bidang'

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
