import type { AksesBidang } from '@/lib/user-bidang'
import type {
    ActionInboxItem,
    DataQualityIssue,
    DataQualityItem,
} from '@/features/data-quality/types'

/**
 * Logika lingkup bidang untuk halaman Monitoring arumanis+
 * (Butuh Tindakan + Kualitas Data), dipisah murni agar bisa diuji.
 *
 * Kenyataan API klasik (endpoint yang sama dipakai halaman klasik):
 * - `GET /data-quality/action-inbox` mengembalikan hitungan agregat per
 *   jenis masalah TANPA dimensi bidang — tidak ada cara jujur memfilternya
 *   per bidang di frontend. Halaman plus menampilkannya dengan badge
 *   "Seluruh bidang" (pola yang sama dengan widget gabungan ringkasan);
 *   datanya baca-saja dan hanya hitungan, bukan baris paket.
 * - `GET /data-quality/items` mengembalikan baris per pekerjaan TANPA
 *   bidang_id/kode bidang. Baris dipetakan ke bidang lewat irisan id
 *   dengan daftar pekerjaan yang sudah difilter bidang di server
 *   (`GET /pekerjaan?bidang=<kode>`, endpoint yang sama dipakai Daftar
 *   Pekerjaan plus) — bukan ditebak dari nama/kode rekening.
 * - Penegakan server-side untuk kedua endpoint klasik ini belum ada
 *   (follow-up backend); frontend tidak menampilkan baris di luar bidang
 *   user, tetapi API-nya sendiri masih bisa dipanggil langsung.
 */

export const ISSUE_KUALITAS_DATA: DataQualityIssue[] = [
    'no_coordinates',
    'no_photos',
    'started_no_photos',
    'no_contracts',
]

export function isIssueKualitasData(value: unknown): value is DataQualityIssue {
    return typeof value === 'string' && ISSUE_KUALITAS_DATA.includes(value as DataQualityIssue)
}

/**
 * Lingkup bidang efektif halaman Kualitas Data:
 * - admin/API lama tanpa filter aktif: tanpa irisan (paginasi server apa adanya);
 * - filter bidang aktif (siapa pun): irisan ke bidang itu;
 * - user terbatas tanpa filter: irisan ke gabungan bidangnya.
 * User belum ditugaskan tidak sampai ke sini (gerbang), kode kosong.
 */
export function lingkupIrisanKualitas(
    akses: AksesBidang,
    aktif: string | null,
): { perluIrisan: boolean; kode: string[] } {
    if (akses.mode === 'belum-ditugaskan') return { perluIrisan: true, kode: [] }
    if (aktif) return { perluIrisan: true, kode: [aktif] }
    if (akses.mode === 'terbatas') {
        return { perluIrisan: true, kode: [...(akses.kodeDiizinkan ?? [])] }
    }
    return { perluIrisan: false, kode: [] }
}

/** Saring baris kualitas data ke id pekerjaan dalam lingkup bidang. */
export function saringItemKualitasData(
    rows: DataQualityItem[],
    idDalamLingkup: ReadonlySet<number> | null,
): DataQualityItem[] {
    if (!idDalamLingkup) return rows
    return rows.filter((row) => idDalamLingkup.has(row.id))
}

export type HasilAmbilHalaman<T> = {
    rows: T[]
    total: number
    /** True bila batas halaman tercapai sebelum semua baris terambil. */
    terpotong: boolean
}

/**
 * Ambil semua halaman endpoint berpaginasi (untuk irisan bidang di
 * frontend), dibatasi `batasHalaman` agar tidak mengunduh tanpa batas.
 * `terpotong` dinyatakan ke UI apa adanya bila batas tercapai — hasil
 * saringan tidak boleh diklaim lengkap bila tidak.
 */
export async function ambilSemuaHalaman<T>(
    ambilHalaman: (page: number) => Promise<{ data: T[]; meta?: { last_page?: number; total?: number } }>,
    batasHalaman = 15,
): Promise<HasilAmbilHalaman<T>> {
    const rows: T[] = []
    let total = 0
    let page = 1
    for (;;) {
        const hasil = await ambilHalaman(page)
        rows.push(...hasil.data)
        total = hasil.meta?.total ?? rows.length
        const lastPage = hasil.meta?.last_page ?? page
        if (page >= lastPage) return { rows, total, terpotong: false }
        if (page >= batasHalaman) return { rows, total, terpotong: true }
        page += 1
    }
}

export type KelompokAksi = {
    source: string
    items: ActionInboxItem[]
    /** Jumlah count seluruh item dalam kelompok. */
    totalCount: number
    severityTertinggi: ActionInboxItem['severity']
}

