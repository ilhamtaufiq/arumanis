import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusUsulan } from '@/features/plus/PlusUsulan'
import type { PlusUsulanSearch } from '@/features/plus/PlusUsulan'

/** Usulan Kegiatan di arumanis+ (khusus AMS/admin); filter bidang/pencarian/sub-bidang di URL. */
export const Route = createFileRoute('/plus_/usulan-kegiatan')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusUsulanSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        sub: search.sub === 'air minum' || search.sub === 'sanitasi' ? search.sub : undefined,
        page: typeof search.page === 'number' && search.page > 0 ? search.page : undefined,
    }),
    component: PlusUsulanRoute,
})

function PlusUsulanRoute() {
    const search = Route.useSearch()
    return <PlusUsulan search={search} />
}
