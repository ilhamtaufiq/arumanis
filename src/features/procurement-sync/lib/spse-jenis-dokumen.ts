/**
 * Jenis dokumen (Berkas) bawaan untuk dokumen hasil Sync SPSE.
 *
 * Ditentukan dari halaman sumber (`source_page`), bukan dari label/nama
 * file — label tetap dipakai sebagai nama file tersimpan:
 * - halaman paket `/nontender/...` atau `/tender/...` -> "SPSE"
 * - halaman lain (penawaran peserta, kualifikasi, evaluasi, rincian)
 *   -> "Penawaran"
 *
 * Perhatikan batas segmen path: `/pesertanontender/...` dan
 * `/cianjurkab/kualifikasinontender/...` bukan halaman `/nontender`,
 * jadi masuk "Penawaran".
 */
export type JenisDokumenSpse = 'SPSE' | 'Penawaran'

export function jenisDokumenDariSourcePage(
    sourcePage: string | null | undefined,
): JenisDokumenSpse {
    const path = pathDariSourcePage(sourcePage)
    if (
        path === '/nontender' ||
        path.startsWith('/nontender/') ||
        path === '/tender' ||
        path.startsWith('/tender/')
    ) {
        return 'SPSE'
    }
    return 'Penawaran'
}

function pathDariSourcePage(sourcePage: string | null | undefined): string {
    const raw = (sourcePage ?? '').trim()
    if (!raw) return ''
    // source_page normalnya path; terima juga URL penuh bila backend berubah.
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
        try {
            return new URL(raw).pathname.toLowerCase()
        } catch {
            return ''
        }
    }
    return raw.split(/[?#]/, 1)[0].toLowerCase()
}
