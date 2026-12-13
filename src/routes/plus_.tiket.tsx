import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusTiket } from '@/features/plus/PlusTiket'
import type { PlusTiketSearch } from '@/features/plus/PlusTiket'

/** Tiket & Laporan di arumanis+; filter bidang/pencarian/status/kategori + detail tiket di URL. */
export const Route = createFileRoute('/plus_/tiket')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusTiketSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        status:
            search.status === 'aktif' ||
            search.status === 'open' ||
            search.status === 'pending' ||
            search.status === 'closed' ||
            search.status === 'semua'
                ? search.status
                : undefined,
        kategori:
            search.kategori === 'bug' ||
            search.kategori === 'request' ||
            search.kategori === 'lapangan' ||
            search.kategori === 'document' ||
            search.kategori === 'other'
                ? search.kategori
                : undefined,
        tiket: typeof search.tiket === 'number' && search.tiket > 0 ? search.tiket : undefined,
        page: typeof search.page === 'number' && search.page > 0 ? search.page : undefined,
    }),
    component: PlusTiketRoute,
})

function PlusTiketRoute() {
    const search = Route.useSearch()
    return <PlusTiket search={search} />
}
