import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type ResponsiveListProps<T> = {
    items: T[];
    getKey: (item: T, index: number) => string | number;
    /** Kartu untuk <md, satu per item. */
    renderMobile: (item: T, index: number) => ReactNode;
    /** Tabel untuk >=md; terima items atau JSX tabel yang sudah jadi. */
    renderDesktop: ReactNode | ((items: T[]) => ReactNode);
    /** Ditampilkan menggantikan kedua tampilan saat items kosong. */
    empty?: ReactNode;
    className?: string;
    mobileClassName?: string;
    desktopClassName?: string;
};

/**
 * List responsif: kartu bertumpuk di mobile (<md), tabel di >=md.
 * renderMobile/renderDesktop menerima data yang sama; jangan duplikasi
 * logika aksi di keduanya, ekstrak komponen aksi bersama bila perlu.
 */
export function ResponsiveList<T>({
    items,
    getKey,
    renderMobile,
    renderDesktop,
    empty,
    className,
    mobileClassName,
    desktopClassName,
}: ResponsiveListProps<T>) {
    if (items.length === 0 && empty) {
        return <div className={cn('min-w-0', className)}>{empty}</div>;
    }

    return (
        <div className={cn('min-w-0', className)}>
            <div className={cn('grid min-w-0 gap-3 md:hidden', mobileClassName)}>
                {items.map((item, index) => (
                    <div key={getKey(item, index)} className="min-w-0">
                        {renderMobile(item, index)}
                    </div>
                ))}
            </div>
            <div className={cn('hidden min-w-0 md:block', desktopClassName)}>
                {typeof renderDesktop === 'function'
                    ? (renderDesktop as (items: T[]) => ReactNode)(items)
                    : renderDesktop}
            </div>
        </div>
    );
}

/** Kerangka kartu mobile standar untuk renderMobile ResponsiveList. */
export function ResponsiveListCard({
    className,
    children,
}: {
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn('min-w-0 rounded-xl border bg-card p-4 shadow-sm', className)}>
            {children}
        </div>
    );
}
