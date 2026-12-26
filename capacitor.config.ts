import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Aplikasi mobile memuat server (bukan file lokal) supaya cookie sesi BFF tetap berjalan seperti di web.
 * Alamat default https://arumanis.cianjur.space/m (frontend). Bisa diganti lewat CAPACITOR_SERVER_URL.
 *
 * webDir hanya folder shell minimal, BUKAN dist frontend:
 * aplikasi dimuat dari server, jadi menyalin dist utuh (termasuk
 * public/ belasan MB) ke APK hanya membesarkan ukuran tanpa dipakai.
 */
// Frontend. Backend (apiamis.cianjur.space) dipanggil lewat BFF di origin yang sama, jadi tidak diatur di sini.
const serverUrl = process.env.CAPACITOR_SERVER_URL ?? 'https://arumanis.cianjur.space/m'

/**
 * server.url hanya origin, path awal dipindah ke appStartPath. Path di
 * server.url membuat bridge Android jatuh ke fallback origin dan navigasi
 * tab /m/* di WebView bisa gagal lalu menampilkan halaman offline shell,
 * padahal server sehat. appStartPath didukung Capacitor sejak 7.3.
 */
const parsedServerUrl = serverUrl ? new URL(serverUrl) : null

const config: CapacitorConfig = {
    appId: 'space.cianjur.arumanis',
    appName: 'arumanis',
    webDir: 'capacitor-shell',
    server: parsedServerUrl
        ? {
            url: parsedServerUrl.origin,
            appStartPath: parsedServerUrl.pathname,
            cleartext: parsedServerUrl.protocol === 'http:',
            // errorPath sengaja tidak dipasang: halaman offline shell
            // menutupi error main-frame asli di WebView (tab selain
            // Beranda tampil "Tidak ada koneksi" padahal server sehat).
            // Tanpa errorPath, WebView menampilkan error aslinya.
        }
        : undefined,
    plugins: {
        // Nilai awal sebelum frontend jalan; sesudah itu status bar
        // mengikuti tema terang/gelap aplikasi (ShellNative).
        StatusBar: {
            style: 'LIGHT',
            backgroundColor: '#f8fafc',
        },
    },
}

export default config
