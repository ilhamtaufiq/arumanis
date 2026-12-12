import { useEffect } from 'react'

/**
 * Formatter lokal arumanis+ (format Indonesia: koma desimal).
 * Sengaja tidak mengubah helper bersama dashboard/aplikasi klasik.
 */

/** 15800000000 → "Rp 15,8 M"; 785000000 → "Rp 785 Jt" (tanpa ",0" tak perlu). */
export function rupiah(value: number | null | undefined): string {
    const v = Number(value) || 0
    const ringkas = (n: number) => {
        const s = n.toFixed(1).replace('.', ',')
        return s.endsWith(',0') ? s.slice(0, -2) : s
    }
    if (Math.abs(v) >= 1_000_000_000) return `Rp ${ringkas(v / 1_000_000_000)} M`
    if (Math.abs(v) >= 1_000_000) return `Rp ${ringkas(v / 1_000_000)} Jt`
    if (Math.abs(v) >= 1_000) return `Rp ${ringkas(v / 1_000)} Rb`
    return `Rp ${v.toLocaleString('id-ID')}`
}

export function angka(value: number | null | undefined): string {
    return (Number(value) || 0).toLocaleString('id-ID')
}

/** 97.04 → "97%"; 79.5 → "79,5%". `desimal` memaksa jumlah angka di belakang koma. */
export function persen(value: number | null | undefined, desimal?: number): string {
    const v = Number(value) || 0
    if (desimal !== undefined) return `${v.toFixed(desimal).replace('.', ',')}%`
    const bulat = Math.round(v)
    if (Math.abs(v - bulat) < 0.05) return `${bulat}%`
    return `${v.toFixed(1).replace('.', ',')}%`
}

/** Deviasi bertanda: -25 → "−25%", 3.25 → "+3,3%". */
export function persenBertanda(value: number | null | undefined): string {
    const v = Number(value) || 0
    const s = persen(Math.abs(v), 1)
    return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s
}

const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des']

/** `2026-11-18` (atau ISO datetime) → `18 Nov 2026`; kosong/tidak dikenal → "—". */
export function tanggalSingkat(iso: string | null | undefined): string {
    if (!iso) return '—'
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
    if (!m) return '—'
    return `${Number(m[3])} ${BULAN_SINGKAT[Number(m[2]) - 1] ?? m[2]} ${m[1]}`
}

/**
 * Nama resmi 3 bidang pengampu arumanis+ (spesifikasi user, 12 Des 2026).
 * API saat ini masih mengembalikan label lama untuk PKP
 * ("Perumahan dan Kawasan Permukiman") dan kode kapital penuh "BANGTAH";
 * pemetaan ini hanya untuk label tampil di frontend plus — kode internal/API
 * tidak diubah. Idealnya nama dibetulkan di sumber data (tabel bidang).
 */
const BIDANG_RESMI: Record<string, { kodeTampil: string; nama: string }> = {
    AMS: { kodeTampil: 'AMS', nama: 'Air Minum dan Sanitasi' },
    PKP: { kodeTampil: 'PKP', nama: 'Perumahan dan Permukiman' },
    BANGTAH: { kodeTampil: 'Bangtah', nama: 'Bangunan Gedung dan Pertanahan' },
}

/** Katalog 3 bidang resmi (kode API + nama resmi), urutan tampil. */
export const BIDANG_RESMI_LIST: { kode: string; nama: string }[] = [
    { kode: 'AMS', nama: BIDANG_RESMI.AMS.nama },
    { kode: 'PKP', nama: BIDANG_RESMI.PKP.nama },
    { kode: 'BANGTAH', nama: BIDANG_RESMI.BANGTAH.nama },
]

/** Kode bidang untuk ditampilkan: "BANGTAH" → "Bangtah", lainnya apa adanya. */
export function kodeBidangTampil(kode: string | null | undefined): string {
    if (!kode) return '—'
    return BIDANG_RESMI[kode.toUpperCase()]?.kodeTampil ?? kode
}

/** Nama bidang untuk ditampilkan, dikoreksi ke nama resmi bila kodenya dikenal. */
export function namaBidangTampil(kode: string | null | undefined, namaApi?: string | null): string {
    const resmi = kode ? BIDANG_RESMI[kode.toUpperCase()] : undefined
    if (resmi) return resmi.nama
    return namaApi?.trim() || kode || '—'
}

/** "Bidang Perumahan dan Permukiman (PKP)" untuk caption/empty state. */
export function labelBidangPenuh(kode: string | null | undefined, namaApi?: string | null): string {
    return `Bidang ${namaBidangTampil(kode, namaApi)} (${kodeBidangTampil(kode)})`
}

/** Judul dokumen per halaman plus; dikembalikan ke judul sebelumnya saat keluar. */
export function useJudulPlus(judul: string) {
    useEffect(() => {
        const sebelumnya = document.title
        document.title = judul
        return () => {
            document.title = sebelumnya
        }
    }, [judul])
}
