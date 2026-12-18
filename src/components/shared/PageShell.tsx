import type { ReactNode } from 'react'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Heading } from '@/components/ui/heading'
import { cn } from '@/lib/utils'

/**
 * Kerangka halaman bersama (layout tahap 2): Header + Main + Heading
 * dengan lebar konten per varian, menggantikan pola shell yang berbeda-beda
 * (p-6 root sendiri, container ganda, lebar tanpa token).
 *
 * - list   : daftar/tabel lebar, maks 1536px (token --content-app tahap 1)
 * - detail : detail dengan panel/kartu, maks 1280px
 * - form   : formulir satu kolom, maks 896px (token --content-read)
 * - baca   : artikel/teks panjang, maks 768px
 * - feed   : kolom utas bertahap seperti lounge (1024/1152/1280px)
 *
 * Halaman yang sudah punya judul sendiri cukup memakai shell tanpa
 * title/description agar tidak ada judul ganda. className menimpa lebar
 * varian (untuk feed, timpa juga breakpoint lg/xl/2xl-nya) bila halaman
 * memang harus mempertahankan lebar lamanya.
 */
export type PageShellVariant = 'list' | 'detail' | 'form' | 'baca' | 'feed'

const variantClass: Record<PageShellVariant, string> = {
    list: 'max-w-[1536px]',
    detail: 'max-w-7xl',
    form: 'max-w-4xl',
    baca: 'max-w-3xl',
    feed: 'max-w-3xl lg:max-w-5xl xl:max-w-6xl 2xl:max-w-7xl',
}

type PageShellProps = {
    variant?: PageShellVariant
    title?: string
    description?: string
    actions?: ReactNode
    children: ReactNode
    className?: string
    mainClassName?: string
    headerFixed?: boolean
}

export function PageShell({
    variant = 'list',
    title,
    description,
    actions,
    children,
    className,
    mainClassName,
    headerFixed = true,
}: PageShellProps) {
    return (
        <>
            <Header fixed={headerFixed} />
            <Main className={cn('min-w-0 flex-1', mainClassName)}>
                <div className={cn('mx-auto w-full min-w-0', variantClass[variant], className)}>
                    {title ? (
                        <div className='mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between'>
                            <Heading title={title} description={description ?? ''} />
                            {actions ? (
                                <div className='flex shrink-0 flex-wrap items-center gap-2'>{actions}</div>
                            ) : null}
                        </div>
                    ) : actions ? (
                        <div className='mb-6 flex flex-wrap items-center justify-end gap-2'>{actions}</div>
                    ) : null}
                    {children}
                </div>
            </Main>
        </>
    )
}
