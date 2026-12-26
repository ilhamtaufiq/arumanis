import { createFileRoute } from '@tanstack/react-router'
import { AplikasiMobilePage } from '@/features/aplikasi-mobile/AplikasiMobilePage'
import { usePageSeo } from '@/hooks/use-page-seo'
import '../features/landing-v2/landing-v2.css'

export const Route = createFileRoute('/mobile')({
    component: MobileRoute,
})

function MobileRoute() {
    usePageSeo({
        title: 'arumanis mobile — Aplikasi Android',
        description:
            'Unduh aplikasi arumanis mobile untuk Android: pekerjaan, progres, foto lapangan, dan scan dokumen dari ponsel. Versi iOS segera hadir.',
        url:
            typeof window !== 'undefined'
                ? `${window.location.origin}/mobile`
                : undefined,
        type: 'website',
    })

    return <AplikasiMobilePage />
}
