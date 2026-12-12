/**
 * Akses bidang per user untuk arumanis+ (user per bidang).
 *
 * Kontrak API (apiamis): sesi login + `GET /auth/me` membawa
 * `user.bidangs = [{ id, kode, nama }]` — admin menerima ketiga bidang,
 * user yang belum ditugaskan menerima `[]`. Kode bidang: `AMS`, `PKP`,
 * `BANGTAH` (label tampil "Bangtah" ada di `@/features/plus/format`).
 *
 * KOMPATIBILITAS DEPLOY: `bidangs` ABSEN/`undefined`/`null` (API lama yang
 * belum mengirim field ini) berarti perilaku lama — semua bidang boleh
 * dilihat. Hanya `bidangs: []` eksplisit pada non-admin yang berarti
 * "belum ditugaskan" dan memicu gerbang. Keduanya tidak boleh dicampur:
 * menganggap absen sebagai kosong akan mengunci semua user saat frontend
 * ter-deploy mendahului backend.
 */

export type BidangUser = {
    id: number
    kode: string
    nama: string
}

type RoleLike = string | { name: string }

export type PenggunaBidang = {
    roles?: RoleLike[] | null
    bidangs?: BidangUser[] | null
}

export type ModeAksesBidang = 'semua' | 'terbatas' | 'belum-ditugaskan'

export type AksesBidang = {
    mode: ModeAksesBidang
    isAdmin: boolean
    /** Bidang milik user (kosong pada mode 'semua' kompatibilitas API lama). */
    bidangs: BidangUser[]
    /** Kode bidang yang diizinkan (kapital); `null` = tanpa batas (mode 'semua'). */
    kodeDiizinkan: string[] | null
    /** User hanya punya satu bidang: filter otomatis terkunci ke bidang itu. */
    satuBidang: boolean
}

/** Urutan tampil resmi 3 bidang pengampu. */
const URUTAN_KODE = ['AMS', 'PKP', 'BANGTAH']

export function normalisasiKodeBidang(kode: string | null | undefined): string | null {
    const bersih = kode?.trim().toUpperCase()
    return bersih ? bersih : null
}

/**
 * Normalisasi `bidangs` mentah dari API/sesi tersimpan.
 * Bukan array → `undefined` (absen, kompatibilitas API lama), array kosong
 * tetap `[]` (belum ditugaskan). Entri tidak valid dibuang.
 */
export function normalisasiBidangs(raw: unknown): BidangUser[] | undefined {
    if (!Array.isArray(raw)) return undefined
    const hasil: BidangUser[] = []
    const terlihat = new Set<string>()
    for (const item of raw) {
        if (!item || typeof item !== 'object') continue
        const { id, kode, nama } = item as Record<string, unknown>
        const kodeBersih = typeof kode === 'string' ? normalisasiKodeBidang(kode) : null
        if (typeof id !== 'number' || !kodeBersih || terlihat.has(kodeBersih)) continue
        terlihat.add(kodeBersih)
        hasil.push({
            id,
            kode: kodeBersih,
            nama: typeof nama === 'string' && nama.trim() ? nama.trim() : kodeBersih,
        })
    }
    return hasil.sort((a, b) => {
        const ia = URUTAN_KODE.indexOf(a.kode)
        const ib = URUTAN_KODE.indexOf(b.kode)
        if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
        return a.kode.localeCompare(b.kode)
    })
}

/**
 * Tanda tangan `bidangs` untuk membedakan sesi lama vs baru:
 * absen ≠ kosong ≠ terisi. Dipakai agar pembaruan penugasan dari `/auth/me`
 * tidak tertahan cache sesi/cookie lama dengan user id yang sama.
 */
export function tandaTanganBidangs(bidangs: BidangUser[] | null | undefined): string {
    if (bidangs === undefined || bidangs === null) return 'absen'
    if (bidangs.length === 0) return 'kosong'
    return bidangs
        .map((b) => `${b.id}:${normalisasiKodeBidang(b.kode) ?? b.kode}`)
        .sort()
        .join(',')
}

function punyaRoleAdmin(roles?: RoleLike[] | null): boolean {
    if (!roles?.length) return false
    return roles.some((role) => (typeof role === 'string' ? role : role.name) === 'admin')
}

/** Tentukan mode akses bidang seorang user dari data sesinya. */
export function resolveAksesBidang(user: PenggunaBidang | null | undefined): AksesBidang {
    const isAdmin = punyaRoleAdmin(user?.roles)
    const bidangs = normalisasiBidangs(user?.bidangs)

    // Admin selalu melihat ketiga bidang, apa pun isi `bidangs`-nya
    // (termasuk absen di API lama atau [] yang tidak seharusnya terjadi).
    if (isAdmin) {
        return { mode: 'semua', isAdmin, bidangs: bidangs ?? [], kodeDiizinkan: null, satuBidang: false }
    }
    // API lama: field belum dikirim → perilaku lama, jangan kunci user.
    if (bidangs === undefined) {
        return { mode: 'semua', isAdmin, bidangs: [], kodeDiizinkan: null, satuBidang: false }
    }
    if (bidangs.length === 0) {
        return { mode: 'belum-ditugaskan', isAdmin, bidangs: [], kodeDiizinkan: [], satuBidang: false }
    }
    return {
        mode: 'terbatas',
        isAdmin,
        bidangs,
        kodeDiizinkan: bidangs.map((b) => b.kode),
        satuBidang: bidangs.length === 1,
    }
}

/**
 * Bolehkah user mengakses bidang berkode ini?
 * Kode tidak diketahui (`null`/kosong/`-`) tidak bisa dibuktikan di luar
 * izin dari data frontend, jadi tidak ditolak di sini — penolakan server
 * (403) tetap ditampilkan apa adanya oleh halaman.
 */
export function bolehAksesBidang(akses: AksesBidang, kode: string | null | undefined): boolean {
    if (akses.mode === 'semua') return true
    if (akses.mode === 'belum-ditugaskan') return false
    const bersih = normalisasiKodeBidang(kode)
    if (!bersih || bersih === '-') return true
    return (akses.kodeDiizinkan ?? []).includes(bersih)
}

/**
 * Bidang efektif dari permintaan URL `?bidang=`:
 * - mode 'semua': permintaan apa adanya (atau null = gabungan).
 * - satu bidang: selalu bidangnya, permintaan lain diabaikan.
 * - multi-bidang: permintaan di luar izin diabaikan → gabungan bidangnya.
 * - belum ditugaskan: null (halaman menampilkan gerbang).
 */
export function bidangEfektif(akses: AksesBidang, diminta: string | null | undefined): string | null {
    const bersih = normalisasiKodeBidang(diminta)
    if (akses.mode === 'belum-ditugaskan') return null
    if (akses.mode === 'semua') return bersih
    if (akses.satuBidang) return akses.kodeDiizinkan?.[0] ?? null
    return bersih && bolehAksesBidang(akses, bersih) ? bersih : null
}

/** Saring daftar berkode bidang (sidebar, panel, chip) ke bidang milik user. */
export function saringBidangDiizinkan<T extends { kode: string }>(items: T[], akses: AksesBidang): T[] {
    if (akses.mode === 'semua') return items
    if (akses.mode === 'belum-ditugaskan') return []
    const diizinkan = new Set(akses.kodeDiizinkan ?? [])
    return items.filter((item) => {
        const kode = normalisasiKodeBidang(item.kode)
        return kode !== null && diizinkan.has(kode)
    })
}
