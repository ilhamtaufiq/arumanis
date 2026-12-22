import { describe, expect, it } from 'vitest'

import { navBawahTerlihat, seksiNavTerlihat } from '@/features/plus/plus-nav'

describe('navigasi arumanis+ seluler', () => {
    it('bottom-nav tetap ringkas (4 inti, slot kelima menu Lainnya)', () => {
        expect(navBawahTerlihat(true)).toHaveLength(4)
        expect(navBawahTerlihat(false)).toHaveLength(4)
    })

    it('semua halaman terjangkau dari sheet Lainnya sesuai lingkup admin', () => {
        const kunciAdmin = seksiNavTerlihat(true).flatMap((s) => s.items.map((i) => i.key))
        expect(kunciAdmin).toContain('tiket')
        expect(kunciAdmin).toContain('spse')
        expect(kunciAdmin).toContain('penunjang')
        expect(kunciAdmin).toContain('pengaturan-bidang')
        expect(kunciAdmin).toContain('buku-kontrak')
        expect(new Set(kunciAdmin).size).toBe(kunciAdmin.length)
    })

    it('non-admin tidak melihat menu khusus admin di sheet', () => {
        const kunci = seksiNavTerlihat(false).flatMap((s) => s.items.map((i) => i.key))
        expect(kunci).toContain('spse')
        expect(kunci).toContain('penunjang')
        expect(kunci).not.toContain('pengaturan-bidang')
        expect(kunci).not.toContain('buku-kontrak')
        expect(kunci).toContain('tiket')
        expect(kunci).toContain('checklist')
    })
})
