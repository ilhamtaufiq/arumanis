import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Megaphone, MessageCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { isiToHtml } from '@/features/informasi/lib/informasi-helpers'
import { PublikasiContent } from '@/features/publikasi/components/PublikasiContent'
import { cn } from '@/lib/utils'
import { getInformasi, type Informasi } from '../api/informasi'
import { getCounts, type LoungeCount } from '../api/lounge'
import { loungeKeys } from '../lib/query-keys'
import { CommentSection } from './CommentSection'
import { InteractionBar } from './InteractionBar'

const KATEGORI_LABEL: Record<string, string> = {
    'fitur-baru': 'Fitur baru',
    pemeliharaan: 'Pemeliharaan',
    pengumuman: 'Pengumuman',
    lainnya: 'Informasi',
}

function tanggal(iso: string) {
    return new Date(iso).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    })
}

/** Daftar pengumuman yang terbit; detail dibuka lewat dialog. */
export function InformasiList({ compact = false }: { compact?: boolean }) {
    const [detail, setDetail] = useState<Informasi | null>(null)
    const [komentarTerbuka, setKomentarTerbuka] = useState(false)

    const feed = useQuery({
        queryKey: loungeKeys.informasi,
        queryFn: () => getInformasi({ per_page: 30 }),
        staleTime: 30_000,
    })

    const items = useMemo(
        () => (feed.data?.data ?? []).filter((i) => i.terbit),
        [feed.data],
    )
    const ids = useMemo(() => items.map((i) => i.id), [items])

    // Endpoint informasi tidak menghitung reaksi Lounge, jadi hitungan diambil terpisah.
    const counts = useQuery({
        queryKey: loungeKeys.counts('informasi', ids),
        queryFn: () => getCounts('informasi', ids),
        enabled: ids.length > 0,
        staleTime: 15_000,
    })
    const perId = useMemo(() => {
        const map = new Map<number, LoungeCount>()
        for (const c of counts.data?.data ?? []) map.set(c.id, c)
        return map
    }, [counts.data])

    const bukaDetail = (informasi: Informasi) => {
        setDetail(informasi)
        setKomentarTerbuka(false)
    }

    const tutupDetail = () => {
        setDetail(null)
        setKomentarTerbuka(false)
    }

    return (
        <section className="space-y-4" aria-label="Informasi Arumanis">
            <div className="space-y-1">
                <div className="flex items-center gap-2">
                    <Megaphone className="h-5 w-5 text-primary" aria-hidden />
                    <h2 className="text-lg font-semibold">Informasi Arumanis</h2>
                </div>
                <p className="text-sm text-muted-foreground">
                    Pengumuman, fitur baru, dan jadwal pemeliharaan sistem.
                </p>
            </div>

            {feed.isLoading ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Memuat pengumuman…</p>
            ) : feed.isError ? (
                <p className="rounded-lg border border-destructive/30 p-4 text-sm text-destructive">
                    Pengumuman gagal dimuat.
                    <button
                        type="button"
                        className="ml-2 underline"
                        onClick={() => void feed.refetch()}
                    >
                        Coba lagi
                    </button>
                </p>
            ) : items.length === 0 ? (
                <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                    Belum ada pengumuman.
                </p>
            ) : (
                <div className="space-y-3">
                    {items.map((info) => (
                        <InformasiCard
                            key={info.id}
                            informasi={info}
                            compact={compact}
                            onBuka={() => bukaDetail(info)}
                        />
                    ))}
                </div>
            )}

            <Dialog
                open={detail !== null}
                onOpenChange={(open) => {
                    if (!open) tutupDetail()
                }}
            >
                {detail ? (
                    <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
                        <DialogHeader className="space-y-2 text-left">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="secondary">
                                    {KATEGORI_LABEL[detail.kategori] ?? 'Informasi'}
                                </Badge>
                                {detail.created_at ? (
                                    <time
                                        className="text-xs text-muted-foreground"
                                        dateTime={detail.created_at}
                                    >
                                        {tanggal(detail.created_at)}
                                    </time>
                                ) : null}
                            </div>
                            <DialogTitle className="text-left text-xl leading-snug">
                                {detail.judul}
                            </DialogTitle>
                            <DialogDescription className="sr-only">
                                Detail informasi {detail.judul}
                            </DialogDescription>
                        </DialogHeader>

                        <PublikasiContent html={isiToHtml(detail.isi)} />

                        <div className="space-y-2 border-t border-border/60 pt-3">
                            <div className="flex items-center justify-between gap-2">
                                <InteractionBar
                                    likeableType="informasi"
                                    likeableId={detail.id}
                                    likesCount={perId.get(detail.id)?.likes_count ?? 0}
                                    commentsCount={perId.get(detail.id)?.comments_count ?? 0}
                                    likedByMe={perId.get(detail.id)?.liked_by_me ?? false}
                                    onOpenComments={() => setKomentarTerbuka((v) => !v)}
                                />
                                <button
                                    type="button"
                                    onClick={() => setKomentarTerbuka((v) => !v)}
                                    aria-label={
                                        komentarTerbuka ? 'Tutup komentar' : 'Tampilkan komentar'
                                    }
                                    aria-expanded={komentarTerbuka}
                                    className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                                >
                                    <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                                    {komentarTerbuka ? 'Tutup' : 'Komentar'}
                                </button>
                            </div>
                            {komentarTerbuka ? (
                                <CommentSection
                                    commentableType="informasi"
                                    commentableId={detail.id}
                                    invalidateKeys={[loungeKeys.informasi]}
                                />
                            ) : null}
                        </div>
                    </DialogContent>
                ) : null}
            </Dialog>
        </section>
    )
}

function InformasiCard({
    informasi,
    compact,
    onBuka,
}: {
    informasi: Informasi
    compact: boolean
    onBuka: () => void
}) {
    return (
        <Card className="overflow-hidden py-0">
            <button
                type="button"
                onClick={onBuka}
                aria-label={`Lihat detail ${informasi.judul}`}
                className={cn(
                    'flex w-full items-center gap-3 text-left transition-colors hover:bg-muted/40',
                    compact ? 'p-4' : 'p-5',
                )}
            >
                <span
                    className={cn(
                        'min-w-0 flex-1 font-semibold leading-snug',
                        compact ? 'text-sm' : 'text-base',
                    )}
                >
                    {informasi.judul}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
        </Card>
    )
}
