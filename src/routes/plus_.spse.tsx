import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusSpse } from '@/features/plus/PlusSpse'
import type { PlusSpseSearch } from '@/features/plus/PlusSpse'

/**
 * Sync SPSE di arumanis+ (khusus admin; penolakan di halaman).
 * Parameter bookmarklet session diteruskan apa adanya seperti route klasik.
 */
export const Route = createFileRoute('/plus_/spse')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusSpseSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        match: typeof search.match === 'string' && search.match.trim() !== '' ? search.match : undefined,
        page: typeof search.page === 'number' && search.page > 0 ? search.page : undefined,
        spse_session: typeof search.spse_session === 'string' ? search.spse_session : undefined,
        spse_cookie: typeof search.spse_cookie === 'string' ? search.spse_cookie : undefined,
        spse_diagnose: typeof search.spse_diagnose === 'string' ? search.spse_diagnose : undefined,
    }),
    component: PlusSpseRoute,
})

function PlusSpseRoute() {
    const search = Route.useSearch()
    return <PlusSpse search={search} />
}