const BOBOT_SEVERITY: Record<ActionInboxItem['severity'], number> = {
    high: 3,
    medium: 2,
    low: 1,
}

/** Urutkan item aksi: severity tertinggi dulu, lalu count terbesar. */
export function urutkanAksi(items: ActionInboxItem[]): ActionInboxItem[] {
    return [...items].sort(
        (a, b) =>
            BOBOT_SEVERITY[b.severity] - BOBOT_SEVERITY[a.severity] ||
            Number(b.count) - Number(a.count) ||
            a.title.localeCompare(b.title),
    )
}

/**
 * Kelompokkan item Butuh Tindakan per sumber/jenis masalah.
 * Kelompok diurutkan severity tertinggi lalu total count terbesar.
 */
export function kelompokkanAksi(items: ActionInboxItem[]): KelompokAksi[] {
    const perSource = new Map<string, ActionInboxItem[]>()
    for (const item of items) {
        const source = item.source?.trim() || 'Lainnya'
        const daftar = perSource.get(source) ?? []
        daftar.push(item)
        perSource.set(source, daftar)
    }
    return [...perSource.entries()]
        .map(([source, daftar]) => {
            const terurut = urutkanAksi(daftar)
            return {
                source,
                items: terurut,
                totalCount: terurut.reduce((a, i) => a + (Number(i.count) || 0), 0),
                severityTertinggi: terurut[0]?.severity ?? 'low',
            }
        })
        .sort(
            (a, b) =>
                BOBOT_SEVERITY[b.severityTertinggi] - BOBOT_SEVERITY[a.severityTertinggi] ||
                b.totalCount - a.totalCount ||
                a.source.localeCompare(b.source),
        )
}

/**
 * Petakan href klasik dari API action-inbox ke halaman plus bila padanannya
 * sudah ada di arumanis+; selain itu kembalikan apa adanya. Bidang aktif
 * diteruskan ke halaman plus tujuan agar konteks filter tidak hilang.
 *
 * Pola yang dikenali (path relatif maupun absolut satu origin):
 * - `/data-quality?issue=<issue>` → `/plus/kualitas-data?issue=<issue>`
 * - `/pekerjaan/<id>` → `/plus/pekerjaan/<id>` (detail plus menegakkan bidang)
 * - `/kontrak/<id>` → `/plus/kontrak/<id>`
 * - `/action-inbox` → `/plus/butuh-tindakan`
 * - `/tiket?ticketId=<id>` dan `/tiket/<id>` → `/plus/tiket?tiket=<id>`
 */
export function petakanHrefAksi(href: string, bidangAktif: string | null): string {
    if (!href) return href
    let url: URL
    try {
        url = new URL(href, 'https://arumanis.invalid')
    } catch {
        return href
    }
    // URL absolut ke origin lain bukan tautan internal: jangan disentuh.
    if (url.origin !== 'https://arumanis.invalid' && /^https?:\/\//i.test(href)) return href

    const path = url.pathname.replace(/\/+$/, '') || '/'
    const denganBidang = (tujuan: string, ekstra?: URLSearchParams) => {
        const gabung = new URLSearchParams(ekstra)
        if (bidangAktif && !gabung.has('bidang')) gabung.set('bidang', bidangAktif)
        const qs = gabung.toString()
        return qs ? `${tujuan}?${qs}` : tujuan
    }

    if (path === '/data-quality') {
        const issue = url.searchParams.get('issue')
        const ekstra = new URLSearchParams()
        if (isIssueKualitasData(issue)) ekstra.set('issue', issue)
        return denganBidang('/plus/kualitas-data', ekstra)
    }
    if (path === '/action-inbox') return denganBidang('/plus/butuh-tindakan')

    const pekerjaan = /^\/pekerjaan\/(\d+)$/.exec(path)
    if (pekerjaan) return `/plus/pekerjaan/${pekerjaan[1]}`
    const kontrak = /^\/kontrak\/(\d+)$/.exec(path)
    if (kontrak) return `/plus/kontrak/${kontrak[1]}`

    if (path === '/tiket') {
        const ticketId = url.searchParams.get('ticketId')
        const ekstra = new URLSearchParams()
        if (ticketId && /^\d+$/.test(ticketId)) ekstra.set('tiket', ticketId)
        return denganBidang('/plus/tiket', ekstra)
    }
    const tiket = /^\/tiket\/(\d+)$/.exec(path)
    if (tiket) {
        const ekstra = new URLSearchParams({ tiket: tiket[1] })
        return denganBidang('/plus/tiket', ekstra)
    }

    return href
}
