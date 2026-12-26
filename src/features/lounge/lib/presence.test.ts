import { describe, expect, it } from 'vitest'
import type { PresenceUser } from '../api/lounge'
import {
    formatTerakhirTerlihat,
    kelompokkanPresence,
    labelRolePresence,
} from './presence'

const user = (id: number, online: boolean): PresenceUser => ({
    id,
    name: `User ${id}`,
    avatar: null,
    role: null,
    last_seen_at: '2026-12-26T15:00:00+00:00',
    is_online: online,
    is_me: false,
})

describe('kelompokkanPresence', () => {
    it('memisahkan online dan terakhir terlihat, urutan server dipertahankan', () => {
        const { online, terakhir } = kelompokkanPresence([
            user(1, true),
            user(2, true),
            user(3, false),
            user(4, false),
        ])
        expect(online.map((u) => u.id)).toEqual([1, 2])
        expect(terakhir.map((u) => u.id)).toEqual([3, 4])
    })

    it('daftar kosong menghasilkan dua kelompok kosong', () => {
        expect(kelompokkanPresence([])).toEqual({ online: [], terakhir: [] })
    })
})

describe('labelRolePresence', () => {
    it('role kosong menjadi Pengguna', () => {
        expect(labelRolePresence(null)).toBe('Pengguna')
        expect(labelRolePresence(undefined)).toBe('Pengguna')
        expect(labelRolePresence('  ')).toBe('Pengguna')
    })

    it('garis bawah menjadi spasi dan huruf pertama kapital', () => {
        expect(labelRolePresence('admin')).toBe('Admin')
        expect(labelRolePresence('konsultan_pengawas')).toBe(
            'Konsultan pengawas',
        )
    })
})

describe('formatTerakhirTerlihat', () => {
    // Waktu lokal tetap agar hasil tidak bergantung zona waktu mesin uji.
    const sekarang = new Date(2026, 11, 26, 22, 0, 0)
    const pada = (d: Date) => d.toISOString()

    it('baru saja, menit, dan jam', () => {
        expect(
            formatTerakhirTerlihat(
                pada(new Date(2026, 11, 26, 21, 59, 30)),
                sekarang,
            ),
        ).toBe('baru saja')
        expect(
            formatTerakhirTerlihat(
                pada(new Date(2026, 11, 26, 21, 55, 0)),
                sekarang,
            ),
        ).toBe('5 menit lalu')
        expect(
            formatTerakhirTerlihat(
                pada(new Date(2026, 11, 26, 20, 0, 0)),
                sekarang,
            ),
        ).toBe('2 jam lalu')
    })

    it('kemarin memakai jam, termasuk selisih belasan jam', () => {
        expect(
            formatTerakhirTerlihat(
                pada(new Date(2026, 11, 25, 21, 30, 0)),
                sekarang,
            ),
        ).toBe('kemarin 21.30')
        expect(
            formatTerakhirTerlihat(
                pada(new Date(2026, 11, 25, 9, 15, 0)),
                sekarang,
            ),
        ).toBe('kemarin 09.15')
    })

    it('selisih singkat melewati tengah malam tetap jam lalu', () => {
        const diniHari = new Date(2026, 11, 27, 0, 30, 0)
        expect(
            formatTerakhirTerlihat(
                pada(new Date(2026, 11, 26, 23, 30, 0)),
                diniHari,
            ),
        ).toBe('1 jam lalu')
    })

    it('lebih lama dari kemarin memakai tanggal dan jam', () => {
        expect(
            formatTerakhirTerlihat(
                pada(new Date(2026, 11, 20, 8, 5, 0)),
                sekarang,
            ),
        ).toBe('20 Des 08.05')
        expect(
            formatTerakhirTerlihat(
                pada(new Date(2025, 11, 20, 8, 5, 0)),
                sekarang,
            ),
        ).toBe('20 Des 2025 08.05')
    })

    it('kosong untuk masukan tidak valid', () => {
        expect(formatTerakhirTerlihat(null, sekarang)).toBe('')
        expect(formatTerakhirTerlihat('bukan-tanggal', sekarang)).toBe('')
    })
})
