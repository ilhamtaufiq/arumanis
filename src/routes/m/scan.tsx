import { createFileRoute } from '@tanstack/react-router'
import { ScanScreen } from '@/features/mobile/scan/components/ScanScreen'

export const Route = createFileRoute('/m/scan')({
    component: ScanScreen,
})
