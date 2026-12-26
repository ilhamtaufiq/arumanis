import { createFileRoute, redirect } from '@tanstack/react-router'
import { fetchSession } from '@/lib/auth-session'
import { isAdminUser } from '@/lib/auth-utils'
import { AksesDibatasiScreen } from '@/features/mobile/screens/AksesDibatasiScreen'

/**
 * Halaman akses dibatasi arumanis mobile. Di luar area /m agar tidak
 * terkena guard admin dan tidak berputar: belum masuk ke login mobile,
 * admin langsung ke beranda mobile, selain itu halaman ini tampil.
 */
export const Route = createFileRoute('/m-dibatasi')({
    beforeLoad: async () => {
        const session = await fetchSession()
        if (!session?.user) {
            throw redirect({ to: '/masuk', search: { redirect: '/m' }, replace: true })
        }
        if (isAdminUser(session.user.roles)) {
            throw redirect({ to: '/m', replace: true })
        }
    },
    component: AksesDibatasiScreen,
})
