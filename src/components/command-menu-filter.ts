import type { LucideIcon } from 'lucide-react'
import type { NavGroup } from './layout/type'

/**
 * Pencarian Alt+A hanya untuk dua hal: menu dan paket pekerjaan.
 *
 * Menu: semua menu yang tampil di sidebar untuk pengguna itu (sesudah saring
 * izin menu dan mvpTier, persis seperti sidebar) harus bisa ditemukan di
 * Alt+A. Tidak ada menu yang disembunyikan khusus dari Alt+A.
 *
 * Hasil data dari GET /search berisi banyak kategori (Kontrak, Penyedia,
 * Kegiatan, Desa, Dokumentasi, Penerima Manfaat, Output, Progress, ...).
 * Di Alt+A hanya kategori Pekerjaan yang ditampilkan; pencarian lengkap
 * semua kategori tetap tersedia di halaman /search, dan endpoint /search
 * tidak berubah. Yang dibuang adalah kategori hasil datanya, bukan menunya:
 * menu Kontrak, Desa, Output, Penerima, Foto, Drive Saya, dan seterusnya
 * tetap bisa dicari sebagai menu.
 */
export type HasilPencarian = {
    id: number | string
    type: string
    title: string
    subtitle?: string
    url?: string
}

export const TIPE_PAKET_PEKERJAAN = 'Pekerjaan'

/** Ambil hanya paket pekerjaan dari hasil GET /search. */
export function saringPaketPekerjaan<T extends { type: string }>(
    hasil: readonly T[] | null | undefined,
): T[] {
    if (!hasil) return []
    return hasil.filter((item) => item.type === TIPE_PAKET_PEKERJAAN)
}

/** Nilai pilihan (cmdk) untuk satu paket pekerjaan. */
export function kunciPaketPekerjaan(item: { id: number | string; url?: string }): string {
    return `pekerjaan:${item.id}:${item.url ?? ''}`
}

/** Satu entri menu yang bisa dipilih di Alt+A. */
export type EntriMenuAltA = {
    kunci: string
    judul: string
    /** Jejak induk, mis. nama grup menu atau menu induk sub-menu. */
    jejak?: string
    url: string
    ikon?: LucideIcon
}

type KandidatMenu = EntriMenuAltA & {
    grup: string
    induk?: string
    keywords: string[]
    /** Penanda khas menu: segmen url dan menuKey, mis. "berkas" untuk Drive Saya. */
    penanda: string[]
    urutan: number
}

/** Huruf kecil, tanda baca jadi spasi: "kontrak-addendum" -> "kontrak addendum". */
function normalisasi(teks: string): string {
    return teks
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .replace(/\s+/g, ' ')
}

function penandaDari(url: string, menuKey?: string, menuKeys?: string[]): string[] {
    const penanda = url
        .split('/')
        .filter(Boolean)
        .map(normalisasi)
        .filter(Boolean)
    for (const key of [menuKey, ...(menuKeys ?? [])]) {
        if (key) penanda.push(normalisasi(key))
    }
    return [...new Set(penanda)]
}

/** Ratakan isi grup menu menjadi kandidat entri, urut seperti sidebar. */
function kandidatDariGrup(group: NavGroup, urutanAwal: number): KandidatMenu[] {
    const kandidat: KandidatMenu[] = []
    for (const item of group.items) {
        if (item.url) {
            kandidat.push({
                kunci: `menu:${group.title}:${item.title}:${item.url}`,
                judul: item.title,
                jejak: group.title,
                url: item.url,
                ikon: item.icon,
                grup: group.title,
                keywords: item.keywords ?? [],
                penanda: penandaDari(item.url, item.menuKey, item.menuKeys),
                urutan: urutanAwal + kandidat.length,
            })
            continue
        }
        for (const sub of item.items ?? []) {
            kandidat.push({
                kunci: `menu:${group.title}:${item.title}:${sub.title}:${sub.url}`,
                judul: sub.title,
                jejak: `${group.title} › ${item.title}`,
                url: sub.url,
                ikon: sub.icon ?? item.icon,
                grup: group.title,
                induk: item.title,
                keywords: [...(item.keywords ?? []), ...(sub.keywords ?? [])],
                penanda: penandaDari(
                    sub.url,
                    sub.menuKey ?? item.menuKey,
                    sub.menuKeys ?? item.menuKeys,
                ),
                urutan: urutanAwal + kandidat.length,
            })
        }
    }
    return kandidat
}

function semuaKandidat(navGroups: NavGroup[]): KandidatMenu[] {
    const kandidat: KandidatMenu[] = []
    for (const group of navGroups) {
        kandidat.push(...kandidatDariGrup(group, kandidat.length))
    }
    return kandidat
}

/**
 * Ratakan isi satu grup menu menjadi entri yang bisa dipilih.
 * `jejakGrup` false dipakai saat query kosong, ketika nama grup sudah
 * menjadi heading seksi sehingga tidak perlu diulang di tiap item.
 */
export function entriDariGrup(group: NavGroup, jejakGrup: boolean): EntriMenuAltA[] {
    return kandidatDariGrup(group, 0).map(({ kunci, judul, jejak, url, ikon, induk }) => ({
        kunci,
        judul,
        jejak: jejakGrup ? jejak : induk,
        url,
        ikon,
    }))
}


/**
 * Cocok per kata: frasa persis, atau tiap token query adalah awal sebuah
 * kata di kolom itu. Bukan substring bebas, supaya kata pendek seperti
 * "ai" tidak ikut menarik "Penilaian" dan "Audit Trail".
 */
function cocokKata(kolom: string, q: string, token: string[]): boolean {
    if (token.length > 1 && kolom.includes(q)) return true
    const kata = kolom.split(' ')
    return token.every((t) => kata.some((k) => k.startsWith(t)))
}

