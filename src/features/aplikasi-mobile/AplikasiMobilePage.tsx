import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
    ArrowLeft,
    BarChart3,
    Bell,
    Briefcase,
    Camera,
    CloudUpload,
    Download,
    MessagesSquare,
    ScanLine,
    ShieldCheck,
    Smartphone,
    SunMoon,
} from 'lucide-react'
import { getSettingValue, useAppSettings } from '@/features/settings/api'
import {
    fetchMobileApkGithubInfo,
    formatApkSize,
    formatReleaseDate,
    resolveMobileApkDownload,
    type MobileApkGithubInfo,
} from './mobile-apk'

const FEATURES = [
    {
        icon: BarChart3,
        title: 'Beranda progres',
        description:
            'Progres fisik dan keuangan serta status paket pekerjaan, langsung terlihat saat aplikasi dibuka.',
    },
    {
        icon: Briefcase,
        title: 'Pekerjaan di genggaman',
        description:
            'Daftar dan detail pekerjaan yang menjadi tanggung jawab Anda, tanpa membuka portal desktop.',
    },
    {
        icon: Camera,
        title: 'Foto progres',
        description:
            'Input progres dan foto dari lapangan; foto dikompres otomatis sebelum diunggah.',
    },
    {
        icon: CloudUpload,
        title: 'Antrean unggah offline',
        description:
            'Foto yang belum terkirim karena sinyal tersimpan di antrean dan terunggah sendiri saat kembali online.',
    },
    {
        icon: ScanLine,
        title: 'Scan dokumen',
        description:
            'Pindai dokumen beberapa halaman menjadi PDF langsung dari kamera ponsel.',
    },
    {
        icon: MessagesSquare,
        title: 'Lounge dan notifikasi',
        description:
            'Ruang diskusi dan pemberitahuan pekerjaan, dengan mode terang dan gelap yang mengikuti kenyamanan mata.',
    },
]

const INSTALL_STEPS = [
    'Ketuk tombol Unduh APK Android, lalu tunggu berkas selesai diunduh.',
    'Buka berkas APK dari notifikasi unduhan atau folder Unduhan.',
    'Bila Android meminta izin memasang dari browser, izinkan untuk browser yang dipakai mengunduh.',
    'Ikuti proses pemasangan sampai selesai, lalu buka aplikasi dan masuk dengan akun arumanis yang sama seperti di portal.',
]

function PhoneMockup() {
    return (
        <div className='relative mx-auto w-full max-w-[320px]'>
            <div
                aria-hidden='true'
                className='overflow-hidden rounded-[2.2rem] border border-foreground/10 bg-card shadow-2xl'
            >
                <div className='bg-gradient-to-br from-pink-500 via-fuchsia-600 to-violet-700 px-5 pb-6 pt-5 text-white'>
                    <div className='flex items-center justify-between'>
                        <span className='font-display text-lg'>arumanis</span>
                        <Bell className='h-5 w-5' />
                    </div>
                    <p className='mt-5 text-sm text-white/85'>Selamat pagi,</p>
                    <p className='text-base font-semibold'>Petugas Lapangan</p>
                </div>
                <div className='space-y-4 px-5 py-5'>
                    <div className='rounded-2xl border border-foreground/10 p-4'>
                        <div className='flex items-center justify-between text-sm'>
                            <span className='text-muted-foreground'>Progres fisik</span>
                            <span className='font-semibold'>68%</span>
                        </div>
                        <div className='mt-2 h-2 rounded-full bg-muted'>
                            <div className='h-2 w-[68%] rounded-full bg-[#ff5a1f]' />
                        </div>
                        <div className='mt-4 flex items-center justify-between text-sm'>
                            <span className='text-muted-foreground'>Progres keuangan</span>
                            <span className='font-semibold'>54%</span>
                        </div>
                        <div className='mt-2 h-2 rounded-full bg-muted'>
                            <div className='h-2 w-[54%] rounded-full bg-violet-600' />
                        </div>
                    </div>
                    <div className='grid grid-cols-3 gap-3 text-center text-xs text-muted-foreground'>
                        {[
                            { icon: Briefcase, label: 'Pekerjaan' },
                            { icon: Camera, label: 'Foto' },
                            { icon: ScanLine, label: 'Scan' },
                        ].map((item) => (
                            <div
                                key={item.label}
                                className='rounded-2xl border border-foreground/10 px-2 py-3'
                            >
                                <item.icon className='mx-auto h-5 w-5 text-primary' />
                                <span className='mt-1 block'>{item.label}</span>
                            </div>
                        ))}
                    </div>
                    <div className='mx-auto flex w-fit items-center gap-5 rounded-full bg-neutral-900 px-5 py-2.5 text-white'>
                        <BarChart3 className='h-5 w-5' />
                        <Briefcase className='h-5 w-5 opacity-60' />
                        <MessagesSquare className='h-5 w-5 opacity-60' />
                        <Bell className='h-5 w-5 opacity-60' />
                    </div>
                </div>
            </div>
            <p className='mt-3 text-center text-xs text-muted-foreground'>
                Tampilan contoh dengan data ilustrasi.
            </p>
        </div>
    )
}

