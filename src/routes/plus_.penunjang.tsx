import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusPenunjang } from '@/features/plus/PlusPenunjang'
import type { PlusPenunjangSearch } from '@/features/plus/PlusPenunjang'

/** Menu Penunjang arumanis+; filter bidang di URL seperti halaman SIPD plus. */
export const Route = createFileRoute('/plus_/penunjang')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusPenunjangSearch => ({
        bidang:
            typeof search.bidang === 'string' && search.bidang.trim() !== ''
                ? search.bidang
                : undefined,
    }),
    component: PlusPenunjangRoute,
})

function PlusPenunjangRoute() {
    const search = Route.useSearch()
    return <PlusPenunjang search={search} />
}
