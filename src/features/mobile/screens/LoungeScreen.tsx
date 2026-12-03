import { InformasiList } from '@/features/lounge/components/InformasiList'
import { StoryFeed } from '@/features/lounge/components/StoryFeed'
import { useLoungeRealtime } from '@/features/lounge/hooks/useLoungeRealtime'

/** Lounge versi mobile: pengumuman dan cerita, tanpa header sendiri (sudah dari MobileShell). */
export function LoungeScreen() {
    useLoungeRealtime()

    return (
        <div className="mx-auto flex w-full max-w-md flex-col gap-7 px-4 pt-2">
            <div>
                <h1 className="text-xl font-bold tracking-tight">Lounge</h1>
                <p className="text-sm text-muted-foreground">
                    Kabar terbaru, cerita, dan obrolan ringan.
                </p>
            </div>
            <InformasiList />
            <StoryFeed />
        </div>
    )
}
