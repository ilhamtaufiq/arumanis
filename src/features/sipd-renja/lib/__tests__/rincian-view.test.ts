import { describe, expect, it } from 'bun:test'
import {
    formatKodeRekening,
    kategoriRincian,
    ringkasKategori,
    terapkanFilterUrut,
    type BarisKategori,
} from '../rincian-view'
import type { SipdRincianRow } from '@/features/sipd-renja/types'

const FISIK = 'Belanja Barang untuk Dijual/Diserahkan kepada Masyarakat'
const FISIK_PIHAK_KETIGA = 'Belanja Barang untuk Dijual/Diserahkan kepada Pihak Ketiga/Pihak Lain'
const rows: SipdRincianRow[] = [
    { id_rinci_sub_bl: 1, subs_bl_teks: 'Pipa', kode_akun: '5.1.02.04.001.00002', nama_akun: FISIK, total_harga: 500 },
    { id_rinci_sub_bl: 2, subs_bl_teks: 'Honor', kode_akun: '5.1.02.01.001.00001', nama_akun: 'Belanja Barang Operasional', total_harga: 900 },
    { id_rinci_sub_bl: 3, subs_bl_teks: 'Sewa', kode_akun: '5.1.02.04.001.00001', nama_akun: FISIK, total_harga: 700 },
    {
        id_rinci_sub_bl: 4,
        subs_bl_teks: 'Pengawasan SPAM',
        kode_akun: '5.1.02.02.08.0020',
        nama_akun: 'Belanja Jasa Konsultansi Pengawasan Rekayasa',
        total_harga: 300,
    },
]
const lokasi = new Map([
    [1, { desa: 'Sukarama', kecamatan: 'Bojongpicung' }],
    [3, { desa: 'Joglo', kecamatan: 'Bojongpicung' }],
])

