import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/api-client', () => ({
    default: { post: vi.fn() },
    ApiError: class ApiError extends Error {},
}))

import api from '@/lib/api-client'
import { ekstrakPdfServer } from '../api/ekstrak-pdf'
import { hasMeaningfulTextLines, normalizeOcrLines } from '../lib/ocr-pdf'
import {
    parseNegoPdfFile,
    parseNegoPdfLines,
    parseNegoPdfLinesDetailed as parseNegoPdfLinesDetailedUntukTest,
    pilihHasilParseTerbaik,
    type NegoPdfParseResult,
} from '../lib/parse-nego-pdf'

const HEADER = [
    'LAMPIRAN BERITA ACARA KLARIFIKASI TEKNIS DAN NEGOSIASI HARGA',
    'Paket Pekerjaan Pembangunan Jaringan Perpipaan Air Minum',
    'Harga Penawaran Terkoreksi dan Harga Negosiasi per Item Pekerjaan',
    'PEKERJAAN PERSIAPAN DAN PEMBERSIHAN LOKASI PEKERJAAN',
    'Uraian Pekerjaan Satuan Volume Harga Satuan Jumlah Harga',
]

const ITEM =
    'Pembersihan lokasi Ls 1,00 275.000,00 11,00 30.250,00 305.250,00 250.000,00 11,00 27.500,00 277.500,00'

/** Baris text layer utuh dengan item yang terparse. */
const LINES_ITEM = [...HEADER, ITEM, ITEM.replace('Pembersihan', 'Perataan'), ITEM.replace('Pembersihan', 'Pengukuran')]

/** Baris text layer utuh tapi formatnya bukan item nego. */
const LINES_TANPA_ITEM = [
    ...HEADER,
    ...Array.from({ length: 5 }, () => 'Baris keterangan tambahan tanpa kolom angka nego sama sekali'),
]

const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46]) // "%PDF"

describe('normalizeOcrLines', () => {
    it('merapikan artefak OCR umum sampai baris item terparse', () => {
        const artefak =
            '| Pembersihan   lokasi | Ls 1.00 Rp275.000.00 11.00 30.250.00 305.250.00 250. 000,00 11,00 27.500,00 277.500,00'
        const [line] = normalizeOcrLines([artefak])
        expect(line).toBe(ITEM)
        const items = parseNegoPdfLines([line])
        expect(items).toHaveLength(1)
        expect(items[0].hargaSatuan).toBe(250000)
    })

    it('membuang baris sampah dan tidak menyentuh pemisah ribuan', () => {
        expect(normalizeOcrLines(['', '  ', '--- *** ---', 'Total 1.500.000,00'])).toEqual([
            'Total 1.500.000,00',
        ])
    })
})

describe('hasMeaningfulTextLines', () => {
    it('kosong dan sisa stempel scan bukan text layer berarti', () => {
        expect(hasMeaningfulTextLines([])).toBe(false)
        expect(hasMeaningfulTextLines(['DOKUMEN RESMI', 'Halaman 1 dari 3'])).toBe(false)
    })

    it('text layer lampiran nego berarti', () => {
        expect(hasMeaningfulTextLines(LINES_ITEM)).toBe(true)
        expect(hasMeaningfulTextLines(LINES_TANPA_ITEM)).toBe(true)
    })
})

describe('pilihHasilParseTerbaik', () => {
    const hasil = (n: number): NegoPdfParseResult => ({
        items: Array.from({ length: n }, () => ({
            grup: 'g',
            uraian: 'u',
            satuan: 'ls',
            volume: 1,
            hargaSatuan: 1,
        })),
        pdfGrandTotal: null,
        importGrandTotal: 0,
    })

    it('item terbanyak menang, seri dimenangkan kandidat pertama', () => {
        expect(
            pilihHasilParseTerbaik([
                { sumber: 'prasasti', hasil: hasil(0) },
                { sumber: 'pdfjs', hasil: hasil(2) },
            ]).sumber,
        ).toBe('pdfjs')
        expect(
            pilihHasilParseTerbaik([
                { sumber: 'prasasti', hasil: hasil(1) },
                { sumber: 'pdfjs', hasil: hasil(1) },
            ]).sumber,
        ).toBe('prasasti')
    })
})

