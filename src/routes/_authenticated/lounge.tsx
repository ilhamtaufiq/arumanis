import { createFileRoute } from '@tanstack/react-router'
import { LoungePage } from '@/features/lounge/components/LoungePage'

export const Route = createFileRoute('/_authenticated/lounge')({
    component: LoungeRoute,
})

function LoungeRoute() {
    return <LoungePage />
}