describe('kategoriRincian', () => {
    const kasus: [string, BarisKategori, string][] = [
        // Konsultan
        ['konsultansi konstruksi perencanaan', { kode_akun: '5.1.02.02.08.0007', nama_akun: 'Belanja Jasa Konsultansi Perencanaan Rekayasa' }, 'Kegiatan Konsultan'],
        ['konsultansi konstruksi pengawasan', { kode_akun: '5.1.02.02.08.0020' }, 'Kegiatan Konsultan'],
        ['konsultansi non konstruksi kajian', { kode_akun: '5.1.02.02.09.0012', nama_akun: 'Belanja Jasa Konsultansi Berorientasi Layanan' }, 'Kegiatan Konsultan'],
        ['nama akun jasa konsultansi tanpa kode', { nama_akun: 'Belanja Jasa Konsultansi Spesialis' }, 'Kegiatan Konsultan'],
        // Fisik
        ['modal gedung dan bangunan', { kode_akun: '5.2.03.01.0001', nama_akun: 'Belanja Modal Bangunan Gedung' }, 'Kegiatan Fisik'],
        ['modal jaringan air minum', { kode_akun: '5.2.04.04.01.0005', nama_akun: 'Belanja Modal Jaringan Air Minum Lainnya' }, 'Kegiatan Fisik'],
        ['modal jalan', { kode_akun: '5.2.04.01.0001' }, 'Kegiatan Fisik'],
        ['pemeliharaan gedung', { kode_akun: '5.1.02.03.03.0001' }, 'Kegiatan Fisik'],
        ['pemeliharaan jaringan', { kode_akun: '5.1.02.03.04.0001' }, 'Kegiatan Fisik'],
        ['barang diserahkan masyarakat (perilaku lama)', { kode_akun: '5.1.02.01.01.0039', nama_akun: FISIK }, 'Kegiatan Fisik'],
        ['barang diserahkan masyarakat format 00039', { kode_akun: '5.1.02.01.001.00039', nama_akun: FISIK }, 'Kegiatan Fisik'],
        ['barang diserahkan pihak ketiga format 0040', { kode_akun: '5.1.02.01.01.0040', nama_akun: FISIK_PIHAK_KETIGA }, 'Kegiatan Fisik'],
        ['barang diserahkan pihak ketiga format 00040', { kode_akun: '5.1.02.01.001.00040', nama_akun: FISIK_PIHAK_KETIGA }, 'Kegiatan Fisik'],
        ['barang diserahkan pihak ketiga dari kode saja', { kode_akun: '5.1.02.01.001.00040' }, 'Kegiatan Fisik'],
        ['barang diserahkan pihak ketiga dari nama saja', { nama_akun: '  belanja barang untuk dijual / diserahkan kepada pihak ketiga / pihak lain ' }, 'Kegiatan Fisik'],
        ['modal peralatan pompa SPAM', { kode_akun: '5.2.02.01.0001', subs_bl_teks: 'Pengadaan pompa submersible SPAM' }, 'Kegiatan Fisik'],
        ['modal peralatan panel', { kode_akun: '5.2.02.01.0002', ket_bl_teks: 'Panel kontrol reservoir' }, 'Kegiatan Fisik'],
        ['modal peralatan genset', { kode_akun: '5.2.02.01.0003', subs_bl_teks: 'Genset cadangan instalasi' }, 'Kegiatan Fisik'],
        ['modal peralatan tandon', { kode_akun: '5.2.02.01.0004', subs_bl_teks: 'Tandon air 5000 liter' }, 'Kegiatan Fisik'],
        ['modal peralatan bronkaptering', { kode_akun: '5.2.02.01.0005', subs_bl_teks: 'Peralatan bronkaptering' }, 'Kegiatan Fisik'],
        ['modal peralatan sarana di standar harga', { kode_akun: '5.2.02.01.0006', subs_bl_teks: 'Pengadaan peralatan SPAM', nama_standar_harga: 'Pompa Submersible 3 HP' }, 'Kegiatan Fisik'],
        ['modal peralatan sarana di spek', { kode_akun: '5.2.02.01.0007', subs_bl_teks: 'Pengadaan peralatan', spek: 'Generator set 20 kVA' }, 'Kegiatan Fisik'],
        ['modal sumur pemboran dari nama akun', { kode_akun: '5.2.02.13.001.00002', nama_akun: 'Belanja Modal Sumur Pemboran', subs_bl_teks: 'Pembangunan Sumur Bor RSUD Pagelaran' }, 'Kegiatan Fisik'],
        ['modal pompa dari nama akun tanpa uraian sarana', { kode_akun: '5.2.02.01.0008', nama_akun: 'Belanja Modal Pompa', subs_bl_teks: 'Pengadaan peralatan SPAM' }, 'Kegiatan Fisik'],
        ['modal bak penampung dari nama akun', { kode_akun: '5.2.02.01.0010', nama_akun: 'Belanja Modal Bak Penampung Air' }, 'Kegiatan Fisik'],
        ['kode kosong nama modal jaringan', { kode_akun: '', nama_akun: 'Belanja Modal Jaringan Air Minum' }, 'Kegiatan Fisik'],
        ['kode null nama modal gedung', { kode_akun: null, nama_akun: 'Belanja Modal Gedung dan Bangunan' }, 'Kegiatan Fisik'],
        ['kode dengan spasi', { kode_akun: ' 5.2.03.01 ', nama_akun: 'Belanja Modal' }, 'Kegiatan Fisik'],
        // Penunjang
        ['modal tanah', { kode_akun: '5.2.01.01.0001', nama_akun: 'Belanja Modal Tanah' }, 'Penunjang'],
        ['modal komputer kantor', { kode_akun: '5.2.02.10.0001', nama_akun: 'Belanja Modal Komputer', subs_bl_teks: 'Komputer untuk kantor bidang' }, 'Penunjang'],
        ['modal kendaraan', { kode_akun: '5.2.02.01.0009', subs_bl_teks: 'Kendaraan operasional' }, 'Penunjang'],
        ['ATK', { kode_akun: '5.1.02.01.01.0024', nama_akun: 'Belanja Alat/Bahan untuk Kegiatan Kantor-Alat Tulis Kantor' }, 'Penunjang'],
        ['makan minum rapat', { kode_akun: '5.1.02.01.01.0052', nama_akun: 'Belanja Makanan dan Minuman Rapat' }, 'Penunjang'],
        ['jasa kantor honor', { kode_akun: '5.1.02.02.01.0004', nama_akun: 'Honorarium Tim Pelaksana Kegiatan' }, 'Penunjang'],
        ['sewa peralatan', { kode_akun: '5.1.02.02.04.0001', nama_akun: 'Belanja Sewa Peralatan dan Mesin' }, 'Penunjang'],
        ['perjalanan dinas', { kode_akun: '5.1.02.04.01.0003', nama_akun: 'Belanja Perjalanan Dinas Dalam Kota' }, 'Penunjang'],
        ['ekor 00040 di luar belanja barang', { kode_akun: '5.1.02.04.001.00040', nama_akun: 'Belanja Perjalanan Dinas Biasa' }, 'Penunjang'],
        ['pemeliharaan peralatan kantor', { kode_akun: '5.1.02.03.02.0001', nama_akun: 'Belanja Pemeliharaan Peralatan dan Mesin' }, 'Penunjang'],
        ['hibah', { kode_akun: '5.1.05.01.0001', nama_akun: 'Belanja Hibah' }, 'Penunjang'],
        ['segmen mirip bukan prefix: 5.2.030', { kode_akun: '5.2.030.01', nama_akun: 'Belanja Modal Lainnya' }, 'Penunjang'],
        ['segmen mirip bukan prefix: konsultansi 5.1.02.02.080', { kode_akun: '5.1.02.02.080', nama_akun: 'Belanja Jasa Lainnya' }, 'Penunjang'],
        ['kode dan nama kosong', { kode_akun: null, nama_akun: null }, 'Penunjang'],
        ['baris kosong', {}, 'Penunjang'],
    ]

    for (const [nama, row, hasil] of kasus) {
        it(nama, () => {
            expect(kategoriRincian(row)).toBe(hasil as ReturnType<typeof kategoriRincian>)
        })
    }
})

