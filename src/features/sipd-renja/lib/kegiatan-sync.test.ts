import { describe, expect, it } from 'vitest'
import type { Kegiatan } from '@/features/kegiatan/types'
import type { SipdRenjaItem } from '@/features/sipd-renja/types'
import {
    buildApplyPayload,
    buildKegiatanSyncRows,
    countSyncSummary,
    matchKegiatanForSipd,
    normalizeSyncText,
    saringItemSudahDiMaster,
} from './kegiatan-sync'

const sipdBase: SipdRenjaItem = {
    id_sub_bl: 317003,
    kode_sub_giat: '1.03.03.2.01.0022',
    nama_sub_giat: 'Pembangunan SPAM Bukan Jaringan Perpipaan',
    pagu: 2_998_568_950,
    rincian: 2_998_568_950,
    pagu_murni: 2_498_568_950,
    synced_at: '2026-07-01T00:00:00Z',
    rincian_count: 10,
    tahun: 2026,
    id_daerah: 13,
    id_unit: 254,
    nama_program: 'PROGRAM PENGELOLAAN DAN PENGEMBANGAN SISTEM PENYEDIAAN AIR MINUM',
    nama_giat: 'Pengelolaan dan Pengembangan SPAM di Daerah Kabupaten/Kota',
    nama_bidang_urusan: 'URUSAN PEMERINTAHAN BIDANG PEKERJAAN UMUM',
}

function kegiatan(partial: Partial<Kegiatan> & Pick<Kegiatan, 'id'>): Kegiatan {
    return {
        nama_program: '',
        sub_bidang: null,
        nama_kegiatan: '',
        nama_sub_kegiatan: '',
        tahun_anggaran: '2026',
        sumber_dana: 'APBD',
        pagu: 0,
        kode_rekening: [],
        created_at: '',
        updated_at: '',
        ...partial,
    }
}