export function AplikasiMobilePage() {
    const { data: settings, isLoading: settingsLoading } = useAppSettings()
    const [github, setGithub] = useState<MobileApkGithubInfo | null>(null)
    const [githubLoading, setGithubLoading] = useState(true)

    useEffect(() => {
        let aktif = true
        fetchMobileApkGithubInfo().then((info) => {
            if (!aktif) return
            setGithub(info)
            setGithubLoading(false)
        })
        return () => {
            aktif = false
        }
    }, [])

    const loading = githubLoading || settingsLoading
    const download = resolveMobileApkDownload(
        github,
        getSettingValue(settings?.data, 'mobile_apk_url'),
    )
    const sizeLabel =
        download?.source === 'github-release' ? formatApkSize(download.sizeBytes) : null
    const dateLabel =
        download?.source === 'github-release'
            ? formatReleaseDate(download.publishedAt)
            : null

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
                    arumanis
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
                <section className='grid items-center gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:py-16'>
                    <div>
                        <p className='font-mono text-xs uppercase tracking-[0.2em] text-primary'>
                            Aplikasi mobile
                        </p>
                        <h1 className='mt-4 max-w-3xl text-5xl leading-[1.02] sm:text-6xl lg:text-7xl'>
                            arumanis mobile
                        </h1>
                        <p className='mt-6 max-w-2xl text-lg text-muted-foreground'>
                            Pekerjaan, progres, dan foto lapangan dalam satu
                            aplikasi di ponsel. Masuk dengan akun arumanis yang
                            sama seperti di portal — tidak perlu akun baru.
                        </p>

                        <div className='mt-10 grid max-w-2xl gap-4 sm:grid-cols-2'>
                            <div className='rounded-3xl border border-foreground/10 bg-card p-6'>
                                <div className='flex items-center gap-2 font-medium'>
                                    <Smartphone className='h-5 w-5 text-primary' aria-hidden />
                                    Android
                                </div>
                                {loading ? (
                                    <button
                                        type='button'
                                        disabled
                                        className='mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary/60 px-6 font-medium text-primary-foreground'
                                    >
                                        Memeriksa rilis terbaru…
                                    </button>
                                ) : download ? (
                                    <a
                                        href={download.url}
                                        className='mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 font-medium text-primary-foreground transition-colors hover:bg-primary/90'
                                    >
                                        <Download className='h-5 w-5' aria-hidden />
                                        Unduh APK Android
                                    </a>
                                ) : (
                                    <button
                                        type='button'
                                        disabled
                                        className='mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-muted px-6 font-medium text-muted-foreground'
                                    >
                                        APK belum tersedia
                                    </button>
                                )}
                                <p className='mt-3 text-sm text-muted-foreground'>
                                    {loading
                                        ? 'Mengambil info rilis terbaru.'
                                        : download?.source === 'github-release'
                                          ? [
                                                download.version
                                                    ? `Versi ${download.version}`
                                                    : null,
                                                sizeLabel,
                                                dateLabel ? `rilis ${dateLabel}` : null,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ') ||
                                            'Rilis terbaru dari GitHub Release.'
                                          : download
                                            ? 'Berkas APK untuk dipasang langsung di ponsel Android.'
                                            : 'APK akan tersedia di sini setelah rilis pertama diterbitkan.'}
                                </p>
                            </div>

                            <div className='rounded-3xl border border-foreground/10 bg-card p-6'>
                                <div className='flex items-center gap-2 font-medium'>
                                    <Smartphone className='h-5 w-5 text-muted-foreground' aria-hidden />
                                    iOS
                                </div>
                                <button
                                    type='button'
                                    disabled
                                    className='mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-muted px-6 font-medium text-muted-foreground'
                                >
                                    Segera hadir
                                </button>
                                <p className='mt-3 text-sm text-muted-foreground'>
                                    Versi iPhone dan iPad sedang disiapkan.
                                    Sementara itu, arumanis tetap bisa dibuka
                                    dari browser ponsel.
                                </p>
                            </div>
                        </div>
                    </div>

                    <PhoneMockup />
                </section>

                <section aria-labelledby='fitur-mobile' className='py-10'>
                    <h2 id='fitur-mobile' className='text-3xl font-semibold sm:text-4xl'>
                        Yang bisa dilakukan dari ponsel
                    </h2>
                    <div className='mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
                        {FEATURES.map((feature) => (
                            <article
                                key={feature.title}
                                className='rounded-3xl border border-foreground/10 bg-card p-6'
                            >
                                <feature.icon className='h-6 w-6 text-primary' aria-hidden />
                                <h3 className='mt-4 font-medium'>{feature.title}</h3>
                                <p className='mt-2 text-sm leading-relaxed text-muted-foreground'>
                                    {feature.description}
                                </p>
                            </article>
                        ))}
                    </div>
                    <p className='mt-6 inline-flex items-center gap-2 text-sm text-muted-foreground'>
                        <SunMoon className='h-4 w-4 text-primary' aria-hidden />
                        Mode terang dan gelap tersedia di dalam aplikasi.
                    </p>
                </section>

                <section aria-labelledby='cara-install' className='grid gap-10 py-10 lg:grid-cols-2'>
                    <div>
                        <h2 id='cara-install' className='text-3xl font-semibold sm:text-4xl'>
                            Cara memasang di Android
                        </h2>
                        <ol className='mt-8 space-y-4'>
                            {INSTALL_STEPS.map((step, index) => (
                                <li key={step} className='flex gap-4'>
                                    <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-medium text-primary-foreground'>
                                        {index + 1}
                                    </span>
                                    <p className='pt-1 leading-relaxed text-muted-foreground'>
                                        {step}
                                    </p>
                                </li>
                            ))}
                        </ol>
                    </div>
                    <div className='h-fit rounded-3xl border border-foreground/10 bg-card p-6'>
                        <div className='flex items-center gap-2 font-medium'>
                            <ShieldCheck className='h-5 w-5 text-primary' aria-hidden />
                            Soal pemindaian Play Protect
                        </div>
                        <p className='mt-3 text-sm leading-relaxed text-muted-foreground'>
                            Karena APK dipasang langsung dan belum melalui Play
                            Store, Android dapat menampilkan pemindaian Play
                            Protect sebelum pemasangan. Itu perilaku normal
                            untuk aplikasi di luar Play Store. Lanjutkan hanya
                            bila berkas diunduh dari halaman ini, dan periksa
                            nama aplikasinya adalah arumanis.
                        </p>
                        <p className='mt-3 text-sm leading-relaxed text-muted-foreground'>
                            Pembaruan berikutnya cukup dengan mengunduh APK
                            terbaru dari halaman ini lalu memasangnya menimpa
                            versi lama; data dan sesi masuk tidak terhapus.
                        </p>
                    </div>
                </section>

                <footer className='border-t border-foreground/10 pt-8 text-sm leading-relaxed text-muted-foreground'>
                    <p className='max-w-3xl'>
                        arumanis adalah project kolektif dengan sumber terbuka
                        untuk mendukung pemantauan air minum dan sanitasi di
                        Kabupaten Cianjur, dan bukan kanal resmi Pemerintah
                        Kabupaten Cianjur. Data di dalam aplikasi mengacu pada
                        instansi terkait dan hanya dapat digunakan sesuai
                        kewenangan, izin, serta tujuan instansi tersebut.
                        Permintaan informasi publik diajukan melalui{' '}
                        <a
                            href='https://ppid.cianjurkab.go.id/'
                            target='_blank'
                            rel='noreferrer'
                            className='font-medium text-primary hover:underline'
                        >
                            PPID Kabupaten Cianjur
                        </a>
                        , sedangkan dataset yang telah diterbitkan untuk publik
                        tersedia melalui{' '}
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
                </footer>
            </main>
        </div>
    )
}
