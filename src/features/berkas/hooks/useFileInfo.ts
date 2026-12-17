import { useEffect, useState } from 'react'
import type { PDFDocumentLoadingTask } from 'pdfjs-dist'

/**
 * Load file info (size + PDF page count) from a URL.
 * - size: fetched via HEAD/GET content-length when not provided
 * - page_count: parsed from PDF via pdfjs-dist (downloads full file! pass
 *   enabled=false in grids/lists to avoid fetching every PDF on mount)
 */
export function useFileInfo(url: string, ext: string, providedSize?: number | null, enabled = true) {
    const [size, setSize] = useState<number | null>(providedSize ?? null)
    const [pageCount, setPageCount] = useState<number | null>(null)

    useEffect(() => {
        let cancelled = false
        setPageCount(null)
        if (providedSize != null) setSize(providedSize)

        // Page count only for PDF — and only when explicitly enabled, since
        // pdfjs downloads the entire file body.
        if (!enabled || ext !== 'pdf') return

        let task: PDFDocumentLoadingTask | null = null
        ;(async () => {
            try {
                const pdfjs = await import('pdfjs-dist')
                const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
                pdfjs.GlobalWorkerOptions.workerSrc = worker.default
                task = pdfjs.getDocument({ url })
                const doc = await task.promise
                if (!cancelled) setPageCount(doc.numPages)
            } catch {
                // ignore — page count unavailable
            }
        })()

        return () => {
            cancelled = true
            void task?.destroy().catch(() => undefined)
        }
    }, [url, ext, providedSize, enabled])

    return { size, pageCount }
}
