/**
 * Konfigurasi Arumanis Podcast.
 *
 * URL feed RSS publik diisi di sini setelah alamat resminya tersedia.
 * Selama masih kosong, tombol RSS tidak ditampilkan di halaman podcast.
 */
export const PODCAST_RSS_URL = ''

export const PODCAST_HOSTS = ['Sani', 'Munir'] as const

export const PODCAST_EPISODES = [
    {
        label: 'Episode Pilot',
        title: 'Selamat Datang di Arumanis Podcast',
        description:
            'Perkenalan Arumanis Podcast: obrolan mingguan seputar air minum dan sanitasi di Kabupaten Cianjur, dan hal-hal yang akan dibahas pada episode berikutnya.',
        publishedAt: '14 Desember 2026',
        duration: '±6,5 menit',
    },
    {
        label: 'Episode 1',
        title: 'Berkenalan dengan Arumanis',
        description:
            'Mengenal Arumanis dan perannya dalam layanan air minum serta sanitasi Cianjur, dari data dan program di lapangan sampai manfaatnya bagi warga.',
        publishedAt: '14 Desember 2026',
        duration: '±7 menit',
    },
] as const
