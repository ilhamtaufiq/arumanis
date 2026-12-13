import { describe, expect, it } from 'vitest'

import { resolveAksesBidang } from '@/lib/user-bidang'
import {
    gabungPaketBidang,
    kodeLingkupPaket,
    ringkasKeuangan,
    ringkasProgres,
    saringBelumBastp,
    saringMasaPemeliharaan,
    saringPaket,
    statusSerapanPaket,
} from '@/features/plus/progres-laporan-bidang'
import type { PaketRingkasPlus } from '@/features/plus/progres-laporan-bidang'
import { navBawahTerlihat, seksiNavTerlihat } from '@/features/plus/plus-nav'

const admin = resolveAksesBidang({ roles: ['admin'], bidangs: [] })
const userAms = resolveAksesBidang({
    roles: ['user'],
    bidangs: [{ id: 1, kode: 'AMS', nama: 'Air Minum dan Sanitasi' }],
})
const userDua = resolveAksesBidang({
    roles: ['user'],
    bidangs: [
        { id: 1, kode: 'AMS', nama: 'Air Minum dan Sanitasi' },
        { id: 3, kode: 'BANGTAH', nama: 'Bangunan Gedung dan Pertanahan' },
    ],
})
const belum = resolveAksesBidang({ roles: ['user'], bidangs: [] })
const apiLama = resolveAksesBidang({ roles: ['user'] })

function paket(partial: Partial<PaketRingkasPlus> & { id: number }): PaketRingkasPlus {
    return { nama_paket: `Paket ${partial.id}`, pagu: 100, ...partial }
}

describe('kodeLingkupPaket', () => {
    it('admin/API lama tanpa filter: tanpa filter bidang', () => {
        expect(kodeLingkupPaket(admin, null)).toBeNull()
        expect(kodeLingkupPaket(apiLama, null)).toBeNull()
    })

    it('filter aktif membatasi siapa pun ke bidang itu', () => {
        expect(kodeLingkupPaket(admin, 'PKP')).toEqual(['PKP'])
        expect(kodeLingkupPaket(userDua, 'BANGTAH')).toEqual(['BANGTAH'])
    })

    it('user terbatas tanpa filter: hanya kode bidangnya (tidak pernah seluruh bidang)', () => {
        expect(kodeLingkupPaket(userAms, 'AMS')).toEqual(['AMS'])
        expect(kodeLingkupPaket(userDua, null)).toEqual(['AMS', 'BANGTAH'])
    })

    it('belum ditugaskan: kosong (gerbang, tidak mengambil data)', () => {
        expect(kodeLingkupPaket(belum, null)).toEqual([])
    })
})

describe('gabungPaketBidang', () => {
    it('menggabungkan per bidang dengan dedupe id', () => {
        const hasil = gabungPaketBidang([
            [paket({ id: 1 }), paket({ id: 2 })],
            [paket({ id: 2, nama_paket: 'Duplikat' }), paket({ id: 3 })],
        ])
        expect(hasil.map((p) => p.id)).toEqual([1, 2, 3])
        expect(hasil[1].nama_paket).toBe('Paket 2')
    })
})

describe('saringPaket', () => {
    const rows = [
        paket({
            id: 1,
            nama_paket: 'SPAM Desa A',
            kecamatan: { nama_kecamatan: 'Cugenang' },
            desa: { nama_desa: 'Sukamaju' },
        }),
        paket({ id: 2, nama_paket: 'Jalan Desa B', status: 'canceled' }),
        paket({ id: 3, nama_paket: 'Konsultan Pengawas', is_konsultan: true }),
    ]

    it('pencarian multi-field tidak peka huruf', () => {
        expect(saringPaket(rows, { q: 'sukamaju' }).map((r) => r.id)).toEqual([1])
        expect(saringPaket(rows, { q: 'CUGENANG' }).map((r) => r.id)).toEqual([1])
    })

    it('status dan fisik saja', () => {
        expect(saringPaket(rows, { status: 'active' }).map((r) => r.id)).toEqual([1, 3])
        expect(saringPaket(rows, { status: 'canceled' }).map((r) => r.id)).toEqual([2])
        expect(saringPaket(rows, { fisikSaja: true }).map((r) => r.id)).toEqual([1, 2])
    })
})

describe('ringkasProgres', () => {
    it('paket batal tidak dihitung; definisi sama dengan rekap klasik', () => {
        const hasil = ringkasProgres([
            paket({ id: 1, progress_estimasi_fisik: 100, deviasi_estimasi_fisik: 0 }),
            paket({ id: 2, progress_estimasi_fisik: 50, deviasi_estimasi_fisik: -10 }),
            paket({ id: 3, progress_estimasi_fisik: 0, deviasi_estimasi_fisik: 0 }),
            paket({
                id: 4,
                status: 'canceled',
                progress_estimasi_fisik: 100,
                deviasi_estimasi_fisik: -50,
            }),
        ])
        expect(hasil).toEqual({
            aktif: 3,
            rataFisik: 50,
            tertinggal: 1,
            selesai: 1,
            belumProgres: 1,
        })
    })
})

