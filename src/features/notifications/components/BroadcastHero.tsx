import { History, Megaphone, Send, Users } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import type { BroadcastHistory } from '../api/broadcast'

type BroadcastHeroProps = {
    history: BroadcastHistory[]
    isLoading?: boolean
}

export function BroadcastHero({ history, isLoading }: BroadcastHeroProps) {
    const totalRecipients = history.reduce((sum, item) => sum + item.recipient_count, 0)
    const bannerCount = history.filter((item) => item.is_banner).length

    const stats = [
        {
            label: 'Total Broadcast',
            value: history.length.toLocaleString('id-ID'),
            icon: Megaphone,
        },
        {
            label: 'Total Penerima',
            value: totalRecipients.toLocaleString('id-ID'),
            icon: Users,
        },
        {
            label: 'Dengan Banner',
            value: bannerCount.toLocaleString('id-ID'),
            icon: Send,
        },
        {
            label: 'Riwayat Tersimpan',
            value: history.length > 0 ? 'Aktif' : 'Kosong',
            icon: History,
        },
    ]

    return (
        <div className="rounded-xl border bg-card p-3 shadow-sm">

            <div className="relative">
                <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
                    {isLoading
                        ? Array.from({ length: 4 }).map((_, index) => (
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