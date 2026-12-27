import { describe, expect, it } from 'vitest'
import type { NavGroup } from '../layout/type'
import {
    saringMenuAltA,
    saringMenuDenganQuery,
    saringPaketPekerjaan,
    type HasilPencarian,
} from '../command-menu-filter'

function hasil(type: string, id: number): HasilPencarian {
    return { id, type, title: `${type} ${id}`, url: `/contoh/${id}` }
}

describe('saringPaketPekerjaan', () => {
    it('hanya menyisakan type Pekerjaan dari hasil /search', () => {
        const semua = [
            hasil('Pekerjaan', 1),
            hasil('Kontrak', 2),
            hasil('Penyedia', 3),
            hasil('Kegiatan', 4),
            hasil('Desa', 5),
            hasil('Dokumentasi', 6),
            hasil('Penerima Manfaat', 7),
            hasil('Output', 8),
            hasil('Progress', 9),
            hasil('Pekerjaan', 10),
        ]
        expect(saringPaketPekerjaan(semua).map((item) => item.id)).toEqual([1, 10])
    })

    it('mengembalikan array kosong untuk hasil kosong', () => {
        expect(saringPaketPekerjaan([])).toEqual([])
        expect(saringPaketPekerjaan(undefined)).toEqual([])
        expect(saringPaketPekerjaan(null)).toEqual([])
    })
})

const navGroups: NavGroup[] = [
    {
        title: 'Dashboard',
        items: [
            { title: 'Dashboard', url: '/dashboard' },
            { title: 'Progres Pekerjaan', url: '/dashboard/progres' },
            { title: 'Peta Progress', url: '/peta-progress' },
        ],
    },
    {
        title: 'Master Data',
        items: [
            { title: 'Pekerjaan', url: '/pekerjaan' },
            { title: 'Desa', url: '/desa' },
            { title: 'Kontrak', url: '/kontrak' },
            { title: 'Output', url: '/output' },
            { title: 'Penerima', url: '/penerima' },
            {
                title: 'Penomoran',
                url: '/penomoran',
                keywords: ['penomoran surat', 'ledger nomor'],
            },
        ],
    },
    {
        title: 'Dokumentasi',
        items: [
            { title: 'Foto', url: '/foto' },
            { title: 'Peta Perpipaan', url: '/peta-perpipaan' },
        ],
    },
]

describe('saringMenuAltA', () => {
    it('menyembunyikan dokumentasi, desa, output, penerima, progress, dan kontrak', () => {
        const tersaring = saringMenuAltA(navGroups)
        const judul = tersaring.flatMap((group) => [
            group.title,
            ...group.items.map((item) => item.title),
        ])
        expect(judul).toEqual(['Dashboard', 'Dashboard', 'Master Data', 'Pekerjaan', 'Penomoran'])
    })

    it('tidak mengubah daftar menu asal (sidebar tetap utuh)', () => {
        saringMenuAltA(navGroups)
        expect(navGroups[1].items).toHaveLength(6)
        expect(navGroups).toHaveLength(3)
    })
})

describe('saringMenuDenganQuery', () => {
    it('mencocokkan judul menu tanpa peduli huruf besar-kecil', () => {
        const tersaring = saringMenuDenganQuery(saringMenuAltA(navGroups), 'pekerjaan')
        expect(tersaring).toHaveLength(1)
        expect(tersaring[0].items.map((item) => item.title)).toEqual(['Pekerjaan'])
    })

    it('mencocokkan keywords menu', () => {
        const tersaring = saringMenuDenganQuery(saringMenuAltA(navGroups), 'ledger')
        expect(tersaring[0].items.map((item) => item.title)).toEqual(['Penomoran'])
    })

    it('query kosong mengembalikan semua menu', () => {
        const menu = saringMenuAltA(navGroups)
        expect(saringMenuDenganQuery(menu, '  ')).toEqual(menu)
    })
})
