import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Heart, MessageCircle } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { toggleLike, type LikeableType } from '../api/lounge'
import { isLoungeQuery } from '../lib/query-keys'

export type { LikeableType }

interface InteractionBarProps {
    likeableType: LikeableType
    likeableId: number
    likesCount: number
    commentsCount: number
    likedByMe: boolean
    onOpenComments: () => void
    /** 'utas': bar aksi ikonik ringkas ala feed utas (tanpa label teks). */
    variant?: 'default' | 'utas'
    /** Status komentar terbuka, untuk aria-expanded pada varian utas. */
    commentsOpen?: boolean
}

/** Tombol like + komentar untuk satu konten Lounge (story atau pengumuman). */
export function InteractionBar({
    likeableType,
    likeableId,
    likesCount,
    commentsCount,
    likedByMe,
    onOpenComments,
    variant = 'default',
    commentsOpen = false,
}: InteractionBarProps) {
    const utas = variant === 'utas'
    const qc = useQueryClient()

    // Cermin lokal supaya tombol langsung berubah, lalu diselaraskan data server.
    const [suka, setSuka] = useState(likedByMe)
    const [jumlah, setJumlah] = useState(likesCount)
    useEffect(() => setSuka(likedByMe), [likedByMe])
    useEffect(() => setJumlah(likesCount), [likesCount])

    const like = useMutation({
        mutationFn: () => toggleLike(likeableType, likeableId),
        // Optimistic: balik status dan hitungan sebelum server menjawab.
        onMutate: () => {
            const sebelum = { suka, jumlah }
            setSuka((v) => !v)
            setJumlah((n) => Math.max(0, suka ? n - 1 : n + 1))
            return sebelum
        },
        onSuccess: (res) => {
            // Angka resmi dari server menang atas dugaan lokal.
            setSuka(res.liked)
            setJumlah(res.likes_count)
            // Feed, hitungan, dan daftar pengumuman ikut segar; real-time juga menyegarkan.
            void qc.invalidateQueries({ predicate: (q) => isLoungeQuery(q.queryKey) })
        },
        onError: (e: Error, _vars, sebelum) => {
            if (sebelum) {
                setSuka(sebelum.suka)
                setJumlah(sebelum.jumlah)
            }
            toast.error(e.message || 'Gagal menyukai konten.')
        },
    })

    return (
        <div className={cn('flex items-center', utas ? '-ml-2.5 gap-0.5' : 'gap-1')}>
            <button
                type="button"
                aria-pressed={suka}
                aria-label={suka ? 'Batalkan suka' : 'Sukai'}
                disabled={like.isPending}
                onClick={() => like.mutate()}
                className={cn(
                    'flex min-h-11 items-center gap-1.5 rounded-full text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                    utas ? 'min-w-11 justify-center px-2.5' : 'px-3.5 py-2',
                    suka
                        ? 'text-red-600 hover:bg-red-500/10'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
            >
                <Heart
                    className={cn('h-5 w-5 transition-transform', suka && 'fill-current scale-110')}
                    aria-hidden
                />
                {utas ? null : <span>Suka</span>}
                <span className="tabular-nums">{jumlah}</span>
            </button>
            <button
                type="button"
                aria-label={commentsOpen ? 'Tutup komentar' : 'Buka komentar'}
                aria-expanded={utas ? commentsOpen : undefined}
                onClick={onOpenComments}
                className={cn(
                    'flex min-h-11 items-center gap-1.5 rounded-full text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
                    utas ? 'min-w-11 justify-center px-2.5' : 'px-3.5 py-2',
                )}
            >
                <MessageCircle className="h-5 w-5" aria-hidden />
                {utas ? null : <span>Komentar</span>}
                <span className="tabular-nums">{commentsCount}</span>
            </button>
        </div>
    )
}
