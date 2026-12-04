import { useState } from 'react'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, PenLine, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/stores/auth-stores'
import { createStory, deleteStory, getStories, type LoungeStory } from '../api/lounge'
import { loungeKeys } from '../lib/query-keys'
import { CommentSection } from './CommentSection'
import { InteractionBar } from './InteractionBar'

const PER_PAGE = 10

function waktu(iso?: string | null) {
    if (!iso) return ''
    const date = new Date(iso)
    return Number.isNaN(date.getTime())
        ? ''
        : date.toLocaleString('id-ID', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
          })
}

function inisial(nama?: string | null) {
    return (nama ?? 'S').trim().charAt(0).toUpperCase() || 'S'
}

interface StoryFeedProps {
    /** Bila diisi, status composer dikendalikan dari luar (mis. tombol di sidebar). */
    composerOpen?: boolean
    onComposerOpenChange?: (open: boolean) => void
    /** Sembunyikan judul bawaan saat induk sudah menampilkan judulnya sendiri. */
    showHeader?: boolean
}

/** Feed story bebas Lounge: semua pengguna bisa membagikan foto dan cerita. */
export function StoryFeed({
    composerOpen: composerOpenProp,
    onComposerOpenChange,
    showHeader = true,
}: StoryFeedProps = {}) {
    const qc = useQueryClient()
    const userId = useAuthStore((s) => s.auth.user?.id)
    const [composerLokal, setComposerLokal] = useState(false)
    const composerTerbuka = composerOpenProp ?? composerLokal

    const setComposerTerbuka = (open: boolean) => {
        if (composerOpenProp === undefined) setComposerLokal(open)
        onComposerOpenChange?.(open)
    }

    const feed = useInfiniteQuery({
        queryKey: loungeKeys.stories,
        queryFn: ({ pageParam }) => getStories({ page: pageParam, per_page: PER_PAGE }),
        initialPageParam: 1,
        getNextPageParam: (last) =>
            last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined,
        staleTime: 20_000,
    })

    const hapus = useMutation({
        mutationFn: deleteStory,
        onSuccess: () => void qc.invalidateQueries({ queryKey: loungeKeys.stories }),
        onError: (e: Error) => toast.error(e.message || 'Story gagal dihapus.'),
    })

    const stories: LoungeStory[] = feed.data?.pages.flatMap((p) => p.data) ?? []

    return (
        <section className="space-y-4" aria-label="Cerita Lounge">
            {showHeader ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-semibold">Cerita</h2>
                        <p className="text-sm text-muted-foreground">
                            Kabar dan momen dari semua pengguna
                        </p>
                    </div>
                    <Button type="button" size="sm" onClick={() => setComposerTerbuka(true)}>
                        <Plus className="mr-1 h-4 w-4" aria-hidden /> Bagikan cerita
                    </Button>
                </div>
            ) : null}

            <button
                type="button"
                onClick={() => setComposerTerbuka(true)}
                className="flex w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-muted/50"
            >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <PenLine className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0">
                    <span className="block text-sm font-medium">Ada kabar dari lapangan?</span>
                    <span className="block text-xs text-muted-foreground">
                        Bagikan cerita atau foto terbaru kepada rekan kerja.
                    </span>
                </span>
            </button>

            {feed.isLoading ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Memuat cerita…</p>
            ) : feed.isError ? (
                <p className="rounded-lg border border-destructive/30 p-4 text-sm text-destructive">
                    Cerita gagal dimuat.{' '}
                    <button
                        type="button"
                        className="underline"
                        onClick={() => void feed.refetch()}
                    >
                        Coba lagi
                    </button>
                </p>
            ) : stories.length === 0 ? (
                <div className="rounded-xl border border-dashed p-8 text-center">
                    <p className="text-sm text-muted-foreground">
                        Belum ada cerita. Jadilah yang pertama berbagi.
                    </p>
                </div>
            ) : (
                <div className="flex flex-col gap-4">
                    {stories.map((story) => (
                        <StoryCard
                            key={story.id}
                            story={story}
                            milikSaya={userId !== undefined && story.user_id === userId}
                            onDelete={() => {
                                if (window.confirm('Hapus cerita ini?')) hapus.mutate(story.id)
                            }}
                        />
                    ))}
                </div>
            )}

            {feed.hasNextPage ? (
                <div className="flex justify-center">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={feed.isFetchingNextPage}
                        onClick={() => void feed.fetchNextPage()}
                    >
                        {feed.isFetchingNextPage ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                        ) : null}
                        Muat cerita lainnya
                    </Button>
                </div>
            ) : null}

            {composerTerbuka ? <StoryComposer onClose={() => setComposerTerbuka(false)} /> : null}
        </section>
    )
}

