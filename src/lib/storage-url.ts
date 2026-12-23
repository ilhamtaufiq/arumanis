/**
 * Konversi URL storage backend (https://apiamis.cianjur.space/storage/...)
 * menjadi relatif (/storage/...) agar lewat proxy BFF/Vite, yang
 * meneruskan kredensial sesi ke apiamis (guard storage tahap 2). URL
 * non-storage dan query string (signed URL) dibiarkan utuh.
 */
export function normalizeStorageUrl(url: string | null | undefined): string {
    if (!url) return ''
    return url.replace(/^https?:\/\/[^/]+\/storage\//, '/storage/')
}
