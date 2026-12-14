/**
 * Loader pdfjs-dist bersama untuk ekstraksi teks dan render halaman (OCR).
 * Browser (Vite): worker via ?url. Node/tests: legacy build tanpa worker URL Vite.
 */
export async function loadPdfJs() {
    if (typeof window !== 'undefined') {
        const pdfjsLib = await import('pdfjs-dist')
        try {
            const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
            pdfjsLib.GlobalWorkerOptions.workerSrc = worker.default
        } catch {
            // worker optional in some environments
        }
        return pdfjsLib
    }
    return import('pdfjs-dist/legacy/build/pdf.mjs')
}
