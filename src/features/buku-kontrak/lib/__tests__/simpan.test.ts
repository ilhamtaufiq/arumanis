import { beforeEach, describe, expect, it, vi } from 'vitest'

const { postMock } = vi.hoisted(() => ({ postMock: vi.fn() }))

vi.mock('@/lib/api-client', () => ({
    default: { post: postMock },
}))

import { simpanBukuKontrak } from '../simpan'

describe('simpanBukuKontrak', () => {
    beforeEach(() => {
        postMock.mockReset()
        postMock.mockResolvedValue({ data: { id: 7, jenis_dokumen: 'Buku Kontrak' } })
    })

    it('mengirim ke endpoint khusus buku kontrak tanpa jenis dari klien', async () => {
        const file = new File(['%PDF-1.7'], 'Buku Kontrak - Paket.pdf', { type: 'application/pdf' })
        const hasil = await simpanBukuKontrak(42, file)

        expect(hasil.id).toBe(7)
        expect(postMock).toHaveBeenCalledTimes(1)
        const [endpoint, fd] = postMock.mock.calls[0] as [string, FormData]
        expect(endpoint).toBe('/buku-kontrak/simpan')
        expect(fd.get('kontrak_id')).toBe('42')
        expect(fd.get('pekerjaan_id')).toBeNull()
        expect(fd.get('file')).toBe(file)
        // Jenis dokumen ditetapkan server.
        expect(fd.get('jenis_dokumen')).toBeNull()
    })
})
