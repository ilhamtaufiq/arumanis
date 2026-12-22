import { createFileRoute } from '@tanstack/react-router'
import { PenunjangPage } from '@/features/sipd-renja/components/PenunjangPage'

export const Route = createFileRoute('/_authenticated/penunjang')({
    component: PenunjangPage,
})
