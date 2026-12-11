import { createFileRoute } from '@tanstack/react-router'
import { requireAuthenticatedSession } from '@/lib/route-auth'
import { PlusPage } from '@/features/plus/PlusPage'

/**
 * Rumah `arumanis+`: layout mandiri (tanpa sidebar aplikasi utama),
 * dibuka lewat pemilih tim di sidebar Arumanis.
 */
export const Route = createFileRoute('/plus')({
    beforeLoad: async () => {
        await requireAuthenticatedSession()
    },
    component: PlusPage,
})
