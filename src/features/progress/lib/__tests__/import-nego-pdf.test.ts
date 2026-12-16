import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/api-client', () => ({
    default: { post: vi.fn() },
    ApiError: class ApiError extends Error {},
}))

import { ekstrakNegoPdfUntukLaporan, LABEL_SUMBER_NEGO_PDF } from '../import-nego-pdf'
import type { HasilEkstrakTerpadu } from '@/features/ocr/lib/ekstrak-terpadu'

const ITEM = {
    grup: 'PEKERJAAN PERSIAPAN',
    uraian: 'Pembersihan lokasi',
    satuan: 'Ls',
    volume: 1,
    hargaSatuan: 250000,
}

function hasilVlm(over: Partial<HasilEkstrakTerpadu> = {}): HasilEkstrakTerpadu {
    return {
        jenis: 'nego',
        jalur: 'vlm-render-pdf',
        fields: null,
        raw: 'Pembersihan lokasi Ls 1,00 ... 250.000,00',
        lines: null,
        nego: { items: [ITEM], pdfGrandTotal: 277500, importGrandTotal: 277500 },
        terpotong: false,
        peringatan: [],
        ms: 10,
        halamanDiproses: 1,
        totalHalaman: 1,
        ...over,
    }
}

describe('ekstrakNegoPdfUntukLaporan', () => {
    it('menyambungkan jalur scan ke ekstrak VLM jenis nego dan meneruskan status', async () => {
        const status: string[] = []
        const ekstrakVlm = vi.fn(async (_file: File, _jenis: string, _deps: object, onStatus?: (p: string) => void) => {
            onStatus?.('Membaca halaman 1 dari 1 dengan model…')
            return hasilVlm()
        })
        const parseFile = vi.fn(async (_file: File, options: { scanVlm?: (f: File, s?: (p: string) => void) => Promise<unknown> }) => {
            const scan = await options.scanVlm!(new File(['%PDF'], 'scan.pdf'), (p) => status.push(p))
            return { ...(scan as { hasil: object }).hasil, sumber: 'vlm' as const }
        })

        const hasil = await ekstrakNegoPdfUntukLaporan(
            new File(['%PDF'], 'scan.pdf'),
            (p) => status.push(p),
            { parseFile: parseFile as never, ekstrakVlm: ekstrakVlm as never },
        )

        expect(ekstrakVlm).toHaveBeenCalledWith(expect.any(File), 'nego', {}, expect.any(Function))
        expect(hasil.items[0].hargaSatuan).toBe(250000)
        expect(status).toContain('Membaca halaman 1 dari 1 dengan model…')
        expect(LABEL_SUMBER_NEGO_PDF.vlm).toMatch(/VLM/)
    })

    it('peringatan terpotong dari model diteruskan, bukan diam-diam', async () => {
        let scanWarnings: string[] = []
        const parseFile = vi.fn(async (_file: File, options: { scanVlm?: (f: File) => Promise<{ warnings?: string[] }> }) => {
            const scan = await options.scanVlm!(new File(['%PDF'], 'scan.pdf'))
            scanWarnings = scan.warnings ?? []
            return { items: [], pdfGrandTotal: null, importGrandTotal: 0, sumber: 'vlm' as const }
        })
        await ekstrakNegoPdfUntukLaporan(new File(['%PDF'], 'scan.pdf'), undefined, {
            parseFile: parseFile as never,
            ekstrakVlm: (async () => hasilVlm({ terpotong: true })) as never,
        })
        expect(scanWarnings.join(' ')).toMatch(/terpotong/)
    })
})
