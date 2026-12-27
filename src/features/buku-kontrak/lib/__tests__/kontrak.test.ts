import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }))

vi.mock('@/lib/api-client', () => ({
    default: { get: getMock },
}))

import {
    formatTanggalBukuKontrak,
    getKontrakBukuKontrak,
    judulKontrak,
    kategoriBelumAda,
    keteranganPerluGenerateUlang,
    labelBerkasSpk,
    labelGenerateBukuKontrak,
    labelJumlahBerkasSpk,
    namaFileBukuKontrak,
    namaPekerjaanAnggota,
    normalisasiDaftarKontrak,
    perluGenerateUlang,
    ringkasanAnggota,
    skorKelengkapan,
    type KontrakBukuKontrak,
} from '../kontrak'

function kontrak(sebagian: Partial<KontrakBukuKontrak> = {}): KontrakBukuKontrak {
    return {
        id: 9,
        kode_paket: '100123456',
        kode_rup: '50012345',
        spk: '027/001/SPK/2026',
        tgl_spk: '2026-03-01',
        penyedia_nama: 'CV Contoh',
        jumlah_paket: 3,
        jumlah_berkas_spk: 1,
        ada_berkas_spk: true,
        pekerjaans: [
            { id: 11, nama_paket: 'Paket A', kode_rekening: '1.03.01' },
            { id: 12, nama_paket: 'Paket B', kode_rekening: null },
            { id: 13, nama_paket: null, kode_rekening: null },
        ],
        kelengkapan: {
            skor: 7,
            total: 9,
            kategori: [
                { kunci: 'cover', label: 'Cover', jumlah: 1, ada: true },
                { kunci: 'spk', label: 'SPK', jumlah: 1, ada: true },
                { kunci: 'nego', label: 'Nego', jumlah: 1, ada: true },
                { kunci: 'spse', label: 'SPSE', jumlah: 2, ada: true },
                { kunci: 'penawaran', label: 'Penawaran', jumlah: 1, ada: true },
                { kunci: 'gambar', label: 'Gambar', jumlah: 3, ada: true },
                { kunci: 'nphd', label: 'NPHD', jumlah: 0, ada: false },
                { kunci: 'suket_desa', label: 'Suket Desa', jumlah: 1, ada: true },
                { kunci: 'uji_kualitas', label: 'Uji Kualitas', jumlah: 0, ada: false },
            ],
        },
        buku_kontrak: { ada: false, berkas_id: null, tanggal: null, ukuran_byte: null },
        ...sebagian,
    }
}

describe('getKontrakBukuKontrak', () => {
    beforeEach(() => {
        getMock.mockReset()
        getMock.mockResolvedValue({
            data: [],
            total: 0,
            page: 1,
            per_page: 20,
            total_pages: 0,
        })
    })

    it('memakai endpoint kontrak, default hanya yang sudah ada berkas SPK', async () => {
        await getKontrakBukuKontrak({ tahun: '2026' })
        expect(getMock).toHaveBeenCalledWith('/buku-kontrak/kontrak', {
            params: {
                tahun: '2026',
                search: undefined,
                hanya_spk: 1,
                hanya_belum_spk: undefined,
                hanya_kumplit: undefined,
                hanya_belum_buku: undefined,
                hanya_perlu_generate_ulang: undefined,
                page: 1,
                per_page: 20,
            },
        })
    })

    it('filter kumplit, belum buku, dan perlu generate ulang dikirim saat aktif, gabung filter lain', async () => {
        await getKontrakBukuKontrak({
            tahun: '2026',
            search: 'paket a',
            hanyaSpk: true,
            hanyaKumplit: true,
            hanyaBelumBuku: true,
            hanyaPerluGenerateUlang: true,
            page: 3,
            perPage: 50,
        })
        expect(getMock).toHaveBeenCalledWith('/buku-kontrak/kontrak', {
            params: {
                tahun: '2026',
                search: 'paket a',
                hanya_spk: 1,
                hanya_belum_spk: undefined,
                hanya_kumplit: 1,
                hanya_belum_buku: 1,
                hanya_perlu_generate_ulang: 1,
                page: 3,
                per_page: 50,
            },
        })
    })

    it('filter belum ada SPK dikirim saat aktif dengan hanya_spk mati, gabung filter lain', async () => {
        await getKontrakBukuKontrak({
            tahun: '2026',
            hanyaSpk: false,
            hanyaBelumSpk: true,
            hanyaBelumBuku: true,
        })
        expect(getMock).toHaveBeenCalledWith('/buku-kontrak/kontrak', {
            params: {
                tahun: '2026',
                search: undefined,
                hanya_spk: 0,
                hanya_belum_spk: 1,
                hanya_kumplit: undefined,
                hanya_belum_buku: 1,
                hanya_perlu_generate_ulang: undefined,
                page: 1,
                per_page: 20,
            },
        })
    })

    it('filter SPK bisa dimatikan dan pencarian diteruskan', async () => {
        await getKontrakBukuKontrak({ tahun: '2026', search: 'paket a', hanyaSpk: false, page: 2, perPage: 10 })
        expect(getMock).toHaveBeenCalledWith('/buku-kontrak/kontrak', {
            params: {
                tahun: '2026',
                search: 'paket a',
                hanya_spk: 0,
                hanya_belum_spk: undefined,
                hanya_kumplit: undefined,
                hanya_belum_buku: undefined,
                hanya_perlu_generate_ulang: undefined,
                page: 2,
                per_page: 10,
            },
        })
    })
})

