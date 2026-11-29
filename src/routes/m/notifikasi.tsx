import { createFileRoute } from '@tanstack/react-router'
import { NotifikasiScreen } from '@/features/mobile/screens/NotifikasiScreen'

export const Route = createFileRoute('/m/notifikasi')({
    component: NotifikasiScreen,
})