describe('ringkasKategori', () => {
    it('breakdown nominal, jumlah baris, persentase seluruh rincian', () => {
        const ringkasan = ringkasKategori(rows)
        expect(ringkasan.map((r) => r.kategori)).toEqual([
            'Kegiatan Fisik',
            'Kegiatan Konsultan',
            'Penunjang',
        ])
        expect(ringkasan[0]).toMatchObject({ total: 1200, jumlahBaris: 2 })
        expect(ringkasan[1]).toMatchObject({ total: 300, jumlahBaris: 1 })
        expect(ringkasan[2]).toMatchObject({ total: 900, jumlahBaris: 1 })
        expect(ringkasan[0].persen).toBeCloseTo(50)
        expect(ringkasan[1].persen).toBeCloseTo(12.5)
    })

    it('total kosong persentase nol', () => {
        expect(ringkasKategori([]).every((r) => r.persen === 0 && r.total === 0)).toBe(true)
    })
})

describe('formatKodeRekening', () => {
    it('menggabungkan kode rincian dan kode akun dengan titik, tanpa label', () => {
        expect(formatKodeRekening('1.03.03.2.01.0028', '5.1.02.04.001.00001')).toBe('1.03.03.2.01.0028.5.1.02.04.001.00001')
    })

    it('bagian kosong dilewati', () => {
        expect(formatKodeRekening(null, '5.1.02.04.001.00001')).toBe('5.1.02.04.001.00001')
        expect(formatKodeRekening('1.03.03.2.01.0028', '')).toBe('1.03.03.2.01.0028')
        expect(formatKodeRekening('', '')).toBe('')
    })
})

describe('terapkanFilterUrut', () => {
    it('filter kategori fisik, konsultan, dan penunjang', () => {
        expect(terapkanFilterUrut(rows, lokasi, { kategori: 'fisik', urut: 'urutan' }).map((r) => r.id_rinci_sub_bl)).toEqual([1, 3])
        expect(terapkanFilterUrut(rows, lokasi, { kategori: 'konsultan', urut: 'urutan' }).map((r) => r.id_rinci_sub_bl)).toEqual([4])
        expect(terapkanFilterUrut(rows, lokasi, { kategori: 'penunjang', urut: 'urutan' }).map((r) => r.id_rinci_sub_bl)).toEqual([2])
        expect(terapkanFilterUrut(rows, lokasi, { kategori: 'semua', urut: 'urutan' }).length).toBe(4)
    })

    it('urut berdasarkan rekening, total, uraian', () => {
        const ids = (u: Parameters<typeof terapkanFilterUrut>[2]['urut']) =>
            terapkanFilterUrut(rows.slice(0, 3), lokasi, { kategori: 'semua', urut: u }).map((r) => r.id_rinci_sub_bl)
        expect(ids('rekening')).toEqual([2, 3, 1])
        expect(ids('total-desc')).toEqual([2, 3, 1])
        expect(ids('total-asc')).toEqual([1, 3, 2])
        expect(ids('uraian')).toEqual([2, 1, 3])
    })

    it('urut desa: baris tanpa desa di akhir', () => {
        const ids = terapkanFilterUrut(rows.slice(0, 3), lokasi, { kategori: 'semua', urut: 'desa' }).map((r) => r.id_rinci_sub_bl)
        expect(ids).toEqual([3, 1, 2])
    })
})