describe('normalisasiDaftarKontrak', () => {
    it('paginasi tingkat atas diteruskan apa adanya', () => {
        const hasil = normalisasiDaftarKontrak(
            { data: [], total: 137, page: 2, per_page: 20, total_pages: 7 },
            { tahun: '2026', page: 2, perPage: 20 },
        )
        expect(hasil).toEqual({ data: [], total: 137, page: 2, per_page: 20, total_pages: 7 })
    })

    it('paginasi di dalam meta diterima dan total_pages dihitung bila belum ada', () => {
        const hasil = normalisasiDaftarKontrak(
            { data: [], meta: { total: 137, limit: 20 } },
            { tahun: '2026', page: 2, perPage: 20 },
        )
        expect(hasil).toEqual({ data: [], total: 137, page: 2, per_page: 20, total_pages: 7 })
    })

    it('respons tanpa keterangan paginasi memakai parameter permintaan', () => {
        const hasil = normalisasiDaftarKontrak({ data: [] }, { tahun: '2026' })
        expect(hasil).toEqual({ data: [], total: 0, page: 1, per_page: 20, total_pages: 0 })
    })
})

describe('label kontrak buku kontrak', () => {
    it('judul memakai nomor SPK, lalu kode paket, lalu id', () => {
        expect(judulKontrak(kontrak())).toBe('SPK 027/001/SPK/2026')
        expect(judulKontrak(kontrak({ spk: '  ' }))).toBe('Kode paket 100123456')
        expect(judulKontrak(kontrak({ spk: null, kode_paket: null }))).toBe('Kode paket 50012345')
        expect(judulKontrak(kontrak({ spk: null, kode_paket: null, kode_rup: null }))).toBe(
            'Kontrak #9',
        )
    })

    it('badge SPK menyebut jumlah berkas atau belum ada', () => {
        expect(labelBerkasSpk(kontrak({ jumlah_berkas_spk: 2 }))).toBe('Ada SPK · 2 berkas')
        expect(labelBerkasSpk(kontrak({ jumlah_berkas_spk: 0, ada_berkas_spk: false }))).toBe(
            'Belum ada SPK',
        )
        expect(labelJumlahBerkasSpk(0)).toBe('Belum ada SPK')
    })

    it('nama anggota tanpa nama paket tetap tampil', () => {
        const k = kontrak()
        expect(namaPekerjaanAnggota(k.pekerjaans[0])).toBe('Paket A')
        expect(namaPekerjaanAnggota(k.pekerjaans[2])).toBe('Pekerjaan #13')
    })

    it('nama file mengikuti kontrak: satu paket nama paket, banyak paket nomor SPK bersih', () => {
        expect(
            namaFileBukuKontrak(
                kontrak({
                    jumlah_paket: 1,
                    pekerjaans: [{ id: 11, nama_paket: 'Paket A', kode_rekening: null }],
                }),
            ),
        ).toBe('Buku Kontrak - Paket A.pdf')
        expect(namaFileBukuKontrak(kontrak())).toBe('Buku Kontrak - SPK 027-001-SPK-2026.pdf')
        expect(namaFileBukuKontrak(kontrak({ spk: null }))).toBe(
            'Buku Kontrak - Kode paket 100123456.pdf',
        )
    })
})

