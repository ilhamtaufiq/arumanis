import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Grid kartu statistik: 2 kolom sejak mobile (tidak bertumpuk 1 kolom),
 * 4 kolom di lg. Untuk 3 kartu pakai className="md:grid-cols-3 lg:grid-cols-3"
 * agar tidak ada slot kosong (cn/tailwind-merge membuat override menang).
 */
export function StatGrid({
    className,
    children,
}: {
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn('grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4', className)}>
            {children}
        </div>
    );
}