function StoryCard({
    story,
    milikSaya,
    onDelete,
}: {
    story: LoungeStory
    milikSaya: boolean
    onDelete: () => void
}) {
    const [komentarTerbuka, setKomentarTerbuka] = useState(false)
    const toggleKomentar = () => setKomentarTerbuka((v) => !v)

    return (
        <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            <header className="flex items-center justify-between gap-2 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                    <span
                        aria-hidden
                        className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 text-sm font-bold text-primary"
                    >
                        {story.user_avatar ? (
                            <img
                                src={story.user_avatar}
                                alt=""
                                className="h-full w-full rounded-full object-cover"
                            />
                        ) : (
                            inisial(story.user_name)
                        )}
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                            {story.user_name ?? 'Seseorang'}
                        </p>
                        <time
                            className="text-xs text-muted-foreground"
                            dateTime={story.created_at ?? undefined}
                        >
                            {waktu(story.created_at)}
                        </time>
                    </div>
                </div>
                {milikSaya ? (
                    <button
                        type="button"
                        aria-label="Hapus cerita"
                        onClick={onDelete}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                    >
                        <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                ) : null}
            </header>

            {story.foto_url ? (
                <img
                    src={story.foto_url}
                    alt="Foto cerita"
                    className="aspect-[4/3] w-full bg-muted object-cover"
                    loading="lazy"
                />
            ) : null}

            <div className="flex flex-1 flex-col gap-3 p-4">
                {story.caption ? (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{story.caption}</p>
                ) : null}
                <div className="mt-auto flex items-center justify-between border-t border-border/60 pt-2">
                    <InteractionBar
                        likeableType="lounge_story"
                        likeableId={story.id}
                        likesCount={story.likes_count}
                        commentsCount={story.comments_count}
                        likedByMe={story.liked_by_me}
                        onOpenComments={toggleKomentar}
                    />
                    <button
                        type="button"
                        onClick={toggleKomentar}
                        aria-expanded={komentarTerbuka}
                        className="text-xs text-muted-foreground hover:text-foreground"
                    >
                        {komentarTerbuka ? 'Tutup' : 'Komentar'}
                    </button>
                </div>
                {komentarTerbuka ? (
                    <CommentSection
                        commentableType="lounge_story"
                        commentableId={story.id}
                        invalidateKeys={[loungeKeys.stories]}
                    />
                ) : null}
            </div>
        </article>
    )
}

function StoryComposer({ onClose }: { onClose: () => void }) {
    const qc = useQueryClient()
    const [file, setFile] = useState<File | null>(null)
    const [caption, setCaption] = useState('')
    const [preview, setPreview] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [pending, setPending] = useState(false)

    const pilihFile = (next: File | null) => {
        if (preview) URL.revokeObjectURL(preview)
        setFile(next)
        setPreview(next ? URL.createObjectURL(next) : null)
        setError(null)
    }

    const submit = async () => {
        if (!file) {
            setError('Pilih foto terlebih dahulu.')
            return
        }
        if (!file.type.startsWith('image/')) {
            setError('Berkas harus berupa gambar.')
            return
        }
        const fd = new FormData()
        fd.append('file', file)
        if (caption.trim()) fd.append('caption', caption.trim())
        setPending(true)
        try {
            await createStory(fd)
            await qc.invalidateQueries({ queryKey: loungeKeys.stories })
            onClose()
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Story gagal dikirim.')
        } finally {
            setPending(false)
        }
    }

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="story-composer-title"
        >
            <div className="w-full max-w-lg space-y-4 rounded-xl border bg-card p-5 shadow-xl">
                <div className="flex items-center justify-between">
                    <h3 id="story-composer-title" className="text-lg font-semibold">
                        Bagikan cerita
                    </h3>
                    <button
                        type="button"
                        aria-label="Tutup"
                        onClick={onClose}
                        className="rounded-md px-2 py-1 text-muted-foreground hover:bg-muted"
                    >
                        ×
                    </button>
                </div>

                <label className="flex aspect-video cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/40">
                    {preview ? (
                        <img src={preview} alt="Pratinjau foto" className="h-full w-full object-contain" />
                    ) : (
                        <span className="text-sm text-muted-foreground">Pilih foto untuk cerita</span>
                    )}
                    <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => pilihFile(e.target.files?.[0] ?? null)}
                    />
                </label>

                <textarea
                    value={caption}
                    maxLength={500}
                    onChange={(e) => setCaption(e.target.value)}
                    rows={3}
                    placeholder="Tulis cerita singkat…"
                    className="w-full resize-y rounded-lg border bg-background p-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
                />
                <p className="text-right text-xs text-muted-foreground">{caption.length}/500</p>
                {error ? (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                ) : null}

                <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
                        Batal
                    </Button>
                    <Button type="button" onClick={() => void submit()} disabled={!file || pending}>
                        {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : null}
                        Bagikan
                    </Button>
                </div>
            </div>
        </div>
    )
}
