import { createFileRoute } from '@tanstack/react-router'
import { lazy } from 'react'
import { RouteSuspense } from '@/components/route-suspense'
import { lazyImport } from '@/lib/utils'

const ChecklistGabunganPage = lazy(() =>
    lazyImport(
        () => import('@/features/checklist/components/ChecklistGabunganPage'),
        'checklist',
    ),
)

export const Route = createFileRoute('/_authenticated/checklist')({
    component: ChecklistPageWrapper,
})

function ChecklistPageWrapper() {
    return (
        <RouteSuspense label="Memuat Checklist...">
            <ChecklistGabunganPage />
        </RouteSuspense>
    )
}