describe('ekstrakPdfServer', () => {
    const post = vi.mocked(api.post)

    it('POST FormData file ke /rab/ekstrak-pdf dan mengembalikan hasil kontrak', async () => {
        post.mockResolvedValueOnce({ lines: LINES_ITEM, pageCount: 2, empty: false })
        const hasil = await ekstrakPdfServer(new File([PDF_BYTES], 'nego.pdf'))
        expect(hasil?.lines).toEqual(LINES_ITEM)
        const [endpoint, body] = post.mock.calls.at(-1)!
        expect(endpoint).toBe('/rab/ekstrak-pdf')
        expect(body).toBeInstanceOf(FormData)
        expect((body as FormData).get('file')).toBeInstanceOf(File)
    })

    it('gagal apa pun (4xx, jaringan, bentuk respons salah) menjadi null untuk fallback', async () => {
        post.mockRejectedValueOnce(new Error('422'))
        await expect(ekstrakPdfServer(new Blob([PDF_BYTES]))).resolves.toBeNull()
        post.mockResolvedValueOnce({ lines: 'bukan array' })
        await expect(ekstrakPdfServer(new Blob([PDF_BYTES]))).resolves.toBeNull()
    })
})

describe('parseNegoPdfFile fallback', () => {
    const ocrTidakDipanggil = vi.fn(async () => {
        throw new Error('OCR tidak boleh dipanggil')
    })

    it('prasasti menghasilkan item: selesai tanpa pdfjs/OCR', async () => {
        const ekstrakPdfjs = vi.fn(async () => LINES_ITEM)
        const result = await parseNegoPdfFile(PDF_BYTES, {
            ekstrakServer: async () => ({ lines: LINES_ITEM, pageCount: 1, empty: false }),
            ekstrakPdfjs,
            ocr: ocrTidakDipanggil,
        })
        expect(result.sumber).toBe('prasasti')
        expect(result.items).toHaveLength(3)
        expect(ekstrakPdfjs).not.toHaveBeenCalled()
    })

    it('prasasti ada teks tapi 0 item: bandingkan pdfjs, tetap tanpa OCR', async () => {
        const result = await parseNegoPdfFile(PDF_BYTES, {
            ekstrakServer: async () => ({ lines: LINES_TANPA_ITEM, pageCount: 1, empty: false }),
            ekstrakPdfjs: async () => LINES_ITEM,
            ocr: ocrTidakDipanggil,
        })
        expect(result.sumber).toBe('pdfjs')
        expect(result.items).toHaveLength(3)
        // Item ketemu lewat pdfjs: tidak boleh ada peringatan 0 item.
        expect(result.warnings).toBeUndefined()
        // Harga yang dipakai kolom kanan Negosiasi (250.000), bukan penawaran (275.000).
        expect(result.items[0].hargaSatuan).toBe(250000)
    })

    it('text layer ada tapi format tak dikenal di kedua sumber: 0 item + peringatan, tanpa OCR', async () => {
        const result = await parseNegoPdfFile(PDF_BYTES, {
            ekstrakServer: async () => ({ lines: LINES_TANPA_ITEM, pageCount: 1, empty: false }),
            ekstrakPdfjs: async () => LINES_TANPA_ITEM,
            ocr: ocrTidakDipanggil,
        })
        expect(result.items).toHaveLength(0)
        expect(result.warnings?.[0]).toMatch(/Teks PDF terbaca/)
    })

    it('endpoint gagal: fallback pdfjs', async () => {
        const result = await parseNegoPdfFile(PDF_BYTES, {
            ekstrakServer: async () => null,
            ekstrakPdfjs: async () => LINES_ITEM,
            ocr: ocrTidakDipanggil,
        })
        expect(result.sumber).toBe('pdfjs')
        expect(result.items).toHaveLength(3)
    })

    it('PDF scan (prasasti empty, pdfjs kosong): OCR lalu parse, status per tahap diteruskan', async () => {
        const status: string[] = []
        const result = await parseNegoPdfFile(PDF_BYTES, {
            onStatus: (pesan) => status.push(pesan),
            ekstrakServer: async () => ({ lines: [], pageCount: 2, empty: true }),
            ekstrakPdfjs: async () => [],
            ocr: async (_data, onStatus) => {
                onStatus?.('PDF hasil scan, OCR halaman 1 dari 2…')
                onStatus?.('PDF hasil scan, OCR halaman 2 dari 2…')
                return { lines: LINES_ITEM, pageCount: 2, pagesProcessed: 2 }
            },
        })
        expect(result.sumber).toBe('ocr')
        expect(result.items).toHaveLength(3)
        expect(status).toEqual([
            'Mengekstrak teks PDF…',
            'PDF hasil scan, OCR halaman 1 dari 2…',
            'PDF hasil scan, OCR halaman 2 dari 2…',
        ])
    })

    it('OCR lebih dari 10 halaman: peringatan batas halaman', async () => {
        const result = await parseNegoPdfFile(PDF_BYTES, {
            ekstrakServer: async () => null,
            ekstrakPdfjs: async () => [],
            ocr: async () => ({ lines: LINES_ITEM, pageCount: 14, pagesProcessed: 10 }),
        })
        expect(result.items).toHaveLength(3)
        expect(result.warnings?.[0]).toMatch(/14 halaman; OCR dibatasi 10 halaman pertama/)
    })

    it('OCR jalan tapi 0 item: hasil kosong dengan peringatan khas OCR, bukan error', async () => {
        const result = await parseNegoPdfFile(PDF_BYTES, {
            ekstrakServer: async () => ({ lines: [], pageCount: 1, empty: true }),
            ekstrakPdfjs: async () => [],
            ocr: async () => ({ lines: LINES_TANPA_ITEM, pageCount: 1, pagesProcessed: 1 }),
        })
        expect(result.sumber).toBe('ocr')
        expect(result.items).toHaveLength(0)
        expect(result.warnings?.[0]).toMatch(/OCR selesai/)
    })

    it('berkas tidak terbaca sama sekali: error, dibedakan dari 0 item', async () => {
        await expect(
            parseNegoPdfFile(PDF_BYTES, {
                ekstrakServer: async () => null,
                ekstrakPdfjs: async () => {
                    throw new Error('Invalid PDF')
                },
                ocr: async () => {
                    throw new Error('Invalid PDF')
                },
            }),
        ).rejects.toThrow(/tidak terbaca sama sekali/)

        await expect(
            parseNegoPdfFile(PDF_BYTES, {
                ekstrakServer: async () => ({ lines: [], pageCount: 1, empty: true }),
                ekstrakPdfjs: async () => [],
                ocr: async () => ({ lines: [], pageCount: 1, pagesProcessed: 1 }),
            }),
        ).rejects.toThrow(/tidak terbaca sama sekali, termasuk lewat OCR/)
    })

    it('PDF scan: VLM menghasilkan item, OCR tidak dipanggil, harga kolom kanan negosiasi', async () => {
        const status: string[] = []
        const result = await parseNegoPdfFile(PDF_BYTES, {
            onStatus: (pesan) => status.push(pesan),
            ekstrakServer: async () => ({ lines: [], pageCount: 1, empty: true }),
            ekstrakPdfjs: async () => [],
            scanVlm: async (_file, onStatus) => {
                onStatus?.('Membaca halaman 1 dari 1 dengan model…')
                return { hasil: parseNegoPdfLinesDetailedUntukTest(LINES_ITEM), raw: ITEM, warnings: [] }
            },
            ocr: ocrTidakDipanggil,
        })
        expect(result.sumber).toBe('vlm')
        expect(result.items).toHaveLength(3)
        expect(result.items[0].hargaSatuan).toBe(250000)
        expect(status).toContain('Membaca halaman 1 dari 1 dengan model…')
    })

    it('PDF scan: VLM gagal lanjut OCR dengan peringatan, bukan diam-diam', async () => {
        const result = await parseNegoPdfFile(PDF_BYTES, {
            ekstrakServer: async () => null,
            ekstrakPdfjs: async () => [],
            scanVlm: async () => {
                throw new Error('model tidak tersedia (503)')
            },
            ocr: async () => ({ lines: LINES_ITEM, pageCount: 1, pagesProcessed: 1 }),
        })
        expect(result.sumber).toBe('ocr')
        expect(result.items).toHaveLength(3)
        expect(result.warnings?.join(' ')).toMatch(/Model VLM gagal.*lanjut ke OCR/)
    })

    it('PDF scan: VLM 0 item lanjut OCR; keduanya 0 item mengembalikan teks mentah', async () => {
        const dariOcr = await parseNegoPdfFile(PDF_BYTES, {
            ekstrakServer: async () => null,
            ekstrakPdfjs: async () => [],
            scanVlm: async () => ({
                hasil: { items: [], pdfGrandTotal: null, importGrandTotal: 0 },
                raw: 'teks model tanpa item',
            }),
            ocr: async () => ({ lines: LINES_ITEM, pageCount: 1, pagesProcessed: 1 }),
        })
        expect(dariOcr.sumber).toBe('ocr')
        expect(dariOcr.items).toHaveLength(3)
        expect(dariOcr.warnings?.join(' ')).toMatch(/tidak ada baris item nego yang dikenali; lanjut ke OCR/)

        const kosong = await parseNegoPdfFile(PDF_BYTES, {
            ekstrakServer: async () => null,
            ekstrakPdfjs: async () => [],
            scanVlm: async () => ({
                hasil: { items: [], pdfGrandTotal: null, importGrandTotal: 0 },
                raw: 'teks model tanpa item',
            }),
            ocr: async () => ({ lines: LINES_TANPA_ITEM, pageCount: 1, pagesProcessed: 1 }),
        })
        expect(kosong.items).toHaveLength(0)
        expect(kosong.raw).toContain('Baris keterangan tambahan')
        expect(kosong.warnings?.length).toBeGreaterThan(0)
    })
})
