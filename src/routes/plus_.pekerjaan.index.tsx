import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusPekerjaanList } from '@/features/plus/PlusPekerjaanList'

/** Daftar pekerjaan di lingkungan arumanis+. */
export const Route = createFileRoute('/plus_/pekerjaan/')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    component: PlusPekerjaanList,
})
