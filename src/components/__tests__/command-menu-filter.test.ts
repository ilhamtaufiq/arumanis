import { describe, expect, it } from 'vitest'
import { filterSidebarNavGroups } from '@/lib/sidebar-nav'
import type { NavGroup } from '../layout/type'
import { sidebarData } from '../layout/data/sidebar-data'
import {
    cariMenuAltA,
    entriDariGrup,
    kunciPaketPekerjaan,
    menuJudulPersis,
    menuTampilDulu,
    nilaiPilihanAwalAltA,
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
            { title: 'Dashboard', url: '/dashboard', menuKey: 'dashboard' },
            { title: 'Progres Pekerjaan', url: '/dashboard/progres', menuKey: 'pekerjaan' },
            { title: 'Buat Laporan', url: '/buat-laporan', menuKey: 'pekerjaan' },
            { title: 'Ekstrak Dokumen', url: '/ocr', menuKey: 'ekstrak-dokumen' },
            {
                title: 'Penomoran',
                url: '/penomoran',
                menuKey: 'dashboard',
                keywords: ['penomoran surat', 'ledger nomor'],
            },
        ],
    },
    {
        title: 'Master Data',
        items: [
            { title: 'Pekerjaan', url: '/pekerjaan', menuKey: 'pekerjaan' },
            { title: 'Desa', url: '/desa', menuKey: 'desa' },
            { title: 'Kontrak', url: '/kontrak', menuKey: 'kontrak' },
            {
                title: 'Addendum Kontrak',
                url: '/kontrak-addendums',
                menuKey: 'kontrak-addendum',
                keywords: ['addendum', 'perubahan kontrak'],
            },
            { title: 'Buku Kontrak', url: '/buku-kontrak', menuKey: 'pekerjaan' },
            { title: 'Output', url: '/output', menuKey: 'output' },
            { title: 'Penerima', url: '/penerima', menuKey: 'penerima' },
            { title: 'NPHD', url: '/nphd', menuKey: 'pekerjaan' },
        ],
    },
    {
        title: 'Dokumentasi',
        items: [
            { title: 'Foto', url: '/foto', menuKey: 'foto' },
            { title: 'Peta Progress', url: '/map', menuKey: 'map' },
            { title: 'Peta Perpipaan', url: '/peripaan', menuKey: 'peripaan' },
            { title: 'Drive Saya', url: '/berkas', menuKey: 'berkas' },
        ],
    },
]

function judulHasil(query: string, groups: NavGroup[] = navGroups): string[] {
    return cariMenuAltA(groups, query).map((entri) => entri.judul)
}

