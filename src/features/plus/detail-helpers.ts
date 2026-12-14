import { useQuery } from '@tanstack/react-query'

import { getPlusRingkasan } from '@/features/plus/api'
import { saringBidangDiizinkan } from '@/lib/user-bidang'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import { persen } from '@/features/plus/format'
import type { SideBidang } from '@/features/plus/PlusSide'

/**
 * Helper bersama halaman detail arumanis+ (paket & kontrak):
 * tanggal Indonesia, framing sisa waktu, Kurva S, skeleton, data sidebar.
 */

export const BULAN_SINGKAT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des']
const BULAN_PANJANG = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]

/** `2026-06-20` → `20 Juni 2026`. Kosong → "—", string lain apa adanya. */
export function tanggalPanjang(iso: string | null | undefined): string {
    if (!iso) return '—'
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
    if (!m) return iso
    return `${Number(m[3])} ${BULAN_PANJANG[Number(m[2]) - 1] ?? m[2]} ${m[1]}`
}

/**
 * Waktu Indonesia dari timestamp ISO, mis. `14 Desember 2026 pukul 15.30`
 * (zona waktu peramban pengguna). Kosong → "—", tak terbaca → apa adanya.
 */
export function waktuIndonesia(iso: string | null | undefined): string {
    if (!iso) return '—'
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return iso
    return d.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

/** Jumlah hari menuju target (negatif = sudah lewat); null bila tanpa tanggal. */
export function sisaHari(iso: string | null | undefined): number | null {
    if (!iso) return null
    const target = new Date(`${iso.slice(0, 10)}T00:00:00`)
    if (Number.isNaN(target.getTime())) return null
    const hariIni = new Date()
    hariIni.setHours(0, 0, 0, 0)
    return Math.round((target.getTime() - hariIni.getTime()) / 86_400_000)
}

export type NadaWaktu = 'ok' | 'warn' | 'bad' | 'muted'

/**
 * Framing sisa waktu yang jujur:
 * - fisik 100% tidak lagi ditampilkan sebagai "Lewat N hari" yang
 *   mengkhawatirkan — paketnya selesai, yang tersisa administrasi/serah terima.
 *   Tanggal selesai aktual tidak ada di data, jadi tidak diklaim tepat waktu.
 * - belum 100% dan target lewat = benar-benar terlambat.
 */
export function statusWaktu({
    tglSelesai,
    fisik,
}: {
    tglSelesai: string | null | undefined
    /** Progres fisik 0–100 bila diketahui; null/undefined = tidak diketahui. */
    fisik?: number | null
}): { label: string; ket: string; nada: NadaWaktu } {
    const sisa = sisaHari(tglSelesai)
    if (sisa === null) {
        return { label: 'Belum terjadwal', ket: 'Tanggal target selesai belum tercatat', nada: 'muted' }
    }
    const target = tanggalPanjang(tglSelesai)
    if (fisik != null && fisik >= 100) {
        return {
            label: 'Selesai · fisik 100%',
            ket: sisa < 0
                ? `Target ${target} sudah lewat; menunggu serah terima/administrasi`
                : `Target ${target}`,
            nada: 'ok',
        }
    }
    if (sisa > 0) {
        return {
            label: `${sisa} hari lagi`,
            ket: `Target selesai ${target}`,
            nada: sisa <= 14 ? 'warn' : 'ok',
        }
    }
    if (sisa === 0) {
        return { label: 'Target hari ini', ket: `Target selesai ${target}`, nada: 'warn' }
    }
    return {
        label: `Lewat ${Math.abs(sisa)} hari`,
        ket: fisik != null
            ? `Target ${target} · fisik baru ${persen(fisik, 1)}`
            : `Target ${target} sudah lewat`,
        nada: 'bad',
    }
}

/** Data 3 bidang untuk sidebar bersama (dari ringkasan TA terpilih). */
export function useBidangSide(tahunAnggaran: string): { bidangSide: SideBidang[]; memuatBidang: boolean } {
    const akses = useAksesBidang()
    const ringkasQuery = useQuery({
        queryKey: ['plus-ringkasan', tahunAnggaran],
        queryFn: () => getPlusRingkasan(tahunAnggaran),
        staleTime: 60_000,
        // User belum ditugaskan akan ditolak server (403); gerbang halaman
        // yang menjelaskan, jadi request-nya tidak perlu dikirim.
        enabled: akses.mode !== 'belum-ditugaskan',
    })
    return {
        bidangSide: saringBidangDiizinkan(ringkasQuery.data?.bidang ?? [], akses).map((b) => ({
            kode: b.kode,
            nama: b.nama,
            warna: b.warna,
            paket: b.paket,
        })),
        memuatBidang: ringkasQuery.isLoading,
    }
}

/**
 * Label jenis dokumen untuk chip "Dokumen tersimpan".
 * Nilai lama di data ada yang tersimpan menyatu tanpa spasi
 * (mis. "SPSEDokumen"); pisahkan batas akronim dan kata berikutnya
 * ("SPSE Dokumen") tanpa mengubah label yang sudah benar — akronim
 * seperti RAB/NPHD/BKAD/SPK/SUKET tetap kapital, kata biasa apa adanya.
 */
export function labelJenisDokumen(jenis: string): string {
    return jenis
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/([A-Z]{2,})([A-Z][a-z])/g, '$1 $2')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
}
