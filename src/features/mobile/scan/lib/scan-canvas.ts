/**
 * Pekerjaan canvas scan dokumen: detektor tepi ringan untuk panduan
 * live, kompres adaptif saat jepret, dan warp perspektif lokal
 * (fallback berlabel "hasil lokal"). Hasil akhir utama tetap server.
 */
import { hitungUkuranKompres } from '@/lib/kompres-foto'
import {
    LANGKAH_KOMPRES,
    langkahKompresBerikut,
    urutkanSudut,
    type EmpatSudut,
    type ModeScan,
    type Titik,
} from './scan-logika'

function buatCanvas(lebar: number, tinggi: number): HTMLCanvasElement {
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(lebar))
    c.height = Math.max(1, Math.round(tinggi))
    return c
}

function canvasKeBlob(canvas: HTMLCanvasElement, kualitas: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Gambar tidak bisa diolah.'))),
            'image/jpeg',
            kualitas,
        )
    })
}

/* ---------------- Kompres adaptif ---------------- */

/**
 * Encode sumber (frame video / bitmap foto) menjadi JPEG: sisi
 * panjang maks 2480px q85, turun bertahap sampai ≤±800 KB.
 * Hasil canvas tidak membawa EXIF/GPS.
 */
export async function kompresSumberScan(
    sumber: CanvasImageSource,
    lebarSumber: number,
    tinggiSumber: number,
): Promise<Blob> {
    let indeks = 0
    for (;;) {
        const langkah = LANGKAH_KOMPRES[indeks]
        const target = hitungUkuranKompres(lebarSumber, tinggiSumber, langkah.sisiMaks)
        const canvas = buatCanvas(target.lebar, target.tinggi)
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas tidak tersedia di perangkat ini.')
        ctx.drawImage(sumber, 0, 0, target.lebar, target.tinggi)
        const blob = await canvasKeBlob(canvas, langkah.kualitas)
        const berikut = langkahKompresBerikut(indeks, blob.size)
        if (!berikut) return blob
        indeks = berikut.indeks
    }
}

/** Dekode berkas foto menghormati orientasi EXIF, lalu kompres adaptif. */
export async function kompresBerkasScan(file: File): Promise<Blob> {
    if (typeof createImageBitmap === 'function') {
        const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
        try {
            return await kompresSumberScan(bitmap, bitmap.width, bitmap.height)
        } finally {
            bitmap.close()
        }
    }
    const url = URL.createObjectURL(file)
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image()
            el.onload = () => resolve(el)
            el.onerror = () => reject(new Error('Foto tidak bisa dibaca.'))
            el.src = url
        })
        return await kompresSumberScan(img, img.naturalWidth, img.naturalHeight)
    } finally {
        URL.revokeObjectURL(url)
    }
}

/* ---------------- Detektor tepi ringan ---------------- */

export interface HasilDeteksi {
    /** Null bila tidak ada quad kertas masuk akal di frame ini. */
    sudut: EmpatSudut | null
    /** Sidik jari kasar frame (abu-abu tersampel) untuk anti-duplikat. */
    sidik: Uint8Array
}

const LEBAR_DETEKSI = 320

/**
 * Deteksi quad kertas dari frame video: salinan kecil, gradien tepi,
 * convex hull titik tepi kuat, disederhanakan jadi 4 sudut.
 * Mengembalikan null bila tidak ada quad masuk akal.
 */
export function deteksiQuad(
    sumber: CanvasImageSource,
    lebarSumber: number,
    tinggiSumber: number,
    canvasKerja: HTMLCanvasElement,
): HasilDeteksi | null {
    if (lebarSumber === 0 || tinggiSumber === 0) return null
    const skala = LEBAR_DETEKSI / lebarSumber
    const w = LEBAR_DETEKSI
    const h = Math.max(2, Math.round(tinggiSumber * skala))
    canvasKerja.width = w
    canvasKerja.height = h
    const ctx = canvasKerja.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(sumber, 0, 0, w, h)
    let data: Uint8ClampedArray
    try {
        data = ctx.getImageData(0, 0, w, h).data
    } catch {
        return null
    }
    const abu = new Float32Array(w * h)
    for (let i = 0; i < w * h; i++) {
        abu[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]
    }
    // Sidik jari 32x24 untuk membandingkan isi frame antar-jepret.
    const sidik = new Uint8Array(32 * 24)
    for (let y = 0; y < 24; y++) {
        for (let x = 0; x < 32; x++) {
            const sx = Math.min(w - 1, Math.floor(((x + 0.5) / 32) * w))
            const sy = Math.min(h - 1, Math.floor(((y + 0.5) / 24) * h))
            sidik[y * 32 + x] = abu[sy * w + sx]
        }
    }
    // Titik tepi kuat (gradien Sobel sederhana), abaikan bingkai luar.
    const titik: Titik[] = []
    const ambang = 42
    for (let y = 2; y < h - 2; y += 2) {
        for (let x = 2; x < w - 2; x += 2) {
            const gx = abu[y * w + x + 1] - abu[y * w + x - 1]
            const gy = abu[(y + 1) * w + x] - abu[(y - 1) * w + x]
            if (Math.abs(gx) + Math.abs(gy) > ambang) titik.push({ x: x / w, y: y / h })
        }
    }
    if (titik.length < 60) return { sudut: null, sidik }
    const hull = convexHull(titik)
    if (hull.length < 4) return { sudut: null, sidik }
    const quad = sederhanakanKeEmpat(hull)
    if (!quad) return { sudut: null, sidik }
    const luas = luasPoligon(quad)
    if (luas < 0.12 || luas > 0.97) return { sudut: null, sidik }
    // Sisi terpendek tidak boleh terlalu pendek (bukan kertas).
    for (let i = 0; i < 4; i++) {
        const a = quad[i]
        const b = quad[(i + 1) % 4]
        if (Math.hypot(a.x - b.x, a.y - b.y) < 0.14) return { sudut: null, sidik }
    }
    return { sudut: urutkanSudut(quad), sidik }
}

