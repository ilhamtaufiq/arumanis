import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusKeuangan } from '@/features/plus/PlusKeuangan'
import type { PlusKeuanganSearch } from '@/features/plus/PlusKeuangan'

/** SP2D & Fisik-Keuangan di arumanis+; filter bidang/pencarian/serapan/urut di URL. */
export const Route = createFileRoute('/plus_/keuangan')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusKeuanganSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        serapan:
            search.serapan === 'tanpa-kontrak' ||
            search.serapan === 'belum' ||
            search.serapan === 'berjalan' ||
            search.serapan === 'lunas'
                ? search.serapan
                : undefined,
        urut:
            search.urut === 'sp2d' ||
            search.urut === 'selisih' ||
            search.urut === 'pagu' ||
            search.urut === 'nama'
                ? search.urut
                : undefined,
        page: typeof search.page === 'number' && search.page > 0 ? search.page : undefined,
    }),
    component: PlusKeuanganRoute,
})

function PlusKeuanganRoute() {
    const search = Route.useSearch()
    return <PlusKeuangan search={search} />
}
