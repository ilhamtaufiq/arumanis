import { describe, expect, it } from 'vitest'

import type { OutputSummaryResponse } from '../api/output'
import {
    jumlahOutputPerPekerjaan,
    paketPemilikKomponen,
    paketSudahAdaOutput,
    rekapTerurut,
} from './ringkasan-output'

const baris = (id: number, pekerjaan_id: number, nama_paket: string) => ({
    id,
    pekerjaan_id,
    nama_paket,
    volume: 1,
    penerima_is_optional: false,
    sub_bidang: 'Sanitasi',
})

const SUMMARY: OutputSummaryResponse = {
    total_output: 5,
    wajib_count: 4,
    opsional_count: 1,
    total_volume: 0,
    rekap: [
        {
            komponen: 'Pipa',
            satuan: 'Meter',
            total_volume: 300,
            jumlah_pekerjaan: 1,
            pekerjaan: [baris(1, 10, 'Paket B')],
        },
        {
            komponen: 'Sambungan Rumah',
            satuan: 'SR',
            total_volume: 40,
            jumlah_pekerjaan: 2,
            pekerjaan: [baris(2, 10, 'Paket B'), baris(3, 11, 'Paket A'), baris(4, 11, 'Paket A')],
        },
        {
            komponen: 'MCK Komunal',
            satuan: 'Unit',
            total_volume: 2,
            jumlah_pekerjaan: 1,
            pekerjaan: [],
            items: [baris(5, 12, 'Paket C')],
        },
    ],
}

describe('ringkasan output', () => {
    it('rekap terurut dari jumlah baris terbanyak, bukan volume beda satuan', () => {
        const rekap = rekapTerurut(SUMMARY)
        expect(rekap.map((r) => r.komponen)).toEqual(['Sambungan Rumah', 'Pipa', 'MCK Komunal'])
        expect(rekap[0].jumlahBaris).toBe(3)
    })

    it('baris dibaca dari alias items bila pekerjaan kosong', () => {
        const rekap = rekapTerurut(SUMMARY)
        expect(rekap.find((r) => r.komponen === 'MCK Komunal')?.jumlahBaris).toBe(1)
    })

    it('jumlah output per pekerjaan dihitung lintas komponen', () => {
        const perPekerjaan = jumlahOutputPerPekerjaan(SUMMARY)
        expect(perPekerjaan.get(10)).toBe(2)
        expect(perPekerjaan.get(11)).toBe(2)
        expect(perPekerjaan.get(12)).toBe(1)
        expect(perPekerjaan.get(99)).toBeUndefined()
    })

    it('paket pemilik komponen unik dan terurut nama', () => {
        const sambungan = rekapTerurut(SUMMARY)[0]
        expect(paketPemilikKomponen(sambungan).map((p) => p.id)).toEqual([11, 10])
    })

    it('paket sudah ada output unik lintas komponen', () => {
        expect(paketSudahAdaOutput(SUMMARY).map((p) => p.nama_paket)).toEqual([
            'Paket A',
            'Paket B',
            'Paket C',
        ])
        expect(paketSudahAdaOutput(null)).toEqual([])
        expect(rekapTerurut(undefined)).toEqual([])
    })
})
