/**
 * Logika murni scan dokumen (/m/scan): langkah kompres adaptif,
 * mesin anti-duplikat jepret otomatis, antrean proses, pemetaan
 * galat server, urutan sudut, dan pembangun PDF JPEG sederhana.
 * Tanpa DOM agar bisa diuji vitest.
 */

export type ModeScan = 'warna' | 'abu' | 'hitam-putih'

export const LABEL_MODE: Record<ModeScan, string> = {
    warna: 'Warna bersih',
    abu: 'Abu-abu',
    'hitam-putih': 'Hitam-putih',
}

/** Titik ternormalisasi [0..1] terhadap gambar sumber. */
export interface Titik {
    x: number
    y: number
}

/** Empat sudut urut searah jarum jam mulai kiri-atas. */
export type EmpatSudut = [Titik, Titik, Titik, Titik]

/* ---------------- Kompres adaptif ---------------- */

export interface LangkahKompres {
    sisiMaks: number
    kualitas: number
}

/** Target ukuran unggahan per halaman (±800 KB). */
export const TARGET_BYTES_HALAMAN = 800 * 1024

/**
 * Urutan percobaan kompres saat jepret: sisi panjang maks 2480px
 * JPEG q85, turun q80/q75, lalu 2000px, sampai ≤ target.
 */
export const LANGKAH_KOMPRES: LangkahKompres[] = [
    { sisiMaks: 2480, kualitas: 0.85 },
    { sisiMaks: 2480, kualitas: 0.8 },
    { sisiMaks: 2480, kualitas: 0.75 },
    { sisiMaks: 2000, kualitas: 0.75 },
    { sisiMaks: 2000, kualitas: 0.65 },
]

/**
 * Langkah berikutnya setelah hasil `ukuranBytes` pada indeks
 * `indeksTerakhir`, atau null bila sudah ≤ target / langkah habis.
 */
export function langkahKompresBerikut(
    indeksTerakhir: number,
    ukuranBytes: number,
    target: number = TARGET_BYTES_HALAMAN,
): { indeks: number; langkah: LangkahKompres } | null {
    if (ukuranBytes <= target) return null
    const indeks = indeksTerakhir + 1
    if (indeks >= LANGKAH_KOMPRES.length) return null
    return { indeks, langkah: LANGKAH_KOMPRES[indeks] }
}

/* ---------------- Anti-duplikat jepret otomatis ---------------- */

export interface StatusJepretOtomatis {
    /** Terkunci sesudah jepret sampai halaman berganti. */
    terkunci: boolean
    /** Waktu (ms) quad mulai hilang saat terkunci, null bila quad ada. */
    hilangSejak: number | null
}

export const STATUS_JEPRET_AWAL: StatusJepretOtomatis = { terkunci: false, hilangSejak: null }

/** Quad stabil sekian lama memicu jepret otomatis. */
export const STABIL_JEPRET_MS = 600
/** Quad hilang sekian lama membuka kunci anti-duplikat. */
export const HILANG_BUKA_KUNCI_MS = 700

export interface SinyalJepret {
    sekarang: number
    adaQuad: boolean
    /** Sudah berapa lama quad terdeteksi stabil (0 bila tidak stabil). */
    stabilMs: number
    /** Isi frame berubah signifikan dari frame saat jepret terakhir. */
    berubahSignifikan: boolean
}

/**
 * Evaluasi satu sinyal deteksi. Mengembalikan status baru dan apakah
 * jepret otomatis harus terjadi sekarang. Sesudah jepret status
 * terkunci ("Menunggu halaman berikutnya…") sampai quad hilang
 * ≥700 ms atau isi frame berubah signifikan, lalu harus stabil lagi.
 */