describe('kegiatan-sync', () => {
    it('normalizes text for matching', () => {
        expect(normalizeSyncText('  SPAM  Jaringan  ')).toBe('spam jaringan')
    })

    it('matches by sipd_id_sub_bl first', () => {
        const list = [
            kegiatan({
                id: 1,
                sipd_id_sub_bl: 317003,
                nama_sub_kegiatan: 'Lain',
            }),
        ]
        const m = matchKegiatanForSipd(sipdBase, list)
        expect(m.reason).toBe('sipd_id')
        expect(m.kegiatan?.id).toBe(1)
    })

    it('matches by kode_sub_giat', () => {
        const list = [
            kegiatan({
                id: 2,
                kode_sub_giat: '1.03.03.2.01.0022',
                nama_sub_kegiatan: 'X',
            }),
        ]
        const m = matchKegiatanForSipd(sipdBase, list)
        expect(m.reason).toBe('kode_sub_giat')
    })

    it('builds create row when no match', () => {
        const rows = buildKegiatanSyncRows([sipdBase], [])
        expect(rows).toHaveLength(1)
        expect(rows[0].action).toBe('create')
        expect(rows[0].fields.every((f) => f.changed)).toBe(true)
        expect(rows[0].selected).toBe(true)
    })

    it('builds update row only for changed fields', () => {
        const existing = kegiatan({
            id: 9,
            sipd_id_sub_bl: 317003,
            nama_program: sipdBase.nama_program!,
            nama_kegiatan: sipdBase.nama_giat!,
            nama_sub_kegiatan: sipdBase.nama_sub_giat!,
            pagu: 1_000, // different
        })
        const rows = buildKegiatanSyncRows([sipdBase], [existing])
        expect(rows[0].action).toBe('update')
        const pagu = rows[0].fields.find((f) => f.key === 'pagu')
        expect(pagu?.changed).toBe(true)
        expect(pagu?.apply).toBe(true)
        const program = rows[0].fields.find((f) => f.key === 'nama_program')
        expect(program?.changed).toBe(false)
        expect(program?.apply).toBe(false)
    })

    it('buildApplyPayload only includes applied fields on update', () => {
        const existing = kegiatan({
            id: 9,
            sipd_id_sub_bl: 317003,
            nama_program: 'OLD PROGRAM',
            nama_kegiatan: sipdBase.nama_giat!,
            nama_sub_kegiatan: sipdBase.nama_sub_giat!,
            pagu: 1_000,
        })
        const rows = buildKegiatanSyncRows([sipdBase], [existing])
        // User only applies pagu
        rows[0].fields = rows[0].fields.map((f) => ({
            ...f,
            apply: f.key === 'pagu',
        }))
        const payload = buildApplyPayload(rows[0])
        expect(payload.pagu).toBe(sipdBase.pagu)
        expect(payload.nama_program).toBeUndefined()
        expect(payload.sipd_id_sub_bl).toBe(317003)
    })

    it('create payload includes all SIPD names and default sumber dana', () => {
        const rows = buildKegiatanSyncRows([sipdBase], [])
        const payload = buildApplyPayload(rows[0])
        expect(payload.nama_program).toContain('PENYEDIAAN AIR MINUM')
        expect(payload.nama_sub_kegiatan).toContain('SPAM')
        expect(payload.sumber_dana).toBe('APBD')
        expect(payload.kode_sub_giat).toBe('1.03.03.2.01.0022')
    })

    it('baris diabaikan tidak terpilih walau belum ada kegiatan', () => {
        const rows = buildKegiatanSyncRows([sipdBase], [], {
            abaikan: [{ id: 7, id_sub_bl: 317003, tahun_anggaran: '2026' }],
        })
        expect(rows[0].action).toBe('diabaikan')
        expect(rows[0].abaikanId).toBe(7)
        expect(rows[0].selected).toBe(false)
        expect(rows[0].fields.every((f) => !f.apply)).toBe(true)
        expect(countSyncSummary(rows).diabaikan).toBe(1)
        expect(countSyncSummary(rows).create).toBe(0)
    })

    it('baris diabaikan yang kegiatannya sudah terhapus tidak jadi create', () => {
        // Sesudah unsync kegiatan hilang dari master; tanpa daftar abaikan
        // baris ini akan ditawarkan lagi sebagai buat baru tercentang.
        const tanpaAbaikan = buildKegiatanSyncRows([sipdBase], [])
        expect(tanpaAbaikan[0].action).toBe('create')
        expect(tanpaAbaikan[0].selected).toBe(true)

        const rows = buildKegiatanSyncRows([sipdBase], [], {
            abaikan: [{ id: 8, id_sub_bl: 317003, tahun_anggaran: '2026' }],
        })
        expect(rows[0].action).toBe('diabaikan')
        expect(rows[0].kegiatanId).toBeNull()
        expect(rows[0].selected).toBe(false)
    })

    it('abaikan tahun lain tidak menyembunyikan baris tahun ini', () => {
        const rows = buildKegiatanSyncRows([sipdBase], [], {
            abaikan: [{ id: 9, id_sub_bl: 317003, tahun_anggaran: '2025' }],
        })
        expect(rows[0].action).toBe('create')
        expect(rows[0].abaikanId).toBeNull()
    })

    it('saringItemSudahDiMaster hanya meloloskan yang sudah masuk master', () => {
        const belumMasuk: SipdRenjaItem = {
            ...sipdBase,
            id_sub_bl: 317004,
            kode_sub_giat: '1.03.03.2.01.0023',
            nama_sub_giat: 'Sub Kegiatan Belum Di-sync',
        }
        const masukLewatKode: SipdRenjaItem = {
            ...sipdBase,
            id_sub_bl: 317005,
            kode_sub_giat: '1.03.03.2.01.0024',
            nama_sub_giat: 'Sub Kegiatan Manual Di Master',
        }
        const master = [
            kegiatan({ id: 1, sipd_id_sub_bl: 317003 }),
            kegiatan({ id: 2, kode_sub_giat: '1.03.03.2.01.0024' }),
        ]
        const hasil = saringItemSudahDiMaster(
            [sipdBase, belumMasuk, masukLewatKode],
            master,
        )
        expect(hasil.map((i) => i.id_sub_bl)).toEqual([317003, 317005])
    })

    it('saringItemSudahDiMaster kosong bila master kosong', () => {
        expect(saringItemSudahDiMaster([sipdBase], [])).toEqual([])
    })

    it('does not mark empty SIPD program as overwrite of existing master', () => {
        const incomplete: SipdRenjaItem = {
            ...sipdBase,
            nama_program: null,
            nama_giat: null,
            pagu: 2_498_568_950,
        }
        const existing = kegiatan({
            id: 30,
            sipd_id_sub_bl: 317003,
            nama_program: 'PROGRAM PENGELOLAAN DAN PENGEMBANGAN SISTEM PENYEDIAAN AIR MINUM',
            nama_kegiatan: 'Pengelolaan dan Pengembangan SPAM',
            nama_sub_kegiatan: sipdBase.nama_sub_giat!,
            pagu: 20_000_000_000,
        })
        const rows = buildKegiatanSyncRows([incomplete], [existing])
        const program = rows[0].fields.find((f) => f.key === 'nama_program')
        const kegiatanF = rows[0].fields.find((f) => f.key === 'nama_kegiatan')
        const pagu = rows[0].fields.find((f) => f.key === 'pagu')
        expect(program?.changed).toBe(false)
        expect(kegiatanF?.changed).toBe(false)
        expect(pagu?.changed).toBe(true)
        const payload = buildApplyPayload({
            ...rows[0],
            fields: rows[0].fields.map((f) => ({ ...f, apply: f.changed })),
        })
        expect(payload.nama_program).toBeUndefined()
        expect(payload.pagu).toBe(2_498_568_950)
    })
})
