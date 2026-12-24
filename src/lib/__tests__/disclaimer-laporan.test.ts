import { describe, expect, it } from 'bun:test'
import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import {
    buatBlobWorkbookXlsx,
    DISCLAIMER_LAPORAN,
    DISCLAIMER_LAPORAN_FOOTER_EXCEL,
    tambahCatatanDisclaimerKeSheet,
} from '../disclaimer-laporan'

describe('disclaimer laporan', () => {
    it('redaksi footer Excel sama persis dengan konstanta disclaimer', () => {
        const teksFooter = DISCLAIMER_LAPORAN_FOOTER_EXCEL.replace('&C&8', '')
            .split('\n')
            .join(' ')
        expect(teksFooter).toBe(DISCLAIMER_LAPORAN)
    })

    it('catatan di sheet ditulis di bawah tabel tanpa mengubah data', () => {
        const sheet = XLSX.utils.aoa_to_sheet([
            ['No', 'Nama'],
            [1, 'Contoh'],
        ])
        tambahCatatanDisclaimerKeSheet(sheet)
        const data = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, {
            header: 1,
            defval: '',
        })
        expect(data[0]).toEqual(['No', 'Nama'])
        expect(data[1]).toEqual([1, 'Contoh'])
        expect(
            data
                .slice(3)
                .map((baris) => baris[0])
                .join(' '),
        ).toBe(DISCLAIMER_LAPORAN)
        expect(sheet['!merges']).toContainEqual({
            s: { r: 3, c: 0 },
            e: { r: 3, c: 1 },
        })
    })

    it('workbook xlsx memuat oddFooter disclaimer dan catatan di sheet', async () => {
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(
            workbook,
            XLSX.utils.aoa_to_sheet([
                ['No', 'Nama'],
                [1, 'Contoh'],
            ]),
            'Data',
        )
        const blob = await buatBlobWorkbookXlsx(workbook)
        const zip = await JSZip.loadAsync(await blob.arrayBuffer())
        const xml = await zip.file('xl/worksheets/sheet1.xml')?.async('string')
        expect(xml).toContain('<headerFooter><oddFooter>')
        expect(xml).toContain('Dokumen ini dihasilkan oleh arumanis')
        expect(xml).toContain('bukan kanal resmi Pemerintah Kabupaten Cianjur')

        const terbaca = XLSX.read(await blob.arrayBuffer(), { type: 'array' })
        const data = XLSX.utils.sheet_to_json<(string | number)[]>(
            terbaca.Sheets.Data,
            { header: 1, defval: '' },
        )
        expect(
            data
                .slice(3)
                .map((baris) => baris[0])
                .join(' '),
        ).toBe(DISCLAIMER_LAPORAN)
    })

    it('tanpa catatan di sheet untuk berkas yang dibaca ulang mesin', async () => {
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(
            workbook,
            XLSX.utils.aoa_to_sheet([
                ['Satuan', 'Vol'],
                ['m3', 1],
            ]),
            'rincian-hps',
        )
        const blob = await buatBlobWorkbookXlsx(workbook, { catatanDiSheet: false })
        const terbaca = XLSX.read(await blob.arrayBuffer(), { type: 'array' })
        const data = XLSX.utils.sheet_to_json<(string | number)[]>(
            terbaca.Sheets['rincian-hps'],
            { header: 1, defval: '' },
        )
        expect(data).toEqual([
            ['Satuan', 'Vol'],
            ['m3', 1],
        ])
        const zip = await JSZip.loadAsync(await blob.arrayBuffer())
        const xml = await zip.file('xl/worksheets/sheet1.xml')?.async('string')
        expect(xml).toContain('<oddFooter>')
    })
})
