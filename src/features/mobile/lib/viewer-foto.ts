/**
 * Logika murni viewer foto layar penuh di /m: navigasi antar foto,
 * keputusan swipe, dan batas zoom/pan. Dipisah dari komponen agar
 * bisa diuji unit tanpa DOM.
 */

export const SKALA_MIN = 1
export const SKALA_MAKS = 4
export const SKALA_DOUBLE_TAP = 2.5
/** Jarak geser minimum (px) agar swipe dihitung pindah foto. */
export const AMBANG_SWIPE = 48

/** Indeks foto berikutnya; berhenti di foto terakhir (tidak memutar). */
export function indeksBerikutnya(indeks: number, total: number): number {
    if (total <= 0) return 0
    return Math.min(indeks + 1, total - 1)
}

/** Indeks foto sebelumnya; berhenti di foto pertama (tidak memutar). */
export function indeksSebelumnya(indeks: number, total: number): number {
    if (total <= 0) return 0
    return Math.max(indeks - 1, 0)
}

/** Paksa indeks ke rentang foto yang ada. */
export function batasiIndeks(indeks: number, total: number): number {
    if (total <= 0) return 0
    return Math.min(Math.max(indeks, 0), total - 1)
}

/**
 * Arah pindah foto dari geseran jari: geser ke kiri (-1 pada dx)
 * berarti foto berikutnya (+1), geser ke kanan foto sebelumnya (-1).
 * Geseran yang terlalu pendek atau lebih vertikal daripada
 * horizontal tidak memindahkan foto (0).
 */
export function arahSwipe(dx: number, dy: number, ambang: number = AMBANG_SWIPE): -1 | 0 | 1 {
    if (Math.abs(dx) < ambang || Math.abs(dx) <= Math.abs(dy)) return 0
    return dx < 0 ? 1 : -1
}

/** Batasi skala zoom ke rentang yang didukung viewer. */
export function batasiSkala(skala: number): number {
    return Math.min(Math.max(skala, SKALA_MIN), SKALA_MAKS)
}

/** Skala baru dari gerakan pinch: rasio jarak dua jari terhadap awal. */
export function skalaDariPinch(skalaAwal: number, jarakAwal: number, jarakKini: number): number {
    if (jarakAwal <= 0) return batasiSkala(skalaAwal)
    return batasiSkala(skalaAwal * (jarakKini / jarakAwal))
}

/**
 * Batasi pan saat zoom agar foto tidak bisa digeser sampai hilang
 * dari layar. Perkiraan memakai ukuran panggung: kelebihan ukuran
 * foto hasil zoom dibagi dua ke tiap sisi. Pada skala 1 pan selalu 0.
 */
export function batasiGeser(
    geser: { x: number; y: number },
    skala: number,
    lebarPanggung: number,
    tinggiPanggung: number,
): { x: number; y: number } {
    if (skala <= SKALA_MIN) return { x: 0, y: 0 }
    const maksX = (lebarPanggung * (skala - 1)) / 2
    const maksY = (tinggiPanggung * (skala - 1)) / 2
    return {
        x: Math.min(Math.max(geser.x, -maksX), maksX),
        y: Math.min(Math.max(geser.y, -maksY), maksY),
    }
}
