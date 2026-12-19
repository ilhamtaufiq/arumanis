import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Baris filter list: grid 1 kolom w-full di mobile, 2 kolom di sm,
 * 4 kolom di lg. Anak grid (search/select/button) mengisi lebar selnya;
 * sesuaikan jumlah kolom lewat className, mis. "lg:grid-cols-3".
 */
export function FilterBar({
    className,
    children,
}: {
    className?: string;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                'grid w-full min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0',
                className
            )}
        >
            {children}
        </div>
    );
}