/** Semua token query adalah kata utuh di kolom itu, mis. "ai" di "Asisten AI". */
function cocokKataUtuh(kolom: string, token: string[]): boolean {
    const kata = kolom.split(' ')
    return token.every((t) => kata.includes(t))
}

/**
 * Skor kecocokan menu dengan kata kunci; makin kecil makin relevan,
 * null berarti tidak cocok. Urutan relevansi:
 * judul persis, judul diawali kata kunci, judul mengandung kata kunci,
 * keywords, nama grup/induk, gabungan judul+grup+keywords, lalu penanda
 * khas (url/menuKey). Di dalam skor yang sama, urutan sidebar dipertahankan.
 */
function skorMenu(
    kandidat: KandidatMenu,
    q: string,
    token: string[],
    penandaKhas: ReadonlySet<string>,
): number | null {
    const judul = normalisasi(kandidat.judul)
    if (judul === q) return 0
    if (judul.startsWith(q)) return 1
    if (cocokKataUtuh(judul, token)) return 2
    if (cocokKata(judul, q, token)) return 2.5

    const keywords = kandidat.keywords.map(normalisasi)
    if (keywords.some((keyword) => cocokKata(keyword, q, token))) {
        return 3
    }

    const grup = normalisasi(kandidat.grup)
    const induk = kandidat.induk ? normalisasi(kandidat.induk) : ''
    if (cocokKata(grup, q, token) || (induk && cocokKata(induk, q, token))) {
        return 4
    }

    // Gabungan lintas kolom, mis. "dokumentasi foto" atau "master kontrak".
    const gabungan = [judul, grup, induk, ...keywords].join(' ')
    if (cocokKata(gabungan, q, token)) return 5

    // Url/menuKey hanya bila penanda itu khas milik satu menu dan kata kunci
    // persis sama dengannya, mis. "berkas" -> Drive Saya, "ocr" -> Ekstrak
    // Dokumen. Penanda bersama seperti menuKey "pekerjaan" atau "dashboard"
    // tidak ikut, supaya hasil tidak banjir menu yang tidak relevan.
    if (penandaKhas.has(q) && kandidat.penanda.includes(q)) return 6

    return null
}

/**
 * Cari menu Alt+A dari daftar menu yang sudah disaring izinnya seperti
 * sidebar. Setiap menu ketemu dengan judulnya sendiri, termasuk judul yang
 * sama di grup berbeda dan sub-menu. Nama grup, keywords, dan penanda khas
 * url/menuKey ikut dicocokkan; judul yang persis sama dengan kata kunci
 * tampil paling atas.
 */
export function cariMenuAltA(navGroups: NavGroup[], query: string): EntriMenuAltA[] {
    const kandidat = semuaKandidat(navGroups)
    const q = normalisasi(query)
    if (!q) {
        return kandidat.map(({ kunci, judul, jejak, url, ikon }) => ({
            kunci,
            judul,
            jejak,
            url,
            ikon,
        }))
    }
    const token = q.split(' ')

    const hitungPenanda = new Map<string, number>()
    for (const item of kandidat) {
        for (const penanda of item.penanda) {
            hitungPenanda.set(penanda, (hitungPenanda.get(penanda) ?? 0) + 1)
        }
    }
    const penandaKhas = new Set(
        [...hitungPenanda.entries()].filter(([, jumlah]) => jumlah === 1).map(([penanda]) => penanda),
    )

    return kandidat
        .map((item) => ({ item, skor: skorMenu(item, q, token, penandaKhas) }))
        .filter((hasil): hasil is { item: KandidatMenu; skor: number } => hasil.skor !== null)
        .sort((a, b) => a.skor - b.skor || a.item.urutan - b.item.urutan)
        .map(({ item }) => ({
            kunci: item.kunci,
            judul: item.judul,
            jejak: item.jejak,
            url: item.url,
            ikon: item.ikon,
        }))
}

/**
 * Entri menu yang judulnya persis sama dengan kata kunci (tidak peka
 * kapital, spasi berlebih dirapatkan), dari menu yang sedang tampil
 * (sudah disaring izin). Undefined bila tidak ada atau kata kunci kosong.
 */
export function menuJudulPersis(
    entriMenu: readonly EntriMenuAltA[],
    query: string,
): EntriMenuAltA | undefined {
    const q = normalisasi(query)
    if (!q) return undefined
    return entriMenu.find((entri) => normalisasi(entri.judul) === q)
}

/**
 * Urutan seksi saat ada kata kunci. Bila kata kunci persis judul menu yang
 * tampil (mis. "kontrak", "drive saya"), seksi Menu tampil sebelum Paket
 * Pekerjaan: pengguna sedang mencari menu itu, dan paket yang nama atau
 * penyedianya mengandung kata yang sama tidak boleh merebut Enter.
 * Selain itu Paket Pekerjaan tetap di atas seperti sebelumnya.
 */
export function menuTampilDulu(
    entriMenu: readonly EntriMenuAltA[],
    query: string,
): boolean {
    return menuJudulPersis(entriMenu, query) !== undefined
}

/**
 * Nilai pilihan keyboard awal saat ada kata kunci: menu yang judulnya
 * persis bila ada, selain itu paket pekerjaan teratas, selain itu menu
 * teratas, selain itu kosong.
 */
export function nilaiPilihanAwalAltA(
    query: string,
    entriMenu: readonly EntriMenuAltA[],
    paketPekerjaan: readonly { id: number | string; url?: string }[],
): string {
    const persis = menuJudulPersis(entriMenu, query)
    if (persis) return persis.kunci
    if (paketPekerjaan.length > 0) return kunciPaketPekerjaan(paketPekerjaan[0])
    return entriMenu[0]?.kunci ?? ''
}
