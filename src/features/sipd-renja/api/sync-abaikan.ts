import api from '@/lib/api-client'

interface DataResponse<T> {
    data: T
    message?: string
}

/** Catatan abaikan satu sub kegiatan SIPD pada sync ke Program Kegiatan. */
export interface SipdSyncAbaikan {
    id: number
    id_sub_bl: number
    tahun_anggaran: string
    kode_sub_giat: string | null
    nama_sub_kegiatan: string | null
    sub_bidang: string | null
    created_by: number | null
    created_at: string | null
    updated_at: string | null
}

export interface InputAbaikanSync {
    idSubBl: number
    tahunAnggaran: string
    kodeSubGiat?: string | null
    namaSubKegiatan?: string | null
    subBidang?: string | null
    /** Diisi untuk unsync: kegiatan hasil sync yang akan dihapus. */
    kegiatanId?: number | null
}

/** Daftar sub kegiatan yang diabaikan pada satu tahun anggaran. */
export async function getDaftarAbaikanSync(tahunAnggaran: string): Promise<SipdSyncAbaikan[]> {
    const res = await api.get<DataResponse<SipdSyncAbaikan[]>>('/sipd-sync-abaikan', {
        params: { tahun: tahunAnggaran },
    })
    return res.data
}

/**
 * Abaikan sub kegiatan, atau unsync bila `kegiatanId` diisi: kegiatan hasil
 * sync dihapus dari arumanis dan sub kegiatan dicatat sebagai diabaikan,
 * dalam satu transaksi di server. Server menolak (422) bila kegiatan masih
 * terhubung dengan pekerjaan/pemetaan role; pesan server diteruskan apa
 * adanya lewat error api-client.
 */
export async function catatAbaikanSync(
    input: InputAbaikanSync,
): Promise<{ data: SipdSyncAbaikan; message?: string }> {
    const res = await api.post<DataResponse<SipdSyncAbaikan>>('/sipd-sync-abaikan', {
        id_sub_bl: input.idSubBl,
        tahun_anggaran: input.tahunAnggaran,
        kode_sub_giat: input.kodeSubGiat ?? null,
        nama_sub_kegiatan: input.namaSubKegiatan ?? null,
        sub_bidang: input.subBidang ?? null,
        kegiatan_id: input.kegiatanId ?? null,
    })
    return { data: res.data, message: res.message }
}

/** Batalkan abaikan: sub kegiatan ditampilkan lagi pada sync berikutnya. */
export async function batalAbaikanSync(id: number): Promise<{ message?: string }> {
    const res = await api.delete<DataResponse<null>>(`/sipd-sync-abaikan/${id}`)
    return { message: res.message }
}
