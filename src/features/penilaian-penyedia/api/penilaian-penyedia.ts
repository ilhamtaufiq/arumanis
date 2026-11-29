import api from '@/lib/api-client'

export type StatusPenilaian = 'belum_dinilai' | 'sudah_dinilai' | 'tidak_ditemukan'

export type CocokVia = 'kode' | 'nama' | null

export interface PenilaianPaket {
    pekerjaan_id: number
    nama_paket: string
    cocok_via: CocokVia
    status: StatusPenilaian
    skor: number | null
    tanggal_penilaian: string | null
    nama_satker: string | null
    kode_paket: string | null
}

export interface PenilaianPenyediaResponse {
    tahun: string
    sumber: string
    diambil_pada: string
    ringkasan: {
        pekerjaan_total: number
        belum_dinilai: number
        sudah_dinilai: number
        tidak_ditemukan: number
        hanya_di_inaproc: number
        cocok_via_kode: number
        cocok_via_nama: number
    }
    data: PenilaianPaket[]
}

export type FilterPenilaian = 'belum' | 'sudah' | 'tidak_ditemukan'

export const getPenilaianPenyedia = async (params: { tahun?: string; status?: FilterPenilaian; refresh?: boolean }) => {
    return api.get<PenilaianPenyediaResponse>('/penilaian-penyedia', { params })
}
