import { Capacitor } from '@capacitor/core'

/**
 * Jembatan shell Capacitor (aplikasi Android) untuk layar /m.
 *
 * Plugin resmi hanya dipakai saat berjalan di dalam shell native
 * (`Capacitor.isNativePlatform()`); di browser biasa pemanggil tetap
 * memakai jalur web yang sudah ada (input `capture="environment"` dan
 * `navigator.geolocation`), jadi perilaku web/desktop tidak berubah.
 * Plugin dimuat dinamis agar bundel web tidak ikut membawanya.
 *
 * Foto dari kamera native dikembalikan sebagai `File` biasa, sehingga
 * kompres sebelum upload (PR 1) dan antrean upload offline (PR 2)
 * bekerja persis sama seperti foto dari input file.
 */

/**
 * Versi shell minimum yang didukung frontend ini. Shell di bawah versi
 * ini menampilkan pesan perbarui aplikasi (lihat ShellNative). Naikkan
 * bersama versionName di android/app/build.gradle bila shell berubah
 * dengan cara yang mengharuskan pengguna memperbarui aplikasi.
 */
export const VERSI_SHELL_MINIMUM = '1.1.0'

/** True hanya di dalam aplikasi Android (shell Capacitor), bukan browser. */
export function apakahNative(): boolean {
    return Capacitor.isNativePlatform()
}

/** Bandingkan versi "1.10.0" secara numerik per segmen; segmen hilang = 0. */
export function bandingVersi(a: string, b: string): number {
    const segmen = (v: string) => v.split('.').map((s) => Number.parseInt(s, 10) || 0)
    const sa = segmen(a)
    const sb = segmen(b)
    for (let i = 0; i < Math.max(sa.length, sb.length); i++) {
        const selisih = (sa[i] ?? 0) - (sb[i] ?? 0)
        if (selisih !== 0) return selisih
    }
    return 0
}

/** Shell perlu diperbarui bila versinya di bawah versi minimum. */
export function shellPerluDiperbarui(
    versiShell: string | null | undefined,
    minimum: string = VERSI_SHELL_MINIMUM,
): boolean {
    if (!versiShell) return false
    return bandingVersi(versiShell, minimum) < 0
}

export type JenisGalatNative = 'batal' | 'izin' | 'lain'

/** Klasifikasikan galat plugin: pengguna membatalkan, izin ditolak, atau lain. */
export function jenisGalatNative(galat: unknown): JenisGalatNative {
    const pesan = galat instanceof Error ? galat.message : String(galat ?? '')
    if (/cancel/i.test(pesan)) return 'batal'
    if (/permission|denied|not authorized/i.test(pesan)) return 'izin'
    return 'lain'
}

/**
 * Ambil foto dengan kamera native. Mengembalikan File JPEG asli dari
 * kamera (belum dikompres; kompres urusan pemanggil), atau null bila
 * pengguna membatalkan. Melempar Error berbahasa Indonesia bila izin
 * kamera ditolak atau kamera gagal.
 */
export async function ambilFotoNative(): Promise<File | null> {
    const { Camera } = await import('@capacitor/camera')
    const izin = await Camera.requestPermissions({ permissions: ['camera'] })
    if (izin.camera !== 'granted' && izin.camera !== 'limited') {
        throw new Error('Izin kamera ditolak. Izinkan akses kamera untuk aplikasi arumanis di pengaturan HP, lalu coba lagi.')
    }
    let hasil
    try {
        hasil = await Camera.takePhoto({
            quality: 100,
            // Tanpa koreksi orientasi dan kualitas penuh, berkas asli
            // kamera dipertahankan apa adanya termasuk EXIF GPS-nya;
            // orientasi dihormati saat kompres/pratinjau di webview.
            correctOrientation: false,
            saveToGallery: false,
            editable: 'no',
        })
    } catch (galat) {
        if (jenisGalatNative(galat) === 'batal') return null
        if (jenisGalatNative(galat) === 'izin') {
            throw new Error('Izin kamera ditolak. Izinkan akses kamera untuk aplikasi arumanis di pengaturan HP, lalu coba lagi.')
        }
        throw new Error('Kamera tidak bisa dibuka. Coba lagi.')
    }
    if (!hasil.webPath) {
        throw new Error('Foto dari kamera tidak bisa dibaca. Coba lagi.')
    }
    const respons = await fetch(hasil.webPath)
    const blob = await respons.blob()
    return new File([blob], `foto-${Date.now()}.jpg`, {
        type: blob.type || 'image/jpeg',
        lastModified: Date.now(),
    })
}

/**
 * Ambil koordinat GPS native. Melempar Error berbahasa Indonesia bila
 * izin lokasi ditolak atau posisi tidak didapat.
 */
export async function ambilKoordinatNative(): Promise<{ latitude: number; longitude: number }> {
    const { Geolocation } = await import('@capacitor/geolocation')
    const izin = await Geolocation.requestPermissions({ permissions: ['location'] })
    if (izin.location !== 'granted') {
        throw new Error('Izin lokasi ditolak. Izinkan akses lokasi untuk aplikasi arumanis di pengaturan HP, lalu coba lagi.')
    }
    try {
        const posisi = await Geolocation.getCurrentPosition({
            enableHighAccuracy: true,
            timeout: 15000,
        })
        return { latitude: posisi.coords.latitude, longitude: posisi.coords.longitude }
    } catch (galat) {
        if (jenisGalatNative(galat) === 'izin') {
            throw new Error('Izin lokasi ditolak. Izinkan akses lokasi untuk aplikasi arumanis di pengaturan HP, lalu coba lagi.')
        }
        throw new Error('Lokasi tidak bisa diambil. Pastikan GPS aktif lalu coba lagi.')
    }
}
