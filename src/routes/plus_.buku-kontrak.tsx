import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusBukuKontrak } from '@/features/plus/PlusBukuKontrak'
import type { PlusBukuKontrakSearch } from '@/features/plus/PlusBukuKontrak'

/** Buku Kontrak di arumanis+ (khusus admin; penolakan di halaman). */
export const Route = createFileRoute('/plus_/buku-kontrak')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusBukuKontrakSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
    }),
    component: PlusBukuKontrakRoute,
})

function PlusBukuKontrakRoute() {
    const search = Route.useSearch()
    return <PlusBukuKontrak search={search} />
}