describe('cariMenuAltA', () => {
    it('menemukan menu yang dulu disembunyikan dari Alt+A', () => {
        for (const judul of [
            'Drive Saya',
            'Kontrak',
            'Foto',
            'Peta Perpipaan',
            'Peta Progress',
            'Desa',
            'Output',
            'Penerima',
            'Progres Pekerjaan',
        ]) {
            expect(judulHasil(judul.toLowerCase())).toContain(judul)
        }
    })

    it('query kosong mengembalikan semua menu urut sidebar', () => {
        expect(judulHasil('  ')).toEqual([
            'Dashboard',
            'Progres Pekerjaan',
            'Buat Laporan',
            'Ekstrak Dokumen',
            'Penomoran',
            'Pekerjaan',
            'Desa',
            'Kontrak',
            'Addendum Kontrak',
            'Buku Kontrak',
            'Output',
            'Penerima',
            'NPHD',
            'Foto',
            'Peta Progress',
            'Peta Perpipaan',
            'Drive Saya',
        ])
    })

    it('judul persis sama dengan query tampil sebelum yang hanya mengandung kata itu', () => {
        expect(judulHasil('kontrak')).toEqual(['Kontrak', 'Addendum Kontrak', 'Buku Kontrak'])
        expect(judulHasil('pekerjaan')[0]).toBe('Pekerjaan')
        expect(judulHasil('dashboard')[0]).toBe('Dashboard')
    })

    it('mencocokkan nama grup: dokumentasi menemukan isi grup Dokumentasi', () => {
        expect(judulHasil('dokumentasi')).toEqual([
            'Foto',
            'Peta Progress',
            'Peta Perpipaan',
            'Drive Saya',
        ])
    })

    it('mencocokkan gabungan nama grup dan judul', () => {
        expect(judulHasil('master kontrak')).toEqual([
            'Kontrak',
            'Addendum Kontrak',
            'Buku Kontrak',
        ])
        expect(judulHasil('dokumentasi foto')).toEqual(['Foto'])
    })

    it('mencocokkan keywords menu', () => {
        expect(judulHasil('ledger')).toEqual(['Penomoran'])
    })

    it('mencocokkan penanda khas url/menuKey', () => {
        expect(judulHasil('berkas')).toEqual(['Drive Saya'])
        expect(judulHasil('ocr')).toEqual(['Ekstrak Dokumen'])
        expect(judulHasil('map')).toEqual(['Peta Progress'])
    })

    it('penanda bersama tidak membanjiri hasil kata umum', () => {
        // Buat Laporan, Buku Kontrak, dan NPHD hanya berbagi menuKey
        // "pekerjaan"; mereka tidak ikut muncul untuk query "pekerjaan".
        expect(judulHasil('pekerjaan')).toEqual(['Pekerjaan', 'Progres Pekerjaan'])
    })

    it('menemukan judul yang sama di grup berbeda dan sub-menu', () => {
        const groups: NavGroup[] = [
            {
                title: 'Satu',
                items: [{ title: 'Laporan', url: '/laporan-satu' }],
            },
            {
                title: 'Dua',
                items: [
                    { title: 'Laporan', url: '/laporan-dua' },
                    {
                        title: 'Induk',
                        items: [{ title: 'Anak Menu', url: '/induk/anak' }],
                    },
                ],
            },
        ]
        const laporan = cariMenuAltA(groups, 'laporan')
        expect(laporan.map((entri) => entri.url)).toEqual(['/laporan-satu', '/laporan-dua'])
        expect(laporan.map((entri) => entri.jejak)).toEqual(['Satu', 'Dua'])
        expect(judulHasil('anak menu', groups)).toEqual(['Anak Menu'])
        expect(judulHasil('induk', groups)).toEqual(['Anak Menu'])
    })
})

describe('cariMenuAltA dengan menu sidebar asli', () => {
    it('setiap menu sidebar ketemu saat dicari dengan judulnya sendiri', () => {
        const semuaEntri = sidebarData.navGroups.flatMap((group) => entriDariGrup(group, true))
        expect(semuaEntri.length).toBeGreaterThan(40)
        for (const entri of semuaEntri) {
            const hasil = cariMenuAltA(sidebarData.navGroups, entri.judul)
            expect(
                hasil.map((item) => item.kunci),
                `menu "${entri.judul}" (${entri.jejak}) tidak ketemu`,
            ).toContain(entri.kunci)
        }
    })

    it('drive saya dan kontrak ketemu, judul persis di urutan teratas menu', () => {
        expect(judulHasil('drive saya', sidebarData.navGroups)[0]).toBe('Drive Saya')
        expect(judulHasil('kontrak', sidebarData.navGroups)[0]).toBe('Kontrak')
        expect(judulHasil('berkas', sidebarData.navGroups)).toEqual(['Drive Saya'])
    })

    it('post pekerjaan ketemu sebagai menu Checklist Pekerjaan gabungan', () => {
        expect(judulHasil('post pekerjaan', sidebarData.navGroups)[0]).toBe(
            'Checklist Pekerjaan',
        )
        const semuaJudul = sidebarData.navGroups.flatMap((group) =>
            group.items.map((item) => item.title),
        )
        expect(semuaJudul).not.toContain('Post Pekerjaan')
    })

    it('kata pendek tidak menarik menu yang hanya mengandung hurufnya', () => {
        const hasil = judulHasil('ai', sidebarData.navGroups)
        expect(hasil[0]).toBe('Asisten AI')
        expect(hasil).not.toContain('Penilaian Penyedia')
        expect(hasil).not.toContain('Audit Trail')
    })

    it('izin menu tetap menyaring seperti sidebar', () => {
        const tanpaBerkasKontrak = filterSidebarNavGroups(sidebarData.navGroups, {
            canAccessMenu: (menuKey) => menuKey !== 'berkas' && menuKey !== 'kontrak',
            showAdvancedFeatures: true,
        })
        expect(judulHasil('drive saya', tanpaBerkasKontrak)).not.toContain('Drive Saya')
        expect(judulHasil('kontrak', tanpaBerkasKontrak)).not.toContain('Kontrak')

        const tanpaFiturLanjutan = filterSidebarNavGroups(sidebarData.navGroups, {
            canAccessMenu: () => true,
            showAdvancedFeatures: false,
        })
        expect(judulHasil('analisa rab', tanpaFiturLanjutan)).not.toContain('Analisa RAB')

        const denganFiturLanjutan = filterSidebarNavGroups(sidebarData.navGroups, {
            canAccessMenu: () => true,
            showAdvancedFeatures: true,
        })
        expect(judulHasil('analisa rab', denganFiturLanjutan)).toContain('Analisa RAB')
    })
})

