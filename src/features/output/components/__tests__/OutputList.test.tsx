import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import OutputList from '../OutputList'

/** Data contoh khusus test render; tidak dipakai halaman aslinya. */
const PAKET_CONTOH = [
    { id: 1, nama_paket: 'Paket Contoh Satu', desa: null, kecamatan: null, kegiatan: { sub_bidang: 'Sanitasi', kode_sub_giat: null } },
    { id: 2, nama_paket: 'Paket Contoh Dua', desa: null, kecamatan: null, kegiatan: { sub_bidang: 'Air Minum', kode_sub_giat: null } },
    { id: 3, nama_paket: 'Paket Contoh Tiga', desa: null, kecamatan: null, kegiatan: { sub_bidang: 'Sanitasi', kode_sub_giat: null } },
]

vi.mock('@tanstack/react-router', () => ({
    Link: ({ children }: { children: ReactNode }) => <a href="/pekerjaan">{children}</a>,
}))

vi.mock('@/components/layout/header', () => ({ Header: () => null }))
vi.mock('@/components/layout/main', () => ({
    Main: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}))
vi.mock('@/hooks/use-app-settings', () => ({
    useAppSettingsValues: () => ({ tahunAnggaran: '2026' }),
}))

vi.mock('../../hooks/useOutput', () => ({
    useOutputSummary: () => ({
        isLoading: false,
        isError: false,
        data: {
            total_output: 3,
            wajib_count: 2,
            opsional_count: 1,
            total_volume: 0,
            rekap: [
                {
                    komponen: 'Sambungan Rumah',
                    satuan: 'SR',
                    total_volume: 25,
                    jumlah_pekerjaan: 1,
                    pekerjaan: [
                        { id: 11, pekerjaan_id: 1, nama_paket: 'Paket Contoh Satu', volume: 25, penerima_is_optional: false, sub_bidang: 'Air Minum' },
                        { id: 12, pekerjaan_id: 1, nama_paket: 'Paket Contoh Satu', volume: 0, penerima_is_optional: false, sub_bidang: 'Air Minum' },
                    ],
                },
                {
                    komponen: 'MCK Komunal',
                    satuan: 'Unit',
                    total_volume: 1,
                    jumlah_pekerjaan: 1,
                    pekerjaan: [
                        { id: 13, pekerjaan_id: 2, nama_paket: 'Paket Contoh Dua', volume: 1, penerima_is_optional: true, sub_bidang: 'Sanitasi' },
                    ],
                },
            ],
        },
    }),
}))

vi.mock('../../api/output', () => ({
    createOutput: vi.fn(),
    updateOutput: vi.fn(),
    deleteOutput: vi.fn(),
    getOutput: vi.fn(async () => ({
        data: [
            { id: 11, pekerjaan_id: 1, komponen: 'Sambungan Rumah', satuan: 'SR', volume: 25, penerima_is_optional: false },
        ],
    })),
}))

vi.mock('@/features/pekerjaan/api/pekerjaan', () => ({
    getPekerjaan: vi.fn(async (params?: { per_page?: number }) => ({
        data: params?.per_page === 1 ? PAKET_CONTOH.slice(0, 1) : PAKET_CONTOH,
        meta: { total: PAKET_CONTOH.length, last_page: 1 },
    })),
    getPekerjaanById: vi.fn(async (id: number) => ({
        data: PAKET_CONTOH.find((paket) => paket.id === id),
    })),
}))

function renderHalaman() {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return render(
        <QueryClientProvider client={queryClient}>
            <OutputList />
        </QueryClientProvider>,
    )
}

describe('halaman Output', () => {
    it('menampilkan statistik jujur, badge per paket, dan penanda belum ada output', async () => {
        renderHalaman()

        expect(await screen.findByText('Total output tahun 2026')).toBeInTheDocument()
        expect(screen.getByText('Paket sudah ada output')).toBeInTheDocument()
        expect(screen.getByText('Paket belum ada output')).toBeInTheDocument()
        expect(screen.queryByText('Paket tersedia')).not.toBeInTheDocument()
        expect(screen.queryByText('Total volume')).not.toBeInTheDocument()

        // Paket 1 punya 2 baris output, paket 3 belum punya output.
        expect(await screen.findByText('2 output')).toBeInTheDocument()
        expect(screen.getByText('Belum ada output')).toBeInTheDocument()
        // Tabel output paket terpilih tampil di atas form tambah.
        expect(await screen.findByText('Data Output Paket')).toBeInTheDocument()
        expect(screen.getByText('Tambah Output Paket')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Individu' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Komunal' })).toBeInTheDocument()
    })

    it('filter belum ada output hanya menyisakan paket tanpa output', async () => {
        renderHalaman()
        await screen.findByText('2 output')

        fireEvent.click(screen.getByRole('button', { name: 'Belum ada1' }))

        await waitFor(() => {
            expect(screen.queryByText('2 output')).not.toBeInTheDocument()
        })
        expect((await screen.findAllByText('Paket Contoh Tiga')).length).toBeGreaterThan(0)
        expect(screen.queryByText('Paket Contoh Dua')).not.toBeInTheDocument()
    })

    it('klik komponen rekap menyaring daftar paket pemiliknya', async () => {
        renderHalaman()
        await screen.findByText('2 output')

        fireEvent.click(screen.getByRole('button', { name: /MCK Komunal/ }))

        await waitFor(() => {
            expect(screen.queryByText('Paket Contoh Tiga')).not.toBeInTheDocument()
        })
        expect((await screen.findAllByText('Paket Contoh Dua')).length).toBeGreaterThan(0)
        expect(screen.getByText(/Komponen:/)).toBeInTheDocument()
    })
})
