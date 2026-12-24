import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Megaphone, MessageCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { isiToHtml } from '@/features/informasi/lib/informasi-helpers'
import { PublikasiContent } from '@/features/publikasi/components/PublikasiContent'
import { getInformasi, type Informasi } from '../api/informasi'
import { getCounts, type LoungeCount } from '../api/lounge'
import { loungeKeys } from '../lib/query-keys'
import { CommentSection } from './CommentSection'
import { InteractionBar } from './InteractionBar'

export const KATEGORI_PENGUMUMAN_LABEL: Record<string, string> = {
    'fitur-baru': 'Fitur baru',
    pemeliharaan: 'Pemeliharaan',
    pengumuman: 'Pengumuman',
    lainnya: 'Informasi',
}

export function tanggalPengumuman(iso: string) {
    return new Date(iso).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    })
}

/**
 * Daftar pengumuman terbit. Dipakai bersama oleh tombol/strip pengumuman
 * (badge belum-dilihat) dan isi sheet, berbagi cache query yang sama.
 */
export function usePengumuman() {
    const feed = useQuery({
        queryKey: loungeKeys.informasi,
        queryFn: () => getInformasi({ per_page: 30 }),
        staleTime: 30_000,
    })
    const items = useMemo(
        () => (feed.data?.data ?? []).filter((i) => i.terbit),
        [feed.data],
    )
    return { feed, items }
}

interface InformasiListProps {
    /** 'sheet': tanpa panel/judul sendiri, untuk drawer pengumuman. */
    variant?: 'panel' | 'sheet'
    /** Dipanggil saat detail pengumuman dibuka (penanda terlihat lokal). */
    onSeen?: (info: Informasi) => void
    /** Id pengumuman belum dilihat, untuk lencana "Baru". */
    unseenIds?: Set<number>
    /** Permintaan membuka detail dari luar, mis. strip pengumuman baru. */
    detailRequest?: { id: number; nonce: number } | null
}

