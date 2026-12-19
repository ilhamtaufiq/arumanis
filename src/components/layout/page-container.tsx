import React from 'react';
import { Heading } from '../ui/heading';
import { Header } from './header';
import { Main } from './main';
import { cn } from '@/lib/utils';

function PageSkeleton() {
    return (
        <div className='flex flex-1 animate-pulse flex-col gap-4 p-4 md:px-6'>
            <div className='flex items-center justify-between'>
                <div className='min-w-0 flex-1'>
                    <div className='bg-muted mb-2 h-8 w-48 max-w-full rounded' />
                    <div className='bg-muted h-4 w-full max-w-sm rounded' />
                </div>
            </div>
            <div className='bg-muted mt-6 h-40 w-full rounded-lg' />
            <div className='bg-muted h-40 w-full rounded-lg' />
        </div>
    );
}

export default function PageContainer({
    children,
    scrollable = true,
    isloading = false,
    access = true,
    accessFallback,
    pageTitle,
    pageDescription,
    pageHeaderAction
}: {
    children: React.ReactNode;
    scrollable?: boolean;
    isloading?: boolean;
    access?: boolean;
    accessFallback?: React.ReactNode;
    pageTitle?: string;
    pageDescription?: string;
    pageHeaderAction?: React.ReactNode;
}) {
    if (!access) {
        return (
            <div className='flex flex-1 items-center justify-center p-4 md:px-6'>
                {accessFallback ?? (
                    <div className='text-muted-foreground text-center text-lg'>
                        You do not have access to this page.
                    </div>
                )}
            </div>
        );
    }

    const content = isloading ? <PageSkeleton /> : children;

    return (
        <>
            <Header>
                {pageTitle && (
                    <div className='flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between'>
                        <Heading
                            title={pageTitle ?? ''}
                            description={pageDescription ?? ''}
                        />
                        {pageHeaderAction ? (
                            <div className='w-full shrink-0 sm:w-auto'>{pageHeaderAction}</div>
                        ) : null}
                    </div>
                )}
            </Header>

            <Main className={cn('min-w-0 flex-1', !scrollable && 'overflow-hidden')}>
                {content}
            </Main>
        </>
    );
}
