import { describe, expect, it } from 'vitest'
import type { Pekerjaan } from '@/features/pekerjaan/types'
import {
    cakupanPersen,
    clampPersenVisual,
    daftarTahun,
    filterPekerjaan,
    formatPersen,
    formatRupiahRingkas,
    paguPerTahun,
    progressBarColor,
    ringkasanStatus,
    sortPekerjaan,
    statusPekerjaan,
} from '../desa-profile'

function pekerjaan(partial: Partial<Pekerjaan>): Pekerjaan {
    return {
        id: 1,
        kode_rekening: null,
        nama_paket: 'Paket',
        pagu: 0,
        status: 'active',
        kecamatan_id: null,
        desa_id: 1,
        kegiatan_id: null,
        progress_total: 0,
        created_at: '',
        updated_at: '',
        ...partial,
    }
}

const daftar: Pekerjaan[] = [
    pekerjaan({
        id: 1,
        nama_paket: 'SPAM Kp. Cikaret',
        pagu: 500_000_000,
        progress_total: 68,
        kegiatan: { tahun_anggaran: '2026' } as Pekerjaan['kegiatan'],
    }),
    pekerjaan({
        id: 2,
        nama_paket: 'MCK Komunal',
        pagu: 200_000_000,
        progress_total: 100,
        kegiatan: { tahun_anggaran: '2025' } as Pekerjaan['kegiatan'],
    }),
    pekerjaan({
        id: 3,
        nama_paket: 'SPAM Kp. Babakan',
        pagu: 750_000_000,
        progress_total: 10,
        status: 'canceled',
        kegiatan: { tahun_anggaran: '2026' } as Pekerjaan['kegiatan'],
    }),
    pekerjaan({ id: 4, nama_paket: 'Tanpa Kegiatan', pagu: 50_000_000, progress_total: 0 }),
]

describe('cakupanPersen', () => {
    it('menghitung persen capaian terhadap jumlah KK', () => {
        expect(cakupanPersen(660, 1000)).toBe(66)
        expect(cakupanPersen(754, 1000)).toBeCloseTo(75.4)
    })

    it('di atas 100 dikembalikan apa adanya', () => {
        expect(cakupanPersen(1200, 1000)).toBe(120)
    })

    it('null untuk penyebut kosong/nol dan capaian tidak valid', () => {
        expect(cakupanPersen(10, null)).toBeNull()
        expect(cakupanPersen(10, undefined)).toBeNull()
        expect(cakupanPersen(10, 0)).toBeNull()
        expect(cakupanPersen(null, 100)).toBeNull()
        expect(cakupanPersen(Number.NaN, 100)).toBeNull()
        expect(cakupanPersen(10, Number.POSITIVE_INFINITY)).toBeNull()
    })
})

describe('formatPersen dan clampPersenVisual', () => {
    it('satu desimal koma', () => {
        expect(formatPersen(66)).toBe('66,0%')
        expect(formatPersen(75.44)).toBe('75,4%')
        expect(formatPersen(120)).toBe('120,0%')
        expect(formatPersen(null)).toBe('-')
        expect(formatPersen(Number.NaN)).toBe('-')
    })

    it('visual dibatasi 0-100', () => {
        expect(clampPersenVisual(120)).toBe(100)
        expect(clampPersenVisual(-5)).toBe(0)
        expect(clampPersenVisual(null)).toBe(0)
        expect(clampPersenVisual(66)).toBe(66)
    })
})

describe('statusPekerjaan dan ringkasanStatus', () => {
    it('progress 100 dianggap selesai, canceled tetap batal', () => {
        expect(statusPekerjaan(daftar[0])).toBe('active')
        expect(statusPekerjaan(daftar[1])).toBe('completed')
        expect(statusPekerjaan(daftar[2])).toBe('canceled')
        expect(
            statusPekerjaan(pekerjaan({ status: 'canceled', progress_total: 100 })),
        ).toBe('canceled')
        expect(statusPekerjaan(pekerjaan({ status: 'completed', progress_total: 0 }))).toBe(
            'completed',
        )
    })

    it('menghitung ringkasan', () => {
        expect(ringkasanStatus(daftar)).toEqual({ aktif: 2, selesai: 1, batal: 1, total: 4 })
        expect(ringkasanStatus([])).toEqual({ aktif: 0, selesai: 0, batal: 0, total: 0 })
    })
})

