import { useEffect, useMemo, useRef, useState } from 'react'
import {
    useInfiniteQuery,
    useQueryClient,
    type InfiniteData,
} from '@tanstack/react-query'
import {
    Camera,
    Download,
    ExternalLink,
    FileText,
    ImagePlus,
    Loader2,
    Paperclip,
    X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
    CommentThread,
    type Comment as ThreadComment,
    type CommentFilter,
    type CommentReactionType,
    type CommentSort,
    type MentionCandidate,
} from '@/components/ui/comment-thread'
import { useAuthStore } from '@/stores/auth-stores'
import {
    createComment,
    createStory,
    deleteComment,
    deleteStory,
    getMentionUsers,
    getStories,
    restoreComment,
    restoreStory,
    setResolvedComment,
    toggleLike,
    toggleReaction,
    updateComment,
    updateStory,
    type LoungeComment,
    type LoungeListResponse,
    type LoungeStory,
    type ReactionType,
} from '../api/lounge'
import { loungeKeys } from '../lib/query-keys'
import {
    commentNodeId,
    commentStoryIndex,
    parseNodeId,
    storiesToThread,
    storyNodeId,
    storyQueryParams,
    type NodeRef,
} from '../lib/thread-map'

const PER_PAGE = 10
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
/** Batas halaman tambahan yang dicari untuk deep-link notifikasi. */
const MAKS_HALAMAN_DEEP_LINK = 10

type FeedData = InfiniteData<LoungeListResponse>

function formatUkuran(bytes: number) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
    return `${(bytes / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`
}

