import { createFileRoute, redirect } from '@tanstack/react-router'

// Route /tools lama kosong (hanya Outlet tanpa route anak).
// Bookmark/tautan lama diarahkan ke dashboard.
export const Route = createFileRoute('/tools')({
    beforeLoad: () => {
        throw redirect({ to: '/dashboard' })
    },
})
