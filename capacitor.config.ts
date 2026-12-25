import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Aplikasi mobile memuat server (bukan file lokal) supaya cookie sesi BFF tetap berjalan seperti di web.
 * Alamat default https://arumanis.cianjur.space/m (frontend). Bisa diganti lewat CAPACITOR_SERVER_URL.
 *
 * webDir hanya folder shell minimal (halaman offline) sebagai fallback
 * bila server tidak terjangkau (server.errorPath), BUKAN dist frontend:
 * aplikasi dimuat dari server, jadi menyalin dist utuh (termasuk
 * public/ belasan MB) ke APK hanya membesarkan ukuran tanpa dipakai.
 */
// Frontend. Backend (apiamis.cianjur.space) dipanggil lewat BFF di origin yang sama, jadi tidak diatur di sini.
const serverUrl = process.env.CAPACITOR_SERVER_URL ?? 'https://arumanis.cianjur.space/m'

const config: CapacitorConfig = {
    appId: 'space.cianjur.arumanis',
    appName: 'arumanis',
    webDir: 'capacitor-shell',
    server: serverUrl
        ? { url: serverUrl, cleartext: serverUrl.startsWith('http://'), errorPath: 'index.html' }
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
