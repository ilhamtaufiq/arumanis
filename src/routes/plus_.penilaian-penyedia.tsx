import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusPenilaian } from '@/features/plus/PlusPenilaian'
import type { PlusPenilaianSearch } from '@/features/plus/PlusPenilaian'

/** Penilaian Penyedia (+ Pengawas) di arumanis+; filter bidang/pencarian/status/peran di URL. */
export const Route = createFileRoute('/plus_/penilaian-penyedia')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusPenilaianSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        status:
            search.status === 'belum' ||
            search.status === 'sudah' ||
            search.status === 'tidak_ditemukan' ||
            search.status === 'semua'
                ? search.status
                : undefined,
        page: typeof search.page === 'number' && search.page > 0 ? search.page : undefined,
        peran:
            search.peran === 'pengawas' || search.peran === 'konsultan_pengawas'
                ? search.peran
                : undefined,
    }),
    component: PlusPenilaianRoute,
})

function PlusPenilaianRoute() {
    const search = Route.useSearch()
    return <PlusPenilaian search={search} />
}
