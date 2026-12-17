/**
 * Loader pdfjs-dist bersama untuk ekstraksi teks dan render halaman (OCR).
 * Browser (Vite): worker via ?url. Node/tests: legacy build tanpa worker URL Vite.
 * Modul dimuat sekali; workerSrc wajib terisi sebelum getDocument di browser.
 */

type PdfJs = typeof import('pdfjs-dist')

let pdfjsPromise: Promise<PdfJs> | null = null

export function loadPdfJs(): Promise<PdfJs> {
    pdfjsPromise ??= (async () => {
        if (typeof window !== 'undefined') {
            const pdfjsLib = await import('pdfjs-dist')
            const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
            pdfjsLib.GlobalWorkerOptions.workerSrc = worker.default
            return pdfjsLib
        }
        return import('pdfjs-dist/legacy/build/pdf.mjs') as Promise<PdfJs>
    })()
    return pdfjsPromise
}
