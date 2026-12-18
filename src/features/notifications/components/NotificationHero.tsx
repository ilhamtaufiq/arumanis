import { BellRing, Inbox, MailOpen } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

type NotificationHeroProps = {
    totalCount: number
    unreadCount: number
    isLoading?: boolean
}

export function NotificationHero({ totalCount, unreadCount, isLoading }: NotificationHeroProps) {
    const readCount = Math.max(0, totalCount - unreadCount)

    const stats = [
        {
            label: 'Total Notifikasi',
            value: totalCount.toLocaleString('id-ID'),
            icon: Inbox,
        },
        {
            label: 'Belum Dibaca',
            value: unreadCount.toLocaleString('id-ID'),
            icon: BellRing,
        },
        {
            label: 'Sudah Dibaca',
            value: readCount.toLocaleString('id-ID'),
            icon: MailOpen,
        },
    ]

    return (
        <div className="rounded-xl border bg-card p-3 shadow-sm">

            <div className="relative">
                <div className="grid grid-cols-3 gap-2">
                    {isLoading
                        ? Array.from({ length: 3 }).map((_, index) => (
                              <div key={index} className="rounded-xl border bg-background/80 p-3">
                                  <Skeleton className="mb-2 h-3 w-20" />
                                  <Skeleton className="h-7 w-16" />
                              </div>
                          ))
                        : stats.map((stat) => (
                              <div
                                  key={stat.label}
                                  className="rounded-xl border bg-background/80 p-3 backdrop-blur-sm transition-colors hover:border-primary/30"
                              >
                                  <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                      <stat.icon className="h-3.5 w-3.5 text-primary" />
                                      {stat.label}
                                  </div>
                                  <p className="text-base font-bold leading-tight sm:text-lg">{stat.value}</p>
                              </div>
                          ))}
                </div>
            </div>
        </div>
    )
}