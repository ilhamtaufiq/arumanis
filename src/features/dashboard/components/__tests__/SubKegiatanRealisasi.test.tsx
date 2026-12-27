import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { SubKegiatanStat } from '../../types'
import { SubKegiatanRealisasi } from '../SubKegiatanRealisasi'

vi.mock('@tanstack/react-query', () => ({
    useQuery: () => ({ data: undefined, isLoading: false, isError: false }),
}))

vi.mock('@/hooks/use-app-settings', () => ({
    useAppSettingsValues: () => ({ tahunAnggaran: '2026' }),
}))

vi.mock('../../hooks/use-v2-stats', () => ({
    useV2Stats: () => ({ canViewStats: true }),
}))

function item(partial: Partial<SubKegiatanStat>): SubKegiatanStat {
    return {
        name: 'Sub Kegiatan',
        count: 0,
        paguM: 0,
        progress: 0,
        hasProgress: false,
        sp2dTotal: 0,
        kontrakTotal: 0,
        batal: 0,
        belumBerkontrak: 0,
        ...partial,
    }
}

const items = [
    item({
        name: 'Operasi dan Pemeliharaan Sistem Penyediaan Air Minum (SPAM)',
        count: 34,
        sp2dTotal: 5_400_000_000,
        kontrakTotal: 7_200_000_000,
        progress: 74,
        hasProgress: true,
    }),
    item({
        name: 'Pembangunan Sistem Pengelolaan Air Limbah Domestik (SPALD) Terpusat Skala Permukiman',
        count: 25,
        batal: 6,
        sp2dTotal: 714_800_000,
        kontrakTotal: 1_600_000_000,
        progress: 61.4,
        hasProgress: true,
    }),
]

describe('SubKegiatanRealisasi', () => {
    it('menampilkan ringkasan, badge selisih, dan urutan perhatian sebagai default', () => {
        const { container } = render(<SubKegiatanRealisasi items={items} isLoading={false} />)

        expect(screen.getByText('Total SP2D')).toBeInTheDocument()
        expect(screen.getByText('Rp6,1 M')).toBeInTheDocument()
        expect(screen.getByText('Serapan keseluruhan')).toBeInTheDocument()
        expect(screen.getByText('Pembayaran tertinggal 16,7 poin dari fisik')).toBeInTheDocument()
        expect(screen.getByText('SP2D dan fisik sejalan')).toBeInTheDocument()
        expect(screen.getByText('6 batal')).toBeInTheDocument()
        expect(screen.getByText('Paket berkontrak')).toBeInTheDocument()
        expect(screen.getByText(/25 paket berkontrak/)).toBeInTheDocument()
        expect(screen.getByText('di luar 59 paket aktif berkontrak')).toBeInTheDocument()

        const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
        expect(headings[0]).toContain('SPALD')
        expect(headings[1]).toContain('SPAM')

        const panel = container.firstElementChild as HTMLElement
        expect(panel.style.fontFamily).toContain('system-ui')
    })

    it('mengubah urutan saat kontrol urut diklik', () => {
        render(<SubKegiatanRealisasi items={items} isLoading={false} />)

        fireEvent.click(screen.getByRole('button', { name: 'Nilai kontrak' }))
        const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
        expect(headings[0]).toContain('Operasi dan Pemeliharaan')
        expect(screen.getByRole('button', { name: 'Nilai kontrak' })).toHaveAttribute('aria-pressed', 'true')
    })

    it('total batal ringkasan memakai totalBatal dari stats bila diberikan', () => {
        render(<SubKegiatanRealisasi items={items} isLoading={false} totalBatal={21} />)
        expect(screen.getByText('21')).toBeInTheDocument()
        expect(screen.getByText('Paket batal')).toBeInTheDocument()
    })

    it('menampilkan keterangan bila progres fisik belum tersedia', () => {
        render(
            <SubKegiatanRealisasi
                items={[item({ name: 'Penyediaan Unit Pengolahan Setempat', count: 26, sp2dTotal: 10, kontrakTotal: 100 })]}
                isLoading={false}
            />,
        )
        expect(screen.getByText('Progres fisik belum tersedia')).toBeInTheDocument()
    })
})
