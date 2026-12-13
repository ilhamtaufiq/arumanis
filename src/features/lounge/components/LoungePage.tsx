import { useState } from 'react'
import { Coffee, Plus, Sparkles } from 'lucide-react'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Button } from '@/components/ui/button'
import { useLoungeRealtime } from '../hooks/useLoungeRealtime'
import { InformasiList } from './InformasiList'
import { StoryFeed } from './StoryFeed'

/** Lounge: pengumuman + cerita + interaksi antar pengguna, diperbarui real-time. */
export function LoungePage() {
    useLoungeRealtime()
    const [composerTerbuka, setComposerTerbuka] = useState(false)

    return (
        <>
            <Header fixed />
            <Main fluid className="w-full max-w-none px-3 pb-8 pt-4 sm:px-5">
                <div className="mx-auto w-full max-w-6xl space-y-6">
                    <header className="overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/15 via-card to-card p-5 shadow-sm sm:p-7">
                        <div className="flex flex-wrap items-end justify-between gap-4">
                            <div className="min-w-0 max-w-xl space-y-2">
                                <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                                    <Sparkles className="h-3.5 w-3.5" aria-hidden />
                                    Ruang santai Arumanis
                                </p>
                                <h1 className="flex items-center gap-2.5 text-3xl font-bold tracking-tight sm:text-4xl">
                                    <Coffee className="h-8 w-8 shrink-0 text-primary" aria-hidden />
                                    Lounge
                                </h1>
                                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                                    Kabar terbaru, cerita pengguna, dan obrolan ringan dalam satu
                                    tempat. Pengumuman resmi ada di panel informasi, cerita lapangan
                                    mengalir di feed.
                                </p>
                            </div>
                            <Button
                                type="button"
                                size="lg"
                                className="min-h-11 rounded-full px-5"
                                onClick={() => setComposerTerbuka(true)}
                            >
                                <Plus className="mr-1.5 h-4 w-4" aria-hidden />
                                Bagikan cerita
                            </Button>
                        </div>
                    </header>

                    <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start lg:gap-8">
                    <aside className="order-2 lg:order-1 lg:sticky lg:top-20">
                        <InformasiList compact />
                    </aside>

                    <div className="order-1 min-w-0 space-y-4 lg:order-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                                Cerita terbaru
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Kabar dan momen dari semua pengguna
                            </p>
                        </div>
                        <StoryFeed
                            composerOpen={composerTerbuka}
                            onComposerOpenChange={setComposerTerbuka}
                            showHeader={false}
                        />
                    </div>
                    </div>
                </div>
            </Main>
        </>
    )
}
