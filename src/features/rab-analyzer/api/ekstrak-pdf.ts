import api from '@/lib/api-client'

export type EkstrakPdfHasil = {
    lines: string[]
    pageCount: number
    /** true bila PDF tidak punya text layer (hasil scan) */
    empty: boolean
}

/** Batas tunggu ekstraksi server; lewat itu fallback pdfjs/OCR di browser yang jalan. */
const EKSTRAK_TIMEOUT_MS = 60_000

function isEkstrakPdfHasil(data: unknown): data is EkstrakPdfHasil {
    if (!data || typeof data !== 'object') return false
    const d = data as Record<string, unknown>
    return (
        Array.isArray(d.lines)
        && d.lines.every((l) => typeof l === 'string')
        && typeof d.pageCount === 'number'
        && typeof d.empty === 'boolean'
    )
}

/**
 * Ekstrak baris teks PDF di backend (`POST /api/rab/ekstrak-pdf`, prasasti).
 * Mengembalikan `null` pada kegagalan apa pun — endpoint belum terdeploy,
 * PDF terenkripsi/rusak (4xx), jaringan, timeout, respons tak sesuai kontrak —
 * supaya pemanggil lanjut ke fallback pdfjs lalu OCR di browser.
 */
export async function ekstrakPdfServer(file: File | Blob): Promise<EkstrakPdfHasil | null> {
    const isi = new FormData()
    isi.append('file', file, file instanceof File ? file.name : 'nego.pdf')
    try {
        const data = await api.post<unknown>('/rab/ekstrak-pdf', isi, {
            signal: typeof AbortSignal.timeout === 'function'
                ? AbortSignal.timeout(EKSTRAK_TIMEOUT_MS)
                : undefined,
        })
        return isEkstrakPdfHasil(data) ? data : null
    } catch {
        return null
    }
}
