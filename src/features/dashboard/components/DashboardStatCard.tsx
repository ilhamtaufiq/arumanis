import type { LucideIcon } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

type StatVariant = 'default' | 'success' | 'warning' | 'info' | 'primary'

const variantStyles: Record<StatVariant, { card: string; icon: string }> = {
    default: {
        card: 'border-border/70 bg-card',
        icon: 'bg-muted text-muted-foreground',
    },
    success: {
        card: 'border-border/70 bg-card',
        icon: 'bg-muted text-muted-foreground',
    },
    warning: {
        card: 'border-border/70 bg-card',
        icon: 'bg-muted text-muted-foreground',
    },
    info: {
        card: 'border-border/70 bg-card',
        icon: 'bg-muted text-muted-foreground',
    },
    primary: {
        card: 'border-border/70 bg-card',
        icon: 'bg-muted text-muted-foreground',
    },
}

type DashboardStatCardProps = {
    title: string
    value: string
    icon: LucideIcon
    description?: string
    isLoading?: boolean
    variant?: StatVariant
    compact?: boolean
}

export function DashboardStatCard({
    title,
    value,
    icon: Icon,
    description,
    isLoading,
    variant = 'default',
    compact = false,
}: DashboardStatCardProps) {
    const styles = variantStyles[variant]

    if (isLoading) {
        return (
            <div className="rounded-xl border bg-card p-4">
                <Skeleton className="mb-3 h-8 w-8 rounded-lg" />
                <Skeleton className="mb-2 h-3 w-24" />
                <Skeleton className="h-7 w-28" />
            </div>
        )
    }

    return (
        <div
            className={cn(
                'rounded-xl border p-4',
                styles.card,
                compact && 'p-2.5 sm:p-3',
            )}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-muted-foreground">
                        {title}
                    </p>
                    <p className={cn('mt-2 font-bold tracking-tight', compact ? 'text-lg sm:text-xl' : 'text-2xl')}>
                        {value}
                    </p>
                    {description ? (
                        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
                    ) : null}
                </div>
                <div className={cn('rounded-lg p-2', styles.icon)}>
                    <Icon className="h-4 w-4" />
                </div>
            </div>
        </div>
    )
}