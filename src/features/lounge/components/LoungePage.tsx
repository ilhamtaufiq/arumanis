import { useState } from 'react'
import { Plus } from 'lucide-react'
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
                <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start lg:gap-8">
                    <aside className="space-y-5 lg:sticky lg:top-20">
                        <div className="space-y-3">
                            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                                Lounge
                            </h1>
                            <p className="text-sm text-muted-foreground">
                                Kabar terbaru, cerita pengguna, dan obrolan ringan dalam satu
                                tempat.
                            </p>
                            <Button
                                type="button"
                                className="w-full"
                                onClick={() => setComposerTerbuka(true)}
                            >
                                <Plus className="mr-1.5 h-4 w-4" aria-hidden />
                                Bagikan cerita
                            </Button>
                        </div>
                        <InformasiList compact />
                    </aside>

                    <div className="min-w-0 space-y-4">
                        <div>
                            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                                Cerita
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
            </Main>
        </>
    )
}
