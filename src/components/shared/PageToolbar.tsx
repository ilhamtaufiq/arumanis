import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type PageToolbarProps = {
    align?: 'start' | 'between' | 'end';
    className?: string;
    children: ReactNode;
};

/** Toolbar aksi halaman: selalu flex-wrap agar tombol tidak terpotong di mobile. */
export function PageToolbar({ align = 'start', className, children }: PageToolbarProps) {
    return (
        <div
            className={cn(
                'flex w-full min-w-0 flex-wrap items-center gap-2',
                align === 'between' && 'justify-between',
                align === 'end' && 'justify-end',
                className
            )}
        >
            {children}
        </div>
    );
}
