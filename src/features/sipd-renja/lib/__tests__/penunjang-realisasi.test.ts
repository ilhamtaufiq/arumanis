import { describe, expect, it } from 'bun:test'
import {
    agregasiEntriRealisasi,
    agregasiRingkasanRealisasi,
    buatDaftarPenunjang,
    kunciRealisasi,
    persenRealisasi,
    ringkasDaftarPenunjang,
    ringkasPenunjangSubKegiatan,
    saringUrutPenunjang,
    statusRealisasi,
} from '../penunjang-realisasi'
import { saringItemSudahDiMaster } from '../kegiatan-sync'
import type { Kegiatan } from '@/features/kegiatan/types'
import type {
    SipdPenunjangRealisasi,
    SipdRenjaItem,
    SipdRincianRow,
} from '@/features/sipd-renja/types'

function entri(partial: Partial<SipdPenunjangRealisasi>): SipdPenunjangRealisasi {
    return {
        id: 1,
        id_sub_bl: 10,
        id_rinci_sub_bl: 1,
        tanggal: '2026-12-01',
        nominal: 100,
        keterangan: 'uji',
        nomor_bukti: null,
        snapshot_kode_akun: null,
        snapshot_nama_akun: null,
        snapshot_uraian: null,
        snapshot_pagu: null,
        created_by: null,
        created_by_nama: null,
        created_at: null,
        updated_at: null,
        ...partial,
    }
}

const itemA = {
    id_sub_bl: 10,
    kode_sub_giat: '1.03.05.2.01.0001',
    nama_sub_giat: 'Pengelolaan SPAM',
} as SipdRenjaItem
const itemB = {
    id_sub_bl: 20,
    kode_sub_giat: '1.03.05.2.01.0002',
    nama_sub_giat: 'Pengelolaan Sanitasi',
} as SipdRenjaItem

const rowsA: SipdRincianRow[] = [
    { id_rinci_sub_bl: 1, subs_bl_teks: 'Makan rapat', kode_akun: '5.1.02.01.01.0052', nama_akun: 'Belanja Makanan dan Minuman Rapat', total_harga: 1000 },
    { id_rinci_sub_bl: 2, subs_bl_teks: 'Jaringan pipa', kode_akun: '5.2.04.04.01.0001', nama_akun: 'Belanja Modal Jaringan Air Minum', total_harga: 5000 },
    { id_rinci_sub_bl: 3, subs_bl_teks: 'ATK', kode_akun: '5.1.02.01.01.0024', nama_akun: 'Belanja Alat Tulis Kantor', total_harga: 500 },
]
const rowsB: SipdRincianRow[] = [
    { id_rinci_sub_bl: 7, subs_bl_teks: 'Perjalanan dinas', kode_akun: '5.1.02.04.01.0003', nama_akun: 'Belanja Perjalanan Dinas Dalam Kota', total_harga: 2000 },
]

describe('agregasi realisasi', () => {
    it('menjumlah entri per baris dan tanggal terakhir', () => {
        const peta = agregasiEntriRealisasi([
            entri({ id: 1, nominal: 100, tanggal: '2026-12-01' }),
            entri({ id: 2, nominal: 250, tanggal: '2026-12-10' }),
            entri({ id: 3, id_rinci_sub_bl: 3, nominal: 50, tanggal: '2026-11-01' }),
        ])
        expect(peta.get(kunciRealisasi(10, 1))).toEqual({
            total: 350,
            jumlahEntri: 2,
            tanggalTerakhir: '2026-12-10',
        })
        expect(peta.get(kunciRealisasi(10, 3))?.total).toBe(50)
    })

    it('agregat dari endpoint ringkasan', () => {
        const peta = agregasiRingkasanRealisasi([
            { id_sub_bl: 10, id_rinci_sub_bl: 1, total_nominal: 350, jumlah_entri: 2, tanggal_terakhir: '2026-12-10' },
        ])
        expect(peta.get('10:1')?.total).toBe(350)
    })
})

describe('status dan persen realisasi', () => {
    it('belum, sebagian, tuntas termasuk melewati pagu', () => {
        expect(statusRealisasi(1000, 0)).toBe('belum')
        expect(statusRealisasi(1000, 400)).toBe('sebagian')
        expect(statusRealisasi(1000, 1000)).toBe('tuntas')
        expect(statusRealisasi(1000, 1200)).toBe('tuntas')
        expect(statusRealisasi(0, 100)).toBe('tuntas')
        expect(statusRealisasi(0, 0)).toBe('belum')
    })

    it('persen null bila pagu nol', () => {
        expect(persenRealisasi(1000, 250)).toBe(25)
        expect(persenRealisasi(0, 250)).toBeNull()
    })
})

describe('ringkasPenunjangSubKegiatan', () => {
    it('hanya baris penunjang aktif; entri yatim tidak dihitung', () => {
        const agregat = agregasiEntriRealisasi([
            entri({ id: 1, id_rinci_sub_bl: 1, nominal: 400 }),
            entri({ id: 2, id_rinci_sub_bl: 2, nominal: 9999 }),
            entri({ id: 3, id_rinci_sub_bl: 99, nominal: 777 }),
        ])
        const ringkasan = ringkasPenunjangSubKegiatan(10, rowsA, agregat)
        expect(ringkasan).toMatchObject({ pagu: 1500, realisasi: 400, sisa: 1100, jumlahItem: 2 })
        expect(ringkasan.persen).toBeCloseTo((400 / 1500) * 100)
    })
})

