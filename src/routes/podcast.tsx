import { createFileRoute } from '@tanstack/react-router'
import { PodcastPage } from '@/features/podcast/PodcastPage'
import { usePageSeo } from '@/hooks/use-page-seo'
import '../features/landing-v2/landing-v2.css'

export const Route = createFileRoute('/podcast')({
    component: PodcastRoute,
})

function PodcastRoute() {
    usePageSeo({
        title: 'Arumanis Podcast — Air Minum dan Sanitasi Cianjur',
        description:
            'Podcast mingguan Bahasa Indonesia seputar air minum dan sanitasi Kabupaten Cianjur, bersama Sani dan Munir, terbit tiap Senin pagi.',
        url:
            typeof window !== 'undefined'
                ? `${window.location.origin}/podcast`
                : undefined,
        type: 'website',
    })

    return <PodcastPage />
}
