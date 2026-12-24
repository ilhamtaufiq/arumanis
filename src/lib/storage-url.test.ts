import { describe, expect, it } from 'vitest'
import { normalizeStorageUrl } from './storage-url'

describe('normalizeStorageUrl', () => {
    it('mengubah URL storage apiamis menjadi same-origin /storage', () => {
        expect(
            normalizeStorageUrl(
                'https://apiamis.cianjur.space/storage/17807/suket-desa.pdf',
            ),
        ).toBe('/storage/17807/suket-desa.pdf')
    })

    it('mempertahankan query string signed URL', () => {
        expect(
            normalizeStorageUrl(
                'https://apiamis.cianjur.space/storage/1/foto.jpg?exp=123&sig=abc',
            ),
        ).toBe('/storage/1/foto.jpg?exp=123&sig=abc')
    })

    it('membiarkan URL non-storage dan relatif apa adanya', () => {
        expect(normalizeStorageUrl('https://example.com/dokumen.pdf')).toBe(
            'https://example.com/dokumen.pdf',
        )
        expect(normalizeStorageUrl('/storage/1/foto.jpg')).toBe(
            '/storage/1/foto.jpg',
        )
        expect(normalizeStorageUrl(null)).toBe('')
        expect(normalizeStorageUrl(undefined)).toBe('')
    })
})
