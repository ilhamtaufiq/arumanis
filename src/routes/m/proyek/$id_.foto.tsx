import { createFileRoute } from '@tanstack/react-router'
import { ProgresFotoScreen } from '@/features/mobile/screens/ProgresFotoScreen'

export const Route = createFileRoute('/m/proyek/$id_/foto')({
    component: FotoRoute,
})

function FotoRoute() {
    const { id } = Route.useParams()
    return <ProgresFotoScreen id={Number(id)} />
}
