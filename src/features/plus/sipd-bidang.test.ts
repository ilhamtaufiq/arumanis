import { describe, expect, it } from 'vitest'

import type { SipdRenjaItem } from '@/features/sipd-renja/types'
import { resolveAksesBidang } from '@/lib/user-bidang'
import {
    bidangDariKodeSipd,
    bolehLihatBarisSipd,
    hitungItemPerBidang,
    saringItemSipd,
} from '@/features/plus/sipd-bidang'

const admin = resolveAksesBidang({ roles: ['admin'], bidangs: [] })
const userAms = resolveAksesBidang({
    roles: ['user'],
    bidangs: [{ id: 1, kode: 'AMS', nama: 'Air Minum dan Sanitasi' }],
})
const belum = resolveAksesBidang({ roles: ['user'], bidangs: [] })

function item(kode: string, namaBidangUrusan?: string): SipdRenjaItem {
    return {
        id_sub_bl: 1,
        kode_sub_giat: kode,
        nama_sub_giat: 'Sub',
        pagu: 0,
        rincian: 0,
        pagu_murni: 0,
        synced_at: '',
        rincian_count: 0,
        tahun: 2026,
        id_daerah: 0,
        id_unit: 0,
        nama_bidang_urusan: namaBidangUrusan ?? null,
    }
}

describe('bidangDariKodeSipd', () => {
    it('1.04 → PKP dan 2.10 → BANGTAH', () => {
        expect(bidangDariKodeSipd({ kode_sub_giat: '1.04.02.2.01.0001' })).toBe('PKP')
        expect(bidangDariKodeSipd({ kode_sub_giat: '2.10.11.2.01.0001' })).toBe('BANGTAH')
    })

    it('1.03 hanya AMS bila sub bidang jelas air minum/sanitasi', () => {
        expect(
            bidangDariKodeSipd({ kode_sub_giat: '1.03.03.2.01.0022', sub_bidang: 'Air Minum' }),
        ).toBe('AMS')
        expect(
            bidangDariKodeSipd({ kode_sub_giat: '1.03.03.2.01.0022', sub_bidang: 'sanitasi' }),
        ).toBe('AMS')
        expect(bidangDariKodeSipd({ kode_sub_giat: '1.03.10.2.01.0001' })).toBeNull()
        expect(
            bidangDariKodeSipd({
                kode_sub_giat: '1.03.10.2.01.0001',
                nama_bidang_urusan: 'Pekerjaan Umum dan Penataan Ruang',
            }),
        ).toBeNull()
    })

    it('kode kosong/tidak dikenal belum terpetakan, tidak ditebak', () => {
        expect(bidangDariKodeSipd({ kode_sub_giat: null })).toBeNull()
        expect(bidangDariKodeSipd({ kode_sub_giat: '3.27.01.2.01.0001' })).toBeNull()
    })
})

describe('lingkup bidang baris SIPD', () => {
    it('admin melihat semua termasuk belum terpetakan', () => {
        expect(bolehLihatBarisSipd(admin, 'PKP')).toBe(true)
        expect(bolehLihatBarisSipd(admin, null)).toBe(true)
    })

    it('user terbatas hanya bidangnya; belum terpetakan hanya admin', () => {
        expect(bolehLihatBarisSipd(userAms, 'AMS')).toBe(true)
        expect(bolehLihatBarisSipd(userAms, 'PKP')).toBe(false)
        expect(bolehLihatBarisSipd(userAms, null)).toBe(false)
        expect(bolehLihatBarisSipd(belum, 'AMS')).toBe(false)
    })

    it('saringItemSipd menghormati lingkup + filter aktif', () => {
        const items = [
            item('1.03.03.2.01.0022', 'Air Minum'),
            item('1.04.02.2.01.0001'),
            item('1.03.10.2.01.0001'),
        ]
        expect(saringItemSipd(items, userAms)).toHaveLength(1)
        expect(saringItemSipd(items, admin)).toHaveLength(3)
        expect(saringItemSipd(items, admin, 'PKP')).toHaveLength(1)
        expect(saringItemSipd(items, belum)).toHaveLength(0)
    })

    it('hitungItemPerBidang hanya menghitung lingkup user', () => {
        const items = [item('1.03.03.2.01.0022', 'Sanitasi'), item('1.04.02.2.01.0001')]
        expect(hitungItemPerBidang(items, userAms)).toEqual({ AMS: 1, PKP: 0, BANGTAH: 0 })
        expect(hitungItemPerBidang(items, admin)).toEqual({ AMS: 1, PKP: 1, BANGTAH: 0 })
    })
})
