import api from '@/lib/api-client'
import type { Berkas } from '@/features/berkas/types'

/** Berkas yang gagal ikut digabung di server, dilaporkan apa adanya. */
export type PeringatanBerkas = {
    berkas_id: number
    nama: string
    alasan: string
}

/** Preview hasil gabungan server-side yang menunggu disimpan. */
export type PreviewServer = {
    token: string
    pekerjaan_id: number
    halaman: number
    ukuran: number
    warnings: PeringatanBerkas[]
    kedaluwarsa_unix: number
}

/**
 * Minta server menggabungkan berkas pekerjaan sesuai urutan id yang
 * dikirim (semua halaman). Browser tidak mengunduh berkas sumber dan
 * tidak mengunggah hasil gabungan; yang dikirim hanya daftar susunannya.
 * Berkas yang gagal konversi/gabung kembali sebagai `warnings`.
 */
export async function buatPreviewServer(
    pekerjaanId: number,
    berkasIds: number[],
): Promise<PreviewServer> {
    const res = await api.post<{ data: PreviewServer }>('/buku-kontrak/preview', {
        pekerjaan_id: pekerjaanId,
        items: berkasIds.map((berkas_id) => ({ berkas_id, halaman: null })),
    })
    return res.data
}

/** Ambil PDF preview bertoken sebagai blob untuk ditampilkan di dialog. */
export async function ambilPdfPreviewServer(token: string): Promise<Blob> {
    return api.get<Blob>(`/buku-kontrak/preview/${encodeURIComponent(token)}`, {
        responseType: 'blob',
    })
}

/** Hasil buat & simpan langsung di server, tanpa token preview. */
export type HasilBuatSimpanLangsung = {
    data: Berkas
    halaman: number
    ukuran: number
    warnings: PeringatanBerkas[]
}

/**
 * Buat buku kontrak di server dan langsung simpan ke berkas pekerjaan,
 * tanpa preview. Susunan yang dikirim sama seperti preview server
 * (berkas tercentang urut kategori, semua halaman); server menggabung,
 * mengompres, lalu menyimpan. Berkas yang gagal kembali sebagai
 * `warnings` dan tidak ikut tersimpan.
 */
export async function buatSimpanLangsungServer(
    pekerjaanId: number,
    berkasIds: number[],
    namaFile: string,
): Promise<HasilBuatSimpanLangsung> {
    return api.post<HasilBuatSimpanLangsung>('/buku-kontrak/buat-simpan', {
        pekerjaan_id: pekerjaanId,
        items: berkasIds.map((berkas_id) => ({ berkas_id, halaman: null })),
        nama_file: namaFile,
    })
}

/**
 * Simpan preview server jadi berkas pekerjaan. Server mempromosikan file
 * preview apa adanya (sudah terkompres), jadi yang tersimpan persis yang
 * di-preview. Token sekali pakai dan kedaluwarsa sekitar 60 menit.
 */
export async function simpanPreviewServer(
    token: string,
    namaFile: string,
): Promise<Berkas> {
    const res = await api.post<{ data: Berkas }>('/buku-kontrak/simpan-preview', {
        token,
        nama_file: namaFile,
    })
    return res.data
}

/** Ukuran file ringkas untuk keterangan preview, mis. `4,2 MB`. */
export function formatUkuran(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    const satuan = ['KB', 'MB', 'GB']
    let nilai = bytes / 1024
    let i = 0
    while (nilai >= 1024 && i < satuan.length - 1) {
        nilai /= 1024
        i += 1
    }
    return `${nilai.toLocaleString('id-ID', { maximumFractionDigits: 1 })} ${satuan[i]}`
}
