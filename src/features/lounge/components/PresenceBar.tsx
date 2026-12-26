import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Users } from 'lucide-react'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'
import { getPresence, type PresenceUser } from '../api/lounge'
import { kelompokkanPresence, labelRolePresence, formatTerakhirTerlihat } from '../lib/presence'
import { loungeKeys } from '../lib/query-keys'
import { waktuLengkap } from '../lib/waktu-relatif'

const AVATAR_MAKS = 5

function AvatarPresence({
    user,
    className,
}: {
    user: PresenceUser
    className?: string
}) {
    return (
        <span className={cn('relative shrink-0', className)}>
            <UserAvatar
                id={user.id}
                name={user.name}
                avatar={user.avatar}
                className="h-9 w-9 ring-2 ring-background"
                fallbackClassName="text-xs font-semibold"
            />
            <span
                aria-hidden
                className={cn(
                    'absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-background',
                    user.is_online ? 'bg-emerald-500' : 'bg-muted-foreground/40',
                )}
            />
        </span>
    )
}

function BarisPresence({ user }: { user: PresenceUser }) {
    return (
        <li className="flex min-h-11 items-center gap-3 py-1.5">
            <AvatarPresence user={user} />
            <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                    <span className="truncate">{user.name}</span>
                    {user.is_me ? (
                        <Badge variant="secondary" className="shrink-0">
                            Anda
                        </Badge>
                    ) : null}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                    {labelRolePresence(user.role)}
                </p>
            </div>
            {user.is_online ? (
                <span
                    className="shrink-0 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                    title={waktuLengkap(user.last_seen_at)}
                >
                    Online
                </span>
            ) : (
                <span
                    className="shrink-0 text-xs text-muted-foreground"
                    title={waktuLengkap(user.last_seen_at)}
                >
                    {formatTerakhirTerlihat(user.last_seen_at)}
                </span>
            )}
        </li>
    )
}

function BagianPresence({
    judul,
    users,
}: {
    judul: string
    users: PresenceUser[]
}) {
    if (users.length === 0) return null
    return (
        <section>
            <h3 className="pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {judul} · {users.length}
            </h3>
            <ul className="divide-y divide-border/60">
                {users.map((u) => (
                    <BarisPresence key={u.id} user={u} />
                ))}
            </ul>
        </section>
    )
}

/**
 * Strip "Sedang online" di Lounge: tumpukan avatar pengguna online dan
 * hitungannya; ketuk membuka sheet berisi daftar online dan terakhir
 * terlihat. Data disegarkan berkala selama Lounge terbuka. Keadaan
 * loading/error/kosong ditangani di strip dan sheet tanpa mengganggu feed.
 */
export function PresenceBar() {
    const isMobile = useIsMobile()
    const [sheetTerbuka, setSheetTerbuka] = useState(false)
    const query = useQuery({
        queryKey: loungeKeys.presence,
        queryFn: getPresence,
        staleTime: 15_000,
        refetchInterval: 30_000,
        retry: 1,
    })

    const users = query.data?.data ?? []
    const { online, terakhir } = kelompokkanPresence(users)
    const onlineCount = query.data?.online_count ?? online.length
    const tampil = (online.length > 0 ? online : terakhir).slice(0, AVATAR_MAKS)

    const ringkasan = query.isPending
        ? 'Memuat status online…'
        : query.isError
          ? 'Status online tidak dapat dimuat'
          : users.length === 0
            ? 'Belum ada pengguna yang terlihat'
            : online.length > 0
              ? online
                    .slice(0, 2)
                    .map((u) => (u.is_me ? 'Anda' : u.name))
                    .join(', ') +
                (onlineCount > 2 ? `, dan ${onlineCount - 2} lainnya` : '')
              : 'Tidak ada yang sedang online'

    return (
        <>
            <button
                type="button"
                onClick={() => setSheetTerbuka(true)}
                aria-label={`Sedang online: ${onlineCount} pengguna. Lihat daftar online dan terakhir terlihat`}
                className="flex min-h-11 w-full items-center gap-3 rounded-2xl border bg-card px-3 py-2 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
                {query.isPending ? (
                    <span className="flex -space-x-2" aria-hidden>
                        <Skeleton className="h-9 w-9 rounded-full ring-2 ring-background" />
                        <Skeleton className="h-9 w-9 rounded-full ring-2 ring-background" />
                        <Skeleton className="h-9 w-9 rounded-full ring-2 ring-background" />
                    </span>
                ) : tampil.length > 0 ? (
                    <span className="flex -space-x-2" aria-hidden>
                        {tampil.map((u) => (
                            <AvatarPresence key={u.id} user={u} />
                        ))}
                    </span>
                ) : (
                    <span
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
                        aria-hidden
                    >
                        <Users className="h-4 w-4" />
                    </span>
                )}
                <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                        <span
                            aria-hidden
                            className={cn(
                                'h-2 w-2 shrink-0 rounded-full',
                                onlineCount > 0
                                    ? 'bg-emerald-500'
                                    : 'bg-muted-foreground/40',
                            )}
                        />
                        Sedang online · {onlineCount}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                        {ringkasan}
                    </span>
                </span>
                <ChevronRight
                    className="h-4 w-4 shrink-0 text-muted-foreground"
                    aria-hidden
                />
            </button>

            <Sheet open={sheetTerbuka} onOpenChange={setSheetTerbuka}>
                <SheetContent
                    side={isMobile ? 'bottom' : 'right'}
                    className={
                        isMobile
                            ? 'h-[85dvh] rounded-t-3xl'
                            : 'w-full sm:max-w-md'
                    }
                >
                    <SheetHeader className="pb-0">
                        <SheetTitle className="flex items-center gap-2">
                            <Users className="h-5 w-5 text-primary" aria-hidden />
                            Online dan terakhir terlihat
                        </SheetTitle>
                        <SheetDescription>
                            Pengguna yang sedang membuka arumanis dan kapan
                            terakhir terlihat.
                        </SheetDescription>
                    </SheetHeader>
                    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
                        {query.isPending ? (
                            <div className="space-y-3 pt-4" aria-busy="true">
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <div key={i} className="flex items-center gap-3">
                                        <Skeleton className="h-9 w-9 rounded-full" />
                                        <div className="flex-1 space-y-1.5">
                                            <Skeleton className="h-3.5 w-32" />
                                            <Skeleton className="h-3 w-20" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : query.isError ? (
                            <div className="space-y-3 pt-6 text-center">
                                <p className="text-sm text-muted-foreground">
                                    Daftar online tidak dapat dimuat. Periksa
                                    koneksi lalu coba lagi.
                                </p>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="min-h-11 rounded-full px-4"
                                    onClick={() => void query.refetch()}
                                >
                                    Coba lagi
                                </Button>
                            </div>
                        ) : users.length === 0 ? (
                            <p className="pt-6 text-center text-sm text-muted-foreground">
                                Belum ada pengguna yang terlihat. Pengguna yang
                                membuka arumanis akan tampil di sini.
                            </p>
                        ) : (
                            <>
                                <BagianPresence judul="Online" users={online} />
                                <BagianPresence
                                    judul="Terakhir terlihat"
                                    users={terakhir}
                                />
                            </>
                        )}
                    </div>
                </SheetContent>
            </Sheet>
        </>
    )
}
