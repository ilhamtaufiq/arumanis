import { describe, expect, it, mock } from 'bun:test'

// Mock write/save side-effects so unit test stays pure.
mock.module('xlsx', () => {
    const utils = {
        json_to_sheet: (rows: unknown[]) => ({ rows, '!cols': undefined as unknown }),
        book_new: () => ({
            sheets: [] as unknown[],
            SheetNames: [] as string[],
            Sheets: {} as Record<string, unknown>,
        }),
        book_append_sheet: (
            wb: { sheets: unknown[]; SheetNames: string[]; Sheets: Record<string, unknown> },
            sheet: unknown,
            name: string,
        ) => {
            wb.sheets.push({ sheet, name })
            wb.SheetNames.push(name)
            wb.Sheets[name] = sheet
        },
    }
    return {
        utils,
        write: mock(() => new ArrayBuffer(8)),
        writeFile: mock(() => undefined),
    }
})

mock.module('jspdf', () => {
    class jsPDF {
        setFontSize() {}
        setFont() {}
        setTextColor() {}
        setDrawColor() {}
        setLineWidth() {}
        line() {}
        text() {}
        splitTextToSize(teks: string) {
            return [teks]
        }
        save = mock(() => undefined)
        internal = { pageSize: { getWidth: () => 297, getHeight: () => 210 } }
    }
    return { default: jsPDF }
})

mock.module('jszip', () => ({
    default: {
        loadAsync: mock(async () => ({
            files: {},
            file: mock(() => undefined),
            generateAsync: mock(async () => new ArrayBuffer(8)),
        })),
    },
}))

mock.module('jspdf-autotable', () => ({
    default: mock(() => undefined),
}))

const { exportPenerimaExcel, exportPenerimaPdf } = await import('../export-penerima')

const sample = [
    {
        id: 1,
        nama: 'Budi',
        nik: '3203010101010001',
        alamat: 'Cianjur',
        jumlah_jiwa: 4,
        is_komunal: false,
    },
    {
        id: 2,
        nama: 'Komunal A',
        nik: null,
        alamat: null,
        jumlah_jiwa: 0,
        is_komunal: true,
    },
]

describe('exportPenerima', () => {
    it('throws when data empty (excel)', () => {
        expect(() => exportPenerimaExcel([])).toThrow('Tidak ada data penerima')
    })

    it('throws when data empty (pdf)', () => {
        expect(() => exportPenerimaPdf([])).toThrow('Tidak ada data penerima')
    })

    it('exports excel without throwing', async () => {
        await expect(
            exportPenerimaExcel(sample, { pekerjaanName: 'Paket SR Desa Contoh' }),
        ).resolves.toBeUndefined()
    })

    it('exports pdf without throwing', () => {
        expect(() =>
            exportPenerimaPdf(sample, { pekerjaanName: 'Paket SR Desa Contoh' }),
        ).not.toThrow()
    })
})
