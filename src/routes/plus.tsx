import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusPage } from '@/features/plus/PlusPage'

type PlusSearch = { bidang?: string }

/**
 * Rumah `arumanis+`: layout mandiri (tanpa sidebar aplikasi utama),
 * dibuka lewat pemilih tim di sidebar Arumanis.
 * Filter bidang hidup di URL (`?bidang=AMS`) supaya bisa dibagikan dan
 * terbawa antar halaman plus.
 */
export const Route = createFileRoute('/plus')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
    }),
    component: PlusRoute,
})

function PlusRoute() {
    const { bidang } = Route.useSearch()
    return <PlusPage bidang={bidang} />
}
