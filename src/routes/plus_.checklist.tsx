import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusChecklist } from '@/features/plus/PlusChecklist'
import type { PlusChecklistSearch } from '@/features/plus/PlusChecklist'

/** Checklist Pekerjaan di arumanis+; filter bidang/pencarian/sub kegiatan + riwayat di URL. */
export const Route = createFileRoute('/plus_/checklist')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusChecklistSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        kegiatan:
            typeof search.kegiatan === 'number' && search.kegiatan > 0 ? search.kegiatan : undefined,
        page: typeof search.page === 'number' && search.page > 0 ? search.page : undefined,
        riwayatQ:
            typeof search.riwayatQ === 'string' && search.riwayatQ.trim() !== ''
                ? search.riwayatQ
                : undefined,
        riwayatPage:
            typeof search.riwayatPage === 'number' && search.riwayatPage > 0
                ? search.riwayatPage
                : undefined,
    }),
    component: PlusChecklistRoute,
})

function PlusChecklistRoute() {
    const search = Route.useSearch()
    return <PlusChecklist search={search} />
}
