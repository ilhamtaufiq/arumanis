import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusPengaturanBidang } from '@/features/plus/PlusPengaturanBidang'
import type { PlusPengaturanBidangSearch } from '@/features/plus/PlusPengaturanBidang'

/**
 * Pengaturan Bidang arumanis+ (khusus admin; penolakan non-admin
 * ditampilkan halaman ini sendiri). Pencarian/halaman di URL.
 */
export const Route = createFileRoute('/plus_/pengaturan-bidang')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusPengaturanBidangSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
        page: typeof search.page === 'number' && search.page > 1 ? Math.floor(search.page) : undefined,
    }),
    component: PlusPengaturanBidangRoute,
})

function PlusPengaturanBidangRoute() {
    const search = Route.useSearch()
    return <PlusPengaturanBidang search={search} />
}
