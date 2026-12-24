import type { Pekerjaan } from '@/features/pekerjaan/types'

/**
 * Logika murni halaman detail desa: cakupan layanan, status turunan
 * pekerjaan, filter/urutan daftar pekerjaan, dan pagu per tahun anggaran.
 * Dipisah dari komponen agar bisa diuji tanpa render.
 */

export type StatusPekerjaan = 'active' | 'completed' | 'canceled'

export type StatusFilter = 'all' | StatusPekerjaan

export type PekerjaanSort =
    | 'pagu-desc'
    | 'pagu-asc'
    | 'progress-desc'
    | 'progress-asc'
    | 'nama-asc'

/**
 * Status tampilan pekerjaan. API hanya mengenal `active`/`canceled`
 * (data lama mungkin `completed`); pekerjaan tidak batal dengan progress
 * 100% dianggap selesai.
 */
export function statusPekerjaan(p: Pick<Pekerjaan, 'status' | 'progress_total'>): StatusPekerjaan {
    if (p.status === 'canceled') return 'canceled'
    if (p.status === 'completed') return 'completed'
    if ((p.progress_total ?? 0) >= 100) return 'completed'
    return 'active'
}

export function ringkasanStatus(pekerjaan: Pekerjaan[]): {
    aktif: number
    selesai: number
    batal: number
    total: number
} {
    let aktif = 0
    let selesai = 0
    let batal = 0
    for (const p of pekerjaan) {
        const status = statusPekerjaan(p)
        if (status === 'active') aktif += 1
        else if (status === 'completed') selesai += 1
        else batal += 1
    }
    return { aktif, selesai, batal, total: pekerjaan.length }
}

/**
 * Persen cakupan layanan terhadap jumlah KK desa. Mengembalikan null bila
 * penyebut tidak diketahui/nol atau capaian tidak valid, agar UI menampilkan
 * '-' dan bukan NaN/Infinity. Nilai di atas 100 dikembalikan apa adanya.
 */
export function cakupanPersen(
    capaianKk: number | null | undefined,
    jumlahKk: number | null | undefined,
): number | null {
    if (capaianKk == null || jumlahKk == null) return null
    if (!Number.isFinite(capaianKk) || !Number.isFinite(jumlahKk)) return null
    if (jumlahKk <= 0) return null
    return (capaianKk / jumlahKk) * 100
}

/** Persen satu desimal koma ala Indonesia, mis. `66,0%`; null menjadi `-`. */
export function formatPersen(value: number | null | undefined): string {
    if (value == null || !Number.isFinite(value)) return '-'
    return `${value.toLocaleString('id-ID', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
    })}%`
}

/** Batasi persen untuk visual donut/bar; teks tetap memakai nilai asli. */
export function clampPersenVisual(value: number | null | undefined): number {
    if (value == null || !Number.isFinite(value)) return 0
    return Math.min(100, Math.max(0, value))
}

/** Tahun anggaran pekerjaan dari kegiatan; null bila tidak ada. */
export function tahunPekerjaan(p: Pekerjaan): string | null {
    const tahun = p.kegiatan?.tahun_anggaran?.trim()
    return tahun ? tahun : null
}

export interface PekerjaanFilter {
    search: string
    /** 'all', tahun anggaran, atau 'tanpa-tahun'. */
    tahun: string
    status: StatusFilter
}

export function filterPekerjaan(pekerjaan: Pekerjaan[], filter: PekerjaanFilter): Pekerjaan[] {
    const kata = filter.search.trim().toLowerCase()
    return pekerjaan.filter((p) => {
        if (kata && !p.nama_paket.toLowerCase().includes(kata)) return false
        if (filter.tahun === 'tanpa-tahun') {
            if (tahunPekerjaan(p) !== null) return false
        } else if (filter.tahun !== 'all') {
            if (tahunPekerjaan(p) !== filter.tahun) return false
        }
        if (filter.status !== 'all' && statusPekerjaan(p) !== filter.status) return false
        return true
    })
}

export function sortPekerjaan(pekerjaan: Pekerjaan[], sort: PekerjaanSort): Pekerjaan[] {
    const hasil = [...pekerjaan]
    switch (sort) {
        case 'pagu-desc':
            hasil.sort((a, b) => (b.pagu ?? 0) - (a.pagu ?? 0))
            break
        case 'pagu-asc':
            hasil.sort((a, b) => (a.pagu ?? 0) - (b.pagu ?? 0))
            break
        case 'progress-desc':
            hasil.sort((a, b) => (b.progress_total ?? 0) - (a.progress_total ?? 0))
            break
        case 'progress-asc':
            hasil.sort((a, b) => (a.progress_total ?? 0) - (b.progress_total ?? 0))
            break
        case 'nama-asc':
            hasil.sort((a, b) => a.nama_paket.localeCompare(b.nama_paket, 'id-ID'))
            break
    }
    return hasil
}

/** Pilihan tahun anggaran yang ada di data, urut naik. */
export function daftarTahun(pekerjaan: Pekerjaan[]): string[] {
    const tahun = new Set<string>()
    for (const p of pekerjaan) {
        const t = tahunPekerjaan(p)
        if (t) tahun.add(t)
    }
    return [...tahun].sort()
}

export interface PaguTahun {
    /** Tahun anggaran, atau null untuk kelompok tanpa tahun. */
    tahun: string | null
    label: string
    pagu: number
    jumlah: number
}

/**
 * Total pagu per tahun anggaran, urut tahun naik. Pekerjaan tanpa tahun
 * dikelompokkan terpisah di akhir dengan label jelas, tidak dibuang.
 */
export function paguPerTahun(pekerjaan: Pekerjaan[]): PaguTahun[] {
    const perTahun = new Map<string | null, PaguTahun>()
    for (const p of pekerjaan) {
        const tahun = tahunPekerjaan(p)
        const baris = perTahun.get(tahun) ?? {
            tahun,
            label: tahun ?? 'Tanpa tahun',
            pagu: 0,
            jumlah: 0,
        }
        baris.pagu += p.pagu ?? 0
        baris.jumlah += 1
        perTahun.set(tahun, baris)
    }
    return [...perTahun.values()].sort((a, b) => {
        if (a.tahun === null) return 1
        if (b.tahun === null) return -1
        return a.tahun.localeCompare(b.tahun)
    })
}

/** Rupiah ringkas untuk label grafik/KPI, mis. `Rp1,25 M`, `Rp350 jt`. */
export function formatRupiahRingkas(value: number | null | undefined): string {
    if (value == null || !Number.isFinite(value)) return '-'
    const abs = Math.abs(value)
    const ringkas = (v: number, satuan: string) =>
        `Rp${v.toLocaleString('id-ID', { maximumFractionDigits: 2 })} ${satuan}`
    if (abs >= 1_000_000_000) return ringkas(value / 1_000_000_000, 'M')
    if (abs >= 1_000_000) return ringkas(value / 1_000_000, 'jt')
    if (abs >= 1_000) return ringkas(value / 1_000, 'rb')
    return `Rp${value.toLocaleString('id-ID')}`
}

/** Warna progress bar mengikuti warna pin peta per tahap. */
export function progressBarColor(progress: number | null | undefined): string {
    const nilai = progress ?? 0
    if (nilai >= 100) return '#10b981'
    if (nilai >= 75) return '#8b5cf6'
    if (nilai >= 50) return '#3b82f6'
    if (nilai > 0) return '#f59e0b'
    return '#94a3b8'
}
