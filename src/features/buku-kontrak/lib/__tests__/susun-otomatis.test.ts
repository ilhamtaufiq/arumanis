import { describe, expect, it } from 'vitest'
import type { Berkas } from '@/features/berkas/types'
import { KATEGORI_BUKU_KONTRAK, labelAsalBerkas, susunOtomatis } from '../susun-otomatis'

function berkas(
    id: number,
    jenis_dokumen: string,
    original_name?: string,
    pekerjaan_id = 1,
): Berkas {
    return {
        id,
        pekerjaan_id,
        jenis_dokumen,
        berkas_url: `/storage/${id}/file.pdf`,
        original_name: original_name ?? null,
        file_name: original_name ?? null,
        created_at: '2026-12-24T00:00:00Z',
        updated_at: '2026-12-24T00:00:00Z',
    }
}

const idKategori = (hasil: ReturnType<typeof susunOtomatis>, kunci: string) =>
    hasil.kategori.find((k) => k.kunci === kunci)?.berkas.map((b) => b.id)

describe('susunOtomatis', () => {
    it('urutan kategori tetap sembilan: Cover sampai Uji Kualitas', () => {
        expect(KATEGORI_BUKU_KONTRAK.map((k) => k.label)).toEqual([
            'Cover',
            'SPK',
            'Nego',
            'SPSE',
            'Penawaran',
            'Gambar',
            'NPHD',
            'Suket Desa',
            'Uji Kualitas',
        ])
        const hasil = susunOtomatis([])
        expect(hasil.kategori.map((k) => k.label)).toEqual(KATEGORI_BUKU_KONTRAK.map((k) => k.label))
        expect(hasil.lengkap).toBe(0)
        expect(hasil.totalKategori).toBe(9)
        expect(hasil.tidakAda).toHaveLength(9)
    })

    it('menyusun lengkap 9/9 dari tipe berkas dan nama yang mengandung', () => {
        const hasil = susunOtomatis([
            berkas(9, 'Lainnya', 'Hasil Uji Kualitas Air.pdf'),
            berkas(1, 'Cover Kontrak', 'Cover Kontrak - Paket A.docx'),
            berkas(2, 'SPK', 'SPK Paket A.pdf'),
            berkas(3, 'NEGO', 'Berita Acara Negosiasi.pdf'),
            berkas(4, 'SPSE', 'SPPBJ.pdf'),
            berkas(5, 'Penawaran', 'Administrasi dan Teknis.pdf'),
            berkas(6, 'GAMBAR', 'Gambar Kerja.pdf'),
            berkas(7, 'Surat', 'NPHD Paket A.pdf'),
            berkas(8, 'Surat', 'SUKET DESA JATI KEC. BOJONGPICUNG.pdf'),
        ])
        expect(hasil.lengkap).toBe(9)
        expect(hasil.tidakAda).toEqual([])
        expect(idKategori(hasil, 'cover')).toEqual([1])
        expect(idKategori(hasil, 'spk')).toEqual([2])
        expect(idKategori(hasil, 'nego')).toEqual([3])
        expect(idKategori(hasil, 'spse')).toEqual([4])
        expect(idKategori(hasil, 'penawaran')).toEqual([5])
        expect(idKategori(hasil, 'gambar')).toEqual([6])
        expect(idKategori(hasil, 'nphd')).toEqual([7])
        expect(idKategori(hasil, 'suket-desa')).toEqual([8])
        expect(idKategori(hasil, 'uji-kualitas')).toEqual([9])
    })

    it('tipe berkas menang atas nama: jenis SPSE bernama Berita Acara Negosiasi tetap SPSE', () => {
        const hasil = susunOtomatis([
            berkas(1, 'SPSE', 'Berita Acara Negosiasi.pdf'),
            berkas(2, 'Penawaran', 'Gambar Penawaran.pdf'),
        ])
        expect(idKategori(hasil, 'spse')).toEqual([1])
        expect(idKategori(hasil, 'nego')).toEqual([])
        expect(idKategori(hasil, 'penawaran')).toEqual([2])
        expect(idKategori(hasil, 'gambar')).toEqual([])
    })

    it('SPSE dan Penawaran hanya dari tipe, bukan dari nama file', () => {
        const hasil = susunOtomatis([
            berkas(1, 'Lainnya', 'Dokumen SPSE.pdf'),
            berkas(2, 'Lainnya', 'Surat Penawaran.pdf'),
        ])
        expect(idKategori(hasil, 'spse')).toEqual([])
        expect(idKategori(hasil, 'penawaran')).toEqual([])
    })

    it('suket, nphd, dan uji kualitas ketemu dari nama yang berbeda-beda', () => {
        const hasil = susunOtomatis([
            berkas(1, 'Surat', 'Surat Keterangan Desa Sukamaju.pdf'),
            berkas(2, 'Lainnya', 'suket_desa.pdf'),
            berkas(3, 'Dokumen', 'Naskah Perjanjian Hibah Daerah 2026.pdf'),
            berkas(4, 'Lainnya', 'Laporan Uji Mutu Beton.pdf'),
            berkas(5, 'Hasil Uji Kualitas', 'lab.pdf'),
        ])
        expect(idKategori(hasil, 'suket-desa')).toEqual([1, 2])
        expect(idKategori(hasil, 'nphd')).toEqual([3])
        expect(idKategori(hasil, 'uji-kualitas')).toEqual([4, 5])
    })

    it('cover, spk, nego, gambar tanpa tipe tetap ketemu dari nama', () => {
        const hasil = susunOtomatis([
            berkas(1, 'Lainnya', 'cover buku.pdf'),
            berkas(2, 'Kontrak', 'Surat Perjanjian Kerja.pdf'),
            berkas(3, 'Berita Acara', 'BA Nego Harga.pdf'),
            berkas(4, 'Lainnya', 'Gambar Denah.pdf'),
            berkas(5, 'Hasil Negosiasi', 'hasil.pdf'),
        ])
        expect(idKategori(hasil, 'cover')).toEqual([1])
        expect(idKategori(hasil, 'spk')).toEqual([2])
        expect(idKategori(hasil, 'nego')).toEqual([3, 5])
        expect(idKategori(hasil, 'gambar')).toEqual([4])
    })

    it('berkas Buku Kontrak lama tidak ikut disusun lagi', () => {
        const hasil = susunOtomatis([
            berkas(1, 'Buku Kontrak', 'Buku Kontrak - Paket A.pdf'),
            berkas(2, 'SPK', 'SPK.pdf'),
        ])
        expect(hasil.kategori.flatMap((k) => k.berkas.map((b) => b.id))).toEqual([2])
    })

    it('banyak file satu kategori semua ikut, urut id menaik', () => {
        const hasil = susunOtomatis([
            berkas(30, 'SPSE', 'c.pdf'),
            berkas(10, 'SPSE', 'a.pdf'),
            berkas(20, 'SPSE', 'b.pdf'),
        ])
        expect(idKategori(hasil, 'spse')).toEqual([10, 20, 30])
    })

    it('kategori kosong dilaporkan tidak ada, urut kategori', () => {
        const hasil = susunOtomatis([berkas(1, 'SPK', 'SPK.pdf')])
        expect(hasil.lengkap).toBe(1)
        expect(hasil.tidakAda).toEqual([
            'Cover',
            'Nego',
            'SPSE',
            'Penawaran',
            'Gambar',
            'NPHD',
            'Suket Desa',
            'Uji Kualitas',
        ])
        expect(hasil.kategori.find((k) => k.kunci === 'spk')?.ada).toBe(true)
        expect(hasil.kategori.find((k) => k.kunci === 'cover')?.ada).toBe(false)
    })

    it('konsolidasi: berkas semua anggota satu susunan, dedupe, urut anggota lalu id', () => {
        const gambarB = berkas(50, 'Gambar', 'Gambar Paket B.pdf', 12)
        const hasil = susunOtomatis(
            [
                gambarB,
                berkas(10, 'Gambar', 'Gambar Paket A.pdf', 11),
                berkas(60, 'SPK', 'SPK Bersama.pdf', 11),
                // Mirror berkas yang sama muncul lagi dari agregat kontrak.
                { ...gambarB },
                berkas(70, 'Cover Kontrak', 'Cover Paket B.pdf', 12),
                berkas(80, 'Buku Kontrak', 'Buku Kontrak - Paket B.pdf', 12),
            ],
            [11, 12],
        )
        // Gambar masing-masing pekerjaan tampil bersama di kategori Gambar,
        // urut anggota (Paket A dulu) walau id Paket B lebih besar/kecil.
        expect(idKategori(hasil, 'gambar')).toEqual([10, 50])
        expect(idKategori(hasil, 'spk')).toEqual([60])
        expect(idKategori(hasil, 'cover')).toEqual([70])
        expect(hasil.tidakAda).not.toContain('Gambar')
        expect(hasil.kategori.flatMap((k) => k.berkas.map((b) => b.id))).not.toContain(80)
    })

    it('label asal berkas menyebut pekerjaan anggota pemiliknya', () => {
        const anggota = [
            { id: 11, nama: 'Paket A' },
            { id: 12, nama: 'Paket B' },
        ]
        expect(labelAsalBerkas(berkas(1, 'Gambar', 'g.pdf', 12), anggota)).toBe('Paket B')
        expect(
            labelAsalBerkas(
                { ...berkas(2, 'SPK', 'spk.pdf', 99), kontrak_id: 9, dari_kontrak: true },
                anggota,
            ),
        ).toBe('berkas kontrak bersama')
    })
})
