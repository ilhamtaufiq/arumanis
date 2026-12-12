import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusButuhTindakan } from '@/features/plus/PlusButuhTindakan'
import type { PlusButuhTindakanSearch } from '@/features/plus/PlusButuhTindakan'

/** Butuh Tindakan di arumanis+; filter bidang/sumber/tingkat di URL. */
export const Route = createFileRoute('/plus_/butuh-tindakan')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusButuhTindakanSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
        sumber: typeof search.sumber === 'string' && search.sumber.trim() !== '' ? search.sumber : undefined,
        tingkat:
            search.tingkat === 'high' || search.tingkat === 'medium' || search.tingkat === 'low'
                ? search.tingkat
                : undefined,
    }),
    component: PlusButuhTindakanRoute,
})

function PlusButuhTindakanRoute() {
    const search = Route.useSearch()
    return <PlusButuhTindakan search={search} />
}
