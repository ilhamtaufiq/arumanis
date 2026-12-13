import { describe, expect, it } from 'vitest'

import { resolveAksesBidang } from '@/lib/user-bidang'
import type { ActionInboxItem, DataQualityItem } from '@/features/data-quality/types'
import {
    ambilSemuaHalaman,
    kelompokkanAksi,
    lingkupIrisanKualitas,
    petakanHrefAksi,
    saringItemKualitasData,
} from '@/features/plus/monitoring-bidang'
import { navBawahTerlihat, seksiNavTerlihat } from '@/features/plus/plus-nav'
import {
    katalogBidangPengaturan,
    penugasanBerubah,
    ringkasanPenugasan,
    userAdalahAdmin,
} from '@/features/plus/pengaturan-bidang'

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

describe('lingkupIrisanKualitas', () => {
    it('admin/API lama tanpa filter: tanpa irisan (paginasi server)', () => {
        expect(lingkupIrisanKualitas(admin, null)).toEqual({ perluIrisan: false, kode: [] })
        expect(lingkupIrisanKualitas(apiLama, null)).toEqual({ perluIrisan: false, kode: [] })
    })

    it('filter bidang aktif selalu diiris, termasuk untuk admin', () => {
        expect(lingkupIrisanKualitas(admin, 'PKP')).toEqual({ perluIrisan: true, kode: ['PKP'] })
        expect(lingkupIrisanKualitas(userDua, 'BANGTAH')).toEqual({
            perluIrisan: true,
            kode: ['BANGTAH'],
        })
    })

    it('user terbatas tanpa filter: irisan gabungan bidangnya', () => {
        expect(lingkupIrisanKualitas(userAms, 'AMS')).toEqual({ perluIrisan: true, kode: ['AMS'] })
        expect(lingkupIrisanKualitas(userDua, null)).toEqual({
            perluIrisan: true,
            kode: ['AMS', 'BANGTAH'],
        })
    })

    it('belum ditugaskan: irisan kosong (gerbang yang menampilkan)', () => {
        expect(lingkupIrisanKualitas(belum, null)).toEqual({ perluIrisan: true, kode: [] })
    })
})

function baris(id: number): DataQualityItem {
    return {
        id,
        nama_paket: `Paket ${id}`,
        kode_rekening: null,
        pagu: null,
        kecamatan: null,
        desa: null,
        pengawas: null,
        issue: 'no_photos',
        href: `/pekerjaan/${id}`,
    }
}

describe('saringItemKualitasData', () => {
    it('hanya baris dalam lingkup id yang lolos', () => {
        const rows = [baris(1), baris(2), baris(3)]
        expect(saringItemKualitasData(rows, new Set([2])).map((r) => r.id)).toEqual([2])
        expect(saringItemKualitasData(rows, new Set())).toEqual([])
    })

    it('tanpa irisan (null) baris apa adanya', () => {
        const rows = [baris(1)]
        expect(saringItemKualitasData(rows, null)).toBe(rows)
    })
})

describe('ambilSemuaHalaman', () => {
    it('mengambil sampai last_page', async () => {
        const hasil = await ambilSemuaHalaman(async (page) => ({
            data: [page],
            meta: { last_page: 3, total: 3 },
        }))
        expect(hasil).toEqual({ rows: [1, 2, 3], total: 3, terpotong: false })
    })

    it('berhenti di batas halaman dan menyatakan terpotong', async () => {
        const hasil = await ambilSemuaHalaman(
            async (page) => ({ data: [page], meta: { last_page: 99, total: 99 } }),
            2,
        )
        expect(hasil).toEqual({ rows: [1, 2], total: 99, terpotong: true })
    })

    it('tanpa meta dianggap satu halaman', async () => {
        const hasil = await ambilSemuaHalaman(async () => ({ data: ['a'] }))
        expect(hasil).toEqual({ rows: ['a'], total: 1, terpotong: false })
    })
})

function aksi(partial: Partial<ActionInboxItem>): ActionInboxItem {
    return {
        id: 'x',
        source: 'Kualitas Data',
        title: 'Judul',
        detail: 'Detail',
        severity: 'low',
        count: 1,
        href: '/data-quality',
        ...partial,
    }
}

describe('kelompokkanAksi', () => {
    it('mengelompokkan per sumber, urut severity lalu total count', () => {
        const kelompok = kelompokkanAksi([
            aksi({ id: '1', source: 'Tiket', severity: 'medium', count: 5 }),
            aksi({ id: '2', source: 'Kualitas Data', severity: 'high', count: 2 }),
            aksi({ id: '3', source: 'Kualitas Data', severity: 'low', count: 10 }),
            aksi({ id: '4', source: 'Kontrak', severity: 'medium', count: 9 }),
        ])
        expect(kelompok.map((k) => k.source)).toEqual(['Kualitas Data', 'Kontrak', 'Tiket'])
        expect(kelompok[0].totalCount).toBe(12)
        expect(kelompok[0].items.map((i) => i.id)).toEqual(['2', '3'])
        expect(kelompok[0].severityTertinggi).toBe('high')
    })

    it('sumber kosong menjadi Lainnya', () => {
        expect(kelompokkanAksi([aksi({ source: '  ' })])[0].source).toBe('Lainnya')
    })
})