describe('filterPekerjaan', () => {
    it('pencarian nama tidak peka huruf besar', () => {
        const hasil = filterPekerjaan(daftar, { search: 'cikaret', tahun: 'all', status: 'all' })
        expect(hasil.map((p) => p.id)).toEqual([1])
    })

    it('filter tahun dan status', () => {
        expect(
            filterPekerjaan(daftar, { search: '', tahun: '2026', status: 'all' }).map((p) => p.id),
        ).toEqual([1, 3])
        expect(
            filterPekerjaan(daftar, { search: '', tahun: '2026', status: 'active' }).map(
                (p) => p.id,
            ),
        ).toEqual([1])
        expect(
            filterPekerjaan(daftar, { search: '', tahun: 'all', status: 'completed' }).map(
                (p) => p.id,
            ),
        ).toEqual([2])
    })

    it('filter tanpa tahun', () => {
        expect(
            filterPekerjaan(daftar, { search: '', tahun: 'tanpa-tahun', status: 'all' }).map(
                (p) => p.id,
            ),
        ).toEqual([4])
    })
})

describe('sortPekerjaan dan daftarTahun', () => {
    it('urut pagu dan progress', () => {
        expect(sortPekerjaan(daftar, 'pagu-desc').map((p) => p.id)).toEqual([3, 1, 2, 4])
        expect(sortPekerjaan(daftar, 'pagu-asc').map((p) => p.id)).toEqual([4, 2, 1, 3])
        expect(sortPekerjaan(daftar, 'progress-desc').map((p) => p.id)).toEqual([2, 1, 3, 4])
        expect(sortPekerjaan(daftar, 'nama-asc').map((p) => p.id)).toEqual([2, 3, 1, 4])
    })

    it('tidak mengubah array asal', () => {
        const asal = [...daftar]
        sortPekerjaan(daftar, 'pagu-desc')
        expect(daftar).toEqual(asal)
    })

    it('daftar tahun unik urut naik', () => {
        expect(daftarTahun(daftar)).toEqual(['2025', '2026'])
    })
})

describe('paguPerTahun', () => {
    it('mengelompokkan per tahun, tanpa tahun di akhir', () => {
        expect(paguPerTahun(daftar)).toEqual([
            { tahun: '2025', label: '2025', pagu: 200_000_000, jumlah: 1 },
            { tahun: '2026', label: '2026', pagu: 1_250_000_000, jumlah: 2 },
            { tahun: null, label: 'Tanpa tahun', pagu: 50_000_000, jumlah: 1 },
        ])
    })

    it('daftar kosong', () => {
        expect(paguPerTahun([])).toEqual([])
    })
})

describe('formatRupiahRingkas dan progressBarColor', () => {
    it('rupiah ringkas Indonesia', () => {
        expect(formatRupiahRingkas(1_250_000_000)).toBe('Rp1,25 M')
        expect(formatRupiahRingkas(350_000_000)).toBe('Rp350 jt')
        expect(formatRupiahRingkas(750_000)).toBe('Rp750 rb')
        expect(formatRupiahRingkas(null)).toBe('-')
    })

    it('warna mengikuti tahap progress', () => {
        expect(progressBarColor(0)).toBe('#94a3b8')
        expect(progressBarColor(25)).toBe('#f59e0b')
        expect(progressBarColor(50)).toBe('#3b82f6')
        expect(progressBarColor(75)).toBe('#8b5cf6')
        expect(progressBarColor(100)).toBe('#10b981')
        expect(progressBarColor(null)).toBe('#94a3b8')
    })
})
