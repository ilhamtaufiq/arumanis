import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusSipdRincian } from '@/features/plus/PlusSipdRincian'
import type { PlusSipdRincianSearch } from '@/features/plus/PlusSipdRincian'

/** Rincian belanja SIPD di arumanis+ (pola underscore: bersaudara dengan daftar). */
export const Route = createFileRoute('/plus_/sipd_/$idSubBl')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    validateSearch: (search: Record<string, unknown>): PlusSipdRincianSearch => ({
        bidang: typeof search.bidang === 'string' && search.bidang.trim() !== '' ? search.bidang : undefined,
    }),
    component: PlusSipdRincianRoute,
})

function PlusSipdRincianRoute() {
    const { idSubBl } = Route.useParams()
    const search = Route.useSearch()
    return <PlusSipdRincian idSubBl={idSubBl} search={search} />
}