export function evaluasiJepretOtomatis(
    status: StatusJepretOtomatis,
    sinyal: SinyalJepret,
): { status: StatusJepretOtomatis; jepret: boolean } {
    if (status.terkunci) {
        if (sinyal.berubahSignifikan) {
            return { status: { terkunci: false, hilangSejak: null }, jepret: false }
        }
        if (!sinyal.adaQuad) {
            const hilangSejak = status.hilangSejak ?? sinyal.sekarang
            if (sinyal.sekarang - hilangSejak >= HILANG_BUKA_KUNCI_MS) {
                return { status: { terkunci: false, hilangSejak: null }, jepret: false }
            }
            return { status: { terkunci: true, hilangSejak }, jepret: false }
        }
        return { status: { terkunci: true, hilangSejak: null }, jepret: false }
    }
    if (sinyal.adaQuad && sinyal.stabilMs >= STABIL_JEPRET_MS) {
        return { status: { terkunci: true, hilangSejak: null }, jepret: true }
    }
    return { status, jepret: false }
}

/* ---------------- Antrean proses halaman ---------------- */

export type StatusHalaman =
    | 'mengunggah'
    | 'memproses'
    | 'selesai'
    | 'gagal'
    | 'perlu-sudut'

export const LABEL_STATUS: Record<StatusHalaman, string> = {
    mengunggah: 'Mengunggah',
    memproses: 'Memproses',
    selesai: 'Selesai',
    gagal: 'Gagal',
    'perlu-sudut': 'Perlu koreksi sudut',
}

/** Maksimal unggahan/proses bersamaan dari klien. */
export const MAKS_PROSES_BERSAMAAN = 3

export interface HalamanAntrean {
    id: string
    status: StatusHalaman
    /** Sedang benar-benar dikirim ke server saat ini. */
    aktif: boolean
    /** Waktu paling awal boleh dicoba lagi (jeda 429), ms epoch. */
    cobaLagiPada?: number
}

/**
 * Id halaman berikutnya yang boleh mulai diproses: status
 * mengunggah/memproses, belum aktif, jeda retry sudah lewat, dan
 * jumlah aktif belum mencapai batas bersamaan.
 */
export function halamanBerikutUntukProses(
    halaman: HalamanAntrean[],
    sekarang: number,
    maksBersamaan: number = MAKS_PROSES_BERSAMAAN,
): string[] {
    const aktif = halaman.filter((h) => h.aktif).length
    let sisa = maksBersamaan - aktif
    if (sisa <= 0) return []
    const hasil: string[] = []
    for (const h of halaman) {
        if (sisa <= 0) break
        if (h.aktif) continue
        if (h.status !== 'mengunggah' && h.status !== 'memproses') continue
        if (h.cobaLagiPada && h.cobaLagiPada > sekarang) continue
        hasil.push(h.id)
        sisa--
    }
    return hasil
}

/** Jeda retry otomatis untuk 429: 2 dtk, 4 dtk, lalu berhenti. */
export function jedaRetry429(percobaanKe: number): number | null {
    if (percobaanKe <= 1) return 2000
    if (percobaanKe === 2) return 4000
    return null
}

/* ---------------- Pemetaan galat server ---------------- */

export type JenisGalatScan =
    | 'dokumen-tidak-terdeteksi'
    | 'terlalu-besar'
    | 'tidak-valid'
    | 'rate-limit'
    | 'server-tidak-terjangkau'
    | 'timeout'
    | 'lain'

export interface GalatScan {
    jenis: JenisGalatScan
    pesan: string
    /** Boleh menawarkan hasil warp lokal sebagai jalan keluar. */
    tawarkanLokal: boolean
}

/**
 * Petakan respons galat POST /api/scan/halaman ({message, kode})
 * dan kegagalan jaringan ke pesan UI Indonesia.
 */