describe('urutan seksi dan pilihan awal Alt+A', () => {
    const paket = [
        { id: 7, type: 'Pekerjaan', title: 'Paket Kontrak Contoh', url: '/pekerjaan/7' },
        { id: 8, type: 'Pekerjaan', title: 'Paket Lain', url: '/pekerjaan/8' },
    ]

    it('judul menu persis dikenali tanpa peka kapital dan spasi berlebih', () => {
        const entriKontrak = cariMenuAltA(navGroups, 'kontrak')
        expect(menuJudulPersis(entriKontrak, '  KONTRAK ')?.judul).toBe('Kontrak')
        expect(menuTampilDulu(entriKontrak, 'Kontrak')).toBe(true)

        const entriDrive = cariMenuAltA(navGroups, 'drive saya')
        expect(menuJudulPersis(entriDrive, 'drive   saya')?.judul).toBe('Drive Saya')
        expect(menuTampilDulu(entriDrive, 'DRIVE SAYA')).toBe(true)
    })

    it('kata kunci yang bukan judul persis tidak menaikkan menu', () => {
        expect(menuTampilDulu(cariMenuAltA(navGroups, 'kontra'), 'kontra')).toBe(false)
        expect(menuTampilDulu(cariMenuAltA(navGroups, 'buku'), 'buku')).toBe(false)
        expect(menuJudulPersis(cariMenuAltA(navGroups, 'kontrak'), '')).toBeUndefined()
        expect(menuTampilDulu([], 'kontrak')).toBe(false)
    })

    it('judul menu persis: pilihan awal di menu itu, bukan paket teratas', () => {
        const entri = cariMenuAltA(navGroups, 'kontrak')
        expect(nilaiPilihanAwalAltA('kontrak', entri, paket)).toBe(entri[0].kunci)
        expect(entri[0].judul).toBe('Kontrak')

        const entriDrive = cariMenuAltA(navGroups, 'drive saya')
        expect(nilaiPilihanAwalAltA('Drive Saya', entriDrive, paket)).toBe(entriDrive[0].kunci)
    })

    it('tanpa judul persis: pilihan awal tetap paket teratas', () => {
        const entri = cariMenuAltA(navGroups, 'buku')
        expect(nilaiPilihanAwalAltA('buku', entri, paket)).toBe(kunciPaketPekerjaan(paket[0]))
        expect(nilaiPilihanAwalAltA('langensari', [], paket)).toBe(kunciPaketPekerjaan(paket[0]))
    })

    it('tanpa paket: pilihan awal menu teratas, kosong bila tidak ada hasil', () => {
        const entri = cariMenuAltA(navGroups, 'buku')
        expect(nilaiPilihanAwalAltA('buku', entri, [])).toBe(entri[0].kunci)
        expect(nilaiPilihanAwalAltA('tidakada', [], [])).toBe('')
    })

    it('menu persis yang tidak tampil karena izin tidak menaikkan menu', () => {
        // Entri yang tampil sudah disaring izin; Kontrak tidak ada di dalamnya.
        const entriTampil = cariMenuAltA(navGroups, 'kontrak').filter(
            (entri) => entri.judul !== 'Kontrak',
        )
        expect(menuTampilDulu(entriTampil, 'kontrak')).toBe(false)
        expect(nilaiPilihanAwalAltA('kontrak', entriTampil, paket)).toBe(
            kunciPaketPekerjaan(paket[0]),
        )
    })
})
