import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import type { ProgramStats } from '../../types'
import { DashboardProgramView } from '../DashboardProgramView'

const data: ProgramStats = {
    tahun: '2026',
    diperbarui_pada: '2026-12-27T07:00:00Z',
    ringkasan: {
        total_kegiatan: 2,
        total_pekerjaan_aktif: 14,
        total_pekerjaan_batal: 2,
        total_output: 20,
        total_penerima: 100,
        total_jiwa: 350,
        progres_fisik_rata: 61.4,
        progres_paket_tercatat: 10,
        total_nilai_kontrak: 1000,
        total_sp2d: 500,
        total_pagu_pekerjaan_aktif: 2000,
    },
    status: { belum_berkontrak: 4, berjalan: 7, selesai: 3, batal: 2 },
    kegiatan: [
        {
            id: 1,
            nama_program: 'PROGRAM AIR MINUM',
            nama_kegiatan: 'Pengelolaan SPAM',
            nama_sub_kegiatan: 'Operasi SPAM',
            sumber_dana: 'DAU',
            tahun_anggaran: '2026',
            pagu_kegiatan: 2000,
            pekerjaan_aktif: 10,
            pekerjaan_batal: 0,
            belum_berkontrak: 0,
            berjalan: 7,
            selesai: 3,
            output: 15,
            penerima: 80,
            jiwa: 280,
            penerima_individu: 70,
            penerima_komunal: 10,
            progres_fisik_rata: 61.4,
            progres_paket_tercatat: 10,
            nilai_kontrak: 1000,
            sp2d_total: 500,
            pagu_pekerjaan_aktif: 1500,
            output_teratas: [{ name: 'Sambungan Rumah', value: 9 }],
            per_kecamatan: [{ name: 'Cianjur', pekerjaan: 6, output: 9 }],
        },
        {
            id: 2,
            nama_program: 'PROGRAM SANITASI',
            nama_kegiatan: 'Pengelolaan SPALD',
            nama_sub_kegiatan: 'Pembangunan SPALD',
            sumber_dana: 'PAD',
            tahun_anggaran: '2026',
            pagu_kegiatan: 500,
            pekerjaan_aktif: 4,
            pekerjaan_batal: 2,
            belum_berkontrak: 4,
            berjalan: 0,
            selesai: 0,
            output: 5,
            penerima: 20,
            jiwa: 70,
            penerima_individu: 20,
            penerima_komunal: 0,
            progres_fisik_rata: null,
            progres_paket_tercatat: 0,
            nilai_kontrak: 0,
            sp2d_total: 0,
            pagu_pekerjaan_aktif: 500,
            output_teratas: [],
            per_kecamatan: [],
        },
    ],
    per_kecamatan: [{ name: 'Cianjur', pekerjaan: 6, output: 9 }],
    output_per_komponen: [{ name: 'Sambungan Rumah', value: 9 }],
    penerima: { individu: 90, komunal: 10 },
}

vi.mock('@tanstack/react-query', () => ({
    useQuery: () => ({ data, isLoading: false, isError: false, error: null, refetch: vi.fn(), isFetching: false }),
}))

vi.mock('@tanstack/react-router', () => ({
    Link: ({ children, to, search }: { children: React.ReactNode; to: string; search?: { kegiatan_id?: number } }) => (
        <a href={`${to}?kegiatan_id=${search?.kegiatan_id ?? ''}`}>{children}</a>
    ),
}))

vi.mock('../../hooks/use-v2-stats', () => ({
    useV2Stats: () => ({ tahunAnggaran: '2026', canViewStats: true, isFetching: false, refetch: vi.fn(), error: null }),
}))

vi.mock('@/features/notifications/components/BannerNotification', () => ({
    BannerNotification: () => null,
}))

vi.mock('@/components/layout/header', () => ({
    Header: () => null,
}))

describe('DashboardProgramView', () => {
    it('menampilkan rincian kegiatan, status, dan definisi hitungan', () => {
        render(<DashboardProgramView />)

        expect(screen.getByText('Program Tahun Anggaran 2026')).toBeInTheDocument()
        expect(screen.getByText(/Paket batal tidak masuk hitungan progres dan serapan/)).toBeInTheDocument()
        expect(screen.getByText('Operasi SPAM')).toBeInTheDocument()
        expect(screen.getByText('Pembangunan SPALD')).toBeInTheDocument()
        expect(screen.getAllByText('61,4%').length).toBeGreaterThan(0)
        expect(screen.getByText('350 jiwa')).toBeInTheDocument()
    })

    it('kartu status menyaring tabel kegiatan', () => {
        render(<DashboardProgramView />)

        fireEvent.click(screen.getByRole('button', { name: /Belum berkontrak/ }))
        expect(screen.queryByText('Operasi SPAM')).not.toBeInTheDocument()
        expect(screen.getByText('Pembangunan SPALD')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: 'Hapus filter status' }))
        expect(screen.getByText('Operasi SPAM')).toBeInTheDocument()
    })

    it('klik baris membuka detail dengan drill-down pekerjaan terfilter kegiatan', () => {
        render(<DashboardProgramView />)

        fireEvent.click(screen.getByLabelText('Detail Operasi SPAM'))
        expect(screen.getAllByText('Status pekerjaan').length).toBeGreaterThan(1)
        const tautan = screen.getByRole('link', { name: 'Lihat pekerjaan kegiatan ini' })
        expect(tautan).toHaveAttribute('href', '/pekerjaan?kegiatan_id=1')
    })
})
