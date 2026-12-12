import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusSipd } from '@/features/plus/PlusSipd'
import type { PlusSipdSearch } from '@/features/plus/PlusSipd'

/** Sync SIPD (Penganggaran) di arumanis+; filter bidang/pencarian di URL. */
export const Route = createFileRoute('/plus_/sipd')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusSipdSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
    }),
    component: PlusSipdRoute,
})

function PlusSipdRoute() {
    const search = Route.useSearch()
    return <PlusSipd search={search} />
}
