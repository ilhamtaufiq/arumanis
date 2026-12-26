import { namaPdfScan } from '@/features/mobile/scan/lib/scan-logika'

/**
 * Logika murni hasil scan tersimpan (/doc-scan): judul bawaan,
 * format ukuran/tanggal, dan nama berkas unduhan.
 */

/** Judul bawaan: scan-arumanis-YYYYMMDD-HHmm (tanpa .pdf). */
export function judulDefaultScan(tanggal: Date): string {
    return namaPdfScan(tanggal).replace(/\.pdf$/i, '')
}

/** Judul kiriman: dipangkas; kosong kembali ke judul bawaan. */
export function normalkanJudulScan(judul: string, tanggal: Date): string {
    const bersih = judul.trim()
    return bersih || judulDefaultScan(tanggal)
}

/** Ukuran terbaca: B / KB / MB dengan koma desimal id-ID. */
export function formatUkuranScan(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes < 0) return '-'
    if (bytes < 1024) return `${Math.round(bytes)} B`
    const satuan = ['KB', 'MB', 'GB']
    let nilai = bytes / 1024
    let indeks = 0
    while (nilai >= 1024 && indeks < satuan.length - 1) {
        nilai /= 1024
        indeks += 1
    }
    const teks = nilai >= 100 ? String(Math.round(nilai)) : nilai.toFixed(1).replace('.', ',')
    return `${teks} ${satuan[indeks]}`
}

/** Tanggal + jam id-ID dari ISO created_at; '-' bila tidak valid. */
export function formatTanggalScan(iso: string): string {
    const tanggal = new Date(iso)
    if (Number.isNaN(tanggal.getTime())) return '-'
    return tanggal.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

/** Nama berkas unduhan dari judul; selalu berakhiran .pdf. */
export function namaBerkasScan(judul: string): string {
    const bersih = judul.trim() || judulDefaultScan(new Date())
    return /\.pdf$/i.test(bersih) ? bersih : `${bersih}.pdf`
}
