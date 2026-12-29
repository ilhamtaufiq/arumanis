import { beforeEach, describe, expect, it, vi } from 'vitest'
import { exportChecklistGabunganExcel, exportChecklistGabunganPdf } from '@/features/checklist/api/checklist'
import { exportChecklistGabungan } from '../laporan-export'

vi.mock('@/features/checklist/api/checklist', () => ({
    exportChecklistExcel: vi.fn(),
    exportChecklistPdf: vi.fn(),
    exportChecklistGabunganExcel: vi.fn(),
    exportChecklistGabunganPdf: vi.fn(),
}))

describe('exportChecklistGabungan', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.mocked(exportChecklistGabunganExcel).mockResolvedValue(new Blob(['xlsx']))
        vi.mocked(exportChecklistGabunganPdf).mockResolvedValue(new Blob(['pdf']))
        window.URL.createObjectURL = vi.fn(() => 'blob:unduhan')
        window.URL.revokeObjectURL = vi.fn()
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    })

    it('Excel satu sheet mengirim format_sheet=satu_sheet bersama tahun', async () => {
        await exportChecklistGabungan('excel', '2026', 'satu_sheet')

        expect(exportChecklistGabunganExcel).toHaveBeenCalledWith({ tahun: '2026', format_sheet: 'satu_sheet' })
        expect(exportChecklistGabunganPdf).not.toHaveBeenCalled()
    })

    it('Excel per sub kegiatan mengirim format_sheet=per_sub_kegiatan bersama tahun', async () => {
        await exportChecklistGabungan('excel', '2026', 'per_sub_kegiatan')

        expect(exportChecklistGabunganExcel).toHaveBeenCalledWith({
            tahun: '2026',
            format_sheet: 'per_sub_kegiatan',
        })
    })

    it('Excel tanpa pilihan format memakai per_sub_kegiatan (perilaku lama)', async () => {
        await exportChecklistGabungan('excel', '2026')

        expect(exportChecklistGabunganExcel).toHaveBeenCalledWith({
            tahun: '2026',
            format_sheet: 'per_sub_kegiatan',
        })
    })

    it('PDF tidak dikirimi parameter format_sheet', async () => {
        await exportChecklistGabungan('pdf', '2026', 'satu_sheet')

        expect(exportChecklistGabunganPdf).toHaveBeenCalledWith({ tahun: '2026' })
        expect(exportChecklistGabunganExcel).not.toHaveBeenCalled()
    })
})
