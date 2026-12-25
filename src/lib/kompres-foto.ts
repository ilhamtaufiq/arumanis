/**
 * Kompres foto sebelum upload (dipakai layar mobile /m).
 *
 * Urutan wajib: koordinat (EXIF, lalu OCR watermark bila pemanggil
 * memakainya) diekstrak dari berkas ASLI sebelum kompres, karena
 * hasil canvas JPEG tidak membawa EXIF. `siapkanFotoUpload`
 * menegakkan urutan itu; jangan kompres dulu baru ekstrak.
 */

export const UKURAN_MAKS_FOTO = 1920
export const KUALITAS_JPEG_FOTO = 0.8

/** Ukuran hasil resize: sisi terpanjang dibatasi, tidak pernah memperbesar. */
export function hitungUkuranKompres(
    lebar: number,
    tinggi: number,
    maks: number = UKURAN_MAKS_FOTO,
): { lebar: number; tinggi: number } {
    const sisiTerpanjang = Math.max(lebar, tinggi)
    if (sisiTerpanjang <= maks || sisiTerpanjang === 0) {
        return { lebar, tinggi }
    }
    const skala = maks / sisiTerpanjang
    return {
        lebar: Math.max(1, Math.round(lebar * skala)),
        tinggi: Math.max(1, Math.round(tinggi * skala)),
    }
}

/** Nama berkas hasil kompres: ekstensi diganti .jpg. */
export function namaBerkasJpeg(nama: string): string {
    const dasar = nama.replace(/\.[^.]+$/, '')
    return `${dasar || 'foto'}.jpg`
}

async function dekodeFoto(file: File): Promise<{ sumber: CanvasImageSource; lebar: number; tinggi: number; tutup?: () => void }> {
    if (typeof createImageBitmap === 'function') {
        // imageOrientation: hormati orientasi EXIF sebelum EXIF dibuang kompres.
        const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
        return { sumber: bitmap, lebar: bitmap.width, tinggi: bitmap.height, tutup: () => bitmap.close() }
    }
    const url = URL.createObjectURL(file)
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image()
            el.onload = () => resolve(el)
            el.onerror = () => reject(new Error('Foto tidak bisa dibaca'))
            el.src = url
        })
        return { sumber: img, lebar: img.naturalWidth, tinggi: img.naturalHeight }
    } finally {
        URL.revokeObjectURL(url)
    }
}

/**
 * Resize maks ±1920px lalu encode JPEG kualitas ±0,8.
 * Berkas bukan gambar, gagal dekode (mis. HEIC di sebagian browser),
 * atau hasil kompres tidak lebih kecil: berkas asli dikembalikan apa
 * adanya agar upload tetap jalan (fallback web).
 */
export async function kompresFoto(
    file: File,
    opsi: { ukuranMaks?: number; kualitas?: number } = {},
): Promise<File> {
    if (!file.type.startsWith('image/')) return file
    try {
        const { sumber, lebar, tinggi, tutup } = await dekodeFoto(file)
        try {
            const target = hitungUkuranKompres(lebar, tinggi, opsi.ukuranMaks ?? UKURAN_MAKS_FOTO)
            const canvas = document.createElement('canvas')
            canvas.width = target.lebar
            canvas.height = target.tinggi
            const ctx = canvas.getContext('2d')
            if (!ctx) return file
            ctx.drawImage(sumber, 0, 0, target.lebar, target.tinggi)
            const blob = await new Promise<Blob | null>((resolve) => {
                canvas.toBlob(resolve, 'image/jpeg', opsi.kualitas ?? KUALITAS_JPEG_FOTO)
            })
            if (!blob || blob.size === 0 || blob.size >= file.size) return file
            return new File([blob], namaBerkasJpeg(file.name), {
                type: 'image/jpeg',
                lastModified: file.lastModified,
            })
        } finally {
            tutup?.()
        }
    } catch {
        return file
    }
}

export interface HasilSiapkanFoto {
    /** Berkas yang dikirim: hasil kompres, atau asli bila dipilih/gagal kompres. */
    berkas: File
    /** Koordinat dari berkas asli (EXIF/OCR), null bila tidak ditemukan. */
    koordinat: string | null
    dikompres: boolean
}

/**
 * Siapkan foto untuk upload dengan urutan yang benar:
 * 1) ekstrak koordinat dari berkas asli (EXIF masih utuh),
 * 2) kompres (kecuali pengguna memilih foto asli).
 */
export async function siapkanFotoUpload(
    file: File,
    opsi: {
        fotoAsli?: boolean
        ekstrakKoordinat: (file: File) => Promise<string | null>
        kompres?: (file: File) => Promise<File>
    },
): Promise<HasilSiapkanFoto> {
    const koordinat = await opsi.ekstrakKoordinat(file)
    if (opsi.fotoAsli) {
        return { berkas: file, koordinat, dikompres: false }
    }
    const berkas = await (opsi.kompres ?? kompresFoto)(file)
    return { berkas, koordinat, dikompres: berkas !== file }
}

/** Ukuran berkas ringkas untuk keterangan di UI, mis. "4,2 MB". */
export function formatUkuranBerkas(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}
