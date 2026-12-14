import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusPekerjaanList } from '@/features/plus/PlusPekerjaanList'
import type { PlusPekerjaanSearch } from '@/features/plus/PlusPekerjaanList'

/** Daftar pekerjaan di lingkungan arumanis+; filter/pencarian/halaman di URL. */
export const Route = createFileRoute('/plus_/pekerjaan/')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusPekerjaanSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        page: typeof search.page === 'number' && search.page > 1 ? Math.floor(search.page) : undefined,
        status:
            search.status === 'active' || search.status === 'canceled' || search.status === 'semua'
                ? search.status
                : undefined,
        kontrak: search.kontrak === 'sudah' || search.kontrak === 'belum' ? search.kontrak : undefined,
        sort: search.sort === 'pagu' || search.sort === 'nama_paket' ? search.sort : undefined,
        dir: search.dir === 'asc' || search.dir === 'desc' ? search.dir : undefined,
        tag: typeof search.tag === 'number' && search.tag > 0 ? Math.floor(search.tag) : undefined,
    }),
    component: PlusPekerjaanListRoute,
})

function PlusPekerjaanListRoute() {
    const search = Route.useSearch()
    return <PlusPekerjaanList search={search} />
}
