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

export type NamaPluginNative = 'App' | 'StatusBar' | 'Geolocation' | 'Camera' | 'SocialLogin' | 'DocumentScanner'

/**
 * True hanya bila plugin benar-benar terpasang di APK yang sedang
 * berjalan. APK lama bisa memuat frontend baru dari server tanpa
 * plugin native-nya; memanggil plugin yang tidak ada melempar galat
 * mentah Capacitor ("plugin is not implemented") yang menjadi
 * unhandled rejection dan masuk log error pengguna. Semua pemanggilan
 * plugin wajib dijaga fungsi ini dulu, lalu jatuh ke jalur web atau
 * diam saja bila plugin tidak ada.
 */
export function pluginNativeTersedia(nama: NamaPluginNative): boolean {
    return apakahNative() && Capacitor.isPluginAvailable(nama)
}

/** Plugin Camera terpasang di APK; tombol kamera native hanya bila true. */
export function kameraNativeTersedia(): boolean {
    return pluginNativeTersedia('Camera')
}

/** Plugin Geolocation terpasang di APK; selain itu pakai navigator.geolocation. */
export function geolocationNativeTersedia(): boolean {
    return pluginNativeTersedia('Geolocation')
}

/** Plugin SocialLogin terpasang di APK; login Google native hanya bila true. */
export function loginGoogleNativeTersedia(): boolean {
    return pluginNativeTersedia('SocialLogin')
}

/**
 * Login Google native lewat Credential Manager Android: pemilih akun
 * bawaan sistem di dalam aplikasi, tanpa membuka browser. Mengembalikan
 * ID token Google untuk diverifikasi backend, atau null bila pengguna
 * membatalkan. `webClientId` adalah web client ID (audience token),
 * bukan client ID Android.
 */
