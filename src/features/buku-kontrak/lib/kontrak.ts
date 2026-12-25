import api from '@/lib/api-client'

/**
 * Kontrak untuk picker buku kontrak: semua kontrak yang punya minimal
 * satu pekerjaan anggota (termasuk satu pekerjaan), beserta jumlah
 * berkas SPK-nya. Berkas SPK dihitung server dari berkas shared kontrak
 * maupun berkas pekerjaan anggotanya. Buku kontrak disusun dari berkas
 * kontrak + semua anggota dan disimpan shared satu file untuk kontrak
 * ini, bukan per paket pekerjaan.
 */
export type PekerjaanAnggota = {
    id: number
    nama_paket: string | null
    kode_rekening: string | null
}

export type KontrakBukuKontrak = {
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
    pekerjaans: PekerjaanAnggota[]
}

export type DaftarKontrakBukuKontrak = {
    data: KontrakBukuKontrak[]
    meta: {
        total: number
        limit: number
        hanya_spk: boolean
        /** Total hasil melebihi yang dikembalikan; persempit pencarian. */
        terpotong: boolean
    }
}

export type ParamsKontrakBukuKontrak = {
    tahun: string
    search?: string
    /** Default true: hanya kontrak yang sudah ada berkas SPK. */
    hanyaSpk?: boolean
    limit?: number
}

/** Ambil daftar kontrak buku kontrak dari apiamis (admin, sama seperti endpoint buku kontrak lain). */
export async function getKontrakBukuKontrak(
    params: ParamsKontrakBukuKontrak,
): Promise<DaftarKontrakBukuKontrak> {
    return api.get<DaftarKontrakBukuKontrak>('/buku-kontrak/kontrak', {
        params: {
            tahun: params.tahun,
            search: params.search || undefined,
            hanya_spk: params.hanyaSpk === false ? 0 : 1,
            limit: params.limit,
        },
    })
}

/** Judul satu kontrak: nomor SPK, lalu kode paket/RUP, lalu id. */
export function judulKontrak(kontrak: KontrakBukuKontrak): string {
    const spk = kontrak.spk?.trim()
    if (spk) return `SPK ${spk}`
    const kode = kontrak.kode_paket?.trim() || kontrak.kode_rup?.trim()
    if (kode) return `Kode paket ${kode}`
    return `Kontrak #${kontrak.id}`
}

/** Keterangan badge berkas SPK dari jumlahnya. */
export function labelJumlahBerkasSpk(jumlah: number): string {
    return jumlah > 0 ? `Ada SPK · ${jumlah} berkas` : 'Belum ada SPK'
}

export function labelBerkasSpk(kontrak: KontrakBukuKontrak): string {
    return labelJumlahBerkasSpk(kontrak.ada_berkas_spk ? kontrak.jumlah_berkas_spk : 0)
}

/** Nama tampil pekerjaan anggota; paket tanpa nama tetap ditampilkan. */
export function namaPekerjaanAnggota(pekerjaan: PekerjaanAnggota): string {
    return pekerjaan.nama_paket?.trim() || `Pekerjaan #${pekerjaan.id}`
}

/**
 * Nama file hasil buku kontrak mengikuti kontraknya: kontrak satu paket
 * memakai nama paketnya, kontrak banyak paket memakai nomor SPK atau
 * kode paketnya. Karakter yang tidak aman untuk nama file diganti `-`.
 */
export function namaFileBukuKontrak(kontrak: KontrakBukuKontrak): string {
    const basis =
        kontrak.pekerjaans.length === 1
            ? namaPekerjaanAnggota(kontrak.pekerjaans[0])
            : judulKontrak(kontrak)
    const bersih = basis.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim()
    return `Buku Kontrak - ${bersih}.pdf`
}