describe('kelengkapan dan status buku kontrak tabel', () => {
    it('skor dan kategori belum ada mengikuti kelengkapan server', () => {
        const k = kontrak()
        expect(skorKelengkapan(k)).toEqual({ skor: 7, total: 9 })
        expect(kategoriBelumAda(k)).toEqual(['NPHD', 'Uji Kualitas'])
    })

    it('ringkasan anggota menyebut nama awal dan sisa paketnya', () => {
        expect(ringkasanAnggota(kontrak())).toBe('Paket A; Paket B; +1 paket lainnya')
        expect(ringkasanAnggota(kontrak(), 1)).toBe('Paket A; +2 paket lainnya')
        expect(
            ringkasanAnggota(
                kontrak({
                    jumlah_paket: 1,
                    pekerjaans: [{ id: 11, nama_paket: 'Paket A', kode_rekening: null }],
                }),
            ),
        ).toBe('Paket A')
    })

    it('buku kontrak ketinggalan ditandai perlu generate ulang beserta keterangannya', () => {
        const ketinggalan = kontrak({
            buku_kontrak: {
                ada: true,
                berkas_id: 99,
                tanggal: '2026-12-25T10:00:00+00:00',
                ukuran_byte: 12345,
                perlu_generate_ulang: true,
                jumlah_berkas_lebih_baru: 2,
                kategori_lebih_baru: [
                    { kunci: 'nego', label: 'Nego', jumlah: 1 },
                    { kunci: 'gambar', label: 'Gambar', jumlah: 1 },
                ],
                berkas_lebih_baru_terbaru: {
                    kunci: 'gambar',
                    label: 'Gambar',
                    tanggal: '2026-12-27T08:00:00+00:00',
                },
            },
        })
        expect(perluGenerateUlang(ketinggalan)).toBe(true)
        expect(labelGenerateBukuKontrak(ketinggalan)).toBe('Generate ulang')
        expect(keteranganPerluGenerateUlang(ketinggalan)).toBe(
            '2 berkas lebih baru dari buku kontrak · terakhir: Gambar, 27 Des 2026',
        )
    })

    it('tanpa tanda server atau tanpa buku tidak perlu generate ulang', () => {
        // apiamis lama: field perlu generate ulang absen.
        const lama = kontrak({
            buku_kontrak: {
                ada: true,
                berkas_id: 99,
                tanggal: '2026-12-25T10:00:00+00:00',
                ukuran_byte: 12345,
            },
        })
        expect(perluGenerateUlang(lama)).toBe(false)
        expect(labelGenerateBukuKontrak(lama)).toBe('Generate')
        expect(keteranganPerluGenerateUlang(lama)).toBeNull()
        // Belum ada buku kontrak sama sekali.
        expect(perluGenerateUlang(kontrak())).toBe(false)
        expect(keteranganPerluGenerateUlang(kontrak())).toBeNull()
    })

    it('tanggal buku kontrak ditampilkan ringkas tanpa geser hari', () => {
        expect(formatTanggalBukuKontrak('2026-12-25')).toBe('25 Des 2026')
        expect(formatTanggalBukuKontrak('2026-01-01T23:30:00+07:00')).toBe('1 Jan 2026')
        expect(formatTanggalBukuKontrak(null)).toBeNull()
        expect(formatTanggalBukuKontrak('belum tercatat')).toBe('belum tercatat')
    })
})
