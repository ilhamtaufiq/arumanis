/**
 * Logika paginasi murni tabel buku kontrak: jendela nomor halaman,
 * rentang baris yang tampil, dan halaman tujuan bila halaman saat ini
 * sudah melewati halaman terakhir. Dipisah dari komponen agar bisa
 * diuji tanpa render.
 */

/** Penanda lompatan nomor halaman pada jendela nomor. */
export type NomorHalaman = number | 'elipsis'

/**
 * Jendela nomor halaman untuk kontrol paginasi. Semua nomor tampil
 * bila total halaman sedikit; bila banyak, yang tampil halaman
 * pertama, halaman terakhir, dan tetangga halaman saat ini, sisanya
 * diganti elipsis. Contoh halaman 6 dari 20: 1 … 5 6 7 … 20.
 */
export function jendelaNomorHalaman(halaman: number, totalHalaman: number): NomorHalaman[] {
    if (totalHalaman < 1) return []
    const saatIni = Math.min(Math.max(halaman, 1), totalHalaman)
    if (totalHalaman <= 7) {
        return Array.from({ length: totalHalaman }, (_, i) => i + 1)
    }
    const nomor = new Set<number>([1, totalHalaman, saatIni - 1, saatIni, saatIni + 1])
    const terurut = [...nomor].filter((n) => n >= 1 && n <= totalHalaman).sort((a, b) => a - b)
    const hasil: NomorHalaman[] = []
    for (const n of terurut) {
        const sebelumnya = hasil[hasil.length - 1]
        if (typeof sebelumnya === 'number' && n - sebelumnya > 1) hasil.push('elipsis')
        hasil.push(n)
    }
    return hasil
}

/**
 * Rentang baris yang tampil pada halaman ini, untuk teks
 * "Menampilkan x–y dari total". Total kosong berarti 0–0.
 */
export function rentangTampil(
    halaman: number,
    perHalaman: number,
    total: number,
): { dari: number; sampai: number } {
    if (total < 1 || perHalaman < 1) return { dari: 0, sampai: 0 }
    const dari = (Math.max(halaman, 1) - 1) * perHalaman + 1
    if (dari > total) return { dari: 0, sampai: 0 }
    return { dari, sampai: Math.min(dari + perHalaman - 1, total) }
}

/**
 * Halaman tujuan bila halaman saat ini sudah tidak ada lagi, mis.
 * sesudah generate membuat kontrak keluar dari filter hanya yang
 * belum ada buku kontrak sehingga total halaman menyusut. Mengembalikan
 * null bila halaman saat ini masih sah atau hasil memang kosong
 * (tetap di halaman saat ini, tabel menampilkan keadaan kosong).
 */
export function halamanMundur(
    halaman: number,
    totalHalaman: number,
    total: number,
): number | null {
    if (total > 0 && totalHalaman >= 1 && halaman > totalHalaman) return totalHalaman
    return null
}

/** Total halaman dari total baris dan ukuran halaman, minimal 1 bila ada baris. */
export function totalHalamanDari(total: number, perHalaman: number): number {
    if (total < 1 || perHalaman < 1) return 0
    return Math.ceil(total / perHalaman)
}