/** Daftar pengumuman yang terbit; detail dibuka lewat dialog. */
export function InformasiList({
    variant = 'panel',
    onSeen,
    unseenIds,
    detailRequest,
}: InformasiListProps) {
    const [detail, setDetail] = useState<Informasi | null>(null)
    const [komentarTerbuka, setKomentarTerbuka] = useState(false)
    const { feed, items } = usePengumuman()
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
        onSeen?.(informasi)
    }

    const tutupDetail = () => {
        setDetail(null)
        setKomentarTerbuka(false)
    }

    // Strip pengumuman meminta detail dibuka tanpa membuka sheet dulu.
    const nonceTerakhir = useRef<number | null>(null)
    useEffect(() => {
        if (!detailRequest || nonceTerakhir.current === detailRequest.nonce) {
            return
        }
        const tujuan = items.find((i) => i.id === detailRequest.id)
        if (!tujuan) return
        nonceTerakhir.current = detailRequest.nonce
        bukaDetail(tujuan)
        // bukaDetail stabil secara perilaku; pemicu hanya permintaan + daftar.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [detailRequest, items])

    const daftar = (
        <>
            {feed.isLoading ? (
                <div className="space-y-3" aria-label="Memuat pengumuman">
                    {[0, 1, 2].map((i) => (
                        <div
                            key={i}
                            className="animate-pulse rounded-2xl border border-border bg-card p-4"
                        >
                            <div className="h-5 w-24 rounded-full bg-muted" />
                            <div className="mt-3 h-4 w-full rounded bg-muted" />
                            <div className="mt-2 h-4 w-2/3 rounded bg-muted" />
                        </div>
                    ))}
                </div>
            ) : feed.isError ? (
                <p className="rounded-lg border border-destructive/30 p-4 text-sm text-destructive">
                    Pengumuman gagal dimuat.
                    <button
                        type="button"
                        className="ml-2 min-h-11 underline"
                        onClick={() => void feed.refetch()}
                    >
                        Coba lagi
                    </button>
                </p>
            ) : items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center">
                    <Megaphone
                        className="mx-auto h-7 w-7 text-muted-foreground"
                        aria-hidden
                    />
                    <p className="mt-3 text-sm font-medium">
                        Belum ada pengumuman
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Informasi resmi akan tampil di sini.
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {items.map((info) => (
                        <InformasiCard
                            key={info.id}
                            informasi={info}
                            baru={unseenIds?.has(info.id) ?? false}
                            onBuka={() => bukaDetail(info)}
                        />
                    ))}
                </div>
            )}
        </>
    )

    return (
        <>
            {variant === 'sheet' ? (
                <div aria-label="Daftar pengumuman">{daftar}</div>
            ) : (
                <section
                    className="space-y-4 rounded-3xl border border-primary/25 bg-primary/[0.04] p-4 shadow-sm sm:p-5"
                    aria-label="Informasi arumanis"
                >
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-2.5">
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground">
                                <Megaphone className="h-5 w-5" aria-hidden />
                            </span>
                            <h2 className="text-lg font-bold tracking-tight">
                                Informasi arumanis
                            </h2>
                        </div>
                        <p className="text-sm leading-relaxed text-muted-foreground">
                            Pengumuman resmi, fitur baru, dan jadwal
                            pemeliharaan sistem.
                        </p>
                    </div>
                    {daftar}
                </section>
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
                                    {KATEGORI_PENGUMUMAN_LABEL[
                                        detail.kategori
                                    ] ?? 'Informasi'}
                                </Badge>
                                {detail.created_at ? (
                                    <time
                                        className="text-xs text-muted-foreground"
                                        dateTime={detail.created_at}
                                    >
                                        {tanggalPengumuman(detail.created_at)}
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
                                    likesCount={
                                        perId.get(detail.id)?.likes_count ?? 0
                                    }
                                    commentsCount={
                                        perId.get(detail.id)?.comments_count ??
                                        0
                                    }
                                    likedByMe={
                                        perId.get(detail.id)?.liked_by_me ??
                                        false
                                    }
                                    onOpenComments={() =>
                                        setKomentarTerbuka((v) => !v)
                                    }
                                />
                                <button
                                    type="button"
                                    onClick={() =>
                                        setKomentarTerbuka((v) => !v)
                                    }
                                    aria-label={
                                        komentarTerbuka
                                            ? 'Tutup komentar'
                                            : 'Tampilkan komentar'
                                    }
                                    aria-expanded={komentarTerbuka}
                                    className="flex min-h-11 items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                                >
                                    <MessageCircle
                                        className="h-3.5 w-3.5"
                                        aria-hidden
                                    />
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
        </>
    )
}

function InformasiCard({
    informasi,
    baru,
    onBuka,
}: {
    informasi: Informasi
    baru: boolean
    onBuka: () => void
}) {
    return (
        <Card className="overflow-hidden rounded-2xl py-0 shadow-none transition hover:border-primary/40">
            <button
                type="button"
                onClick={onBuka}
                aria-label={`Lihat detail ${informasi.judul}`}
                className="flex min-h-11 w-full items-start gap-3 p-4 text-left transition-colors hover:bg-muted/40"
            >
                <span className="min-w-0 flex-1 space-y-2">
                    <span className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">
                            {KATEGORI_PENGUMUMAN_LABEL[informasi.kategori] ??
                                'Informasi'}
                        </Badge>
                        {baru ? <Badge>Baru</Badge> : null}
                        {informasi.created_at ? (
                            <time
                                className="text-xs text-muted-foreground"
                                dateTime={informasi.created_at}
                            >
                                {tanggalPengumuman(informasi.created_at)}
                            </time>
                        ) : null}
                    </span>
                    <span className="block text-sm font-semibold leading-snug">
                        {informasi.judul}
                    </span>
                </span>
                <ChevronRight
                    className="mt-1 h-5 w-5 shrink-0 text-muted-foreground"
                    aria-hidden
                />
            </button>
        </Card>
    )
}
