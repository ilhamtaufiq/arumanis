import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusKualitasData } from '@/features/plus/PlusKualitasData'
import type { PlusKualitasDataSearch } from '@/features/plus/PlusKualitasData'
import { isIssueKualitasData } from '@/features/plus/monitoring-bidang'

/** Antrian Kualitas Data di arumanis+; filter bidang/kategori/pencarian/halaman di URL. */
export const Route = createFileRoute('/plus_/kualitas-data')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusKualitasDataSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        issue: isIssueKualitasData(search.issue) ? search.issue : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        page: typeof search.page === 'number' && search.page > 1 ? Math.floor(search.page) : undefined,
    }),
    component: PlusKualitasDataRoute,
})

function PlusKualitasDataRoute() {
    const search = Route.useSearch()
    return <PlusKualitasData search={search} />
}
