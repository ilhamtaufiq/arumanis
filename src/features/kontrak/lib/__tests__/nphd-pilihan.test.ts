import { describe, expect, it } from 'vitest'
import { pilihanNphd } from '../nphd-pilihan'

describe('pilihanNphd', () => {
    it('satu pekerjaan: satu tombol Buat NPHD langsung', () => {
        expect(pilihanNphd([{ id: 7, nama_paket: 'Paket A' }], true)).toEqual([
            { pekerjaanId: 7, namaPaket: 'Paket A', label: 'Buat NPHD' },
        ])
    })

    it('konsolidasi: pilihan per pekerjaan berlabel nama paket, bukan diam-diam yang pertama', () => {
        const pilihan = pilihanNphd(
            [
                { id: 7, nama_paket: 'Paket A' },
                { id: 8, nama_paket: 'Paket B' },
                { id: 9, nama_paket: 'Paket C' },
            ],
            true,
        )
        expect(pilihan.map((p) => p.pekerjaanId)).toEqual([7, 8, 9])
        expect(pilihan.map((p) => p.label)).toEqual([
            'Buat NPHD — Paket A',
            'Buat NPHD — Paket B',
            'Buat NPHD — Paket C',
        ])
    })

    it('bukan admin: tidak ada pilihan', () => {
        expect(pilihanNphd([{ id: 7, nama_paket: 'Paket A' }], false)).toEqual([])
    })

    it('tanpa pekerjaan: tidak ada pilihan', () => {
        expect(pilihanNphd([], true)).toEqual([])
        expect(pilihanNphd(null, true)).toEqual([])
        expect(pilihanNphd(undefined, true)).toEqual([])
    })

    it('nama paket kosong memakai label pekerjaan', () => {
        expect(
            pilihanNphd(
                [
                    { id: 7, nama_paket: '  ' },
                    { id: 8, nama_paket: null },
                ],
                true,
            ).map((p) => p.label),
        ).toEqual(['Buat NPHD — Pekerjaan #7', 'Buat NPHD — Pekerjaan #8'])
    })
})
