import { ExternalLink, MoreVertical } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { formatTimeAgo } from '../lib/format'
import { notificationTypeConfig, resolveNotificationType } from '../lib/notification-styles'
import type { AppNotification } from '../api/notifications'
import { NotificationTypeIcon } from './NotificationTypeIcon'

type NotificationItemProps = {
    notification: AppNotification
    onMarkRead?: () => void
    compact?: boolean
    onClick?: () => void
}

export function NotificationItem({
    notification,
    onMarkRead,
    compact = false,
    onClick,
}: NotificationItemProps) {
    const isRead = !!notification.read_at
    const type = resolveNotificationType(notification.data.type)
    const typeConfig = notificationTypeConfig[type]

    const handleMarkRead = () => {
        if (!isRead) onMarkRead?.()
    }

    return (
        <div
            className={cn(
                'group relative flex items-start gap-3 transition-colors duration-200',
                compact
                    ? 'min-h-16 rounded-xl px-3 py-3'
                    : 'gap-4 rounded-2xl border p-4 shadow-sm',
                compact && onClick && 'cursor-pointer hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isRead
                    ? compact
                        ? 'text-muted-foreground'
                        : 'bg-card/80'
                    : compact
                      ? 'bg-primary/[0.06] before:absolute before:inset-y-3 before:left-0 before:w-1 before:rounded-full before:bg-primary'
                      : 'border-primary/25 bg-primary/[0.06]'
            )}
            onClick={onClick}
            role={onClick ? 'button' : undefined}
        >
            <div className="mt-0.5 shrink-0">
                <NotificationTypeIcon type={type} size={compact ? 'sm' : 'md'} withBackground />
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h4
                                className={cn(
                                    'text-sm leading-snug',
                                    isRead ? 'font-medium text-foreground/80' : 'font-bold text-foreground'
                                )}
                            >
                                {notification.data.title}
                            </h4>
                            {!isRead ? (
                                <Badge className="h-5 rounded-full bg-primary px-2 text-[10px] font-bold text-primary-foreground hover:bg-primary">
                                    Baru
                                </Badge>
                            ) : null}
                        </div>
                        {!compact ? (
                            <Badge
                                variant="outline"
                                className={cn('text-[10px] font-medium', typeConfig.badgeClassName)}
                            >
                                {typeConfig.label}
                            </Badge>
                        ) : null}
                    </div>
                    <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-[11px] font-medium text-muted-foreground">{!isRead ? <span className="h-2 w-2 rounded-full bg-primary" aria-label="Belum dibaca" /> : null}
                        {formatTimeAgo(notification.created_at)}
                    </span>
                </div>

                <p
                    className={cn(
                        'text-muted-foreground leading-relaxed',
                        compact ? 'line-clamp-2 text-xs' : 'text-sm'
                    )}
                >
                    {notification.data.message}
                </p>

                {!compact ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                        {notification.data.url ? (
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-8 gap-1.5 rounded-full text-xs"
                                asChild
                            >
                                <Link
                                    to={notification.data.url as '/'}
                                    onClick={handleMarkRead}
                                >
                                    <ExternalLink className="h-3 w-3" />
                                    Lihat Detail
                                </Link>
                            </Button>
                        ) : null}
                        {!isRead && onMarkRead ? (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 rounded-full text-[11px] text-primary hover:bg-primary/10 hover:text-primary"
                                onClick={(event) => {
                                    event.stopPropagation()
                                    onMarkRead()
                                }}
                            >
                                Tandai Dibaca
                            </Button>
                        ) : null}
                    </div>
                ) : null}
            </div>

            {!compact && onMarkRead ? (
                <div className="opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full">
                                <MoreVertical className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {!isRead ? (
                                <DropdownMenuItem onClick={onMarkRead} className="text-xs">
                                    Tandai Dibaca
                                </DropdownMenuItem>
                            ) : null}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            ) : null}
        </div>
    )
}