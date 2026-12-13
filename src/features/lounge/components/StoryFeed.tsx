import { useEffect, useRef, useState } from 'react'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
    Camera,
    Download,
    ExternalLink,
    FileText,
    ImagePlus,
    Loader2,
    MoreHorizontal,
    Paperclip,
    Plus,
    Trash2,
    Users,
    X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuthStore } from '@/stores/auth-stores'
import { createStory, deleteStory, getStories, type LoungeStory } from '../api/lounge'
import { loungeKeys } from '../lib/query-keys'
import { waktuLengkap, waktuRelatif } from '../lib/waktu-relatif'
import { CommentSection } from './CommentSection'
import { InteractionBar } from './InteractionBar'

const PER_PAGE = 10

function inisial(nama?: string | null) {
    return (nama ?? 'S').trim().charAt(0).toUpperCase() || 'S'
}

/** Ukuran berkas ringkas: "820 KB", "1,4 MB". */
function formatUkuran(bytes: number) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
    return `${(bytes / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`
}

/** Label ekstensi berkas huruf besar, mis. "PDF". */
function labelEkstensi(nama: string) {
    const ext = nama.split('.').pop()
    return ext && ext !== nama ? ext.toUpperCase() : 'Berkas'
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
    const pengguna = useAuthStore((s) => s.auth.user)
    const [composerLokal, setComposerLokal] = useState(false)
    const [pratinjau, setPratinjau] = useState<PratinjauMedia | null>(null)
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

            {/* Feed satu kolom mengalir ala utas: pemicu composer, lalu postingan
                dipisah garis halus tanpa kartu berat per postingan. */}
            <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
                <button
                    type="button"
                    onClick={() => setComposerTerbuka(true)}
                    className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50 sm:px-5"
                >
                    <AvatarPengguna
                        nama={pengguna?.name}
                        avatar={pengguna?.avatar_url ?? pengguna?.avatar}
                    />
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold">
                            {pengguna?.name ?? 'Bagikan cerita'}
                        </span>
                        <span className="block truncate text-[15px] text-muted-foreground">
                            Bagikan cerita…
                        </span>
                    </span>
                    <span className="shrink-0 rounded-full border border-border px-4 py-1.5 text-sm font-semibold">
                        Posting
                    </span>
                </button>

                {feed.isLoading ? (
                    <div aria-label="Memuat cerita" className="divide-y divide-border/70 border-t border-border/70">
                        {[0, 1].map((i) => (
                            <div key={i} className="flex animate-pulse gap-3 px-4 py-5 sm:px-5">
                                <div className="h-10 w-10 shrink-0 rounded-full bg-muted" />
                                <div className="min-w-0 flex-1 space-y-2.5">
                                    <div className="h-3.5 w-32 rounded bg-muted" />
                                    <div className="h-3.5 w-3/4 rounded bg-muted" />
                                    <div className="aspect-[16/10] rounded-2xl bg-muted" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : feed.isError ? (
                    <p className="border-t border-border/70 p-5 text-sm text-destructive">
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
                    <div className="border-t border-border/70 px-6 py-12 text-center">
                        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary/10 text-primary">
                            <Camera className="h-7 w-7" aria-hidden />
                        </span>
                        <p className="mt-4 font-semibold">Belum ada cerita</p>
                        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                            Jadilah yang pertama berbagi kabar atau foto dari lapangan.
                        </p>
                        <Button
                            type="button"
                            className="mt-5 min-h-11 rounded-full"
                            onClick={() => setComposerTerbuka(true)}
                        >
                            <Plus className="mr-1.5 h-4 w-4" aria-hidden /> Bagikan cerita
                        </Button>
                    </div>
                ) : (
                    <div className="divide-y divide-border/70 border-t border-border/70">
                        {stories.map((story) => (
                            <StoryCard
                                key={story.id}
                                story={story}
                                onPreview={setPratinjau}
                                milikSaya={userId !== undefined && story.user_id === userId}
                                onDelete={() => {
                                    if (window.confirm('Hapus cerita ini?')) hapus.mutate(story.id)
                                }}
                            />
                        ))}
                    </div>
                )}
            </div>

            {feed.hasNextPage ? (
                <div className="flex justify-center">
                    <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 rounded-full"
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

            {pratinjau ? (
                <PratinjauMediaDialog media={pratinjau} onClose={() => setPratinjau(null)} />
            ) : null}

            {composerTerbuka ? (
                <StoryComposer
                    nama={pengguna?.name}
                    avatar={pengguna?.avatar_url ?? pengguna?.avatar}
                    onClose={() => setComposerTerbuka(false)}
                />
            ) : null}
        </section>
    )
}

function AvatarPengguna({ nama, avatar }: { nama?: string | null; avatar?: string | null }) {
    return (
        <span
            aria-hidden
            className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 text-sm font-bold text-primary ring-1 ring-border"
        >
            {avatar ? (
                <img src={avatar} alt="" className="h-full w-full object-cover" />
            ) : (
                inisial(nama)
            )}
        </span>
    )
}

function StoryCard({
    story,
    milikSaya,
    onDelete,
    onPreview,
}: {
    story: LoungeStory
    milikSaya: boolean
    onDelete: () => void
    onPreview: (media: PratinjauMedia) => void
}) {
    const [komentarTerbuka, setKomentarTerbuka] = useState(false)
    const toggleKomentar = () => setKomentarTerbuka((v) => !v)

    return (
        <article className="flex gap-3 px-4 py-5 transition-colors hover:bg-muted/30 sm:px-5">
            {/* Kolom avatar + garis utas vertikal menuju area aksi/komentar. */}
            <div className="flex w-10 shrink-0 flex-col items-center">
                <AvatarPengguna nama={story.user_name} avatar={story.user_avatar} />
                <span aria-hidden className="mt-2 w-px flex-1 bg-border" />
            </div>

            <div className="min-w-0 flex-1">
                <header className="flex items-center gap-2">
                    <p className="min-w-0 truncate text-[15px] font-semibold">
                        {story.user_name ?? 'Seseorang'}
                    </p>
                    {story.created_at ? (
                        <time
                            className="shrink-0 text-sm text-muted-foreground"
                            dateTime={story.created_at}
                            title={waktuLengkap(story.created_at)}
                        >
                            {waktuRelatif(story.created_at)}
                        </time>
                    ) : null}
                    {milikSaya ? (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button
                                    type="button"
                                    aria-label="Opsi cerita"
                                    className="-my-2 -mr-2 ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                                >
                                    <MoreHorizontal className="h-5 w-5" aria-hidden />
                                </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                    onSelect={onDelete}
                                    className="text-destructive focus:text-destructive"
                                >
                                    <Trash2 className="mr-2 h-4 w-4" aria-hidden />
                                    Hapus cerita
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    ) : null}
                </header>

                {story.caption ? (
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                        {story.caption}
                    </p>
                ) : null}

                {story.lampiran?.jenis === 'dokumen' ? (
                    <button
                        type="button"
                        onClick={() =>
                            onPreview({
                                url: story.lampiran!.url,
                                nama: story.lampiran!.nama,
                                mime: story.lampiran!.mime,
                                ukuran: story.lampiran!.ukuran,
                                jenis: 'dokumen',
                                pengunggah: story.user_name,
                                keterangan: story.caption,
                            })
                        }
                        className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-border bg-muted/40 px-4 py-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                            <FileText className="h-5 w-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">
                                {story.lampiran.nama}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                {labelEkstensi(story.lampiran.nama)} ·{' '}
                                {formatUkuran(story.lampiran.ukuran)} · Ketuk untuk pratinjau
                            </span>
                        </span>
                    </button>
                ) : story.foto_url ? (
                    <button
                        type="button"
                        aria-label="Pratinjau foto cerita"
                        onClick={() =>
                            onPreview({
                                url: story.foto_url!,
                                nama: story.lampiran?.nama ?? 'Foto cerita',
                                mime: story.lampiran?.mime,
                                ukuran: story.lampiran?.ukuran,
                                jenis: 'gambar',
                                pengunggah: story.user_name,
                                keterangan: story.caption,
                            })
                        }
                        className="mt-3 block w-full overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                        <img
                            src={story.foto_url}
                            alt="Foto cerita"
                            className="aspect-[4/3] w-full border border-border/60 bg-muted object-cover sm:aspect-[16/10]"
                            loading="lazy"
                        />
                    </button>
                ) : null}

                <div className="mt-1">
                    <InteractionBar
                        variant="utas"
                        commentsOpen={komentarTerbuka}
                        likeableType="lounge_story"
                        likeableId={story.id}
                        likesCount={story.likes_count}
                        commentsCount={story.comments_count}
                        likedByMe={story.liked_by_me}
                        onOpenComments={toggleKomentar}
                    />
                </div>

                {komentarTerbuka ? (
                    <div className="mt-1">
                        <CommentSection
                            variant="utas"
                            commentableType="lounge_story"
                            commentableId={story.id}
                            invalidateKeys={[loungeKeys.stories]}
                        />
                    </div>
                ) : null}
            </div>
        </article>
    )
}

interface PratinjauMedia {
    url: string
    nama: string
    mime?: string
    ukuran?: number
    jenis: 'gambar' | 'dokumen'
    pengunggah?: string | null
    keterangan?: string | null
}

/**
 * Pratinjau media layar penuh. Gambar tampil utuh; PDF tertanam lewat iframe
 * (penampil PDF bawaan browser); dokumen lain tidak dijanjikan pratinjau —
 * tampil kartu berkas dengan tombol Buka/Unduh. SVG/HTML tidak pernah
 * dirender inline (tidak ada di daftar putih unggahan).
 */
function PratinjauMediaDialog({
    media,
    onClose,
}: {
    media: PratinjauMedia
    onClose: () => void
}) {
    const pdf = media.mime === 'application/pdf' || media.nama.toLowerCase().endsWith('.pdf')

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [onClose])

    return (
        <div
            className="fixed inset-0 z-[60] flex flex-col bg-black/90"
            role="dialog"
            aria-modal="true"
            aria-label={`Pratinjau ${media.nama}`}
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose()
            }}
        >
            <div className="flex items-center gap-3 px-4 py-3 text-white">
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{media.nama}</p>
                    <p className="truncate text-xs text-white/70">
                        {media.pengunggah ? `${media.pengunggah} · ` : ''}
                        {labelEkstensi(media.nama)}
                        {media.ukuran ? ` · ${formatUkuran(media.ukuran)}` : ''}
                    </p>
                </div>
                <a
                    href={media.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Buka berkas asli"
                    title="Buka asli"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                    <ExternalLink className="h-5 w-5" aria-hidden />
                </a>
                <a
                    href={media.url}
                    download={media.nama}
                    aria-label="Unduh berkas"
                    title="Unduh"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                    <Download className="h-5 w-5" aria-hidden />
                </a>
                <button
                    type="button"
                    aria-label="Tutup pratinjau"
                    onClick={onClose}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                >
                    <X className="h-5 w-5" aria-hidden />
                </button>
            </div>

            <div
                className="flex min-h-0 flex-1 items-center justify-center px-4 pb-4"
                onClick={(e) => {
                    if (e.target === e.currentTarget) onClose()
                }}
            >
                {media.jenis === 'gambar' ? (
                    <img
                        src={media.url}
                        alt={media.keterangan ?? media.nama}
                        className="max-h-full max-w-full rounded-lg object-contain"
                    />
                ) : pdf ? (
                    <iframe
                        src={media.url}
                        title={`Pratinjau ${media.nama}`}
                        className="h-full w-full max-w-4xl rounded-lg bg-white"
                    />
                ) : (
                    <div className="w-full max-w-sm rounded-3xl bg-card p-6 text-center shadow-xl">
                        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary">
                            <FileText className="h-8 w-8" aria-hidden />
                        </span>
                        <p className="mt-4 break-words font-semibold">{media.nama}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {labelEkstensi(media.nama)}
                            {media.ukuran ? ` · ${formatUkuran(media.ukuran)}` : ''}
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Tipe berkas ini tidak bisa dipratinjau di browser. Buka atau unduh
                            untuk melihat isinya.
                        </p>
                        <div className="mt-5 flex justify-center gap-2">
                            <Button asChild variant="outline" className="min-h-11 rounded-full">
                                <a href={media.url} download={media.nama}>
                                    <Download className="mr-1.5 h-4 w-4" aria-hidden /> Unduh
                                </a>
                            </Button>
                            <Button asChild className="min-h-11 rounded-full">
                                <a href={media.url} target="_blank" rel="noopener noreferrer">
                                    <ExternalLink className="mr-1.5 h-4 w-4" aria-hidden /> Buka
                                </a>
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {media.keterangan ? (
                <p className="max-h-24 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-sm text-white/85">
                    {media.keterangan}
                </p>
            ) : null}
        </div>
    )
}

const CAPTION_MAKS = 500
/** Di bawah BODY_LIMIT API (12 MB) agar pesan error-nya jelas sebelum terkirim. */
const BERKAS_MAKS_MB = 11
/** Daftar putih ekstensi lampiran, sama dengan `lampiran_mime` di apiamis. */
const EKSTENSI_GAMBAR = ['jpg', 'jpeg', 'png', 'gif', 'webp']
const EKSTENSI_DOKUMEN = [
    'pdf',
    'doc',
    'docx',
    'xls',
    'xlsx',
    'ppt',
    'pptx',
    'odt',
    'ods',
    'odp',
    'rtf',
    'txt',
    'csv',
    'zip',
]

/**
 * Composer cerita berkonsep layar "utas baru": Batal kiri, judul tengah,
 * avatar + nama, area tulis tanpa kotak, garis utas, bar ikon lampiran,
 * tombol Posting kanan bawah. Teks saja, foto saja, atau keduanya.
 */
function StoryComposer({
    nama,
    avatar,
    onClose,
}: {
    nama?: string | null
    avatar?: string | null
    onClose: () => void
}) {
    const qc = useQueryClient()
    const [file, setFile] = useState<File | null>(null)
    const [caption, setCaption] = useState('')
    const [preview, setPreview] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [pending, setPending] = useState(false)
    const [pratinjauLokal, setPratinjauLokal] = useState<PratinjauMedia | null>(null)
    const areaTulis = useRef<HTMLTextAreaElement>(null)

    const kosong = !file && caption.trim().length === 0
    const kotor = Boolean(file) || caption.trim().length > 0

    useEffect(() => {
        areaTulis.current?.focus()
    }, [])

    useEffect(
        () => () => {
            if (preview) URL.revokeObjectURL(preview)
        },
        [preview],
    )

    const tutup = () => {
        if (pending) return
        if (kotor && !window.confirm('Buang cerita yang belum diposting?')) return
        onClose()
    }

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !pratinjauLokal) tutup()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kotor, pending, pratinjauLokal])

    const pilihFile = (next: File | null) => {
        if (next) {
            const ext = next.name.split('.').pop()?.toLowerCase() ?? ''
            if (!EKSTENSI_GAMBAR.includes(ext) && !EKSTENSI_DOKUMEN.includes(ext)) {
                setError(
                    'Tipe berkas tidak didukung. Gunakan gambar (JPG, PNG, GIF, WEBP) atau dokumen (PDF, Word, Excel, PowerPoint, TXT, CSV, ZIP).',
                )
                return
            }
            if (next.size > BERKAS_MAKS_MB * 1024 * 1024) {
                setError(`Berkas terlalu besar, maksimal ${BERKAS_MAKS_MB} MB.`)
                return
            }
        }
        setFile(next)
        setPreview(next && next.type.startsWith('image/') ? URL.createObjectURL(next) : null)
        setError(null)
    }

    const submit = async () => {
        if (kosong || pending) return
        const fd = new FormData()
        if (file) fd.append('file', file)
        if (caption.trim()) fd.append('caption', caption.trim())
        setPending(true)
        setError(null)
        try {
            await createStory(fd)
            await qc.invalidateQueries({ queryKey: loungeKeys.stories })
            onClose()
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Cerita gagal dikirim.')
        } finally {
            setPending(false)
        }
    }

    return (
        <>
        <div
            className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/50 sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="story-composer-title"
            onClick={(e) => {
                if (e.target === e.currentTarget) tutup()
            }}
        >
            <div className="flex max-h-dvh w-full max-w-xl flex-col bg-card shadow-xl sm:max-h-[92dvh] sm:rounded-3xl sm:border">
                {/* Kepala: Batal kiri, judul tengah. */}
                <div className="relative flex items-center justify-between border-b border-border/70 px-2 py-1.5">
                    <button
                        type="button"
                        onClick={tutup}
                        disabled={pending}
                        className="min-h-11 rounded-full px-3 text-[15px] text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50"
                    >
                        Batal
                    </button>
                    <h3
                        id="story-composer-title"
                        className="pointer-events-none absolute inset-x-0 text-center text-base font-bold"
                    >
                        Cerita baru
                    </h3>
                    <span aria-hidden className="w-16" />
                </div>

                {/* Isi: avatar + garis utas di kiri, tulisan mengalir di kanan. */}
                <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                    <div className="flex gap-3">
                        <div className="flex w-10 shrink-0 flex-col items-center">
                            <AvatarPengguna nama={nama} avatar={avatar} />
                            <span aria-hidden className="mt-2 w-px flex-1 bg-border" />
                            <span
                                aria-hidden
                                className="mt-2 grid h-6 w-6 place-items-center rounded-full bg-muted text-[10px] font-bold text-muted-foreground"
                            >
                                {inisial(nama)}
                            </span>
                        </div>

                        <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-semibold">
                                {nama ?? 'Pengguna Arumanis'}
                            </p>
                            <textarea
                                ref={areaTulis}
                                value={caption}
                                maxLength={CAPTION_MAKS}
                                onChange={(e) => setCaption(e.target.value)}
                                rows={4}
                                placeholder="Ada cerita apa?"
                                aria-label="Tulis cerita"
                                className="mt-0.5 w-full resize-none bg-transparent text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground"
                            />

                            {preview && file ? (
                                <div className="relative mt-1">
                                    <button
                                        type="button"
                                        aria-label="Pratinjau foto layar penuh"
                                        onClick={() =>
                                            setPratinjauLokal({
                                                url: preview,
                                                nama: file.name,
                                                mime: file.type,
                                                ukuran: file.size,
                                                jenis: 'gambar',
                                                pengunggah: nama,
                                                keterangan: caption.trim() || null,
                                            })
                                        }
                                        className="block w-full overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                                    >
                                        <img
                                            src={preview}
                                            alt="Pratinjau foto cerita"
                                            className="max-h-[46dvh] w-full border border-border/60 bg-muted object-cover"
                                        />
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Hapus foto"
                                        onClick={() => pilihFile(null)}
                                        disabled={pending}
                                        className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-50"
                                    >
                                        <X className="h-4 w-4" aria-hidden />
                                    </button>
                                </div>
                            ) : file ? (
                                <div className="mt-1 flex items-center gap-3 rounded-2xl border border-border bg-muted/40 px-4 py-3">
                                    <button
                                        type="button"
                                        aria-label="Pratinjau lampiran"
                                        onClick={() =>
                                            setPratinjauLokal({
                                                url: URL.createObjectURL(file),
                                                nama: file.name,
                                                mime: file.type,
                                                ukuran: file.size,
                                                jenis: 'dokumen',
                                                pengunggah: nama,
                                                keterangan: caption.trim() || null,
                                            })
                                        }
                                        className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                                    >
                                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                                            <FileText className="h-5 w-5" aria-hidden />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-semibold">
                                                {file.name}
                                            </span>
                                            <span className="block text-xs text-muted-foreground">
                                                {labelEkstensi(file.name)} ·{' '}
                                                {formatUkuran(file.size)} · Ketuk untuk pratinjau
                                            </span>
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        aria-label="Hapus lampiran"
                                        onClick={() => pilihFile(null)}
                                        disabled={pending}
                                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50"
                                    >
                                        <X className="h-4 w-4" aria-hidden />
                                    </button>
                                </div>
                            ) : null}

                            {/* Bar ikon lampiran: hanya kemampuan nyata (galeri/kamera). */}
                            <div className="-ml-2 mt-1 flex items-center">
                                <label
                                    aria-label="Tambah foto dari galeri"
                                    title="Tambah foto"
                                    className="grid h-11 w-11 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-within:ring-2 focus-within:ring-ring/50"
                                >
                                    <ImagePlus className="h-5 w-5" aria-hidden />
                                    <input
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.gif,.webp"
                                        className="sr-only"
                                        disabled={pending}
                                        onChange={(e) => {
                                            pilihFile(e.target.files?.[0] ?? null)
                                            e.target.value = ''
                                        }}
                                    />
                                </label>
                                <label
                                    aria-label="Ambil foto dengan kamera"
                                    title="Ambil foto"
                                    className="grid h-11 w-11 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-within:ring-2 focus-within:ring-ring/50"
                                >
                                    <Camera className="h-5 w-5" aria-hidden />
                                    <input
                                        type="file"
                                        accept="image/*"
                                        capture="environment"
                                        className="sr-only"
                                        disabled={pending}
                                        onChange={(e) => {
                                            pilihFile(e.target.files?.[0] ?? null)
                                            e.target.value = ''
                                        }}
                                    />
                                </label>
                                <label
                                    aria-label="Lampirkan dokumen"
                                    title="Lampirkan dokumen"
                                    className="grid h-11 w-11 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-within:ring-2 focus-within:ring-ring/50"
                                >
                                    <Paperclip className="h-5 w-5" aria-hidden />
                                    <input
                                        type="file"
                                        accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf,.txt,.csv,.zip"
                                        className="sr-only"
                                        disabled={pending}
                                        onChange={(e) => {
                                            pilihFile(e.target.files?.[0] ?? null)
                                            e.target.value = ''
                                        }}
                                    />
                                </label>
                            </div>

                            {error ? (
                                <p role="alert" className="mt-2 text-sm text-destructive">
                                    {error}
                                </p>
                            ) : null}
                        </div>
                    </div>
                </div>

                {/* Kaki: jangkauan cerita kiri, hitungan + Posting kanan. */}
                <div className="flex items-center gap-3 border-t border-border/70 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:pb-3">
                    <p className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
                        <Users className="h-4 w-4 shrink-0" aria-hidden />
                        <span className="truncate">Terlihat semua pengguna Lounge</span>
                    </p>
                    <span className="ml-auto shrink-0 text-xs tabular-nums text-muted-foreground">
                        {caption.length}/{CAPTION_MAKS}
                    </span>
                    <Button
                        type="button"
                        onClick={() => void submit()}
                        disabled={kosong || pending}
                        className="min-h-11 shrink-0 rounded-full px-6 font-semibold"
                    >
                        {pending ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                                Mengirim…
                            </>
                        ) : (
                            'Posting'
                        )}
                    </Button>
                </div>
            </div>
        </div>
        {pratinjauLokal ? (
            <PratinjauMediaDialog
                media={pratinjauLokal}
                onClose={() => {
                    if (pratinjauLokal.jenis === 'dokumen') URL.revokeObjectURL(pratinjauLokal.url)
                    setPratinjauLokal(null)
                }}
            />
        ) : null}
        </>
    )
}
