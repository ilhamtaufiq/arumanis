import { Bell, CheckCheck } from 'lucide-react'
import { Link, useNavigate } from '@tanstack/react-router'
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import {
    extractNotificationList,
    useMarkAllNotificationsRead,
    useMarkNotificationRead,
    useUnreadNotifications,
} from '../hooks/useNotifications'
import type { AppNotification } from '../api/notifications'
import { NotificationList } from './NotificationList'

export function NotificationBell({ variant = 'default' }: { variant?: 'default' | 'menu-item' }) {
    const navigate = useNavigate()
    const { data, isLoading } = useUnreadNotifications()
    const markRead = useMarkNotificationRead()
    const markAllRead = useMarkAllNotificationsRead()

    const notifications = extractNotificationList(data)
    const unreadCount = data?.unread_count ?? 0

    const handleItemClick = (notification: AppNotification) => {
        if (!notification.read_at) {
            markRead.mutate(notification.id)
        }
        if (notification.data.url) {
            navigate({ to: notification.data.url as '/' })
        }
    }

    const trigger =
        variant === 'menu-item' ? (
            <DropdownMenuItem onSelect={(event) => event.preventDefault()}>
                <Bell className="mr-2 h-4 w-4" />
                <span>Notifikasi</span>
                {unreadCount > 0 ? (
                    <Badge
                        variant="destructive"
                        className="ml-auto flex h-5 w-5 items-center justify-center p-0 text-[10px]"
                    >
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </Badge>
                ) : null}
            </DropdownMenuItem>
        ) : (
            <Button variant="ghost" size="icon" className="relative">
                <Bell className="h-5 w-5" />
                {unreadCount > 0 ? (
                    <Badge
                        variant="destructive"
                        className="absolute -right-1 -top-1 flex h-5 w-5 animate-in zoom-in items-center justify-center p-0 text-[10px]"
                    >
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </Badge>
                ) : null}
            </Button>
        )

    return (
        <Popover>
            <PopoverTrigger asChild>{trigger}</PopoverTrigger>

            <PopoverContent className="w-[min(24rem,calc(100vw-1rem))] overflow-hidden rounded-2xl p-0 shadow-xl" align="end" sideOffset={8}>
                <div className="border-b bg-gradient-to-r from-primary/10 via-background to-background px-4 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                        <div>
                            <h4 className="flex items-center gap-2 text-base font-bold tracking-tight"><span className="grid h-8 w-8 place-items-center rounded-full bg-primary/10 text-primary"><Bell className="h-4 w-4" aria-hidden /></span>Notifikasi</h4>
                            <p className="mt-1 pl-10 text-xs text-muted-foreground">
                                {unreadCount > 0
                                    ? `${unreadCount} belum dibaca`
                                    : 'Semua sudah dibaca'}
                            </p>
                        </div>
                        {unreadCount > 0 ? (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-9 shrink-0 rounded-full px-3 text-xs font-semibold text-primary hover:bg-primary/10 hover:text-primary"
                                onClick={() => markAllRead.mutate()}
                                disabled={markAllRead.isPending}
                            >
                                <CheckCheck className="mr-1.5 h-4 w-4" />
                                Tandai semua
                            </Button>
                        ) : null}
                    </div>
                </div>

                <ScrollArea className="h-[min(420px,65dvh)]">
                    <div className="px-2 py-1.5">
                        <NotificationList
                            notifications={notifications}
                            isLoading={isLoading}
                            emptyVariant="bell"
                            compact
                            onMarkRead={(id) => markRead.mutate(id)}
                            onItemClick={handleItemClick}
                        />
                    </div>
                </ScrollArea>

                <div className="border-t bg-muted/30 p-2 text-center">
                    <Button variant="ghost" size="sm" className="h-10 w-full rounded-xl text-sm font-semibold text-primary hover:bg-primary/10 hover:text-primary" asChild>
                        <Link to="/notifications">Lihat Semua Notifikasi</Link>
                    </Button>
                </div>
            </PopoverContent>
        </Popover>
    )
}