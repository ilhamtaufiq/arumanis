import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { useLoungeRealtime } from '../hooks/useLoungeRealtime'
import { InformasiList } from './InformasiList'
import { StoryFeed } from './StoryFeed'

/** Lounge: pengumuman + cerita + interaksi antar pengguna, diperbarui real-time. */
export function LoungePage() {
    useLoungeRealtime()

    return (
        <>
            <Header fixed />
            <Main fluid className="w-full max-w-none px-3 pb-8 pt-4 sm:px-5">
                <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Lounge</h1>
                        <p className="text-sm text-muted-foreground">
                            Kabar terbaru, cerita pengguna, dan obrolan ringan dalam satu tempat.
                        </p>
                    </div>
                    <InformasiList />
                    <StoryFeed />
                </div>
            </Main>
        </>
    )
}
