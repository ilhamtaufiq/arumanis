import { createFileRoute } from '@tanstack/react-router'
import { ScanScreen } from '@/features/mobile/scan/components/ScanScreen'

export const Route = createFileRoute('/m/scan')({
    validateSearch: (search: Record<string, unknown>) => ({
        pekerjaan_id:
            typeof search.pekerjaan_id === 'number' && search.pekerjaan_id > 0
                ? search.pekerjaan_id
                : undefined,
    }),
    component: ScanScreen,
})
