import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
    ArrowLeft,
    CalendarDays,
    Clock3,
    Headphones,
    Mic2,
    Rss,
} from 'lucide-react'
import { PODCAST_EPISODES, PODCAST_HOSTS, PODCAST_RSS_URL } from './podcast-data'
import {
    parsePodcastFeed,
    podcastMediaProxyUrl,
    type PodcastEpisodeFeed,
} from './podcast-feed'

type FeedState =
    | { status: 'memuat' }
    | { status: 'siap'; episodes: PodcastEpisodeFeed[] }
    | { status: 'gagal' }

export function PodcastPage() {
    const [feed, setFeed] = useState<FeedState>({ status: 'memuat' })

    useEffect(() => {
        let aktif = true
        // Lewat BFF: feed muse.ai menolak fetch langsung dari browser.
        fetch('/bff/podcast-feed')
            .then((response) => {
                if (!response.ok) throw new Error(String(response.status))
                return response.text()
            })
            .then((xml) => {
                if (!aktif) return
                const episodes = parsePodcastFeed(xml)
                setFeed(
                    episodes.length
                        ? { status: 'siap', episodes }
                        : { status: 'gagal' }
                )
            })
            .catch(() => {
                if (aktif) setFeed({ status: 'gagal' })
            })
        return () => {
            aktif = false
        }
    }, [])

    return (
        <div className='landing-v2 noise-overlay relative min-h-screen overflow-x-hidden antialiased'>
            <header className='relative z-10 mx-auto flex w-full max-w-[1400px] items-center justify-between px-6 py-6 lg:px-12'>
                <Link
                    to='/'
                    className='inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground/70 transition-colors hover:text-primary'
                >
                    <ArrowLeft className='h-4 w-4' aria-hidden />
                    Kembali ke beranda
                </Link>
                <span className='inline-flex items-center gap-2 font-display text-xl'>
                    Arumanis
                    <img
                        src='/images/logo-arumanis-96.webp'
                        alt=''
                        aria-hidden='true'
                        width={96}
                        height={96}
                        className='h-7 w-auto'
                    />
                </span>
            </header>

            <main className='relative z-10 mx-auto w-full max-w-[1400px] px-6 pb-20 lg:px-12'>
                <section className='grid items-center gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:py-16'>
                    <div>
                        <p className='font-mono text-xs uppercase text-primary'>
                            Podcast mingguan
                        </p>
                        <h1 className='mt-4 max-w-3xl text-5xl leading-[1.02] sm:text-6xl lg:text-7xl'>
                            Arumanis Podcast
                        </h1>
                        <p className='mt-6 max-w-2xl text-lg text-muted-foreground'>
                            Obrolan Bahasa Indonesia seputar air minum dan
                            sanitasi di Kabupaten Cianjur: program, data,
                            cerita lapangan, dan manfaat layanan dasar bagi
                            warga.
                        </p>
                        <p className='mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground'>
                            Arumanis adalah project kolektif dengan sumber
                            terbuka dan bukan kanal resmi Pemerintah
                            Kabupaten Cianjur. Data yang dibahas mengacu
                            pada instansi terkait. Permintaan informasi
                            publik diajukan melalui{' '}
                            <a
                                href='https://ppid.cianjurkab.go.id/'
                                target='_blank'
                                rel='noreferrer'
                                className='font-medium text-primary hover:underline'
                            >
                                PPID Kabupaten Cianjur
                            </a>
                            , sedangkan dataset yang telah diterbitkan
                            untuk publik tersedia melalui{' '}
                            <a
                                href='https://opendata.cianjurkab.go.id/'
                                target='_blank'
                                rel='noreferrer'
                                className='font-medium text-primary hover:underline'
                            >
                                Open Data Kabupaten Cianjur
                            </a>
                            .
                        </p>

                        <dl className='mt-8 flex flex-wrap gap-3 text-sm'>
                            <div className='inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/10 bg-card px-4'>
                                <CalendarDays
                                    className='h-4 w-4 text-primary'
                                    aria-hidden
                                />
                                <dt className='sr-only'>Jadwal terbit</dt>
                                <dd>Terbit tiap Senin pagi</dd>
                            </div>
                            <div className='inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/10 bg-card px-4'>
                                <Mic2
                                    className='h-4 w-4 text-primary'
                                    aria-hidden
                                />
                                <dt className='sr-only'>Pembawa acara</dt>
                                <dd>
                                    Bersama {PODCAST_HOSTS.join(' dan ')}
                                </dd>
                            </div>
                        </dl>

                        {PODCAST_RSS_URL ? (
                            <a
                                href={PODCAST_RSS_URL}
                                target='_blank'
                                rel='noreferrer'
                                className='mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 font-medium text-primary-foreground transition-colors hover:bg-primary/90'
                            >
                                <Rss className='h-5 w-5' aria-hidden />
                                Ikuti feed RSS
                            </a>
                        ) : (
                            <p className='mt-8 max-w-xl rounded-2xl border border-foreground/10 bg-card px-5 py-4 text-sm text-muted-foreground'>
                                Tautan feed RSS akan ditampilkan di sini
                                setelah alamat resminya tersedia. Sementara
                                itu, ikuti kabar episode terbaru melalui{' '}
                                <a
                                    href='https://www.instagram.com/bidang_ams/'
                                    target='_blank'
                                    rel='noreferrer'
                                    className='font-medium text-primary hover:underline'
                                >
                                    @bidang_ams
                                </a>{' '}
                                dan{' '}
                                <a
                                    href='https://www.instagram.com/arumanis_space/'
                                    target='_blank'
                                    rel='noreferrer'
                                    className='font-medium text-primary hover:underline'
                                >
                                    @arumanis_space
                                </a>
                                .
                            </p>
                        )}
                    </div>

                    <div
                        aria-hidden='true'
                        className='relative mx-auto aspect-square w-full max-w-[360px] overflow-hidden rounded-[2rem] bg-gradient-to-br from-pink-500 via-fuchsia-600 to-violet-700 p-8 text-white shadow-2xl'
                    >
                        <div className='absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/15' />
                        <div className='absolute -bottom-20 -left-12 h-56 w-56 rounded-full bg-black/15' />
                        <div className='relative flex h-full flex-col justify-between'>
                            <div className='flex items-center justify-between'>
                                <img
                                    src='/images/logo-arumanis-96.webp'
                                    alt=''
                                    width={96}
                                    height={96}
                                    className='h-14 w-auto rounded-2xl bg-white/90 p-1'
                                />
                                <Headphones className='h-10 w-10' />
                            </div>
                            <div>
                                <p className='font-mono text-xs uppercase tracking-[0.2em] text-white/80'>
                                    Air minum &amp; sanitasi Cianjur
                                </p>
                                <p className='mt-3 text-sm text-white/85'>
                                    Sani &amp; Munir · Senin pagi
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                <section aria-labelledby='episode-podcast' className='py-8'>
                    <div className='flex flex-wrap items-end justify-between gap-4'>
                        <div>
                            <p className='font-mono text-xs uppercase text-primary'>
                                Sudah terbit
                            </p>
                            <h2
                                id='episode-podcast'
                                className='mt-3 text-4xl sm:text-5xl'
                            >
                                Episode terbaru
                            </h2>
                        </div>
                        <p className='max-w-md text-sm text-muted-foreground'>
                            Daftar episode diambil langsung dari feed RSS
                            Arumanis Podcast dan bisa diputar di halaman
                            ini.
                        </p>
                    </div>

                    {feed.status === 'memuat' ? (
                        <div
                            className='mt-8 grid gap-5 md:grid-cols-2'
                            aria-busy='true'
                            aria-label='Memuat daftar episode'
                        >
                            {[0, 1].map((index) => (
                                <div
                                    key={index}
                                    className='animate-pulse rounded-[1.75rem] border border-foreground/10 bg-card p-6 sm:p-8'
                                >
                                    <div className='h-6 w-28 rounded-full bg-foreground/10' />
                                    <div className='mt-6 h-9 w-3/4 rounded bg-foreground/10' />
                                    <div className='mt-4 h-4 w-full rounded bg-foreground/10' />
                                    <div className='mt-2 h-4 w-2/3 rounded bg-foreground/10' />
                                    <div className='mt-6 h-11 w-full rounded-full bg-foreground/10' />
                                </div>
                            ))}
                        </div>
                    ) : feed.status === 'siap' ? (
                        <ol className='mt-8 grid gap-5 md:grid-cols-2'>
                            {feed.episodes.map((episode) => (
                                <li
                                    key={episode.id}
                                    className='rounded-[1.75rem] border border-foreground/10 bg-card p-6 shadow-sm sm:p-8'
                                >
                                    <div className='flex items-center justify-between gap-4'>
                                        <span className='rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary'>
                                            Episode
                                        </span>
                                        {episode.duration ? (
                                            <span className='inline-flex items-center gap-1.5 text-sm text-muted-foreground'>
                                                <Clock3
                                                    className='h-4 w-4'
                                                    aria-hidden
                                                />
                                                {episode.duration}
                                            </span>
                                        ) : null}
                                    </div>
                                    <h3 className='mt-6 text-3xl leading-tight'>
                                        {episode.title}
                                    </h3>
                                    {episode.description ? (
                                        <p className='mt-4 text-muted-foreground'>
                                            {episode.description}
                                        </p>
                                    ) : null}
                                    {episode.publishedAt ? (
                                        <p className='mt-6 text-sm text-muted-foreground'>
                                            Terbit {episode.publishedAt} · Sani
                                            dan Munir
                                        </p>
                                    ) : null}
                                    {episode.audioUrl ? (
                                        <audio
                                            controls
                                            preload='none'
                                            src={podcastMediaProxyUrl(episode.audioUrl)}
                                            className='mt-5 w-full'
                                            aria-label={`Putar ${episode.title}`}
                                        />
                                    ) : null}
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <>
                            <p className='mt-8 rounded-2xl border border-foreground/10 bg-card px-5 py-4 text-sm text-muted-foreground'>
                                Daftar episode terbaru belum bisa dimuat dari
                                feed saat ini. Episode yang sudah terbit ada
                                di bawah ini, dan daftar lengkap terbarunya
                                ada di feed RSS Arumanis Podcast.
                            </p>
                            <ol className='mt-5 grid gap-5 md:grid-cols-2'>
                                {PODCAST_EPISODES.map((episode) => (
                                    <li
                                        key={episode.title}
                                        className='rounded-[1.75rem] border border-foreground/10 bg-card p-6 shadow-sm sm:p-8'
                                    >
                                        <div className='flex items-center justify-between gap-4'>
                                            <span className='rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary'>
                                                {episode.label}
                                            </span>
                                            <span className='inline-flex items-center gap-1.5 text-sm text-muted-foreground'>
                                                <Clock3
                                                    className='h-4 w-4'
                                                    aria-hidden
                                                />
                                                {episode.duration}
                                            </span>
                                        </div>
                                        <h3 className='mt-6 text-3xl leading-tight'>
                                            {episode.title}
                                        </h3>
                                        <p className='mt-4 text-muted-foreground'>
                                            {episode.description}
                                        </p>
                                        <p className='mt-6 text-sm text-muted-foreground'>
                                            Terbit {episode.publishedAt} · Sani
                                            dan Munir
                                        </p>
                                    </li>
                                ))}
                            </ol>
                        </>
                    )}
                </section>

                <section className='landing-band-dark mt-10 rounded-[2rem] px-6 py-10 sm:px-10 lg:px-12'>
                    <div className='grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center'>
                        <div>
                            <h2 className='text-4xl sm:text-5xl'>
                                Dengarkan tiap Senin pagi
                            </h2>
                            <p className='mt-4 max-w-2xl opacity-80'>
                                Episode baru Arumanis Podcast terbit setiap
                                Senin pagi. Ikuti feed resminya saat tautan
                                RSS tersedia, atau pantau pengumumannya di
                                Instagram Bidang AMS dan Arumanis Space.
                            </p>
                        </div>
                        {PODCAST_RSS_URL ? (
                            <a
                                href={PODCAST_RSS_URL}
                                target='_blank'
                                rel='noreferrer'
                                className='inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-background px-6 font-medium text-foreground transition-opacity hover:opacity-90'
                            >
                                <Rss className='h-5 w-5' aria-hidden />
                                Feed RSS
                            </a>
                        ) : null}
                    </div>
                </section>
            </main>

            <footer className='relative z-10 border-t border-foreground/10'>
                <div className='mx-auto flex w-full max-w-[1400px] flex-col gap-3 px-6 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between lg:px-12'>
                    <p>Arumanis Podcast · Air minum dan sanitasi Cianjur</p>
                    <p>
                        <a
                            href='https://www.instagram.com/bidang_ams/'
                            target='_blank'
                            rel='noreferrer'
                            className='font-medium text-primary hover:underline'
                        >
                            @bidang_ams
                        </a>{' '}
                        ·{' '}
                        <a
                            href='https://www.instagram.com/arumanis_space/'
                            target='_blank'
                            rel='noreferrer'
                            className='font-medium text-primary hover:underline'
                        >
                            @arumanis_space
                        </a>
                    </p>
                </div>
            </footer>
        </div>
    )
}
