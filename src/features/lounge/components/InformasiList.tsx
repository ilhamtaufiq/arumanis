import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { MessageCircle, Megaphone } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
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

/** Daftar pengumuman yang terbit, lengkap dengan like dan komentar Lounge. */
export function InformasiList({ compact = false }: { compact?: boolean }) {
    const [terbuka, setTerbuka] = useState<number | null>(null)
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

    return (
        <section className="space-y-4" aria-label="Pengumuman">
            <div className="flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-primary" aria-hidden />
                <h2 className="text-lg font-semibold">Pengumuman</h2>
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
                            reaksi={perId.get(info.id)}
                            compact={compact}
                            terbuka={terbuka === info.id}
                            onToggleKomentar={() =>
                                setTerbuka((prev) => (prev === info.id ? null : info.id))
                            }
                        />
                    ))}
                </div>
            )}
        </section>
    )
}

function InformasiCard({
    informasi,
    reaksi,
    compact,
    terbuka,
    onToggleKomentar,
}: {
    informasi: Informasi
    reaksi: LoungeCount | undefined
    compact: boolean
    terbuka: boolean
    onToggleKomentar: () => void
}) {
    return (
        <Card className={cn('overflow-hidden', compact && 'shadow-none')}>
            <CardHeader className={cn('space-y-2 pb-2', compact && 'p-4 pb-2')}>
                <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary">
                        {KATEGORI_LABEL[informasi.kategori] ?? 'Informasi'}
                    </Badge>
                    {informasi.created_at ? (
                        <time
                            className="text-xs text-muted-foreground"
                            dateTime={informasi.created_at}
                        >
                            {new Date(informasi.created_at).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                            })}
                        </time>
                    ) : null}
                </div>
                <h3 className="text-base font-semibold leading-snug">{informasi.judul}</h3>
            </CardHeader>
            <CardContent className={cn('space-y-2', compact && 'p-4 pt-0')}>
                <div
                    className={cn(
                        'whitespace-pre-wrap text-sm leading-relaxed text-foreground/90',
                        compact && 'line-clamp-4',
                    )}
                >
                    {informasi.isi}
                </div>
                <div className="flex items-center justify-between border-t border-border/60 pt-2">
                    <InteractionBar
                        likeableType="informasi"
                        likeableId={informasi.id}
                        likesCount={reaksi?.likes_count ?? 0}
                        commentsCount={reaksi?.comments_count ?? 0}
                        likedByMe={reaksi?.liked_by_me ?? false}
                        onOpenComments={onToggleKomentar}
                    />
                    <button
                        type="button"
                        onClick={onToggleKomentar}
                        aria-label={terbuka ? 'Tutup komentar' : 'Tampilkan komentar'}
                        aria-expanded={terbuka}
                        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                    >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden />
                        {terbuka ? 'Tutup' : 'Komentar'}
                    </button>
                </div>
                {terbuka ? (
                    <CommentSection
                        commentableType="informasi"
                        commentableId={informasi.id}
                        invalidateKeys={[loungeKeys.informasi]}
                    />
                ) : null}
            </CardContent>
        </Card>
    )
}
