import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusSipdSync } from '@/features/plus/PlusSipdSync'
import type { PlusSipdSyncSearch } from '@/features/plus/PlusSipdSync'

/** Review sync sub kegiatan SIPD → Program Kegiatan di arumanis+. */
export const Route = createFileRoute('/plus_/sipd_/sync-kegiatan')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusSipdSyncSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
    }),
    component: PlusSipdSyncRoute,
})

function PlusSipdSyncRoute() {
    const search = Route.useSearch()
    return <PlusSipdSync search={search} />
}
