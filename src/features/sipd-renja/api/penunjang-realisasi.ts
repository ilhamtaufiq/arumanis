import api from '@/lib/api-client'
import type {
    SipdPenunjangRealisasi,
    SipdPenunjangRingkasan,
} from '@/features/sipd-renja/types'

interface DataResponse<T> {
    data: T
}

export interface InputRealisasiPenunjang {
    tanggal: string
    nominal: number
    keterangan: string
    nomor_bukti?: string | null
}

/** Semua entri realisasi penunjang satu sub kegiatan, urut tanggal. */
export async function getRealisasiPenunjang(idSubBl: number): Promise<SipdPenunjangRealisasi[]> {
    const res = await api.get<DataResponse<SipdPenunjangRealisasi[]>>('/sipd-penunjang-realisasi', {
        params: { id_sub_bl: idSubBl },
    })
    return res.data
}

/** Agregat realisasi per baris rincian lintas sub kegiatan (menu Penunjang). */
export async function getRingkasanRealisasiPenunjang(): Promise<SipdPenunjangRingkasan[]> {
    const res = await api.get<DataResponse<SipdPenunjangRingkasan[]>>(
        '/sipd-penunjang-realisasi/ringkasan',
    )
    return res.data
}

/** Tambah entri realisasi; snapshot baris disimpan agar riwayat tetap terbaca. */
export async function tambahRealisasiPenunjang(input: InputRealisasiPenunjang & {
    idSubBl: number
    idRinciSubBl: number
    snapshotKodeAkun?: string | null
    snapshotNamaAkun?: string | null
    snapshotUraian?: string | null
    snapshotPagu?: number | null
}): Promise<SipdPenunjangRealisasi> {
    const res = await api.post<DataResponse<SipdPenunjangRealisasi>>('/sipd-penunjang-realisasi', {
        id_sub_bl: input.idSubBl,
        id_rinci_sub_bl: input.idRinciSubBl,
        tanggal: input.tanggal,
        nominal: input.nominal,
        keterangan: input.keterangan,
        nomor_bukti: input.nomor_bukti ?? null,
        snapshot_kode_akun: input.snapshotKodeAkun ?? null,
        snapshot_nama_akun: input.snapshotNamaAkun ?? null,
        snapshot_uraian: input.snapshotUraian ?? null,
        snapshot_pagu: input.snapshotPagu ?? null,
    })
    return res.data
}

/** Ubah entri realisasi (kunci baris dan snapshot tidak berubah di server). */
export async function ubahRealisasiPenunjang(
    id: number,
    input: InputRealisasiPenunjang,
): Promise<SipdPenunjangRealisasi> {
    const res = await api.put<DataResponse<SipdPenunjangRealisasi>>(
        `/sipd-penunjang-realisasi/${id}`,
        {
            tanggal: input.tanggal,
            nominal: input.nominal,
            keterangan: input.keterangan,
            nomor_bukti: input.nomor_bukti ?? null,
        },
    )
    return res.data
}

/** Hapus entri realisasi. */
export async function hapusRealisasiPenunjang(id: number): Promise<void> {
    await api.delete(`/sipd-penunjang-realisasi/${id}`)
}
