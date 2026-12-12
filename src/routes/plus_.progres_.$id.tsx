import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusProgresInput } from '@/features/plus/PlusProgresInput'

/** Editor progres mingguan satu paket di arumanis+ (gerbang bidang di halaman). */
export const Route = createFileRoute('/plus_/progres_/$id')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    component: PlusProgresInputRoute,
})

function PlusProgresInputRoute() {
    const { id } = Route.useParams()
    return <PlusProgresInput id={id} />
}
