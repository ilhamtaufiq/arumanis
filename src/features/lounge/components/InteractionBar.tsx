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
}

/** Tombol like + komentar untuk satu konten Lounge (story atau pengumuman). */
export function InteractionBar({
    likeableType,
    likeableId,
    likesCount,
    commentsCount,
    likedByMe,
    onOpenComments,
}: InteractionBarProps) {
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
        <div className="flex items-center gap-1">
            <button
                type="button"
                aria-pressed={suka}
                aria-label={suka ? 'Batalkan suka' : 'Sukai'}
                disabled={like.isPending}
                onClick={() => like.mutate()}
                className={cn(
                    'flex min-h-11 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors',
                    suka
                        ? 'text-red-600 hover:bg-red-500/10'
                        : 'text-muted-foreground hover:bg-muted',
                )}
            >
                <Heart className={cn('h-5 w-5', suka && 'fill-current')} aria-hidden />
                <span>Suka</span>
                <span className="tabular-nums">{jumlah}</span>
            </button>
            <button
                type="button"
                aria-label="Buka komentar"
                onClick={onOpenComments}
                className="flex min-h-11 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted"
            >
                <MessageCircle className="h-5 w-5" aria-hidden />
                <span>Komentar</span>
                <span className="tabular-nums">{commentsCount}</span>
            </button>
        </div>
    )
}