export async function loginGoogleNative(webClientId: string): Promise<string | null> {
    if (!loginGoogleNativeTersedia()) {
        throw new Error('Login Google di aplikasi belum tersedia di versi aplikasi ini. Perbarui aplikasi, atau masuk dengan email.')
    }
    const { SocialLogin } = await import('@capgo/capacitor-social-login')
    await SocialLogin.initialize({ google: { webClientId, mode: 'online' } })
    try {
        const hasil = await SocialLogin.login({ provider: 'google', options: {} })
        if (hasil.provider !== 'google' || hasil.result.responseType !== 'online' || !hasil.result.idToken) {
            throw new Error('Login Google gagal. Coba lagi, atau masuk dengan email.')
        }
        return hasil.result.idToken
    } catch (galat) {
        if (jenisGalatNative(galat) === 'batal') return null
        if (galat instanceof Error && galat.message.startsWith('Login Google')) throw galat
        throw new Error('Login Google gagal. Coba lagi, atau masuk dengan email.')
    }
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

export type JenisGalatNative = 'batal' | 'izin' | 'tidak-tersedia' | 'lain'

/** Klasifikasikan galat plugin: batal, izin ditolak, plugin tidak ada, atau lain. */
export function jenisGalatNative(galat: unknown): JenisGalatNative {
    const pesan = galat instanceof Error ? galat.message : String(galat ?? '')
    if (/cancel/i.test(pesan)) return 'batal'
    if (/not implemented|not available|unavailable/i.test(pesan)) return 'tidak-tersedia'
    if (/permission|denied|not authorized/i.test(pesan)) return 'izin'
    return 'lain'
}

const PESAN_KAMERA_TIDAK_TERSEDIA =
    'Kamera aplikasi belum tersedia di versi aplikasi ini. Ambil foto lewat tombol Ambil foto.'
const PESAN_IZIN_KAMERA =
    'Izin kamera ditolak. Izinkan akses kamera untuk aplikasi arumanis di pengaturan HP, lalu coba lagi.'

/**
 * Ambil foto dengan kamera native. Mengembalikan File JPEG asli dari
 * kamera (belum dikompres; kompres urusan pemanggil), atau null bila
 * pengguna membatalkan. Melempar Error berbahasa Indonesia bila izin
 * kamera ditolak atau kamera gagal.
 */
/**
 * Minta izin kamera Android lewat plugin sebelum getUserMedia di WebView.
 * WebView hanya meneruskan permintaan izin web ke Android bila izin
 * runtime aplikasi sudah diberikan; tanpa langkah ini kamera langsung
 * scan dokumen gagal dibuka di HP asli walau plugin Camera terpasang.
 * Mengembalikan true bila izin diberikan. Di luar shell native atau
 * plugin tidak ada, mengembalikan true supaya jalur web tidak berubah.
 */
export async function izinKameraNative(): Promise<boolean> {
    if (!kameraNativeTersedia()) return true
    try {
        const { Camera } = await import('@capacitor/camera')
        const izin = await Camera.requestPermissions({ permissions: ['camera'] })
        return izin.camera === 'granted' || izin.camera === 'limited'
    } catch {
        return false
    }
}

export async function ambilFotoNative(): Promise<File | null> {
    // Jangan panggil plugin yang tidak terpasang di APK: galat mentahnya
    // tidak boleh sampai ke pengguna.
    if (!kameraNativeTersedia()) {
        throw new Error(PESAN_KAMERA_TIDAK_TERSEDIA)
    }
    const { Camera } = await import('@capacitor/camera')
    let izin
    try {
        izin = await Camera.requestPermissions({ permissions: ['camera'] })
    } catch (galat) {
        if (jenisGalatNative(galat) === 'tidak-tersedia') {
            throw new Error(PESAN_KAMERA_TIDAK_TERSEDIA)
        }
        if (jenisGalatNative(galat) === 'izin') throw new Error(PESAN_IZIN_KAMERA)
        throw new Error('Kamera tidak bisa dibuka. Ambil foto lewat tombol Ambil foto.')
    }
    if (izin.camera !== 'granted' && izin.camera !== 'limited') {
        throw new Error(PESAN_IZIN_KAMERA)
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
        if (jenisGalatNative(galat) === 'tidak-tersedia') {
            throw new Error(PESAN_KAMERA_TIDAK_TERSEDIA)
        }
        if (jenisGalatNative(galat) === 'izin') throw new Error(PESAN_IZIN_KAMERA)
        throw new Error('Kamera tidak bisa dibuka. Ambil foto lewat tombol Ambil foto.')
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
const PESAN_LOKASI_TIDAK_TERSEDIA =
    'GPS aplikasi belum tersedia di versi aplikasi ini. Perbarui aplikasi arumanis lalu coba lagi.'
const PESAN_IZIN_LOKASI =
    'Izin lokasi ditolak. Izinkan akses lokasi untuk aplikasi arumanis di pengaturan HP, lalu coba lagi.'

export async function ambilKoordinatNative(): Promise<{ latitude: number; longitude: number }> {
    // Jangan panggil plugin yang tidak terpasang di APK lama; pemanggil
    // yang bisa jatuh ke navigator.geolocation menjaga dengan
    // geolocationNativeTersedia() sebelum sampai sini.
    if (!geolocationNativeTersedia()) {
        throw new Error(PESAN_LOKASI_TIDAK_TERSEDIA)
    }
    const { Geolocation } = await import('@capacitor/geolocation')
    let izin
    try {
        izin = await Geolocation.requestPermissions({ permissions: ['location'] })
    } catch (galat) {
        if (jenisGalatNative(galat) === 'tidak-tersedia') {
            throw new Error(PESAN_LOKASI_TIDAK_TERSEDIA)
        }
        if (jenisGalatNative(galat) === 'izin') throw new Error(PESAN_IZIN_LOKASI)
        throw new Error('Lokasi tidak bisa diambil. Pastikan GPS aktif lalu coba lagi.')
    }
    if (izin.location !== 'granted') {
        throw new Error(PESAN_IZIN_LOKASI)
    }
    try {
        const posisi = await Geolocation.getCurrentPosition({
            enableHighAccuracy: true,
            timeout: 15000,
        })
        return { latitude: posisi.coords.latitude, longitude: posisi.coords.longitude }
    } catch (galat) {
        if (jenisGalatNative(galat) === 'tidak-tersedia') {
            throw new Error(PESAN_LOKASI_TIDAK_TERSEDIA)
        }
        if (jenisGalatNative(galat) === 'izin') throw new Error(PESAN_IZIN_LOKASI)
        throw new Error('Lokasi tidak bisa diambil. Pastikan GPS aktif lalu coba lagi.')
    }
}

/** Plugin DocumentScanner (ML Kit) terpasang di APK; scan native hanya bila true. */
export function scanNativeTersedia(): boolean {
    return pluginNativeTersedia('DocumentScanner')
}

/**
 * Buka scanner dokumen native (ML Kit di Android, VisionKit di iOS):
 * deteksi tepi ML di HP, jepret otomatis, koreksi perspektif, filter
 * dan pembersihan noda/jari dari Google. Mengembalikan halaman yang
 * sudah lurus sebagai Blob JPEG; array kosong bila pengguna batal.
 */
export async function scanDokumenNative(): Promise<Blob[]> {
    if (!scanNativeTersedia()) {
        throw new Error('Scanner native tidak tersedia di aplikasi ini.')
    }
    const { DocumentScanner, ResponseType, ScannerMode } = await import(
        '@capgo/capacitor-document-scanner'
    )
    const hasil = await DocumentScanner.scanDocument({
        maxNumDocuments: 20,
        responseType: ResponseType.Base64,
        scannerMode: ScannerMode.Full,
        croppedImageQuality: 92,
    })
    const gambar = hasil.scannedImages ?? []
    return gambar.map((b64) => {
        const bersih = b64.replace(/^data:image\/\w+;base64,/, '')
        const biner = atob(bersih)
        const byte = new Uint8Array(biner.length)
        for (let i = 0; i < biner.length; i++) byte[i] = biner.charCodeAt(i)
        return new Blob([byte], { type: 'image/jpeg' })
    })
}
