import { describe, expect, it } from 'vitest'

import {
    assignmentUntukPaket,
    diLuarBidangPaket,
    tandaiKandidatPengawas,
} from '@/features/plus/assign-pengawas'
import type { UserPekerjaanAssignment } from '@/features/user-pekerjaan/api/user-pekerjaan'

const assignment = (
    id: number,
    userId: number,
    pekerjaanId: number,
    createdAt: string,
): UserPekerjaanAssignment => ({
    id,
    user_id: userId,
    pekerjaan_id: pekerjaanId,
    user_name: `User ${userId}`,
    user_email: `user${userId}@example.test`,
    pekerjaan_nama: 'Paket',
    pekerjaan_pagu: 100,
    created_at: createdAt,
})

describe('assignmentUntukPaket', () => {
    it('menyaring paket ini saja, terbaru dulu', () => {
        const hasil = assignmentUntukPaket(
            [
                assignment(1, 10, 680, '2026-01-01 08:00:00'),
                assignment(2, 11, 999, '2026-03-01 08:00:00'),
                assignment(3, 12, 680, '2026-02-01 08:00:00'),
            ],
            680,
        )
        expect(hasil.map((a) => a.id)).toEqual([3, 1])
    })
})

describe('diLuarBidangPaket', () => {
    const ams = [{ id: 1, kode: 'AMS', nama: 'Air Minum dan Sanitasi' }]

    it('true bila bidang paket tidak termasuk bidangs user', () => {
        expect(diLuarBidangPaket(ams, 'PKP')).toBe(true)
        expect(diLuarBidangPaket([], 'AMS')).toBe(true)
    })

    it('false bila termasuk, tidak peka kapital', () => {
        expect(diLuarBidangPaket(ams, 'ams')).toBe(false)
    })

    it('null bila tidak diketahui: bidangs absen atau kode paket kosong', () => {
        expect(diLuarBidangPaket(undefined, 'AMS')).toBeNull()
        expect(diLuarBidangPaket(null, 'AMS')).toBeNull()
        expect(diLuarBidangPaket(ams, null)).toBeNull()
        expect(diLuarBidangPaket(ams, '-')).toBeNull()
    })
})

describe('tandaiKandidatPengawas', () => {
    it('menandai yang sudah ditugaskan, menggesernya ke bawah, dan memberi peringatan bidang', () => {
        const hasil = tandaiKandidatPengawas(
            [
                { id: 10, name: 'Sudah', email: 'sudah@example.test' },
                { id: 11, name: 'Bebas AMS', email: 'ams@example.test' },
                { id: 12, name: 'Bebas PKP', email: 'pkp@example.test' },
                { id: 13, name: 'Tanpa Data', email: 'x@example.test' },
            ],
            [assignment(1, 10, 680, '2026-01-01 08:00:00')],
            'AMS',
            new Map([
                [11, [{ id: 1, kode: 'AMS', nama: 'Air Minum dan Sanitasi' }]],
                [12, [{ id: 2, kode: 'PKP', nama: 'Perumahan dan Permukiman' }]],
            ]),
        )
        expect(hasil.map((u) => u.id)).toEqual([11, 12, 13, 10])
        expect(hasil.find((u) => u.id === 10)?.sudahDitugaskan).toBe(true)
        expect(hasil.find((u) => u.id === 11)?.diLuarBidangPaket).toBe(false)
        expect(hasil.find((u) => u.id === 12)?.diLuarBidangPaket).toBe(true)
        expect(hasil.find((u) => u.id === 13)?.diLuarBidangPaket).toBeNull()
    })
})
