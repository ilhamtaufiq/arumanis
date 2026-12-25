import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from '@tanstack/react-router'
import { VERSI_SHELL_MINIMUM, apakahNative, shellPerluDiperbarui } from '../lib/native-shell'

/**
 * Perilaku shell Capacitor di dalam /m; di browser biasa komponen ini
 * tidak melakukan apa-apa dan tidak merender apa pun.
 *
 * - Tombol kembali Android: kembali di dalam aplikasi (riwayat
 *   webview), dari layar mana pun selain beranda /m kembali ke /m,
 *   dan di /m tidak keluar aplikasi.
 * - Status bar mengikuti tema terang/gelap aplikasi.
 * - Shell di bawah versi minimum menampilkan pesan perbarui aplikasi.
 */
export function ShellNative() {
    const [versiLama, setVersiLama] = useState<string | null>(null)
    const path = useLocation({ select: (l) => l.pathname })
    const pathRef = useRef(path)
    pathRef.current = path
    const navigate = useNavigate()

    useEffect(() => {
        if (!apakahNative()) return
        let dibersihkan = false
        const lepas: Array<() => void> = []

        void (async () => {
            const [{ App }, { StatusBar, Style }] = await Promise.all([
                import('@capacitor/app'),
                import('@capacitor/status-bar'),
            ])
            if (dibersihkan) return

            const info = await App.getInfo().catch(() => null)
            if (!dibersihkan && info && shellPerluDiperbarui(info.version)) {
                setVersiLama(info.version)
            }

            const pegangan = await App.addListener('backButton', ({ canGoBack }) => {
                if (canGoBack) {
                    window.history.back()
                } else if (pathRef.current !== '/m' && pathRef.current !== '/m/') {
                    void navigate({ to: '/m' as never })
                }
                // Di beranda /m tombol kembali tidak mengeluarkan
                // pengguna dari aplikasi.
            })
            lepas.push(() => void pegangan.remove())

            // Status bar mengikuti tema: warna latar sama dengan token
            // --background .m-theme (terang #f8fafc, gelap #0f1419).
            const terapkanTema = () => {
                const gelap = document.documentElement.classList.contains('dark')
                void StatusBar.setStyle({ style: gelap ? Style.Dark : Style.Light }).catch(() => undefined)
                void StatusBar.setBackgroundColor({ color: gelap ? '#0f1419' : '#f8fafc' }).catch(() => undefined)
            }
            terapkanTema()
            const pengamat = new MutationObserver(terapkanTema)
            pengamat.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
            lepas.push(() => pengamat.disconnect())
        })()

        return () => {
            dibersihkan = true
            lepas.forEach((fn) => fn())
        }
        // navigate stabil dari router; efek hanya dipasang sekali.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    if (!versiLama) return null
    return (
        <div
            role="alert"
            className="border-b border-border bg-primary-container px-4 py-2.5 text-center text-sm font-medium text-on-primary-container"
            style={{ paddingTop: 'calc(0.625rem + env(safe-area-inset-top))' }}
        >
            Versi aplikasi arumanis Anda ({versiLama}) sudah lama. Perbarui aplikasi ke versi{' '}
            {VERSI_SHELL_MINIMUM} atau lebih baru agar kamera, GPS, dan fitur terbaru tetap berjalan.
        </div>
    )
}
