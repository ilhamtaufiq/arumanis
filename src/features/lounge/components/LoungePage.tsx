import { useMemo, useState } from 'react'
import { Coffee, Megaphone, Plus, X } from 'lucide-react'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet'
import { useIsMobile } from '@/hooks/use-mobile'
import type { Informasi } from '../api/informasi'
import { useLoungeRealtime } from '../hooks/useLoungeRealtime'
import {
    loadSeen,
    markSeen,
    saveSeen,
    unseenItems,
    type SeenMap,
} from '../lib/pengumuman-seen'
import {
    InformasiList,
    KATEGORI_PENGUMUMAN_LABEL,
    tanggalPengumuman,
    usePengumuman,
} from './InformasiList'
import { PresenceBar } from './PresenceBar'
import { StoryFeed } from './StoryFeed'

function parseDeepLink(): {
    storyId: number | null
    commentId: number | null
} {
    if (typeof window === 'undefined') return { storyId: null, commentId: null }
    const params = new URLSearchParams(window.location.search)
    const story = Number(params.get('story'))
    const comment = Number(params.get('comment'))
    return {
        storyId: Number.isFinite(story) && story > 0 ? story : null,
        commentId: Number.isFinite(comment) && comment > 0 ? comment : null,
    }
}

/**
 * Isi Lounge satu kolom: header ramping, strip pengumuman baru, utas cerita
 * sebagai bagian utama, dan pengumuman lewat shortcut sheet (drawer kanan di
 * desktop, bottom-sheet di ponsel). Dipakai halaman Lounge dan layar mobile.
 */
export function LoungeContent() {
    useLoungeRealtime()
    const isMobile = useIsMobile()
    const [deepLink] = useState(parseDeepLink)
    const [sheetTerbuka, setSheetTerbuka] = useState(false)
    const [detailRequest, setDetailRequest] = useState<{
        id: number
        nonce: number
    } | null>(null)
    const [seen, setSeen] = useState<SeenMap>(() => loadSeen())
    // Lencana "Baru" di dalam sheet memakai potret saat sheet dibuka, karena
    // membuka sheet langsung menandai semuanya terlihat di perangkat ini.
    const [unseenSaatBuka, setUnseenSaatBuka] = useState<Set<number>>(
        () => new Set(),
    )

    const { items } = usePengumuman()
    const belumDilihat = useMemo(() => unseenItems(items, seen), [items, seen])
    const strip = belumDilihat[0] ?? null

    const tandaiTerlihat = (target: Informasi | Informasi[]) => {
        setSeen((sebelum) => {
            const next = markSeen(sebelum, target)
            saveSeen(next)
            return next
        })
    }

    const bukaSheet = () => {
        setUnseenSaatBuka(new Set(belumDilihat.map((i) => i.id)))
        setSheetTerbuka(true)
        if (items.length > 0) tandaiTerlihat(items)
    }

    const lihatStrip = () => {
        if (!strip) return
        bukaSheet()
        setDetailRequest({ id: strip.id, nonce: Date.now() })
    }

    const fokusComposer = () => {
        const utas = document.getElementById('lounge-utas')
        utas?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        const area = utas?.querySelector<HTMLTextAreaElement>('textarea')
        // Tunggu gulir selesai agar fokus tidak melompat balik.
        setTimeout(() => area?.focus({ preventScroll: true }), 350)
    }

    return (
        <div className="mx-auto w-full max-w-3xl space-y-4 lg:max-w-5xl xl:max-w-6xl 2xl:max-w-[1280px]">
            <header className="flex items-center gap-2">
                <h1 className="flex min-w-0 items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
                    <Coffee
                        className="h-6 w-6 shrink-0 text-primary"
                        aria-hidden
                    />
                    Lounge
                </h1>
                <div className="ml-auto flex shrink-0 items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        className="relative min-h-11 rounded-full px-3 sm:px-4"
                        onClick={bukaSheet}
                        aria-label={
                            belumDilihat.length > 0
                                ? `Pengumuman, ${belumDilihat.length} belum dilihat`
                                : 'Pengumuman'
                        }
                    >
                        <Megaphone className="h-4 w-4" aria-hidden />
                        <span className="hidden sm:inline">Pengumuman</span>
                        {belumDilihat.length > 0 ? (
                            <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                                {belumDilihat.length > 99
                                    ? '99+'
                                    : belumDilihat.length}
                            </span>
                        ) : null}
                    </Button>
                    <Button
                        type="button"
                        className="min-h-11 rounded-full px-3 sm:px-4"
                        onClick={fokusComposer}
                    >
                        <Plus className="mr-1 h-4 w-4" aria-hidden />
                        Bagikan cerita
                    </Button>
                </div>
            </header>

            <PresenceBar />

            {strip ? (
                <div
                    role="status"
                    className="flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/[0.06] py-1.5 pl-3 pr-1.5 text-sm"
                >
                    <Megaphone
                        className="h-4 w-4 shrink-0 text-primary"
                        aria-hidden
                    />
                    <p className="min-w-0 flex-1 truncate">
                        <Badge variant="secondary" className="mr-2 align-middle">
                            {KATEGORI_PENGUMUMAN_LABEL[strip.kategori] ??
                                'Informasi'}
                        </Badge>
                        <span className="font-medium">{strip.judul}</span>
                        {strip.created_at ? (
                            <span className="text-muted-foreground">
                                {' '}
                                · {tanggalPengumuman(strip.created_at)}
                            </span>
                        ) : null}
                    </p>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="min-h-11 shrink-0 rounded-full px-3 font-semibold text-primary"
                        onClick={lihatStrip}
                    >
                        Lihat
                    </Button>
                    <button
                        type="button"
                        aria-label="Tutup strip pengumuman"
                        onClick={() => tandaiTerlihat(strip)}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                        <X className="h-4 w-4" aria-hidden />
                    </button>
                </div>
            ) : null}

            <StoryFeed
                targetStoryId={deepLink.storyId}
                targetCommentId={deepLink.commentId}
            />

            <Sheet open={sheetTerbuka} onOpenChange={setSheetTerbuka}>
                <SheetContent
                    side={isMobile ? 'bottom' : 'right'}
                    className={
                        isMobile
                            ? 'h-[85dvh] rounded-t-3xl'
                            : 'w-full sm:max-w-md'
                    }
                >
                    <SheetHeader className="pb-0">
                        <SheetTitle className="flex items-center gap-2">
                            <Megaphone
                                className="h-5 w-5 text-primary"
                                aria-hidden
                            />
                            Pengumuman
                        </SheetTitle>
                        <SheetDescription>
                            Pengumuman resmi, fitur baru, dan jadwal
                            pemeliharaan sistem.
                        </SheetDescription>
                    </SheetHeader>
                    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
                        <InformasiList
                            variant="sheet"
                            onSeen={tandaiTerlihat}
                            unseenIds={unseenSaatBuka}
                            detailRequest={detailRequest}
                        />
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    )
}

/** Lounge: utas cerita sebagai bagian utama, pengumuman lewat shortcut. */
export function LoungePage() {
    return (
        <>
            <Header fixed />
            <Main fluid className="w-full max-w-none px-3 pb-8 pt-4 sm:px-5">
                <LoungeContent />
            </Main>
        </>
    )
}