function labelEkstensi(nama: string) {
    const ext = nama.split('.').pop()
    return ext && ext !== nama ? ext.toUpperCase() : 'Berkas'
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

interface StoryFeedProps {
    /** Deep-link notifikasi mention: cerita yang dituju. */
    targetStoryId?: number | null
    /** Deep-link notifikasi mention: komentar yang dituju, bila ada. */
    targetCommentId?: number | null
}

/**
 * Utas cerita Lounge berbasis CommentThread.
 *
 * Cerita adalah node utama, komentar menjadi balasan bersarang. Urutan dan
 * filter dikerjakan server; like/reaksi/resolved optimistis di cache lalu
 * diselaraskan respons server dan invalidasi (real-time long-poll juga
 * menyegarkan query yang sama).
 */
export function StoryFeed({
    targetStoryId = null,
    targetCommentId = null,
}: StoryFeedProps = {}) {
    const qc = useQueryClient()
    const pengguna = useAuthStore((s) => s.auth.user)
    const isAdmin = (pengguna?.roles ?? []).includes('admin')

    // Deep-link membuka tampilan bawaan supaya cerita tujuan mudah ditemukan.
    const [sort, setSort] = useState<CommentSort>('newest')
    const [filter, setFilter] = useState<CommentFilter>('all')
    const [pratinjau, setPratinjau] = useState<PratinjauMedia | null>(null)
    const [highlightId, setHighlightId] = useState<string | null>(null)
    const [pesanDeepLink, setPesanDeepLink] = useState<string | null>(null)

    // Lampiran composer cerita (satu foto atau satu dokumen).
    const [file, setFile] = useState<File | null>(null)
    const [preview, setPreview] = useState<string | null>(null)
    const [errorFile, setErrorFile] = useState<string | null>(null)
    const [pratinjauLokal, setPratinjauLokal] = useState<PratinjauMedia | null>(
        null,
    )

    const feed = useInfiniteQuery({
        queryKey: loungeKeys.stories(sort, filter),
        queryFn: ({ pageParam }) =>
            getStories(storyQueryParams(sort, filter, pageParam, PER_PAGE)),
        initialPageParam: 1,
        getNextPageParam: (last) =>
            last.meta.current_page < last.meta.last_page
                ? last.meta.current_page + 1
                : undefined,
        staleTime: 20_000,
    })

    const stories: LoungeStory[] = useMemo(
        () => feed.data?.pages.flatMap((p) => p.data) ?? [],
        [feed.data],
    )
    const thread = useMemo(
        () =>
            storiesToThread(stories, {
                currentUserId: pengguna?.id,
                isAdmin,
            }),
        [stories, pengguna?.id, isAdmin],
    )
    const storyPerId = useMemo(
        () => new Map(stories.map((s) => [s.id, s])),
        [stories],
    )
    const indeksKomentar = useMemo(
        () => commentStoryIndex(stories),
        [stories],
    )

    useEffect(
        () => () => {
            if (preview) URL.revokeObjectURL(preview)
        },
        [preview],
    )

    // Infinite scroll: sentinel di bawah utas memuat halaman berikutnya.
    const sentinelRef = useRef<HTMLDivElement | null>(null)
    const { hasNextPage, isFetchingNextPage, fetchNextPage } = feed
    useEffect(() => {
        const sentinel = sentinelRef.current
        if (!sentinel || !hasNextPage) return
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting) && !isFetchingNextPage) {
                    void fetchNextPage()
                }
            },
            { rootMargin: '400px' },
        )
        observer.observe(sentinel)
        return () => observer.disconnect()
    }, [hasNextPage, isFetchingNextPage, fetchNextPage])

    // Deep-link notifikasi: cari cerita tujuan, gulir, dan sorot sesaat.
    const deepLinkSelesai = useRef(false)
    const halamanDicari = useRef(0)
    useEffect(() => {
        if (!targetStoryId || deepLinkSelesai.current || feed.isLoading) return
        const story = storyPerId.get(targetStoryId)
        if (story) {
            deepLinkSelesai.current = true
            const komentarAda =
                targetCommentId != null &&
                (story.comments ?? []).some((c) => c.id === targetCommentId)
            const nodeId = komentarAda
                ? commentNodeId(targetCommentId)
                : storyNodeId(targetStoryId)
            setHighlightId(nodeId)
            const gulir = setTimeout(() => {
                document
                    .querySelector(`[data-comment-id="${nodeId}"]`)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }, 150)
            const hapusSorot = setTimeout(() => setHighlightId(null), 4000)
            return () => {
                clearTimeout(gulir)
                clearTimeout(hapusSorot)
            }
        }
        if (feed.hasNextPage && halamanDicari.current < MAKS_HALAMAN_DEEP_LINK) {
            if (!feed.isFetchingNextPage) {
                halamanDicari.current += 1
                void feed.fetchNextPage()
            }
            return
        }
        if (!feed.isFetchingNextPage) {
            deepLinkSelesai.current = true
            setPesanDeepLink(
                'Cerita dari notifikasi tidak ditemukan. Mungkin sudah dihapus atau tidak lagi tersedia.',
            )
        }
    }, [
        targetStoryId,
        targetCommentId,
        storyPerId,
        feed.isLoading,
        feed.hasNextPage,
        feed.isFetchingNextPage,
        feed,
    ])

    const segarkan = () =>
        qc.invalidateQueries({ queryKey: loungeKeys.storiesPrefix })

    /** Terapkan perubahan ke satu node di semua varian cache cerita. */
    const ubahNodeDiCache = (
        ref: NodeRef,
        ubah: <T extends LoungeStory | LoungeComment>(node: T) => T,
    ) => {
        qc.setQueriesData<FeedData>(
            { queryKey: loungeKeys.storiesPrefix },
            (data) => {
                if (!data) return data
                return {
                    ...data,
                    pages: data.pages.map((page) => ({
                        ...page,
                        data: page.data.map((story) => {
                            if (ref.kind === 'story') {
                                return story.id === ref.id ? ubah(story) : story
                            }
                            if (
                                !(story.comments ?? []).some(
                                    (c) => c.id === ref.id,
                                )
                            ) {
                                return story
                            }
                            return {
                                ...story,
                                comments: (story.comments ?? []).map((c) =>
                                    c.id === ref.id ? ubah(c) : c,
                                ),
                            }
                        }),
                    })),
                }
            },
        )
    }

    const potretCache = () =>
        qc.getQueriesData<FeedData>({ queryKey: loungeKeys.storiesPrefix })

    const pulihkanCache = (
        potret: ReturnType<typeof potretCache>,
    ) => {
        for (const [key, data] of potret) {
            qc.setQueryData(key, data)
        }
    }

    // ─── Aksi utas ──────────────────────────────────────────────────────────

    const cariMention = async (q: string): Promise<MentionCandidate[]> => {
        const hasil = await getMentionUsers(q)
        return hasil
            .filter((u) => u.id !== pengguna?.id)
            .map((u) => ({
                id: u.id,
                name: u.name,
                avatarUrl: u.avatar,
                role: u.role,
            }))
    }

    const pilihFile = (next: File | null) => {
        if (next) {
            const ext = next.name.split('.').pop()?.toLowerCase() ?? ''
            if (
                !EKSTENSI_GAMBAR.includes(ext) &&
                !EKSTENSI_DOKUMEN.includes(ext)
            ) {
                setErrorFile(
                    'Tipe berkas tidak didukung. Gunakan gambar (JPG, PNG, GIF, WEBP) atau dokumen (PDF, Word, Excel, PowerPoint, TXT, CSV, ZIP).',
                )
                return
            }
            if (next.size > BERKAS_MAKS_MB * 1024 * 1024) {
                setErrorFile(
                    `Berkas terlalu besar, maksimal ${BERKAS_MAKS_MB} MB.`,
                )
                return
            }
        }
        setFile(next)
        setPreview(
            next && next.type.startsWith('image/')
                ? URL.createObjectURL(next)
                : null,
        )
        setErrorFile(null)
    }

    const posting = async (
        body: string,
        parentNodeId: string | null,
        mentionUserIds: (number | string)[],
    ) => {
        const mentionIds = mentionUserIds
            .map((id) => Number(id))
            .filter((id) => Number.isFinite(id) && id !== pengguna?.id)
            .slice(0, 10)
        try {
            if (parentNodeId === null) {
                const fd = new FormData()
                if (file) fd.append('file', file)
                if (body) fd.append('caption', body)
                for (const id of mentionIds) {
                    fd.append('mention_user_ids[]', String(id))
                }
                await createStory(fd)
                pilihFile(null)
                // Cerita baru tampil di atas pada urutan terbaru/semua.
                setSort('newest')
                setFilter('all')
            } else {
                const ref = parseNodeId(parentNodeId)
                if (!ref) throw new Error('Node balasan tidak dikenal.')
                const storyId =
                    ref.kind === 'story'
                        ? ref.id
                        : indeksKomentar.get(ref.id)
                if (!storyId) {
                    throw new Error(
                        'Cerita induk tidak ditemukan. Muat ulang halaman lalu coba lagi.',
                    )
                }
                await createComment('lounge_story', storyId, body, {
                    parentId: ref.kind === 'comment' ? ref.id : null,
                    mentionUserIds: mentionIds,
                })
            }
            await segarkan()
        } catch (e) {
            toast.error(
                e instanceof Error ? e.message : 'Tulisan gagal dikirim.',
            )
            throw e
        }
    }

    const ubahTulisan = async (
        node: ThreadComment,
        body: string,
        mentionUserIds: (number | string)[],
    ) => {
        const ref = parseNodeId(node.id)
        if (!ref) return
        const mentionIds = mentionUserIds
            .map((id) => Number(id))
            .filter((id) => Number.isFinite(id) && id !== pengguna?.id)
            .slice(0, 10)
        try {
            if (ref.kind === 'story') {
                await updateStory(ref.id, {
                    caption: body,
                    mention_user_ids: mentionIds,
                })
            } else {
                await updateComment(ref.id, {
                    body,
                    mention_user_ids: mentionIds,
                })
            }
            await segarkan()
        } catch (e) {
            toast.error(
                e instanceof Error ? e.message : 'Perubahan gagal disimpan.',
            )
            throw e
        }
    }

    const suka = (node: ThreadComment) => {
        const ref = parseNodeId(node.id)
        if (!ref) return
        const potret = potretCache()
        ubahNodeDiCache(ref, (n) => ({
            ...n,
            liked_by_me: !n.liked_by_me,
            likes_count: Math.max(
                0,
                (n.likes_count ?? 0) + (n.liked_by_me ? -1 : 1),
            ),
        }))
        toggleLike(
            ref.kind === 'story' ? 'lounge_story' : 'lounge_comment',
            ref.id,
        )
            .then((res) => {
                ubahNodeDiCache(ref, (n) => ({
                    ...n,
                    liked_by_me: res.liked,
                    likes_count: res.likes_count,
                }))
            })
            .catch((e: Error) => {
                pulihkanCache(potret)
                toast.error(e.message || 'Gagal menyukai tulisan.')
            })
            .finally(() => void segarkan())
    }

    const reaksi = (node: ThreadComment, reaction: CommentReactionType) => {
        const ref = parseNodeId(node.id)
        if (!ref) return
        const tipe = reaction as ReactionType
        const potret = potretCache()
        ubahNodeDiCache(ref, (n) => {
            const saya = n.my_reactions ?? []
            const aktif = saya.includes(tipe)
            return {
                ...n,
                my_reactions: aktif
                    ? saya.filter((r) => r !== tipe)
                    : [...saya, tipe],
                reactions: {
                    ...n.reactions,
                    [tipe]: Math.max(
                        0,
                        (n.reactions?.[tipe] ?? 0) + (aktif ? -1 : 1),
                    ),
                },
            }
        })
        toggleReaction(
            ref.kind === 'story' ? 'lounge_story' : 'lounge_comment',
            ref.id,
            tipe,
        )
            .then((res) => {
                ubahNodeDiCache(ref, (n) => {
                    const saya = n.my_reactions ?? []
                    return {
                        ...n,
                        reactions: res.counts,
                        my_reactions: res.active
                            ? [...new Set([...saya, tipe])]
                            : saya.filter((r) => r !== tipe),
                    }
                })
            })
            .catch((e: Error) => {
                pulihkanCache(potret)
                toast.error(e.message || 'Gagal memberi reaksi.')
            })
            .finally(() => void segarkan())
    }

    const selesaikan = (node: ThreadComment) => {
        const ref = parseNodeId(node.id)
        if (!ref || ref.kind !== 'comment') return
        const storyId = indeksKomentar.get(ref.id)
        if (!storyId) return
        const potret = potretCache()
        const target = node.resolved ? null : ref.id
        qc.setQueriesData<FeedData>(
            { queryKey: loungeKeys.storiesPrefix },
            (data) =>
                data
                    ? {
                          ...data,
                          pages: data.pages.map((page) => ({
                              ...page,
                              data: page.data.map((story) =>
                                  story.id === storyId
                                      ? {
                                            ...story,
                                            resolved_comment_id: target,
                                        }
                                      : story,
                              ),
                          })),
                      }
                    : data,
        )
        setResolvedComment(storyId, target)
            .catch((e: Error) => {
                pulihkanCache(potret)
                toast.error(
                    e.message || 'Gagal mengubah tanda terselesaikan.',
                )
            })
            .finally(() => void segarkan())
    }

    const hapus = (node: ThreadComment) => {
        const ref = parseNodeId(node.id)
        if (!ref) return
        const label = ref.kind === 'story' ? 'Cerita' : 'Komentar'
        const janji =
            ref.kind === 'story' ? deleteStory(ref.id) : deleteComment(ref.id)
        janji
            .then(async () => {
                await segarkan()
                toast(`${label} dihapus.`, {
                    duration: 10_000,
                    action: {
                        label: 'Urungkan',
                        onClick: () => {
                            const pulihkan =
                                ref.kind === 'story'
                                    ? restoreStory(ref.id)
                                    : restoreComment(ref.id)
                            pulihkan
                                .then(() => segarkan())
                                .catch((e: Error) =>
                                    toast.error(
                                        e.message ||
                                            `${label} gagal dipulihkan.`,
                                    ),
                                )
                        },
                    },
                })
            })
            .catch((e: Error) =>
                toast.error(e.message || `${label} gagal dihapus.`),
            )
    }

    // ─── Lampiran pada node cerita ──────────────────────────────────────────

    const renderLampiran = (node: ThreadComment) => {
        const ref = parseNodeId(node.id)
        if (!ref || ref.kind !== 'story') return null
        const story = storyPerId.get(ref.id)
        if (!story) return null
        if (story.lampiran?.jenis === 'dokumen') {
            const lampiran = story.lampiran
            return (
                <button
                    type="button"
                    onClick={() =>
                        setPratinjau({
                            url: lampiran.url,
                            nama: lampiran.nama,
                            mime: lampiran.mime,
                            ukuran: lampiran.ukuran,
                            jenis: 'dokumen',
                            pengunggah: story.user_name,
                            keterangan: story.caption,
                        })
                    }
                    className="mt-2 flex w-full items-center gap-3 rounded-2xl border border-border bg-muted/40 px-4 py-3 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                        <FileText className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                            {lampiran.nama}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                            {labelEkstensi(lampiran.nama)} ·{' '}
                            {formatUkuran(lampiran.ukuran)} · Ketuk untuk
                            pratinjau
                        </span>
                    </span>
                </button>
            )
        }
        if (story.foto_url) {
            const fotoUrl = story.foto_url
            return (
                <button
                    type="button"
                    aria-label="Pratinjau foto cerita"
                    onClick={() =>
                        setPratinjau({
                            url: fotoUrl,
                            nama: story.lampiran?.nama ?? 'Foto cerita',
                            mime: story.lampiran?.mime,
                            ukuran: story.lampiran?.ukuran,
                            jenis: 'gambar',
                            pengunggah: story.user_name,
                            keterangan: story.caption,
                        })
                    }
                    className="mt-2 block w-full overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                    <img
                        src={fotoUrl}
                        alt="Foto cerita"
                        className="aspect-[4/3] w-full border border-border/60 bg-muted object-cover sm:aspect-[16/10]"
                        loading="lazy"
                    />
                </button>
            )
        }
        return null
    }

    const composerExtra = (
        <div className="flex flex-col gap-2">
            {preview && file ? (
                <div className="relative">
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
                                pengunggah: pengguna?.name,
                            })
                        }
                        className="block w-full overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                        <img
                            src={preview}
                            alt="Pratinjau foto cerita"
                            className="max-h-[40dvh] w-full border border-border/60 bg-muted object-cover"
                        />
                    </button>
                    <button
                        type="button"
                        aria-label="Hapus foto"
                        onClick={() => pilihFile(null)}
                        className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                    >
                        <X className="h-4 w-4" aria-hidden />
                    </button>
                </div>
            ) : file ? (
                <div className="flex items-center gap-3 rounded-2xl border border-border bg-muted/40 px-4 py-3">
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
                                pengunggah: pengguna?.name,
                            })
                        }
                        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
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
                                {formatUkuran(file.size)} · Ketuk untuk
                                pratinjau
                            </span>
                        </span>
                    </button>
                    <button
                        type="button"
                        aria-label="Hapus lampiran"
                        onClick={() => pilihFile(null)}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                        <X className="h-4 w-4" aria-hidden />
                    </button>
                </div>
            ) : null}

            <div className="-ml-2 flex items-center">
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
                        onChange={(e) => {
                            pilihFile(e.target.files?.[0] ?? null)
                            e.target.value = ''
                        }}
                    />
                </label>
                <span className="ml-1 hidden text-xs text-muted-foreground sm:inline">
                    Satu foto atau dokumen, maks {BERKAS_MAKS_MB} MB
                </span>
            </div>

            {errorFile ? (
                <p role="alert" className="text-sm text-destructive">
                    {errorFile}
                </p>
            ) : null}
        </div>
    )

    return (
        <section id="lounge-utas" className="space-y-4" aria-label="Cerita Lounge">
            {pesanDeepLink ? (
                <div
                    role="status"
                    className="flex items-start gap-3 rounded-2xl border border-border bg-muted/40 px-4 py-3 text-sm"
                >
                    <p className="min-w-0 flex-1">{pesanDeepLink}</p>
                    <button
                        type="button"
                        aria-label="Tutup pesan"
                        onClick={() => setPesanDeepLink(null)}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground sm:h-8 sm:w-8"
                    >
                        <X className="h-4 w-4" aria-hidden />
                    </button>
                </div>
            ) : null}

            {feed.isLoading ? (
                <div
                    aria-label="Memuat cerita"
                    className="space-y-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-6"
                >
                    {[0, 1].map((i) => (
                        <div key={i} className="flex animate-pulse gap-3">
                            <div className="h-8 w-8 shrink-0 rounded-full bg-muted" />
                            <div className="min-w-0 flex-1 space-y-2.5">
                                <div className="h-3.5 w-32 rounded bg-muted" />
                                <div className="h-3.5 w-3/4 rounded bg-muted" />
                                <div className="aspect-[16/10] rounded-2xl bg-muted" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : feed.isError ? (
                <div className="rounded-2xl border border-destructive/30 bg-card p-5 text-sm text-destructive shadow-sm">
                    Cerita gagal dimuat.{' '}
                    <button
                        type="button"
                        className="min-h-11 underline"
                        onClick={() => void feed.refetch()}
                    >
                        Coba lagi
                    </button>
                </div>
            ) : (
                <CommentThread
                    comments={thread}
                    title="Cerita & obrolan"
                    description="Kabar dan momen dari semua pengguna Lounge."
                    currentUser={pengguna?.name ?? 'Anda'}
                    currentUserId={pengguna?.id}
                    currentUserAvatar={
                        pengguna?.avatar_url ?? pengguna?.avatar
                    }
                    sort={sort}
                    onSortChange={setSort}
                    filter={filter}
                    onFilterChange={setFilter}
                    topLabel="cerita"
                    replyLabel="komentar"
                    highlightId={highlightId}
                    maxLength={CAPTION_MAKS}
                    composerPlaceholder="Bagikan cerita… sebut rekan dengan @"
                    composerSubmitLabel="Posting"
                    composerAllowEmpty={Boolean(file)}
                    composerExtra={composerExtra}
                    onMentionSearch={cariMention}
                    onPost={posting}
                    onLike={suka}
                    onReact={reaksi}
                    onToggleResolve={selesaikan}
                    onEdit={ubahTulisan}
                    onDelete={hapus}
                    renderExtra={renderLampiran}
                />
            )}

            {feed.hasNextPage ? (
                <div className="flex flex-col items-center gap-2">
                    <div ref={sentinelRef} aria-hidden className="h-1 w-full" />
                    <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 rounded-full"
                        disabled={feed.isFetchingNextPage}
                        onClick={() => void feed.fetchNextPage()}
                    >
                        {feed.isFetchingNextPage ? (
                            <Loader2
                                className="mr-2 h-4 w-4 animate-spin"
                                aria-hidden
                            />
                        ) : null}
                        Muat cerita lainnya
                    </Button>
                </div>
            ) : null}

            {pratinjau ? (
                <PratinjauMediaDialog
                    media={pratinjau}
                    onClose={() => setPratinjau(null)}
                />
            ) : null}
            {pratinjauLokal ? (
                <PratinjauMediaDialog
                    media={pratinjauLokal}
                    onClose={() => {
                        if (pratinjauLokal.jenis === 'dokumen') {
                            URL.revokeObjectURL(pratinjauLokal.url)
                        }
                        setPratinjauLokal(null)
                    }}
                />
            ) : null}
        </section>
    )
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
    const pdf =
        media.mime === 'application/pdf' ||
        media.nama.toLowerCase().endsWith('.pdf')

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
                        <p className="mt-4 break-words font-semibold">
                            {media.nama}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {labelEkstensi(media.nama)}
                            {media.ukuran
                                ? ` · ${formatUkuran(media.ukuran)}`
                                : ''}
                        </p>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Tipe berkas ini tidak bisa dipratinjau di browser.
                            Buka atau unduh untuk melihat isinya.
                        </p>
                        <div className="mt-5 flex justify-center gap-2">
                            <Button
                                asChild
                                variant="outline"
                                className="min-h-11 rounded-full"
                            >
                                <a href={media.url} download={media.nama}>
                                    <Download
                                        className="mr-1.5 h-4 w-4"
                                        aria-hidden
                                    />{' '}
                                    Unduh
                                </a>
                            </Button>
                            <Button asChild className="min-h-11 rounded-full">
                                <a
                                    href={media.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <ExternalLink
                                        className="mr-1.5 h-4 w-4"
                                        aria-hidden
                                    />{' '}
                                    Buka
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