export function petakanGalatScan(
    status: number | null,
    kode: string | undefined,
    pesanServer: string | undefined,
): GalatScan {
    if (status === null) {
        return {
            jenis: 'server-tidak-terjangkau',
            pesan: 'Server tidak terjangkau. Periksa koneksi, atau pakai hasil lokal.',
            tawarkanLokal: true,
        }
    }
    if (status === 422 && kode === 'dokumen_tidak_terdeteksi') {
        return {
            jenis: 'dokumen-tidak-terdeteksi',
            pesan: 'Dokumen tidak terdeteksi. Atur empat sudut kertas, lalu kirim lagi.',
            tawarkanLokal: true,
        }
    }
    if (status === 413) {
        return {
            jenis: 'terlalu-besar',
            pesan: 'Foto terlalu besar untuk diproses server.',
            tawarkanLokal: true,
        }
    }
    if (status === 422) {
        return {
            jenis: 'tidak-valid',
            pesan: pesanServer || 'Foto atau pilihan mode tidak valid.',
            tawarkanLokal: false,
        }
    }
    if (status === 429) {
        return {
            jenis: 'rate-limit',
            pesan: 'Server sedang sibuk. Halaman dicoba lagi otomatis.',
            tawarkanLokal: false,
        }
    }
    if (status === 504) {
        return {
            jenis: 'timeout',
            pesan: 'Pemrosesan server terlalu lama. Coba lagi, atau pakai hasil lokal.',
            tawarkanLokal: true,
        }
    }
    if (status === 503) {
        return {
            jenis: 'server-tidak-terjangkau',
            pesan: 'Layanan scan server belum siap. Coba lagi, atau pakai hasil lokal.',
            tawarkanLokal: true,
        }
    }
    return {
        jenis: 'lain',
        pesan: pesanServer || 'Halaman gagal diproses. Coba lagi.',
        tawarkanLokal: true,
    }
}

/* ---------------- Sudut ---------------- */

function jepit01(n: number): number {
    return Math.min(1, Math.max(0, n))
}

/**
 * Urutkan 4 titik bebas menjadi searah jarum jam mulai kiri-atas
 * (kontrak `corners` server), ternormalisasi [0..1].
 */
export function urutkanSudut(titik: Titik[]): EmpatSudut {
    const pts = titik.map((t) => ({ x: jepit01(t.x), y: jepit01(t.y) }))
    const cx = pts.reduce((a, t) => a + t.x, 0) / pts.length
    const cy = pts.reduce((a, t) => a + t.y, 0) / pts.length
    const urut = [...pts].sort(
        (a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx),
    )
    // atan2 mulai dari sumbu +x; putar agar mulai dari kiri-atas
    // (x+y terkecil) dan arahnya searah jarum jam di koordinat layar.
    let awal = 0
    for (let i = 1; i < urut.length; i++) {
        if (urut[i].x + urut[i].y < urut[awal].x + urut[awal].y) awal = i
    }
    const hasil = [...urut.slice(awal), ...urut.slice(0, awal)]
    return hasil as EmpatSudut
}

/** Sudut awal inset 8% bila detektor tidak menemukan quad. */
export function sudutInset(margin = 0.08): EmpatSudut {
    return [
        { x: margin, y: margin },
        { x: 1 - margin, y: margin },
        { x: 1 - margin, y: 1 - margin },
        { x: margin, y: 1 - margin },
    ]
}

/** JSON corners untuk field multipart server. */
export function cornersJson(sudut: EmpatSudut): string {
    return JSON.stringify(sudut.map((t) => [Number(jepit01(t.x).toFixed(4)), Number(jepit01(t.y).toFixed(4))]))
}

/** Parse header X-Scan-Sudut (JSON ternormalisasi); null bila tidak valid. */
export function parseSudutHeader(nilai: string | null): EmpatSudut | null {
    if (!nilai) return null
    try {
        const data: unknown = JSON.parse(nilai)
        if (!Array.isArray(data) || data.length !== 4) return null
        const titik: Titik[] = []
        for (const item of data) {
            if (Array.isArray(item) && item.length >= 2) {
                titik.push({ x: Number(item[0]), y: Number(item[1]) })
            } else if (item && typeof item === 'object') {
                const o = item as { x?: unknown; y?: unknown }
                titik.push({ x: Number(o.x), y: Number(o.y) })
            } else {
                return null
            }
        }
        if (titik.some((t) => !Number.isFinite(t.x) || !Number.isFinite(t.y))) return null
        return urutkanSudut(titik)
    } catch {
        return null
    }
}

/* ---------------- PDF JPEG sederhana ---------------- */

