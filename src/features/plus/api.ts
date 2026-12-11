import api from '@/lib/api-client'

/** Satu bidang dinas pada ringkasan arumanis+. */
export type BidangRingkas = {
    kode: string
    nama: string
    warna: string
    urutan: number
    kegiatan: number
    pagu_kegiatan: number
    paket: number
    berkontrak: number
    belum_berkontrak: number
    pagu: number
    sp2d: number
    persen_keuangan: number
    progres_fisik: number
}

export type PlusRingkasan = {
    tahun: string
    bidang: BidangRingkas[]
    total: {
        paket: number
        berkontrak: number
        kegiatan: number
        pagu: number
        sp2d: number
        persen_keuangan: number
    }
}

/** Satu request untuk seluruh KPI dashboard arumanis+. */
export const getPlusRingkasan = (tahun: string) =>
    api.get<PlusRingkasan>('/plus/ringkasan', { params: { tahun } })
