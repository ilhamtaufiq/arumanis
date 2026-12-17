/**
 * OCR PDF hasil scan (tanpa text layer) untuk import Hasil Nego.
 * Halaman dirender pdfjs ke canvas, lalu dibaca tesseract.js (ind+eng).
 * Hanya dipanggil bila ekstraksi teks (prasasti/pdfjs) tidak menghasilkan
 * baris berarti — lihat alur fallback di parse-nego-pdf.ts.
 */

import { loadPdfJs } from './load-pdfjs'

/** Batas halaman yang di-OCR; selebihnya dilewati dengan peringatan ke pemanggil. */
export const OCR_MAX_PAGES = 10

/** Skala render halaman sebelum OCR; ~2,5× ukuran titik PDF (≈180 dpi untuk A4). */
const OCR_RENDER_SCALE = 2.5

/**
 * Apakah daftar baris punya text layer yang berarti (bukan sekadar stempel/
 * nomor halaman pada PDF scan). Lampiran BA nego yang punya text layer berisi
 * puluhan baris dan ribuan karakter; ambang ini jauh di bawah itu, tapi di
 * atas sisa teks stempel/header pada hasil scan.
 */
export function hasMeaningfulTextLines(lines: string[]): boolean {
    let substantialLines = 0
    let totalAlnum = 0
    for (const line of lines) {
        const alnum = line.replace(/[^A-Za-z0-9À-ÿ]/g, '').length
        totalAlnum += alnum
        if (alnum >= 10) substantialLines += 1
    }
    return substantialLines >= 8 && totalAlnum >= 250
}

/**
 * Normalisasi ringan baris hasil OCR sebelum diparse parser nego yang sama.
 * Hanya merapikan artefak OCR yang umum; tidak mengubah struktur kolom:
 * - spasi berlebih dan pemisah tabel `|` menjadi spasi tunggal
 * - awalan mata uang `Rp` yang menempel pada angka dibuang
 * - pemisah ribuan yang terpisah spasi digabung (`250. 000,00` → `250.000,00`)
 * - koma desimal yang terbaca titik diperbaiki (`250.000.00` → `250.000,00`,
 *   `11.00` → `11,00`); pemisah ribuan tiga digit tidak disentuh
 * - baris sampah tanpa huruf/angka dibuang
 */
export function normalizeOcrLines(lines: string[]): string[] {
    const out: string[] = []
    for (const raw of lines) {
        let line = raw
            .replace(/\|/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
        if (!line || !/[A-Za-z0-9]/.test(line)) continue
        line = line
            .replace(/\bRp\.?\s*(?=\d)/gi, '')
            .replace(/(\d)\.\s+(?=\d{3}\b)/g, '$1.')
            .replace(/(\d)\s+\.(?=\d{3}\b)/g, '$1.')
            .replace(/(\d)\.(\d{2})(?!\d)/g, '$1,$2')
        out.push(line)
    }
    return out
}

export type OcrPdfResult = {
    /** Baris teks hasil OCR, sudah dinormalisasi */
    lines: string[]
    pageCount: number
    /** Jumlah halaman yang benar-benar di-OCR (≤ OCR_MAX_PAGES) */
    pagesProcessed: number
}

/**
 * OCR halaman PDF (maks OCR_MAX_PAGES halaman pertama).
 * `onStatus` dipanggil per halaman, mis. "PDF hasil scan, OCR halaman 2 dari 5…".
 * Melempar error bila PDF tidak bisa dibuka/dirender atau OCR gagal total;
 * pemanggil membedakan itu dari OCR jalan tapi tidak ada item terparse.
 */
export async function ocrPdfLines(
    data: ArrayBuffer | Uint8Array,
    onStatus?: (pesan: string) => void,
): Promise<OcrPdfResult> {
    const pdfjsLib = await loadPdfJs()
    // Salin buffer: pdf.js mengambil alih (detach) data yang diberikan.
    const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0))
    const tugas = pdfjsLib.getDocument({ data: bytes, useSystemFonts: true })
    const doc = await tugas.promise
    const pageCount = doc.numPages
    const pagesProcessed = Math.min(pageCount, OCR_MAX_PAGES)

    // Dynamic import: tesseract.js hanya diunduh saat OCR benar-benar dipakai,
    // pola yang sama dengan src/lib/image-gps-utils.ts.
    const { createWorker, PSM } = await import('tesseract.js')
    const worker = await createWorker('ind+eng')
    try {
        await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO })
        const lines: string[] = []
        for (let p = 1; p <= pagesProcessed; p += 1) {
            onStatus?.(`PDF hasil scan, OCR halaman ${p} dari ${pagesProcessed}…`)
            const page = await doc.getPage(p)
            const viewport = page.getViewport({ scale: OCR_RENDER_SCALE })
            const canvas = document.createElement('canvas')
            canvas.width = Math.ceil(viewport.width)
            canvas.height = Math.ceil(viewport.height)
            const ctx = canvas.getContext('2d')
            if (!ctx) throw new Error('Canvas tidak tersedia untuk OCR')
            // Latar putih: halaman scan bisa transparan di area kosong.
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(0, 0, canvas.width, canvas.height)
            await page.render({ canvas, canvasContext: ctx, viewport }).promise
            const { data: hasil } = await worker.recognize(canvas)
            lines.push(...hasil.text.split(/\r?\n/))
            page.cleanup()
        }
        return { lines: normalizeOcrLines(lines), pageCount, pagesProcessed }
    } finally {
        try {
            await worker.terminate()
        } catch {
            // abaikan kegagalan terminate
        }
        await tugas.destroy().catch(() => undefined)
    }
}
