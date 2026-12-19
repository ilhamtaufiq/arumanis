import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type LoadingStateProps = {
    label?: string;
    rows?: number;
    className?: string;
};

/**
 * Keadaan memuat standar berbasis skeleton, untuk tampilan kartu/list.
 * Untuk tabel desktop tetap pakai TableSkeleton. Lebar skeleton relatif
 * (bukan w-96 tetap) agar tidak terpotong di viewport 360px.
 */
export function LoadingState({
    label = 'Memuat data…',
    rows = 3,
    className,
}: LoadingStateProps) {
    return (
        <div
            role="status"
            aria-busy="true"
            className={cn('min-w-0 space-y-3 py-2', className)}
        >
            <span className="sr-only">{label}</span>
            {Array.from({ length: rows }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 rounded-xl border p-4">
                    <Skeleton className="size-10 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1 space-y-2">
                        <Skeleton className="h-4 w-2/5 max-w-full" />
                        <Skeleton className="h-3 w-3/5 max-w-full" />
                    </div>
                </div>
            ))}
        </div>
    );
}
