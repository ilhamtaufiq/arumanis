import { createFileRoute, Outlet } from '@tanstack/react-router'
import { requireAdminMobileSession } from '@/lib/route-auth'
import { MobileShell } from '@/features/mobile/components/MobileShell'

/**
 * Area mobile (Capacitor dan browser ponsel): sesi sama dengan area
 * terautentikasi, tanpa sidebar. Hanya admin yang bisa membuka;
 * selain itu diarahkan ke halaman akses dibatasi (/m-dibatasi).
 */
export const Route = createFileRoute('/m')({
    beforeLoad: async () => {
        await requireAdminMobileSession()
    },
    component: () => (
        <MobileShell>
            <Outlet />
        </MobileShell>
    ),
})
