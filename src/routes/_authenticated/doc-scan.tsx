import { createFileRoute } from '@tanstack/react-router'
import DocScanPage from '@/features/doc-scan/DocScanPage'

export const Route = createFileRoute('/_authenticated/doc-scan')({
    component: DocScanPage,
})
