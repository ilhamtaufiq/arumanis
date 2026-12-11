import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusPekerjaanDetail } from '@/features/plus/PlusPekerjaanDetail'

/** Detail paket di lingkungan arumanis+ (tanpa sidebar aplikasi utama). */
export const Route = createFileRoute('/plus_/pekerjaan/$id')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    component: PlusPekerjaanDetailRoute,
})

function PlusPekerjaanDetailRoute() {
    const { id } = Route.useParams()
    return <PlusPekerjaanDetail id={id} />
}
