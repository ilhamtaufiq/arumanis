import { describe, expect, it } from 'vitest'
import { gayaPillTag, nilaiDropdownTag, pisahPillTag } from './tags-plus'
import type { Tag } from '@/features/pekerjaan/types'

const tag = (id: number, color: string | null = null): Tag => ({
    id,
    name: `Tag ${id}`,
    slug: `tag-${id}`,
    color,
})

describe('tags-plus', () => {
    it('dropdown tag: kosong berarti semua tag, id valid jadi filter', () => {
        expect(nilaiDropdownTag('')).toBeUndefined()
        expect(nilaiDropdownTag('3')).toBe(3)
        expect(nilaiDropdownTag('0')).toBeUndefined()
        expect(nilaiDropdownTag('bukan-angka')).toBeUndefined()
    })

    it('pill dibatasi dan sisanya dihitung', () => {
        const tags = [tag(1), tag(2), tag(3), tag(4), tag(5)]
        expect(pisahPillTag(tags)).toEqual({ tampil: tags.slice(0, 3), sisa: 2 })
        expect(pisahPillTag(tags.slice(0, 2))).toEqual({ tampil: tags.slice(0, 2), sisa: 0 })
        expect(pisahPillTag([])).toEqual({ tampil: [], sisa: 0 })
    })

    it('gaya pill mengikuti warna tag, kosong bila tanpa warna', () => {
        expect(gayaPillTag(tag(1, '#3B82F6'))).toEqual({
            borderColor: '#3B82F6',
            color: '#3B82F6',
            backgroundColor: '#3B82F614',
        })
        expect(gayaPillTag(tag(2))).toEqual({})
    })
})
