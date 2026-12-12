import { useMemo } from 'react'

import { useAuthStore } from '@/stores/auth-stores'
import { resolveAksesBidang } from '@/lib/user-bidang'
import type { AksesBidang } from '@/lib/user-bidang'
import { kodeBidangTampil, labelBidangPenuh } from '@/features/plus/format'

/**
 * Akses bidang user yang sedang masuk, dari sesi yang sudah ada.
 * Aturan mode (semua / terbatas / belum ditugaskan) dan kompatibilitas
 * `bidangs` absen vs `[]` ada di `@/lib/user-bidang`.
 */
export function useAksesBidang(): AksesBidang {
    const user = useAuthStore((s) => s.auth.user)
    return useMemo(() => resolveAksesBidang(user), [user])
}

/** Label lingkup gabungan: "seluruh bidang" / "semua bidang Anda" / bidang tunggal. */
export function labelGabunganBidang(akses: AksesBidang): string {
    if (akses.mode === 'semua') return 'seluruh bidang'
    if (akses.satuBidang) {
        const b = akses.bidangs[0]
        return b ? labelBidangPenuh(b.kode, b.nama) : 'bidang Anda'
    }
    return 'semua bidang Anda'
}

/** Kode bidang user untuk ditampilkan, mis. "AMS · PKP" ("Bangtah" untuk BANGTAH). */
export function labelKodeBidangUser(akses: AksesBidang): string {
    return akses.bidangs.map((b) => kodeBidangTampil(b.kode)).join(' · ')
}
