import type { SpseDocumentImportResult } from '../types'

/**
 * Ringkasan hasil import dokumen SPSE per berkas dari apiamis.
 *
 * Backend dedupe import ulang: berkas yang sudah ada dikembalikan dengan
 * `dilewati: true` + `alasan_dilewati`, dan `data`/`berkas` berisi berkas
 * existing (termasuk `kontrak_id`). Bila baris staging terhubung kontrak
 * (`matched_kontrak_id` terisi) tetapi berkas hasil import `kontrak_id`-nya
 * null, berkas itu tidak shared ke pekerjaan konsolidasi lain — biasanya
 * karena `kode_paket` di data kontrak belum terisi atau berbeda.
 */

export interface RingkasanHasilImportSpse {
    /** Berkas baru yang benar-benar tersimpan. */
    terimport: number
    /** Berkas dilewati backend karena sudah ada (dedupe). */
    dilewati: number
    /** Berkas gagal diimport. */
    gagal: number
    /** Berkas hasil import yang tidak terikat kontrak padahal staging terhubung kontrak. */
    tidakShared: number
    /** Alasan dilewati unik dari backend. */
    alasanDilewati: string[]
    /** Alasan gagal pertama dari backend, bila ada. */
    alasanGagalPertama: string | null
}

export const PESAN_TIDAK_SHARED =
    'Berkas tersimpan hanya di pekerjaan ini dan tidak tampil di pekerjaan ' +
    'konsolidasi lain. Kemungkinan kode_paket pada data kontrak belum terisi ' +
    'atau berbeda, sehingga berkas tidak terikat ke kontrak.'

function berkasHasil(result: SpseDocumentImportResult) {
    return result.data ?? result.berkas ?? null
}

export function ringkasHasilImportSpse(
    results: SpseDocumentImportResult[] | undefined,
    matchedKontrakId: number | null | undefined,
): RingkasanHasilImportSpse {
    const ringkasan: RingkasanHasilImportSpse = {
        terimport: 0,
        dilewati: 0,
        gagal: 0,
        tidakShared: 0,
        alasanDilewati: [],
        alasanGagalPertama: null,
    }
    for (const result of results ?? []) {
        if (result.dilewati) {
            ringkasan.dilewati += 1
            const alasan = result.alasan_dilewati?.trim()
            if (alasan && !ringkasan.alasanDilewati.includes(alasan)) {
                ringkasan.alasanDilewati.push(alasan)
            }
        } else if (result.status === 'failed') {
            ringkasan.gagal += 1
            if (!ringkasan.alasanGagalPertama && result.reason) {
                ringkasan.alasanGagalPertama = result.reason
            }
            continue
        } else {
            ringkasan.terimport += 1
        }
        const berkas = berkasHasil(result)
        // Hanya null eksplisit yang berarti tidak terikat kontrak; field
        // absen (backend lama) tidak bisa disimpulkan apa-apa.
        if (matchedKontrakId && berkas && berkas.kontrak_id === null) {
            ringkasan.tidakShared += 1
        }
    }
    return ringkasan
}