describe('statusSerapanPaket + ringkasKeuangan', () => {
    const kontrak = (id: number, nilai: number) =>
        ({ id, nilai_kontrak: nilai }) as PaketRingkasPlus['kontrak'] extends
            | (infer T)[]
            | undefined
            ? T
            : never

    it('status per paket terhadap nilai kontrak', () => {
        expect(statusSerapanPaket(paket({ id: 1 }))).toBe('tanpa-kontrak')
        expect(
            statusSerapanPaket(
                paket({ id: 2, kontrak: [kontrak(9, 80)], progress_estimasi_keuangan_nilai: 0 }),
            ),
        ).toBe('belum')
        expect(
            statusSerapanPaket(
                paket({ id: 3, kontrak: [kontrak(9, 80)], progress_estimasi_keuangan_nilai: 40 }),
            ),
        ).toBe('berjalan')
        expect(
            statusSerapanPaket(
                paket({ id: 4, kontrak: [kontrak(9, 80)], progress_estimasi_keuangan_nilai: 80 }),
            ),
        ).toBe('lunas')
    })

    it('agregat: kontrak konsolidasi bersama dihitung sekali, batal dikeluarkan', () => {
        const hasil = ringkasKeuangan([
            paket({
                id: 1,
                pagu: 100,
                kontrak: [kontrak(9, 80)],
                progress_estimasi_fisik: 50,
                progress_estimasi_keuangan: 60,
                progress_estimasi_keuangan_nilai: 48,
            }),
            paket({
                id: 2,
                pagu: 100,
                kontrak: [kontrak(9, 80)],
                progress_estimasi_fisik: 100,
                progress_estimasi_keuangan: 0,
                progress_estimasi_keuangan_nilai: 0,
            }),
            paket({
                id: 3,
                pagu: 999,
                status: 'canceled',
                progress_estimasi_keuangan_nilai: 999,
            }),
        ])
        expect(hasil.aktif).toBe(2)
        expect(hasil.totalPagu).toBe(200)
        expect(hasil.totalKontrak).toBe(80)
        expect(hasil.totalSp2d).toBe(48)
        expect(hasil.persenSerapan).toBe(60)
        expect(hasil.keuanganMelebihiFisik).toBe(1)
        expect(hasil.belumSerapan).toBe(1)
    })

    it('tanpa kontrak bernilai: persen serapan null, bukan 0', () => {
        expect(ringkasKeuangan([paket({ id: 1 })]).persenSerapan).toBeNull()
    })
})

describe('saringMasaPemeliharaan + saringBelumBastp', () => {
    const rows = [
        {
            kontrak_id: 10,
            kode_kontrak: 'K-10',
            nomor_bastp: 'B-1',
            tanggal_bastp: '2026-01-01',
            tanggal_akhir: '2026-07-01',
            status: 'berjalan' as const,
            paket: [
                { pekerjaan_id: 1, nama_paket: 'Paket AMS' },
                { pekerjaan_id: 2, nama_paket: 'Paket PKP' },
            ],
        },
        {
            kontrak_id: 11,
            kode_kontrak: 'K-11',
            nomor_bastp: 'B-2',
            tanggal_bastp: '2026-02-01',
            tanggal_akhir: '2026-08-01',
            status: 'berjalan' as const,
            paket: [{ pekerjaan_id: 3, nama_paket: 'Paket PKP lain' }],
        },
    ]

    it('baris konsolidasi dipangkas ke paket lingkup; baris luar lingkup dibuang', () => {
        const hasil = saringMasaPemeliharaan(rows, new Set([1]))
        expect(hasil).toHaveLength(1)
        expect(hasil[0].paket.map((p) => p.pekerjaan_id)).toEqual([1])
    })

    it('null = tanpa saringan (seluruh bidang)', () => {
        expect(saringMasaPemeliharaan(rows, null)).toBe(rows)
        const belumBastp = [{ pekerjaan_id: 1 }, { pekerjaan_id: 9 }]
        expect(saringBelumBastp(belumBastp, null)).toBe(belumBastp)
        expect(saringBelumBastp(belumBastp, new Set([9]))).toEqual([{ pekerjaan_id: 9 }])
    })
})

describe('navigasi paket B', () => {
    it('Progres + Laporan di Monitoring, SP2D & Keuangan di Keuangan & Pengadaan', () => {
        const seksi = seksiNavTerlihat(false)
        const monitoring = seksi.find((s) => s.key === 'monitoring')
        const keuangan = seksi.find((s) => s.key === 'keuangan-pengadaan')
        expect(monitoring?.items.map((i) => i.key)).toContain('progres')
        expect(monitoring?.items.map((i) => i.key)).toContain('laporan')
        expect(keuangan?.items.map((i) => i.key)).toEqual(['keuangan', 'sipd'])
    })

    it('bottom-nav tetap 4 item inti (+ tautan keluar Arumanis = 5)', () => {
        expect(navBawahTerlihat(true).map((i) => i.key)).toEqual([
            'ringkasan',
            'pekerjaan',
            'kontrak',
            'butuh-tindakan',
        ])
    })
})
