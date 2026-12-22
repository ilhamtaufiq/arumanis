export interface SipdRenjaItem {
    id_sub_bl: number
    kode_sub_giat: string | null
    nama_sub_giat: string | null
    pagu: number
    rincian: number
    pagu_murni: number
    synced_at: string
    rincian_count: number
    tahun: number
    id_daerah: number
    id_unit: number
    /** Dari raw_json parent (cache SIPD) — untuk sync Program Kegiatan */
    kode_program?: string | null
    nama_program?: string | null
    kode_giat?: string | null
    nama_giat?: string | null
    kode_bidang_urusan?: string | null
    nama_bidang_urusan?: string | null
}

export interface SipdRincianRow {
    id_rinci_sub_bl?: number
    subs_bl_teks?: string
    ket_bl_teks?: string
    kode_akun?: string
    nama_akun?: string
    nama_standar_harga?: string
    spek?: string
    koefisien?: string | number
    koefisien_murni?: string | number
    harga_satuan?: number
    harga_satuan_murni?: number
    total_harga?: number
    total_harga_murni?: number
    [key: string]: unknown
}

export interface SipdRincianResponse {
    parent: Record<string, unknown> | null
    total: number
    /** 0 = Renja, 1 = Penganggaran */
    is_anggaran?: number | null
    synced_at?: string
    data: SipdRincianRow[]
}

export interface SipdRenjaListResponse {
    total: number
    /** 0 = Renja, 1 = Penganggaran */
    is_anggaran?: number | null
    data: SipdRenjaItem[]
}

export interface SipdServiceStatus {
    logged_in: boolean
    user: Record<string, unknown> | null
}
/** Satu entri realisasi belanja Penunjang yang diinput user (apiamis). */
export interface SipdPenunjangRealisasi {
    id: number
    id_sub_bl: number
    id_rinci_sub_bl: number
    /** YYYY-MM-DD */
    tanggal: string
    /** Rupiah bilangan bulat. */
    nominal: number
    keterangan: string
    nomor_bukti: string | null
    snapshot_kode_akun: string | null
    snapshot_nama_akun: string | null
    snapshot_uraian: string | null
    snapshot_pagu: number | null
    created_by: number | null
    created_by_nama: string | null
    created_at: string | null
    updated_at: string | null
}

/** Agregat realisasi per baris rincian lintas sub kegiatan (menu Penunjang). */
export interface SipdPenunjangRingkasan {
    id_sub_bl: number
    id_rinci_sub_bl: number
    total_nominal: number
    jumlah_entri: number
    tanggal_terakhir: string | null
}
