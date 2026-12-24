import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as XLSX from 'xlsx'

const { postMock, workbookMock } = vi.hoisted(() => ({
    postMock: vi.fn(),
    workbookMock: vi.fn(),
}))

vi.mock('@/lib/api-client', () => ({
    default: { post: postMock },
}))

vi.mock('@/features/pekerjaan/lib/export-xlsx-pdf', () => ({
    workbookKePdf: workbookMock,
}))

// Bytes hasil konversi tidak perlu PDF sungguhan; yang diuji jalurnya.
vi.mock('../pdf-utils', () => ({
    sumberDariPdfBytes: vi.fn(async (nama: string, bytes: ArrayBuffer) => ({
        id: 'sumber-uji',
        nama,
        bytes,
        jumlahHalaman: 1,
    })),
}))

import { ubahKePdf } from '../convert-to-pdf'

const teksBytes = (bytes: ArrayBuffer) => new TextDecoder().decode(bytes)

// File/Blob jsdom belum punya arrayBuffer, jadi dipasang manual.
function berkasUji(isi: string | ArrayBuffer, nama: string): File {
    const file = new File([isi], nama)
    const bytes = typeof isi === 'string' ? new TextEncoder().encode(isi).buffer : isi
    Object.defineProperty(file, 'arrayBuffer', { value: async () => bytes })
    return file
}

function berkasXlsx(nama: string): File {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Uraian', 'Nilai'], ['Pipa', 1000]]), 'RAB')
    const isi = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
    return berkasUji(isi, nama)
}

const blobPdfServer = () =>
    ({ arrayBuffer: async () => new TextEncoder().encode('PDF-SERVER').buffer }) as Blob

describe('ubahKePdf spreadsheet lewat server', () => {
    beforeEach(() => {
        postMock.mockReset()
        workbookMock.mockReset()
        workbookMock.mockReturnValue({
            output: () => new TextEncoder().encode('PDF-CADANGAN').buffer,
        })
    })

    it('xlsx dikonversi di server, tidak digambar ulang di browser', async () => {
        postMock.mockResolvedValue(blobPdfServer())

        // Isi bukan xlsx sungguhan: kalau dibaca di browser pasti gagal.
        const hasil = await ubahKePdf(berkasUji('bukan excel', 'rab.xlsx'))

        expect(postMock).toHaveBeenCalledTimes(1)
        expect(postMock.mock.calls[0][0]).toBe('/buku-kontrak/konversi')
        expect(postMock.mock.calls[0][1]).toBeInstanceOf(FormData)
        expect(postMock.mock.calls[0][2]).toEqual({ responseType: 'blob' })
        expect(workbookMock).not.toHaveBeenCalled()
        expect(hasil.nama).toBe('rab.pdf')
        expect(teksBytes(hasil.bytes)).toBe('PDF-SERVER')
    })

    it('xlsx jatuh ke gambar ulang browser bila konversi server gagal', async () => {
        postMock.mockRejectedValue(new Error('ONLYOFFICE tidak aktif'))

        const hasil = await ubahKePdf(berkasXlsx('nego.xlsx'))

        expect(postMock).toHaveBeenCalledTimes(1)
        expect(workbookMock).toHaveBeenCalledTimes(1)
        expect(hasil.nama).toBe('nego.pdf')
        expect(teksBytes(hasil.bytes)).toBe('PDF-CADANGAN')
    })

    it('csv juga lewat server dulu, lalu cadangan browser bila gagal', async () => {
        postMock.mockRejectedValue(new Error('jaringan putus'))

        const hasil = await ubahKePdf(berkasUji('uraian,nilai\npipa,1000', 'rab.csv'))

        expect(postMock).toHaveBeenCalledTimes(1)
        expect(workbookMock).toHaveBeenCalledTimes(1)
        expect(teksBytes(hasil.bytes)).toBe('PDF-CADANGAN')
    })

    it('dokumen server yang gagal tetap error, tanpa cadangan browser', async () => {
        postMock.mockRejectedValue(new Error('ONLYOFFICE tidak aktif'))

        await expect(ubahKePdf(berkasUji('isi', 'spk.docx'))).rejects.toThrow('ONLYOFFICE tidak aktif')
        expect(workbookMock).not.toHaveBeenCalled()
    })
})
