/** Kode jenis surat yang dibuat dari form kontrak. Harus sama dengan kode di Penomoran Surat. */
export type KodeNomorKontrak = 'SPPBJ' | 'SPK' | 'SPMK'

/**
 * Kode jenis lain yang mengisi kolom yang sama. Kolom kontrak menampung SPK
 * (pengadaan langsung) dan Surat Perjanjian/SP (tender/seleksi), jadi jenis
 * berkode SP dan SP-* ikut ditawarkan di kolom SPK.
 */
const KODE_ALIAS: Partial<Record<KodeNomorKontrak, string[]>> = {
    SPK: ['SP'],
}

/** Judul surat per dokumen, dipakai sebagai perihal saat nomor dibuat dari form kontrak. */
export const PERIHAL_NOMOR: Record<KodeNomorKontrak, string> = {
    SPPBJ: 'Surat Penunjukan Penyedia Barang/Jasa',
    SPK: 'Surat Perjanjian Kontrak',
    SPMK: 'Surat Perintah Mulai Kerja',
}

/** Perihal lengkap, dengan nama penyedia bila ada. */
export function perihalNomor(kode: KodeNomorKontrak, namaPenyedia: string | null | undefined): string {
    const judul = PERIHAL_NOMOR[kode]
    const nama = namaPenyedia?.trim()
    return nama ? `${judul} — ${nama}` : judul
}

/**
 * Perihal mengikuti jenis yang dipilih: jenis SP/SP-* di kolom kontrak adalah
 * Surat Perjanjian, bukan Surat Perjanjian Kontrak.
 */
export function perihalUntukJenis(
    kode: KodeNomorKontrak,
    kodeJenis: string | null | undefined,
    namaPenyedia: string | null | undefined,
): string {
    const c = (kodeJenis ?? '').trim().toUpperCase()
    if (kode === 'SPK' && (c === 'SP' || c.startsWith('SP-'))) {
        const nama = namaPenyedia?.trim()
        return nama ? `Surat Perjanjian — ${nama}` : 'Surat Perjanjian'
    }
    return perihalNomor(kode, namaPenyedia)
}

type JenisDokumen = { id: number; code?: string | null }

/**
 * Jenis surat untuk satu dokumen: kode persis (`SPK`) atau kode dengan akhiran
 * (`SPK-...`), ditambah kode alias kolom itu (`SP`/`SP-...` untuk kolom SPK).
 * Pencocokan alias tepat per kode, jadi SPPBJ/SPMK tidak ikut tertarik kolom SPK.
 * Diurutkan kode utama dulu, lalu alias, masing-masing dari kode terpendek
 * supaya kode persisnya tampil paling atas di kelompoknya.
 */
export function jenisUntuk<T extends JenisDokumen>(daftar: T[], kode: KodeNomorKontrak): T[] {
    const kodeKolom = [kode, ...(KODE_ALIAS[kode] ?? [])]
    const kelompok = (c: string) => kodeKolom.findIndex((k) => c === k || c.startsWith(`${k}-`))
    return daftar
        .filter((j) => kelompok((j.code ?? '').trim().toUpperCase()) >= 0)
        .sort((a, b) => {
            const ca = (a.code ?? '').trim().toUpperCase()
            const cb = (b.code ?? '').trim().toUpperCase()
            return kelompok(ca) - kelompok(cb) || ca.length - cb.length || ca.localeCompare(cb)
        })
}