/** Rata-rata selisih sidik jari dua frame; besar = isi berubah. */
export function selisihSidik(a: Uint8Array | null, b: Uint8Array | null): number {
    if (!a || !b || a.length !== b.length) return 0
    let total = 0
    for (let i = 0; i < a.length; i++) total += Math.abs(a[i] - b[i])
    return total / a.length
}

function convexHull(titik: Titik[]): Titik[] {
    const pts = [...titik].sort((a, b) => a.x - b.x || a.y - b.y)
    const silang = (o: Titik, a: Titik, b: Titik) =>
        (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
    const bawah: Titik[] = []
    for (const p of pts) {
        while (bawah.length >= 2 && silang(bawah[bawah.length - 2], bawah[bawah.length - 1], p) <= 0) bawah.pop()
        bawah.push(p)
    }
    const atas: Titik[] = []
    for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i]
        while (atas.length >= 2 && silang(atas[atas.length - 2], atas[atas.length - 1], p) <= 0) atas.pop()
        atas.push(p)
    }
    bawah.pop()
    atas.pop()
    return [...bawah, ...atas]
}

/** Buang titik hull berluas segitiga terkecil sampai tersisa 4. */
function sederhanakanKeEmpat(hull: Titik[]): Titik[] | null {
    const pts = [...hull]
    while (pts.length > 4) {
        let indeksMin = -1
        let luasMin = Infinity
        for (let i = 0; i < pts.length; i++) {
            const a = pts[(i + pts.length - 1) % pts.length]
            const b = pts[i]
            const c = pts[(i + 1) % pts.length]
            const luas = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2
            if (luas < luasMin) {
                luasMin = luas
                indeksMin = i
            }
        }
        pts.splice(indeksMin, 1)
    }
    return pts.length === 4 ? pts : null
}

function luasPoligon(pts: Titik[]): number {
    let total = 0
    for (let i = 0; i < pts.length; i++) {
        const a = pts[i]
        const b = pts[(i + 1) % pts.length]
        total += a.x * b.y - b.x * a.y
    }
    return Math.abs(total) / 2
}

/** Jarak gerak sudut terbesar antara dua quad (kestabilan). */
export function gerakSudut(a: EmpatSudut | null, b: EmpatSudut | null): number {
    if (!a || !b) return Infinity
    let maks = 0
    for (let i = 0; i < 4; i++) {
        maks = Math.max(maks, Math.hypot(a[i].x - b[i].x, a[i].y - b[i].y))
    }
    return maks
}

/* ---------------- Warp lokal (fallback) ---------------- */

/**
 * Luruskan quad kertas dari foto sumber menjadi JPEG tegak lurus,
 * mode diterapkan sederhana (abu / hitam-putih ambang adaptif kasar).
 * Hanya fallback berlabel "hasil lokal"; hasil utama dari server.
 */