describe('daftar penunjang lintas sub kegiatan', () => {
    const agregat = agregasiRingkasanRealisasi([
        { id_sub_bl: 10, id_rinci_sub_bl: 1, total_nominal: 1000, jumlah_entri: 2, tanggal_terakhir: '2026-12-10' },
        { id_sub_bl: 10, id_rinci_sub_bl: 3, total_nominal: 100, jumlah_entri: 1, tanggal_terakhir: '2026-12-02' },
        // Yatim: rincian tidak ada lagi, tidak boleh jadi item.
        { id_sub_bl: 99, id_rinci_sub_bl: 1, total_nominal: 555, jumlah_entri: 1, tanggal_terakhir: '2026-12-01' },
    ])
    const daftar = buatDaftarPenunjang(
        [
            { item: itemA, rows: rowsA },
            { item: itemB, rows: rowsB },
        ],
        agregat,
    )

    it('hanya baris penunjang, dengan status dan sisa', () => {
        expect(daftar).toHaveLength(3)
        const makan = daftar.find((d) => d.idRinciSubBl === 1)
        expect(makan).toMatchObject({ status: 'tuntas', realisasi: 1000, sisa: 0, persen: 100 })
        const atk = daftar.find((d) => d.idRinciSubBl === 3)
        expect(atk).toMatchObject({ status: 'sebagian', sisa: 400 })
        const perjalanan = daftar.find((d) => d.idRinciSubBl === 7)
        expect(perjalanan).toMatchObject({ status: 'belum', realisasi: 0 })
    })

    it('barang diserahkan pihak ketiga tidak masuk daftar penunjang', () => {
        const denganFisik = buatDaftarPenunjang(
            [
                {
                    item: itemA,
                    rows: [
                        ...rowsA,
                        {
                            id_rinci_sub_bl: 4,
                            subs_bl_teks: 'Pipa diserahkan ke KPSPAM',
                            kode_akun: '5.1.02.01.001.00040',
                            nama_akun: 'Belanja Barang untuk Dijual/Diserahkan kepada Pihak Ketiga/Pihak Lain',
                            total_harga: 8000,
                        },
                    ],
                },
            ],
            agregat,
        )
        expect(denganFisik.map((d) => d.idRinciSubBl)).toEqual([1, 3])
    })

    it('hanya sub kegiatan di master yang tampil, ringkasan mengikuti saringan', () => {
        // Alur menu Penunjang: saring item ke yang sudah masuk master
        // Program Kegiatan dulu, baru rincian/daftar/ringkasan disusun.
        // itemB belum masuk master, jadi item dan realisasinya tidak tampil
        // dan tidak ikut ringkasan (datanya sendiri tidak dihapus).
        const master = [{ id: 1, sipd_id_sub_bl: 10 }] as Kegiatan[]
        const itemMaster = saringItemSudahDiMaster([itemA, itemB], master)
        expect(itemMaster.map((i) => i.id_sub_bl)).toEqual([10])

        const agregatDenganB = agregasiRingkasanRealisasi([
            { id_sub_bl: 10, id_rinci_sub_bl: 1, total_nominal: 1000, jumlah_entri: 2, tanggal_terakhir: '2026-12-10' },
            { id_sub_bl: 10, id_rinci_sub_bl: 3, total_nominal: 100, jumlah_entri: 1, tanggal_terakhir: '2026-12-02' },
            { id_sub_bl: 20, id_rinci_sub_bl: 7, total_nominal: 2000, jumlah_entri: 1, tanggal_terakhir: '2026-12-05' },
        ])
        const rowsPerItem = new Map([
            [10, rowsA],
            [20, rowsB],
        ])
        const daftarMaster = buatDaftarPenunjang(
            itemMaster.map((item) => ({
                item,
                rows: rowsPerItem.get(item.id_sub_bl) ?? [],
            })),
            agregatDenganB,
        )
        expect(daftarMaster.map((d) => d.idSubBl)).toEqual([10, 10])
        expect(ringkasDaftarPenunjang(daftarMaster)).toMatchObject({
            pagu: 1500,
            realisasi: 1100,
            sisa: 400,
            jumlahItem: 2,
        })
    })

    it('ringkasan daftar', () => {
        const ringkasan = ringkasDaftarPenunjang(daftar)
        expect(ringkasan).toMatchObject({ pagu: 3500, realisasi: 1100, sisa: 2400, jumlahItem: 3 })
    })

    it('filter cari, sub kegiatan, status', () => {
        expect(saringUrutPenunjang(daftar, { cari: 'makan' })).toHaveLength(1)
        expect(saringUrutPenunjang(daftar, { cari: 'sanitasi' })).toHaveLength(1)
        expect(saringUrutPenunjang(daftar, { idSubBl: 10 })).toHaveLength(2)
        expect(saringUrutPenunjang(daftar, { status: 'belum' })).toHaveLength(1)
        expect(saringUrutPenunjang(daftar, { status: 'tuntas' })).toHaveLength(1)
    })

    it('urut pagu, sisa, persen', () => {
        expect(saringUrutPenunjang(daftar, { urut: 'pagu-desc' }).map((d) => d.idRinciSubBl)).toEqual([7, 1, 3])
        expect(saringUrutPenunjang(daftar, { urut: 'sisa-desc' }).map((d) => d.idRinciSubBl)).toEqual([7, 3, 1])
        expect(saringUrutPenunjang(daftar, { urut: 'persen-asc' }).map((d) => d.idRinciSubBl)).toEqual([7, 3, 1])
        expect(saringUrutPenunjang(daftar, { urut: 'persen-desc' }).map((d) => d.idRinciSubBl)).toEqual([1, 3, 7])
    })
})
