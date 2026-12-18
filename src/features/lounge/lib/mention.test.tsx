import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import {
    detectMentionQuery,
    insertMention,
    renderRichText,
    syncMentionIds,
} from '@/components/ui/comment-thread'
import { appendMentionUserIds } from '../api/lounge'

describe('detectMentionQuery', () => {
    it('mendeteksi query mention yang sedang diketik', () => {
        expect(detectMentionQuery('Halo @Bu', 8)).toEqual({
            start: 5,
            end: 8,
            query: 'Bu',
        })
        expect(detectMentionQuery('@', 1)).toEqual({
            start: 0,
            end: 1,
            query: '',
        })
    })

    it('tidak mendeteksi @ di tengah kata atau sesudah spasi selesai', () => {
        expect(detectMentionQuery('email@contoh', 12)).toBeNull()
        expect(detectMentionQuery('Halo @Budi ', 11)).toBeNull()
        expect(detectMentionQuery('tidak ada mention', 17)).toBeNull()
    })
})

describe('insertMention', () => {
    it('menyisipkan @Nama menggantikan query dan memindah kursor', () => {
        const hasil = insertMention('Halo @Bu, apa kabar?', 5, 8, 'Budi Santoso')
        expect(hasil.text).toBe('Halo @Budi Santoso , apa kabar?')
        expect(hasil.caret).toBe('Halo @Budi Santoso '.length)
    })
})

describe('syncMentionIds', () => {
    const terpilih = [
        { userId: 2, name: 'Budi Santoso' },
        { userId: 3, name: 'Ani' },
    ]

    it('mengirim id mention yang teksnya masih utuh', () => {
        expect(syncMentionIds('Halo @Budi Santoso dan @Ani', terpilih)).toEqual(
            [2, 3],
        )
    })

    it('menghapus teks mention membatalkan id-nya saat kirim', () => {
        expect(syncMentionIds('Halo @Ani saja', terpilih)).toEqual([3])
        expect(syncMentionIds('Halo @Budi', terpilih)).toEqual([])
        expect(syncMentionIds('Halo semua', terpilih)).toEqual([])
    })

    it('dedupe dan batas 10 mention', () => {
        const banyak = Array.from({ length: 12 }, (_, i) => ({
            userId: i + 1,
            name: `Orang${i + 1}`,
        }))
        const body = banyak.map((m) => `@${m.name}`).join(' ')
        expect(syncMentionIds(body, [...banyak, banyak[0]!])).toHaveLength(10)
    })
})

describe('renderRichText mention', () => {
    it('hanya mention terdaftar yang menjadi chip', () => {
        const html = renderToStaticMarkup(
            <p>
                {renderRichText('Halo @Budi Santoso dan @OrangLama', [
                    { userId: 2, name: 'Budi Santoso' },
                ])}
            </p>,
        )
        expect(html).toContain('data-mention="Budi Santoso"')
        expect(html).toContain('@OrangLama')
        expect(html).not.toContain('data-mention="OrangLama"')
    })

    it('teks @ lama tanpa data mention tetap teks biasa', () => {
        const html = renderToStaticMarkup(
            <p>{renderRichText('Halo @Budi', [])}</p>,
        )
        expect(html).not.toContain('data-mention')
        expect(html).toContain('@Budi')
    })

    it('nama terpanjang menang dan format lain tetap jalan', () => {
        const html = renderToStaticMarkup(
            <p>
                {renderRichText('**Penting** @Budi Santoso `kode`', [
                    { userId: 2, name: 'Budi' },
                    { userId: 3, name: 'Budi Santoso' },
                ])}
            </p>,
        )
        expect(html).toContain('data-mention="Budi Santoso"')
        expect(html).toContain('<strong')
        expect(html).toContain('<code')
    })
})

describe('appendMentionUserIds', () => {
    it('mengirim satu field mention_user_ids berisi JSON array', () => {
        const fd = new FormData()
        appendMentionUserIds(fd, [2, 3])
        expect(fd.get('mention_user_ids')).toBe('[2,3]')
        // Format field berulang tidak dibaca backend.
        expect(fd.get('mention_user_ids[]')).toBeNull()
    })

    it('tidak menambahkan field bila tidak ada mention', () => {
        const fd = new FormData()
        appendMentionUserIds(fd, [])
        expect(fd.get('mention_user_ids')).toBeNull()
    })
})