export async function warpLokal(
    sumberBlob: Blob,
    sudut: EmpatSudut,
    mode: ModeScan,
): Promise<Blob> {
    const bitmap = await createImageBitmap(sumberBlob)
    try {
        const sw = bitmap.width
        const sh = bitmap.height
        const src = buatCanvas(sw, sh)
        const sctx = src.getContext('2d', { willReadFrequently: true })
        if (!sctx) throw new Error('Canvas tidak tersedia di perangkat ini.')
        sctx.drawImage(bitmap, 0, 0)
        const pikselSumber = sctx.getImageData(0, 0, sw, sh)

        const px = sudut.map((t) => ({ x: t.x * sw, y: t.y * sh }))
        const lebarAtas = Math.hypot(px[1].x - px[0].x, px[1].y - px[0].y)
        const lebarBawah = Math.hypot(px[2].x - px[3].x, px[2].y - px[3].y)
        const tinggiKiri = Math.hypot(px[3].x - px[0].x, px[3].y - px[0].y)
        const tinggiKanan = Math.hypot(px[2].x - px[1].x, px[2].y - px[1].y)
        let outW = Math.max(200, Math.round((lebarAtas + lebarBawah) / 2))
        let outH = Math.max(200, Math.round((tinggiKiri + tinggiKanan) / 2))
        const skalaKeluar = Math.min(1, 1800 / Math.max(outW, outH))
        outW = Math.round(outW * skalaKeluar)
        outH = Math.round(outH * skalaKeluar)

        const out = buatCanvas(outW, outH)
        const octx = out.getContext('2d')
        if (!octx) throw new Error('Canvas tidak tersedia di perangkat ini.')
        const pikselKeluar = octx.createImageData(outW, outH)
        // Homografi keluaran -> sumber (8 persamaan, eliminasi Gauss).
        const H = homografi(
            [
                { x: 0, y: 0 },
                { x: outW - 1, y: 0 },
                { x: outW - 1, y: outH - 1 },
                { x: 0, y: outH - 1 },
            ],
            px,
        )
        const sd = pikselSumber.data
        const od = pikselKeluar.data
        for (let y = 0; y < outH; y++) {
            for (let x = 0; x < outW; x++) {
                const penyebut = H[6] * x + H[7] * y + 1
                const sx = Math.round((H[0] * x + H[1] * y + H[2]) / penyebut)
                const sy = Math.round((H[3] * x + H[4] * y + H[5]) / penyebut)
                const oi = (y * outW + x) * 4
                if (sx < 0 || sy < 0 || sx >= sw || sy >= sh) {
                    od[oi] = od[oi + 1] = od[oi + 2] = 255
                    od[oi + 3] = 255
                    continue
                }
                const si = (sy * sw + sx) * 4
                let r = sd[si]
                let g = sd[si + 1]
                let b = sd[si + 2]
                if (mode !== 'warna') {
                    const abu = 0.299 * r + 0.587 * g + 0.114 * b
                    const nilai = mode === 'abu' ? abu : abu > 160 ? 255 : 0
                    r = g = b = nilai
                }
                od[oi] = r
                od[oi + 1] = g
                od[oi + 2] = b
                od[oi + 3] = 255
            }
        }
        octx.putImageData(pikselKeluar, 0, 0)
        return await canvasKeBlob(out, 0.88)
    } finally {
        bitmap.close()
    }
}

function homografi(dari: Titik[], ke: Titik[]): number[] {
    const A: number[][] = []
    const B: number[] = []
    for (let i = 0; i < 4; i++) {
        const { x, y } = dari[i]
        const { x: u, y: v } = ke[i]
        A.push([x, y, 1, 0, 0, 0, -u * x, -u * y])
        B.push(u)
        A.push([0, 0, 0, x, y, 1, -v * x, -v * y])
        B.push(v)
    }
    // Eliminasi Gauss dengan pivot parsial.
    for (let kolom = 0; kolom < 8; kolom++) {
        let pivot = kolom
        for (let baris = kolom + 1; baris < 8; baris++) {
            if (Math.abs(A[baris][kolom]) > Math.abs(A[pivot][kolom])) pivot = baris
        }
        ;[A[kolom], A[pivot]] = [A[pivot], A[kolom]]
        ;[B[kolom], B[pivot]] = [B[pivot], B[kolom]]
        const pembagi = A[kolom][kolom] || 1e-12
        for (let baris = 0; baris < 8; baris++) {
            if (baris === kolom) continue
            const faktor = A[baris][kolom] / pembagi
            for (let k = kolom; k < 8; k++) A[baris][k] -= faktor * A[kolom][k]
            B[baris] -= faktor * B[kolom]
        }
    }
    return B.map((b, i) => b / (A[i][i] || 1e-12))
}

/** Putar JPEG 90° searah jarum jam (untuk tombol putar halaman). */
export async function putarJpeg90(blob: Blob): Promise<Blob> {
    const bitmap = await createImageBitmap(blob)
    try {
        const canvas = buatCanvas(bitmap.height, bitmap.width)
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Canvas tidak tersedia di perangkat ini.')
        ctx.translate(canvas.width / 2, canvas.height / 2)
        ctx.rotate(Math.PI / 2)
        ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2)
        return await canvasKeBlob(canvas, 0.9)
    } finally {
        bitmap.close()
    }
}

/** Dimensi gambar dari blob (untuk PDF). */
export async function dimensiGambar(blob: Blob): Promise<{ lebar: number; tinggi: number }> {
    const bitmap = await createImageBitmap(blob)
    try {
        return { lebar: bitmap.width, tinggi: bitmap.height }
    } finally {
        bitmap.close()
    }
}
