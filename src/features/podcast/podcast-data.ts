/**
 * Konfigurasi arumanis Podcast.
 *
 * URL feed RSS publik resmi arumanis Podcast.
 */
export const PODCAST_RSS_URL =
    'https://muse.ai/podcasts/feed/1522344414289895/29ae2412-f3be-4458-a1f4-c464a710f56e'

export const PODCAST_HOSTS = ['Sani', 'Munir'] as const

export const PODCAST_EPISODES = [
    {
        label: 'Episode Pilot',
        title: 'Selamat Datang, Bersama Sani dan Munir',
        description:
            'Perkenalan arumanis Podcast: obrolan mingguan seputar air minum dan sanitasi di Kabupaten Cianjur, dan hal-hal yang akan dibahas pada episode berikutnya.',
        publishedAt: '14 Desember 2026',
        duration: '±7,1 menit',
    },
    {
        label: 'Episode 1',
        title: 'Berkenalan dengan arumanis',
        description:
            'Mengenal arumanis dan perannya dalam layanan air minum serta sanitasi Cianjur, dari data dan program di lapangan sampai manfaatnya bagi warga.',
        publishedAt: '14 Desember 2026',
        duration: '±7,5 menit',
    },
] as const
