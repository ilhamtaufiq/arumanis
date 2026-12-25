/**
 * Render halaman PDF menjadi gambar PNG untuk dikirim ke VLM
 * (jalur PDF hasil scan pada Ekstrak Dokumen terpadu).
 * Pola render sama dengan OCR tesseract server di rab-analyzer/lib/ocr-pdf.ts,
 * tapi hasil akhirnya berkas gambar, bukan teks.
 */

import { loadPdfJs } from '@/features/rab-analyzer/lib/load-pdfjs'

/** Skala render halaman; sama dengan OCR tesseract server (~180 dpi untuk A4). */
const RENDER_SCALE = 2.5

export type RenderPdfHasil = {
    /** Gambar PNG per halaman, urut dari halaman pertama */
    gambar: File[]
    /** Total halaman PDF (bisa lebih dari gambar.length bila dibatasi) */
    totalHalaman: number
}

function canvasKePng(canvas: HTMLCanvasElement, nama: string): Promise<File> {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (!blob) {
                reject(new Error('Gagal mengubah halaman PDF menjadi gambar'))
                return
            }
            resolve(new File([blob], nama, { type: 'image/png' }))
        }, 'image/png')
    })
}

/**
 * Render maks `maksHalaman` halaman pertama PDF ke PNG.
 * `onStatus` dipanggil per halaman. Melempar error bila PDF tidak bisa
 * dibuka/dirender (terenkripsi/rusak) atau canvas tidak tersedia.
 */
export async function renderPdfHalamanKeGambar(
    file: File,
    maksHalaman: number,
    onStatus?: (pesan: string) => void,
): Promise<RenderPdfHasil> {
    const pdfjsLib = await loadPdfJs()
    const data = new Uint8Array(await file.arrayBuffer())
    const tugas = pdfjsLib.getDocument({ data, useSystemFonts: true })
    const doc = await tugas.promise
    const totalHalaman = doc.numPages
    const halamanDirender = Math.min(totalHalaman, maksHalaman)

    const gambar: File[] = []
    try {
    for (let p = 1; p <= halamanDirender; p += 1) {
        onStatus?.(`Merender halaman ${p} dari ${halamanDirender}…`)
        const page = await doc.getPage(p)
        const viewport = page.getViewport({ scale: RENDER_SCALE })
        const canvas = document.createElement('canvas')
        canvas.width = Math.ceil(viewport.width)
        canvas.height = Math.ceil(viewport.height)
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas tidak tersedia untuk merender PDF')
        // Latar putih: halaman scan bisa transparan di area kosong.
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        await page.render({ canvas, canvasContext: ctx, viewport }).promise
        gambar.push(await canvasKePng(canvas, `halaman-${p}.png`))
        page.cleanup()
    }
    } finally {
        await tugas.destroy().catch(() => undefined)
    }
    return { gambar, totalHalaman }
}
