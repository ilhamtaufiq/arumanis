import { useQuery } from '@tanstack/react-query'
import { getTags } from '@/features/pekerjaan/api/tags'
import type { Tag } from '@/features/pekerjaan/types'

/**
 * Tags pekerjaan di arumanis+ memakai model yang sama dengan klasik:
 * daftar tag global dari GET /tags (tanpa dimensi bidang), tag melekat
 * pada paket lewat PUT /pekerjaan/:id { tag_ids }, dan daftar paket
 * difilter server lewat parameter tag_id.
 */

/** Nilai dropdown filter tag: kosong berarti semua tag (tanpa filter). */
export function nilaiDropdownTag(nilai: string): number | undefined {
    const id = Number(nilai)
    return Number.isInteger(id) && id > 0 ? id : undefined
}

/** Pisahkan pill yang tampil dan sisanya untuk penanda "+n". */
export function pisahPillTag(tags: Tag[], maks = 3): { tampil: Tag[]; sisa: number } {
    const bersih = tags ?? []
    return { tampil: bersih.slice(0, maks), sisa: Math.max(bersih.length - maks, 0) }
}

/** Warna pill mengikuti warna tag klasik; tanpa warna memakai brand plus. */
export function gayaPillTag(tag: Tag): { borderColor?: string; color?: string; backgroundColor?: string } {
    if (!tag.color) return {}
    return {
        borderColor: tag.color,
        color: tag.color,
        backgroundColor: `${tag.color}14`,
    }
}

/** Daftar tag global (query key sama dengan klasik agar cache berbagi). */
export function useDaftarTagPlus(enabled = true) {
    return useQuery({
        queryKey: ['tags'],
        queryFn: () => getTags(),
        staleTime: 60_000,
        enabled,
    })
}
