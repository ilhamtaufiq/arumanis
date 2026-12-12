import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusKontrakDetail } from '@/features/plus/PlusKontrakDetail'
import type { PlusKontrakDetailSearch } from '@/features/plus/PlusKontrakDetail'

/**
 * Detail kontrak di lingkungan arumanis+.
 * Search (bidang/q/page) adalah state daftar kontrak yang terbawa,
 * supaya tombol kembali memulihkan daftar persis seperti sebelumnya.
 */
export const Route = createFileRoute('/plus_/kontrak_/$id')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusKontrakDetailSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        page: typeof search.page === 'number' && search.page > 1 ? Math.floor(search.page) : undefined,
    }),
    component: PlusKontrakDetailRoute,
})

function PlusKontrakDetailRoute() {
    const { id } = Route.useParams()
    const search = Route.useSearch()
    return <PlusKontrakDetail id={id} search={search} />
}
