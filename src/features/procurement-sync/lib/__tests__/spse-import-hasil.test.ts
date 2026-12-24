import { describe, expect, it } from 'vitest'
import { PESAN_TIDAK_SHARED, ringkasHasilImportSpse } from '../spse-import-hasil'
import type { SpseDocumentImportResult } from '../../types'

function hasil(overrides: Partial<SpseDocumentImportResult> = {}): SpseDocumentImportResult {
    return {
        index: 0,
        status: 'imported',
        url: 'https://spse.example/dokumen/1',
        dilewati: false,
        alasan_dilewati: null,
        data: {
            id: 1,
            jenis_dokumen: 'SPSE',
            pekerjaan_id: 10,
            kontrak_id: 99,
            berkas_url: '/storage/berkas/1.pdf',
        },
        ...overrides,
    }
}

describe('ringkasan hasil import SPSE', () => {
    it('berkas baru terikat kontrak dihitung terimport dan shared', () => {
        const ringkasan = ringkasHasilImportSpse([hasil(), hasil({ index: 1 })], 99)
        expect(ringkasan.terimport).toBe(2)
        expect(ringkasan.dilewati).toBe(0)
        expect(ringkasan.tidakShared).toBe(0)
    })

    it('berkas dilewati dedupe dihitung terpisah dengan alasannya', () => {
        const ringkasan = ringkasHasilImportSpse(
            [
                hasil(),
                hasil({
                    index: 1,
                    dilewati: true,
                    alasan_dilewati: 'Sudah ada di kontrak yang sama',
                }),
                hasil({
                    index: 2,
                    dilewati: true,
                    alasan_dilewati: 'Sudah ada di kontrak yang sama',
                }),
            ],
            99,
        )
        expect(ringkasan.terimport).toBe(1)
        expect(ringkasan.dilewati).toBe(2)
        expect(ringkasan.alasanDilewati).toEqual(['Sudah ada di kontrak yang sama'])
    })

    it('kontrak_id null padahal staging terhubung kontrak = tidak shared', () => {
        const ringkasan = ringkasHasilImportSpse(
            [
                hasil({
                    data: {
                        id: 1,
                        jenis_dokumen: 'SPSE',
                        pekerjaan_id: 10,
                        kontrak_id: null,
                        berkas_url: '/storage/berkas/1.pdf',
                    },
                }),
            ],
            99,
        )
        expect(ringkasan.terimport).toBe(1)
        expect(ringkasan.tidakShared).toBe(1)
        expect(PESAN_TIDAK_SHARED).toContain('tidak tampil di pekerjaan konsolidasi lain')
        expect(PESAN_TIDAK_SHARED).toContain('kode_paket')
    })

    it('berkas existing hasil dedupe yang tidak terikat kontrak juga diperingatkan', () => {
        const ringkasan = ringkasHasilImportSpse(
            [
                hasil({
                    dilewati: true,
                    alasan_dilewati: 'Sudah ada di pekerjaan ini',
                    data: {
                        id: 7,
                        jenis_dokumen: 'Penawaran',
                        pekerjaan_id: 10,
                        kontrak_id: null,
                        berkas_url: '/storage/berkas/7.pdf',
                    },
                }),
            ],
            99,
        )
        expect(ringkasan.dilewati).toBe(1)
        expect(ringkasan.tidakShared).toBe(1)
    })

    it('tanpa matched_kontrak_id tidak ada peringatan tidak shared', () => {
        const ringkasan = ringkasHasilImportSpse(
            [
                hasil({
                    data: {
                        id: 1,
                        jenis_dokumen: 'SPSE',
                        pekerjaan_id: 10,
                        kontrak_id: null,
                        berkas_url: '/storage/berkas/1.pdf',
                    },
                }),
            ],
            null,
        )
        expect(ringkasan.tidakShared).toBe(0)
    })

    it('field kontrak_id absen (backend lama) tidak disimpulkan tidak shared', () => {
        const ringkasan = ringkasHasilImportSpse(
            [
                hasil({
                    data: undefined,
                    berkas: {
                        id: 1,
                        jenis_dokumen: 'SPSE',
                        pekerjaan_id: 10,
                        berkas_url: '/storage/berkas/1.pdf',
                    },
                }),
            ],
            99,
        )
        expect(ringkasan.terimport).toBe(1)
        expect(ringkasan.tidakShared).toBe(0)
    })

    it('gagal dihitung terpisah dan alasan pertama disimpan', () => {
        const ringkasan = ringkasHasilImportSpse(
            [
                hasil(),
                hasil({ index: 1, status: 'failed', data: undefined, reason: 'SPSE 404' }),
                hasil({ index: 2, status: 'failed', data: undefined, reason: 'timeout' }),
            ],
            99,
        )
        expect(ringkasan.terimport).toBe(1)
        expect(ringkasan.gagal).toBe(2)
        expect(ringkasan.alasanGagalPertama).toBe('SPSE 404')
    })

    it('results kosong menghasilkan ringkasan nol', () => {
        expect(ringkasHasilImportSpse(undefined, 99)).toEqual({
            terimport: 0,
            dilewati: 0,
            gagal: 0,
            tidakShared: 0,
            alasanDilewati: [],
            alasanGagalPertama: null,
        })
    })
})
