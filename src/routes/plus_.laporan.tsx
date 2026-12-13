import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusLaporan } from '@/features/plus/PlusLaporan'
import type { PlusLaporanSearch } from '@/features/plus/PlusLaporan'

/** Laporan & Rekap di arumanis+; filter bidang/tahun di URL. */
export const Route = createFileRoute('/plus_/laporan')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusLaporanSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        tahun: typeof search.tahun === 'string' && /^\d{4}$/.test(search.tahun) ? search.tahun : undefined,
    }),
    component: PlusLaporanRoute,
})

function PlusLaporanRoute() {
    const search = Route.useSearch()
    return <PlusLaporan search={search} />
}
