import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusProgres } from '@/features/plus/PlusProgres'
import type { PlusProgresSearch } from '@/features/plus/PlusProgres'

/** Input Progres di arumanis+; filter bidang/pencarian/status/urut di URL. */
export const Route = createFileRoute('/plus_/progres')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusProgresSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        status:
            search.status === 'active' || search.status === 'canceled' || search.status === 'semua'
                ? search.status
                : undefined,
        fisik: search.fisik === 'saja' ? 'saja' : undefined,
        urut:
            search.urut === 'deviasi' ||
            search.urut === 'fisik' ||
            search.urut === 'pagu' ||
            search.urut === 'nama'
                ? search.urut
                : undefined,
        page: typeof search.page === 'number' && search.page > 0 ? search.page : undefined,
    }),
    component: PlusProgresRoute,
})

function PlusProgresRoute() {
    const search = Route.useSearch()
    return <PlusProgres search={search} />
}
