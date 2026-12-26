import { useEffect } from 'react'
import { useAuthStore } from '@/stores/auth-stores'
import { sendPresenceHeartbeat } from '../api/lounge'

/**
 * Heartbeat presence app-wide: selama pengguna login dan aplikasi arumanis
 * terbuka (klasik, arumanis+, mobile /m), kirim tanda "sedang membuka
 * arumanis" ke server agar Lounge bisa menampilkan siapa yang online dan
 * kapan terakhir terlihat. Tanpa keterangan halaman/aktivitas apa pun.
 *
 * Dipasang sekali di root dan digerbang status login. Penjaga tingkat modul
 * (refcount + jarak kirim minimum) memastikan tidak ada kiriman dobel bila
 * hook terpasang lebih dari sekali atau effect berjalan dua kali
 * (StrictMode). Kegagalan heartbeat senyap: tidak mengganggu UI.
 */

const INTERVAL_MS = 50_000
const JARAK_MINIMUM_MS = 20_000

let terpasang = 0
let timer: number | null = null
let terakhirKirim = 0

function kirim(paksa = false) {
    if (typeof document !== 'undefined' && document.hidden) return
    const sekarang = Date.now()
    if (!paksa && sekarang - terakhirKirim < JARAK_MINIMUM_MS) return
    terakhirKirim = sekarang
    // Senyap: presence tidak boleh mengganggu pekerjaan pengguna.
    void sendPresenceHeartbeat().catch(() => undefined)
}

function saatVisibilitasBerubah() {
    if (!document.hidden) kirim()
}

function saatKembaliOnline() {
    kirim(true)
}

function mulai() {
    kirim(true)
    timer = window.setInterval(() => kirim(), INTERVAL_MS)
    document.addEventListener('visibilitychange', saatVisibilitasBerubah)
    window.addEventListener('online', saatKembaliOnline)
}

function berhenti() {
    if (timer !== null) {
        window.clearInterval(timer)
        timer = null
    }
    document.removeEventListener('visibilitychange', saatVisibilitasBerubah)
    window.removeEventListener('online', saatKembaliOnline)
}

export function usePresenceHeartbeat() {
    const login = useAuthStore((s) => s.auth.user !== null)

    useEffect(() => {
        if (!login) return
        terpasang += 1
        if (terpasang === 1) mulai()
        return () => {
            terpasang -= 1
            if (terpasang === 0) berhenti()
        }
    }, [login])
}