export interface HalamanPdf {
    jpeg: Uint8Array
    lebarPx: number
    tinggiPx: number
}

/** Nama berkas PDF: scan-arumanis-YYYYMMDD-HHmm.pdf */
export function namaPdfScan(tanggal: Date): string {
    const p = (n: number) => String(n).padStart(2, '0')
    return `scan-arumanis-${tanggal.getFullYear()}${p(tanggal.getMonth() + 1)}${p(tanggal.getDate())}-${p(tanggal.getHours())}${p(tanggal.getMinutes())}.pdf`
}

const LEBAR_A4_PT = 595.28
const TINGGI_A4_PT = 841.89

/**
 * Gabung halaman JPEG menjadi PDF multi-halaman (DCTDecode, tanpa
 * encode ulang). Ukuran halaman mengikuti rasio gambar: sisi panjang
 * dipetakan ke sisi panjang A4, orientasi mengikuti gambar.
 */
export function buatPdfJpeg(halaman: HalamanPdf[]): Uint8Array {
    if (halaman.length === 0) throw new Error('Tidak ada halaman untuk dijadikan PDF.')
    const enc = new TextEncoder()
    const potongan: Uint8Array[] = []
    const offset: number[] = []
    let panjang = 0
    const tulis = (data: Uint8Array | string) => {
        const bytes = typeof data === 'string' ? enc.encode(data) : data
        potongan.push(bytes)
        panjang += bytes.length
    }
    const mulaiObjek = (nomor: number) => {
        offset[nomor] = panjang
        tulis(`${nomor} 0 obj\n`)
    }

    tulis('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
    const jumlahObjek = 2 + halaman.length * 3
    const kids = halaman.map((_, i) => `${3 + i * 3} 0 R`).join(' ')

    mulaiObjek(1)
    tulis('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
    mulaiObjek(2)
    tulis(`<< /Type /Pages /Kids [${kids}] /Count ${halaman.length} >>\nendobj\n`)

    halaman.forEach((h, i) => {
        const nomorHalaman = 3 + i * 3
        const nomorIsi = nomorHalaman + 1
        const nomorGambar = nomorHalaman + 2
        const lanskap = h.lebarPx > h.tinggiPx
        const lebarPt = lanskap ? TINGGI_A4_PT : LEBAR_A4_PT
        const tinggiPt = (lebarPt * h.tinggiPx) / h.lebarPx
        const isi = `q ${lebarPt.toFixed(2)} 0 0 ${tinggiPt.toFixed(2)} 0 0 cm /Im${i} Do Q\n`

        mulaiObjek(nomorHalaman)
        tulis(
            `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${lebarPt.toFixed(2)} ${tinggiPt.toFixed(2)}] ` +
                `/Resources << /XObject << /Im${i} ${nomorGambar} 0 R >> >> /Contents ${nomorIsi} 0 R >>\nendobj\n`,
        )
        mulaiObjek(nomorIsi)
        tulis(`<< /Length ${enc.encode(isi).length} >>\nstream\n${isi}endstream\nendobj\n`)
        mulaiObjek(nomorGambar)
        tulis(
            `<< /Type /XObject /Subtype /Image /Width ${h.lebarPx} /Height ${h.tinggiPx} ` +
                `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${h.jpeg.length} >>\nstream\n`,
        )
        tulis(h.jpeg)
        tulis('\nendstream\nendobj\n')
    })

    const posisiXref = panjang
    tulis(`xref\n0 ${jumlahObjek + 1}\n0000000000 65535 f \n`)
    for (let n = 1; n <= jumlahObjek; n++) {
        tulis(`${String(offset[n]).padStart(10, '0')} 00000 n \n`)
    }
    tulis(`trailer\n<< /Size ${jumlahObjek + 1} /Root 1 0 R >>\nstartxref\n${posisiXref}\n%%EOF\n`)

    const hasil = new Uint8Array(panjang)
    let pos = 0
    for (const p of potongan) {
        hasil.set(p, pos)
        pos += p.length
    }
    return hasil
}
