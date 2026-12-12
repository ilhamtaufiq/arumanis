import { redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-stores'

type RoleLike = string | { name: string }

export function isAdminUser(roles?: RoleLike[] | null): boolean {
    if (!roles?.length) return false
    return roles.some((role) => (typeof role === 'string' ? role : role.name) === 'admin')
}

export function requireAdmin() {
    const { auth } = useAuthStore.getState()
    if (!isAdminUser(auth?.user?.roles)) {
        throw redirect({ to: '/dashboard' })
    }
}
// Helper akses bidang per user (arumanis+) — implementasi murni di
// `@/lib/user-bidang` agar bisa diuji tanpa router; di-re-export di sini
// bersama helper auth lain.
export {
    bidangEfektif,
    bolehAksesBidang,
    resolveAksesBidang,
    saringBidangDiizinkan,
} from '@/lib/user-bidang'
export type { AksesBidang, BidangUser, ModeAksesBidang } from '@/lib/user-bidang'
