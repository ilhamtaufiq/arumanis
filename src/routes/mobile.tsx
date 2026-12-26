import { createFileRoute } from '@tanstack/react-router'
import { AplikasiMobilePage } from '@/features/aplikasi-mobile/AplikasiMobilePage'
import { usePageSeo } from '@/hooks/use-page-seo'
import '../features/landing-v2/landing-v2.css'

export const Route = createFileRoute('/mobile')({
    component: MobileRoute,
})

function MobileRoute() {
    usePageSeo({
        title: 'arumanis mobile — Android dan iOS',
        description:
            'arumanis mobile untuk Android dan iOS: pekerjaan, progres, foto lapangan, dan scan dokumen dari ponsel. Android lewat APK, iPhone dan iPad lewat layar utama Safari.',
        url:
            typeof window !== 'undefined'
                ? `${window.location.origin}/mobile`
                : undefined,
        type: 'website',
    })

    return <AplikasiMobilePage />
}
