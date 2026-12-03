import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getLoungeEvents } from '../api/lounge'
import { isLoungeQuery } from '../lib/query-keys'

const JEDA_AWAL_MS = 2_000
const JEDA_MAKS_MS = 20_000
/** Lama satu long-poll ditahan server. */
const TUNGGU_DETIK = 20

/**
 * Langganan event Lounge lewat long-poll ke `/api/lounge/events`.
 *
 * Setiap event (story, like, komentar, pengumuman) menyegarkan seluruh query
 * Lounge. Saat koneksi gagal, jeda naik berlipat sampai 20 detik, lalu pulih
 * sendiri ketika server kembali. Request yang tertahan dibatalkan saat unmount.
 */
export function useLoungeRealtime(enabled = true) {
    const qc = useQueryClient()
    const seqRef = useRef(0)

    useEffect(() => {
        if (!enabled) return

        let berhenti = false
        let controller: AbortController | null = null
        let jeda = JEDA_AWAL_MS
        let responsPertama = true

        const segarkan = () =>
            qc.invalidateQueries({ predicate: (q) => isLoungeQuery(q.queryKey) })

        const jalan = async () => {
            while (!berhenti) {
                controller = new AbortController()
                try {
                    const res = await getLoungeEvents(seqRef.current, TUNGGU_DETIK, controller.signal)
                    if (berhenti) return
                    seqRef.current = res.seq
                    // Muat awal cukup menyesuaikan posisi; event lama tidak diputar ulang.
                    if (responsPertama) {
                        responsPertama = false
                    } else if (res.events.length > 0) {
                        await segarkan()
                    }
                    jeda = JEDA_AWAL_MS
                } catch {
                    if (berhenti) return
                    await new Promise((resolve) => setTimeout(resolve, jeda))
                    jeda = Math.min(jeda * 2, JEDA_MAKS_MS)
                }
            }
        }

        const saatOnline = () => {
            jeda = JEDA_AWAL_MS
            void segarkan()
        }
        const saatTerlihat = () => {
            if (document.visibilityState === 'visible') void segarkan()
        }

        void jalan()
        window.addEventListener('online', saatOnline)
        document.addEventListener('visibilitychange', saatTerlihat)

        return () => {
            berhenti = true
            controller?.abort()
            window.removeEventListener('online', saatOnline)
            document.removeEventListener('visibilitychange', saatTerlihat)
        }
    }, [enabled, qc])
}
