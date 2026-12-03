import { createFileRoute } from '@tanstack/react-router'
import { LoungeScreen } from '@/features/mobile/screens/LoungeScreen'

export const Route = createFileRoute('/m/lounge')({
    component: LoungeScreen,
})
