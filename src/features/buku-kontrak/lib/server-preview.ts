import api from '@/lib/api-client'
import type { Berkas } from '@/features/berkas/types'

/**
 * Peringatan per berkas dari server. `ikut_tergabung: false` berarti
 * berkas tidak ikut tergabung dan tidak tersimpan di buku kontrak;
 * `ikut_tergabung: true` berarti berkas tetap tergabung apa adanya
 * dan hanya deskew-nya yang dilewati. Field ini absen pada server
 * lama, yang mencampur kedua arti itu di `warnings`.
 */
export type PeringatanBerkas = {
    berkas_id: number
    nama: string
    alasan: string
    ikut_tergabung?: boolean
}

/**
 * Pisahkan `warnings` server jadi berkas yang gagal tergabung dan
 * berkas yang tetap tergabung apa adanya (deskew dilewati), supaya
 * redaksi ke user tidak menyamakan keduanya. Server lama tidak
 * mengirim `ikut_tergabung`; untuk itu alasan yang menyebut berkas
 * atau halaman "tetap digabung apa adanya" dianggap tetap tergabung,
 * sisanya gagal.
 */
export function pisahPeringatanBerkas(warnings: PeringatanBerkas[] | null | undefined): {
    gagal: PeringatanBerkas[]
    tetapTergabung: PeringatanBerkas[]
} {
    const gagal: PeringatanBerkas[] = []
    const tetapTergabung: PeringatanBerkas[] = []
    for (const w of warnings ?? []) {
        const ikut =
            w.ikut_tergabung ?? w.alasan.includes('tetap digabung apa adanya')
        if (ikut) tetapTergabung.push(w)
        else gagal.push(w)
    }
    return { gagal, tetapTergabung }
}

/** Preview hasil gabungan server-side yang menunggu disimpan. */
export type PreviewServer = {
    token: string
    kontrak_id: number | null
    pekerjaan_id: number
    halaman: number
    ukuran: number
    warnings: PeringatanBerkas[]
    kedaluwarsa_unix: number
    /** Halaman scan yang diluruskan (deskew); absen pada server lama. */
    halaman_dideskew?: number
}

/**
 * Minta server menggabungkan berkas kontrak sesuai urutan id yang
 * dikirim (semua halaman). Browser tidak mengunduh berkas sumber dan
 * tidak mengunggah hasil gabungan; yang dikirim hanya daftar susunannya.
 * Peringatan per berkas kembali sebagai `warnings`; pakai
 * `pisahPeringatanBerkas` untuk membedakan yang gagal tergabung dari
 * yang tetap tergabung apa adanya (deskew dilewati).
 */
export async function buatPreviewServer(
    kontrakId: number,
    berkasIds: number[],
    deskew = true,
): Promise<PreviewServer> {
    const res = await api.post<{ data: PreviewServer }>('/buku-kontrak/preview', {
        kontrak_id: kontrakId,
        items: berkasIds.map((berkas_id) => ({ berkas_id, halaman: null })),
        deskew,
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
    /** Halaman scan yang diluruskan (deskew); absen pada server lama. */
    halaman_dideskew?: number
}

/**
 * Buat buku kontrak di server dan langsung simpan shared untuk kontrak
 * ini, tanpa preview. Susunan yang dikirim sama seperti preview server
 * (berkas tercentang urut kategori, semua halaman); server menggabung,
 * mengompres, lalu menyimpan menimpa buku kontrak shared lama kontrak
 * yang sama. Peringatan per berkas kembali sebagai `warnings`; hanya
 * yang `ikut_tergabung: false` yang tidak ikut tersimpan, sedangkan
 * deskew yang dilewati tetap tergabung apa adanya.
 */
export async function buatSimpanLangsungServer(
    kontrakId: number,
    berkasIds: number[],
    namaFile: string,
    deskew = true,
): Promise<HasilBuatSimpanLangsung> {
    return api.post<HasilBuatSimpanLangsung>('/buku-kontrak/buat-simpan', {
        kontrak_id: kontrakId,
        items: berkasIds.map((berkas_id) => ({ berkas_id, halaman: null })),
        nama_file: namaFile,
        deskew,
    })
}

/**
 * Simpan preview server jadi berkas shared kontrak tujuan token itu.
 * Server mempromosikan file preview apa adanya (sudah terkompres), jadi
 * yang tersimpan persis yang di-preview, menimpa buku kontrak shared
 * lama kontrak yang sama. Token sekali pakai dan kedaluwarsa sekitar
 * 60 menit.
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

/**
 * Keterangan jumlah halaman scan yang diluruskan, mis.
 * `3 halaman scan diluruskan.` Null bila tidak ada yang diluruskan
 * atau server lama tidak mengirim `halaman_dideskew`.
 */
export function teksHalamanDideskew(jumlah: number | null | undefined): string | null {
    if (!jumlah || jumlah <= 0) return null
    return `${jumlah} halaman scan diluruskan.`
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
