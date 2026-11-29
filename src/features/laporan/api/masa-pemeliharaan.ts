import api from '@/lib/api-client'

/** Satu paket di dalam kontrak. */
export type PaketKontrak = {
    pekerjaan_id: number
    nama_paket: string | null
}

/** Satu kontrak dengan BASTP-nya. Kontrak konsolidasi bisa berisi beberapa paket. Tanggal berformat YYYY-MM-DD. */
export type MasaPemeliharaanRow = {
    kontrak_id: number
    kode_kontrak: string | null
    nomor_bastp: string | null
    tanggal_bastp: string
    tanggal_akhir: string
    status: 'berjalan' | 'berakhir'
    paket: PaketKontrak[]
}

/** Paket aktif tahun ini yang belum punya BASTP ber-nomor. */
export type BelumBastpRow = {
    pekerjaan_id: number
    nama_paket: string
}

export type MasaPemeliharaanResponse = {
    tahun: string | null
    masa_pemeliharaan_hari: number
    data: MasaPemeliharaanRow[]
    belum_bastp: BelumBastpRow[]
}

/** Rekap untuk satu tahun anggaran. Tahun diambil dari header aplikasi (`tahunAnggaran`). */
export const getMasaPemeliharaan = async (tahun: string): Promise<MasaPemeliharaanResponse> => {
    return api.get<MasaPemeliharaanResponse>('/laporan/masa-pemeliharaan', { params: { tahun } })
}
