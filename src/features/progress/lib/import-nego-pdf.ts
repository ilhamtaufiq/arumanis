/**
 * Import PDF Hasil Nego ke Buat Laporan memakai pipeline Ekstrak Dokumen
 * terpadu terbaru: PDF digital lewat prasasti, fallback text layer pdfjs,
 * PDF scan dirender lalu dibaca model VLM, dan OCR tesseract di server sebagai
 * cadangan terakhir. Parser itemnya satu: parse-nego-pdf (harga kolom
 * kanan Negosiasi), sama dengan fitur Ekstrak.
 */

import { ekstrakPdfLewatVlm } from '@/features/ocr/lib/ekstrak-terpadu'
import {
    parseNegoPdfFile,
    type NegoPdfParseResult,
    type NegoPdfSumber,
} from '@/features/rab-analyzer/lib/parse-nego-pdf'

export const LABEL_SUMBER_NEGO_PDF: Record<NegoPdfSumber, string> = {
    prasasti: 'teks digital PDF (prasasti)',
    pdfjs: 'text layer PDF (pdfjs)',
    vlm: 'PDF scan dibaca model VLM',
    ocr: 'PDF scan dibaca OCR',
}

export type DepsImportNegoPdf = {
    /** Injeksi untuk test; default pipeline sebenarnya */
    parseFile?: typeof parseNegoPdfFile
    ekstrakVlm?: typeof ekstrakPdfLewatVlm
}

/**
 * Ekstrak item nego dari berkas PDF untuk dialog Import Hasil Nego.
 * `onStatus` menerima status per tahap (prasasti/pdfjs/render/model/OCR)
 * supaya dialog menampilkan prosesnya, bukan menunggu tanpa kabar.
 */
export async function ekstrakNegoPdfUntukLaporan(
    file: File,
    onStatus?: (pesan: string) => void,
    deps: DepsImportNegoPdf = {},
): Promise<NegoPdfParseResult> {
    const parseFile = deps.parseFile ?? parseNegoPdfFile
    const ekstrakVlm = deps.ekstrakVlm ?? ekstrakPdfLewatVlm

    return parseFile(file, {
        onStatus,
        scanVlm: async (berkas, statusScan) => {
            const hasil = await ekstrakVlm(berkas, 'nego', {}, statusScan)
            const warnings = [...hasil.peringatan]
            if (hasil.terpotong) {
                warnings.push(
                    'Keluaran model terpotong batas token; hasil bisa tidak lengkap. Periksa dokumen aslinya sebelum memakai hasil ini.',
                )
            }
            if (
                hasil.totalHalaman !== null
                && hasil.halamanDiproses !== null
                && hasil.totalHalaman > hasil.halamanDiproses
            ) {
                // ekstrakPdfLewatVlm sudah memberi peringatan batas halaman;
                // jangan dobel, cukup pastikan status halamannya terlihat.
                statusScan?.(
                    `Model membaca ${hasil.halamanDiproses} dari ${hasil.totalHalaman} halaman.`,
                )
            }
            return {
                hasil: hasil.nego ?? { items: [], pdfGrandTotal: null, importGrandTotal: 0 },
                raw: hasil.raw,
                warnings,
            }
        },
    })
}
