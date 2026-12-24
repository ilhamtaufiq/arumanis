import api from '@/lib/api-client'

/**
 * Kontrak konsolidasi untuk picker buku kontrak: satu kontrak yang memuat
 * lebih dari satu paket/pekerjaan anggota (sesuai `pekerjaans` pada detail
 * kontrak), beserta jumlah berkas SPK-nya. Berkas SPK dihitung server dari
 * berkas kontrak maupun berkas pekerjaan anggotanya, dengan aturan yang sama
 * seperti kategori SPK susun otomatis.
 */
export type PekerjaanAnggotaKonsolidasi = {
    id: number
    nama_paket: string | null
    kode_rekening: string | null
}

export type KontrakKonsolidasi = {
    id: number
    kode_paket: string | null
    kode_rup: string | null
    /** Nomor SPK kontrak, bila sudah tercatat. */
    spk: string | null
    tgl_spk: string | null
    penyedia_nama: string | null
    jumlah_paket: number
    jumlah_berkas_spk: number
    ada_berkas_spk: boolean
    pekerjaans: PekerjaanAnggotaKonsolidasi[]
}

export type DaftarKonsolidasi = {
    data: KontrakKonsolidasi[]
    meta: {
        total: number
        limit: number
        hanya_spk: boolean
        /** Total hasil melebihi yang dikembalikan; persempit pencarian. */
        terpotong: boolean
    }
}

export type ParamsKonsolidasi = {
    tahun: string
    search?: string
    /** Default true: hanya kontrak yang sudah ada berkas SPK. */
    hanyaSpk?: boolean
    limit?: number
}

/** Ambil daftar kontrak konsolidasi dari apiamis (admin, sama seperti endpoint buku kontrak lain). */
export async function getKontrakKonsolidasi(params: ParamsKonsolidasi): Promise<DaftarKonsolidasi> {
    return api.get<DaftarKonsolidasi>('/buku-kontrak/konsolidasi', {
        params: {
            tahun: params.tahun,
            search: params.search || undefined,
            hanya_spk: params.hanyaSpk === false ? 0 : 1,
            limit: params.limit,
        },
    })
}

/** Judul satu kontrak konsolidasi: nomor SPK, lalu kode paket/RUP, lalu id. */
export function judulKontrakKonsolidasi(kontrak: KontrakKonsolidasi): string {
    const spk = kontrak.spk?.trim()
    if (spk) return `SPK ${spk}`
    const kode = kontrak.kode_paket?.trim() || kontrak.kode_rup?.trim()
    if (kode) return `Kode paket ${kode}`
    return `Kontrak #${kontrak.id}`
}

/** Keterangan badge berkas SPK satu kontrak konsolidasi. */
export function labelBerkasSpk(kontrak: KontrakKonsolidasi): string {
    return kontrak.ada_berkas_spk
        ? `Ada SPK · ${kontrak.jumlah_berkas_spk} berkas`
        : 'Belum ada SPK'
}

/** Nama tampil pekerjaan anggota; paket tanpa nama tetap bisa dipilih. */
export function namaPekerjaanAnggota(pekerjaan: PekerjaanAnggotaKonsolidasi): string {
    return pekerjaan.nama_paket?.trim() || `Pekerjaan #${pekerjaan.id}`
}

/** Kontrak ini memuat pekerjaan yang sedang terpilih sebagai tujuan. */
export function memuatPekerjaanTerpilih(
    kontrak: KontrakKonsolidasi,
    pekerjaanId: number | null | undefined,
): boolean {
    return pekerjaanId != null && kontrak.pekerjaans.some((p) => p.id === pekerjaanId)
}
