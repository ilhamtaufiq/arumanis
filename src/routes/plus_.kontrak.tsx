import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusKontrak } from '@/features/plus/PlusKontrak'
import type { PlusKontrakSearch } from '@/features/plus/PlusKontrak'

/** Daftar kontrak di lingkungan arumanis+; filter/pencarian/halaman di URL. */
export const Route = createFileRoute('/plus_/kontrak')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusKontrakSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        page: typeof search.page === 'number' && search.page > 1 ? Math.floor(search.page) : undefined,
    }),
    component: PlusKontrakRoute,
})

function PlusKontrakRoute() {
    const search = Route.useSearch()
    return <PlusKontrak search={search} />
}