describe('petakanHrefAksi', () => {
    it('data-quality klasik → kualitas-data plus dengan issue + bidang', () => {
        expect(petakanHrefAksi('/data-quality?issue=no_photos', 'AMS')).toBe(
            '/plus/kualitas-data?issue=no_photos&bidang=AMS',
        )
        expect(petakanHrefAksi('/data-quality', null)).toBe('/plus/kualitas-data')
        expect(petakanHrefAksi('/data-quality?issue=ngawur', null)).toBe('/plus/kualitas-data')
    })

    it('detail pekerjaan/kontrak klasik → detail plus', () => {
        expect(petakanHrefAksi('/pekerjaan/42', 'AMS')).toBe('/plus/pekerjaan/42')
        expect(petakanHrefAksi('/kontrak/7/', null)).toBe('/plus/kontrak/7')
        expect(petakanHrefAksi('/action-inbox', 'PKP')).toBe('/plus/butuh-tindakan?bidang=PKP')
    })

    it('tiket klasik → tiket plus dengan detail + bidang', () => {
        expect(petakanHrefAksi('/tiket?ticketId=3', 'AMS')).toBe('/plus/tiket?tiket=3&bidang=AMS')
        expect(petakanHrefAksi('/tiket/3', null)).toBe('/plus/tiket?tiket=3')
        expect(petakanHrefAksi('/tiket', 'PKP')).toBe('/plus/tiket?bidang=PKP')
        expect(petakanHrefAksi('/tiket?ticketId=ngawur', null)).toBe('/plus/tiket')
    })

    it('href lain dan URL eksternal tidak disentuh', () => {
        expect(petakanHrefAksi('/spam-unit', 'AMS')).toBe('/spam-unit')
        expect(petakanHrefAksi('https://contoh.id/pekerjaan/1', 'AMS')).toBe(
            'https://contoh.id/pekerjaan/1',
        )
        expect(petakanHrefAksi('', 'AMS')).toBe('')
    })
})

describe('navigasi seksi plus', () => {
    it('seksi Admin hanya untuk admin; Lapangan untuk semua', () => {
        expect(seksiNavTerlihat(false).map((s) => s.key)).toEqual([
            'utama',
            'monitoring',
            'lapangan',
            'keuangan-pengadaan',
        ])
        expect(seksiNavTerlihat(true).map((s) => s.key)).toEqual([
            'utama',
            'monitoring',
            'lapangan',
            'keuangan-pengadaan',
            'admin',
        ])
    })

    it('Sync SPSE dan Buku Kontrak hanya untuk admin', () => {
        const kunciNonAdmin = seksiNavTerlihat(false).flatMap((s) => s.items.map((i) => i.key))
        expect(kunciNonAdmin).not.toContain('spse')
        expect(kunciNonAdmin).not.toContain('buku-kontrak')
        expect(kunciNonAdmin).toEqual(
            expect.arrayContaining([
                'tiket',
                'usulan-kegiatan',
                'jurnal-kegiatan',
                'checklist',
                'penilaian-penyedia',
            ]),
        )
        const kunciAdmin = seksiNavTerlihat(true).flatMap((s) => s.items.map((i) => i.key))
        expect(kunciAdmin).toEqual(expect.arrayContaining(['spse', 'buku-kontrak']))
    })

    it('bottom-nav maks 4 item inti (+ tautan keluar = 5)', () => {
        const bawah = navBawahTerlihat(true)
        expect(bawah.length).toBeLessThanOrEqual(4)
        expect(bawah.map((i) => i.key)).toEqual([
            'ringkasan',
            'pekerjaan',
            'kontrak',
            'butuh-tindakan',
        ])
    })
})

describe('pengaturan bidang', () => {
    it('katalog dari sesi admin + penugasan user, urut resmi, tanpa duplikat', () => {
        const katalog = katalogBidangPengaturan(
            [
                { id: 3, kode: 'BANGTAH', nama: 'Bangunan Gedung dan Pertanahan' },
                { id: 1, kode: 'AMS', nama: 'Air Minum dan Sanitasi' },
            ],
            [[{ id: 2, kode: 'PKP', nama: 'Perumahan dan Kawasan Permukiman' }], undefined],
        )
        expect(katalog.map((b) => b.kode)).toEqual(['AMS', 'PKP', 'BANGTAH'])
        expect(katalogBidangPengaturan(undefined, [])).toEqual([])
    })

    it('penugasanBerubah: absen (null) hanya berubah bila memilih', () => {
        expect(penugasanBerubah(null, [])).toBe(false)
        expect(penugasanBerubah(null, [1])).toBe(true)
        expect(penugasanBerubah([1, 3], [3, 1])).toBe(false)
        expect(penugasanBerubah([1], [])).toBe(true)
        expect(penugasanBerubah([], [])).toBe(false)
    })

    it('ringkasanPenugasan menghitung admin/belum/absen', () => {
        const ringkasan = ringkasanPenugasan([
            { roles: [{ name: 'admin' }], bidangs: [] },
            { roles: ['user'], bidangs: [] },
            { roles: ['user'] },
            { roles: ['user'], bidangs: [{ id: 1, kode: 'AMS', nama: 'AMS' }] },
        ])
        expect(ringkasan).toEqual({ total: 4, admin: 1, belumDitugaskan: 1, tidakDiketahui: 1 })
        expect(userAdalahAdmin([{ name: 'admin' }])).toBe(true)
        expect(userAdalahAdmin(['pengawas'])).toBe(false)
    })
})
