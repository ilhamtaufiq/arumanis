import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import type { Berkas } from '@/features/berkas/types'

const { ambilBerkasKontrakMock } = vi.hoisted(() => ({
    ambilBerkasKontrakMock: vi.fn(),
}))

vi.mock('../../lib/susunan-bawaan', () => ({
    ambilBerkasKontrak: ambilBerkasKontrakMock,
}))

import { PreviewSusunOtomatis } from '../PreviewSusunOtomatis'
import { PreviewGabunganDialog } from '../PreviewGabunganDialog'

const berkasSpk: Berkas = {
    id: 5,
    pekerjaan_id: 1,
    jenis_dokumen: 'SPK',
    berkas_url: '/storage/5/spk.pdf',
    original_name: 'SPK Paket A.pdf',
    file_name: 'SPK Paket A.pdf',
    created_at: '2026-12-24T00:00:00Z',
    updated_at: '2026-12-24T00:00:00Z',
}

function renderSusunan() {
    ambilBerkasKontrakMock.mockResolvedValue([berkasSpk])
    const onPreviewServer = vi.fn()
    const onBuatSimpanLangsung = vi.fn()
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    })
    render(
        <QueryClientProvider client={queryClient}>
            <PreviewSusunOtomatis
                kontrakId={42}
                anggota={[{ id: 1, nama: 'Paket A' }]}
                memuatPreview={false}
                onMuat={vi.fn()}
                onPreviewServer={onPreviewServer}
                onBuatSimpanLangsung={onBuatSimpanLangsung}
            />
        </QueryClientProvider>,
    )
    return { onPreviewServer, onBuatSimpanLangsung }
}

describe('ceklis deskew PreviewSusunOtomatis', () => {
    it('default menyala dan terkirim true ke preview maupun buat-simpan', async () => {
        const { onPreviewServer, onBuatSimpanLangsung } = renderSusunan()
        const ceklis = await screen.findByLabelText(/Luruskan halaman scan \(deskew\)/)
        expect(ceklis).toBeChecked()
        expect(
            screen.getByText(/Hanya halaman scan yang miring yang diluruskan/),
        ).toBeInTheDocument()
        expect(screen.getByText(/berkas asli tidak diubah/)).toBeInTheDocument()

        fireEvent.click(
            screen.getByRole('button', { name: /Preview hasil gabungan di server/ }),
        )
        expect(onPreviewServer).toHaveBeenCalledWith([berkasSpk], true)
        fireEvent.click(screen.getByRole('button', { name: /Buat & simpan langsung/ }))
        expect(onBuatSimpanLangsung).toHaveBeenCalledWith([berkasSpk], true)
    })

    it('mematikan ceklis mengirim deskew false', async () => {
        const { onPreviewServer, onBuatSimpanLangsung } = renderSusunan()
        const ceklis = await screen.findByLabelText(/Luruskan halaman scan \(deskew\)/)
        fireEvent.click(ceklis)
        expect(ceklis).not.toBeChecked()

        fireEvent.click(
            screen.getByRole('button', { name: /Preview hasil gabungan di server/ }),
        )
        expect(onPreviewServer).toHaveBeenCalledWith([berkasSpk], false)
        fireEvent.click(screen.getByRole('button', { name: /Buat & simpan langsung/ }))
        expect(onBuatSimpanLangsung).toHaveBeenCalledWith([berkasSpk], false)
    })
})

describe('keterangan halaman dideskew PreviewGabunganDialog', () => {
    it('tampil bila halaman_dideskew lebih dari 0', async () => {
        render(
            <PreviewGabunganDialog
                url="blob:preview"
                jumlahHalaman={12}
                halamanDideskew={3}
                onTutup={vi.fn()}
            />,
        )
        expect(await screen.findByText(/3 halaman scan diluruskan\./)).toBeInTheDocument()
    })

    it('tidak ada teks tambahan bila field absen atau 0', async () => {
        const { rerender } = render(
            <PreviewGabunganDialog url="blob:preview" jumlahHalaman={12} onTutup={vi.fn()} />,
        )
        expect(await screen.findByText(/Hasil gabungan 12 halaman/)).toBeInTheDocument()
        expect(screen.queryByText(/halaman scan diluruskan/)).not.toBeInTheDocument()

        rerender(
            <PreviewGabunganDialog
                url="blob:preview"
                jumlahHalaman={12}
                halamanDideskew={0}
                onTutup={vi.fn()}
            />,
        )
        await waitFor(() =>
            expect(screen.queryByText(/halaman scan diluruskan/)).not.toBeInTheDocument(),
        )
    })
})
