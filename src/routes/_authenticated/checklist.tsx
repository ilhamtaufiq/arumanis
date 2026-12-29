import { createFileRoute } from '@tanstack/react-router'
import { lazy } from 'react'
import { RouteSuspense } from '@/components/route-suspense'
import { lazyImport } from '@/lib/utils'
import { parseTabChecklist } from '@/features/checklist/lib/checklist-tab'

const ChecklistGabunganPage = lazy(() =>
    lazyImport(
        () => import('@/features/checklist/components/ChecklistGabunganPage'),
        'checklist',
    ),
)

export const Route = createFileRoute('/_authenticated/checklist')({
    validateSearch: (search: Record<string, unknown>): { tab?: 'post' } => ({
        tab: parseTabChecklist(search.tab) === 'post' ? ('post' as const) : undefined,
    }),
    component: ChecklistPageWrapper,
})

function ChecklistPageWrapper() {
    const { tab } = Route.useSearch()
    return (
        <RouteSuspense label="Memuat Checklist...">
            <ChecklistGabunganPage tab={parseTabChecklist(tab)} />
        </RouteSuspense>
    )
}
