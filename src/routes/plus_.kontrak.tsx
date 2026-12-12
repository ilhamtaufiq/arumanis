import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusKontrak } from '@/features/plus/PlusKontrak'

/** Daftar kontrak di lingkungan arumanis+. */
export const Route = createFileRoute('/plus_/kontrak')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    component: PlusKontrak,
})
