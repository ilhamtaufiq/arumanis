import { useMemo } from 'react'

import { useAuthStore } from '@/stores/auth-stores'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import { usePaketBidang } from '@/features/plus/use-paket-bidang'
import type { IdLingkup } from '@/features/plus/lapangan-bidang'

/** Peran user untuk gerbang admin/manager halaman plus paket C. */
export function usePeranPlus() {
    const user = useAuthStore((s) => s.auth.user)
    const akses = useAksesBidang()
    const isManager = user?.roles?.some((role) => role === 'manager') ?? false
    return { isAdmin: akses.isAdmin, isManager, adminAtauManager: akses.isAdmin || isManager }
}

/**
 * Irisan id paket lingkup bidang halaman (TA aktif), pola paket A/B:
 * daftar paket diambil per kode bidang lingkup dari
 * `GET /pekerjaan?bidang=<kode>`. `idLingkup = null` berarti tanpa
 * saringan (admin gabungan seluruh bidang / API lama). Selama daftar paket
 * lingkup belum tiba `siap` false — halaman menampilkan skeleton, bukan
 * daftar kosong atau baris bidang lain yang berkedip.
 */
export function useIdLingkupPaket(aktif: string | null, enabled = true) {
    const akses = useAksesBidang()
    const { tahunAnggaran } = useAppSettingsValues()
    const perluSaring = akses.mode === 'terbatas' || aktif !== null
    const paketQuery = usePaketBidang({
        tahun: tahunAnggaran,
        akses,
        aktif,
        enabled: enabled && perluSaring,
    })
    const idLingkup: IdLingkup = useMemo(() => {
        if (!perluSaring) return null
        return new Set(paketQuery.rows.map((p) => p.id))
    }, [perluSaring, paketQuery.rows])
    return {
        idLingkup,
        perluSaring,
        siap: !perluSaring || paketQuery.isSuccess,
        paketRows: paketQuery.rows,
        paketQuery,
        tahunAnggaran,
    }
}
