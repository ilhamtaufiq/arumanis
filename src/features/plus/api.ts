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

export type KurvaBulan = { bulan: number; rencana: number; realisasi: number }

export type PaketPerhatian = {
    paket_id: number
    nama: string
    kode: string
    pagu: number
    rencana: number
    realisasi: number
    deviasi: number
}

export type SebaranKecamatan = { nama: string; paket: number; pagu: number }

export type DokumentasiFoto = {
    media_id: number
    url: string
    keterangan: string | null
    nama: string
    tanggal: string | null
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
    kurva: KurvaBulan[]
    tahapan: {
        perencanaan: number
        pengadaan: number
        pelaksanaan: number
        pengawasan: number
        serah_terima: number
    }
    jadwal: { terlambat: number; tepat: number; lebih_cepat: number; belum_progres: number }
    perhatian: PaketPerhatian[]
    sebaran_kecamatan: SebaranKecamatan[]
    dokumentasi: DokumentasiFoto[]
}

/** Satu request untuk seluruh KPI dashboard arumanis+. */
export const getPlusRingkasan = (tahun: string) =>
    api.get<PlusRingkasan>('/plus/ringkasan', { params: { tahun } })

export type PlusKontrakItem = {
    id: number
    spk: string
    penyedia: string
    tgl_spk: string | null
    tgl_selesai: string | null
    nilai: number
    paket: number
    bidang: string
    addendum: number
}

export type PlusKontrakResponse = {
    tahun: string
    page: number
    per_page: number
    total: number
    last_page: number
    nilai: number
    data: PlusKontrakItem[]
}

/** Daftar kontrak TA terpilih, sudah dipaginasi & difilter di server. */
export const getPlusKontrak = (params: {
    tahun: string
    page?: number
    search?: string
    bidang?: string
}) => api.get<PlusKontrakResponse>('/plus/kontrak', { params })

