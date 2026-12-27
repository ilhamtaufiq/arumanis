/**
 * Peringatan kemiripan nama komponen manual terhadap daftar baku.
 *
 * Tujuannya mencegah varian salah ketik/beda kapital (mis. "sambungan
 * Rumah", "Sumur Bur", "Tangki Septik Inividu") masuk sebagai komponen
 * baru. Ini hanya saran di form: pengguna tetap boleh menyimpan nama
 * manual apa adanya, jadi fungsi ini tidak pernah memblokir.
 */

/** Samakan kapital, spasi berlebih, dan tanda baca untuk perbandingan. */
export function normalisasiNamaKomponen(nama: string): string {
    return nama
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .replace(/\s+/g, ' ')
}

/** Jarak Levenshtein dua string (sisip/hapus/ganti satu huruf = 1). */
export function jarakLevenshtein(a: string, b: string): number {
    if (a === b) return 0
    if (!a.length) return b.length
    if (!b.length) return a.length

    let sebelumnya = Array.from({ length: b.length + 1 }, (_, i) => i)
    for (let i = 1; i <= a.length; i += 1) {
        const sekarang = [i]
        for (let j = 1; j <= b.length; j += 1) {
            sekarang[j] = Math.min(
                sekarang[j - 1] + 1,
                sebelumnya[j] + 1,
                sebelumnya[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
            )
        }
        sebelumnya = sekarang
    }
    return sebelumnya[b.length]
}

/**
 * Nama baku yang mirip dengan isian manual, atau `null` bila isian sudah
 * persis nama baku / tidak mirip nama baku mana pun.
 *
 * Mirip berarti: sama setelah normalisasi (beda kapital/spasi/tanda baca),
 * atau beda satu-dua huruf dari nama baku. Ambang dua huruf hanya untuk
 * nama yang cukup panjang agar nama pendek yang memang berbeda (mis.
 * "Pipa" vs "Pompa") tidak disarankan keliru.
 */
export function saranKomponenBaku(isian: string, daftarBaku: string[]): string | null {
    const teks = isian.trim()
    if (!teks || daftarBaku.includes(teks)) return null

    const ternormalisasi = normalisasiNamaKomponen(teks)
    if (!ternormalisasi) return null

    let terbaik: { nama: string; jarak: number } | null = null
    for (const baku of daftarBaku) {
        const bakuNormal = normalisasiNamaKomponen(baku)
        if (bakuNormal === ternormalisasi) return baku
        const jarak = jarakLevenshtein(ternormalisasi, bakuNormal)
        const ambang = bakuNormal.length >= 8 ? 2 : 1
        if (jarak <= ambang && (!terbaik || jarak < terbaik.jarak)) {
            terbaik = { nama: baku, jarak }
        }
    }
    return terbaik?.nama ?? null
}
