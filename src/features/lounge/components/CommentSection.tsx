import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-stores'
import { cn } from '@/lib/utils'
import { createComment, deleteComment, getComments, type LikeableType } from '../api/lounge'
import { loungeKeys } from '../lib/query-keys'

interface CommentSectionProps {
    commentableType: LikeableType
    commentableId: number
    /** Query induk (feed/hitungan) yang ikut disegarkan saat komentar berubah. */
    invalidateKeys?: string[][]
}

/** Daftar komentar + input untuk satu konten Lounge. */
export function CommentSection({
    commentableType,
    commentableId,
    invalidateKeys = [],
}: CommentSectionProps) {
    const qc = useQueryClient()
    const userId = useAuthStore((s) => s.auth.user?.id)
    const [teks, setTeks] = useState('')
    const key = loungeKeys.comments(commentableType, commentableId)

    const daftar = useQuery({
        queryKey: key,
        queryFn: () => getComments(commentableType, commentableId, { per_page: 50 }),
        staleTime: 15_000,
    })

    const segarkan = () => {
        void qc.invalidateQueries({ queryKey: key })
        invalidateKeys.forEach((k) => void qc.invalidateQueries({ queryKey: k }))
    }

    const kirim = useMutation({
        mutationFn: (isi: string) => createComment(commentableType, commentableId, isi),
        onSuccess: () => {
            setTeks('')
            segarkan()
        },
        onError: (e: Error) => toast.error(e.message || 'Komentar gagal dikirim.'),
    })

    const hapus = useMutation({
        mutationFn: (id: number) => deleteComment(id),
        onSuccess: segarkan,
        onError: (e: Error) => toast.error(e.message || 'Komentar gagal dihapus.'),
    })

    const items = daftar.data?.data ?? []

    return (
        <div className="flex flex-col gap-3 border-t border-border/60 pt-3">
            {daftar.isLoading ? (
                <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
            ) : daftar.isError ? (
                <p className="py-2 text-center text-xs text-destructive">
                    Komentar gagal dimuat.{' '}
                    <button type="button" className="underline" onClick={() => void daftar.refetch()}>
                        Coba lagi
                    </button>
                </p>
            ) : items.length === 0 ? (
                <p className="rounded-2xl bg-muted/50 px-4 py-3 text-center text-sm text-muted-foreground">
                    Belum ada komentar. Mulai obrolannya di bawah.
                </p>
            ) : (
                <ul className="flex flex-col gap-3">
                    {items.map((c) => (
                        <li key={c.id} className="flex items-start gap-2.5">
                            <span
                                aria-hidden
                                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary"
                            >
                                {(c.user_name ?? 'S').trim().charAt(0).toUpperCase() || 'S'}
                            </span>
                            <div className="min-w-0 flex-1 rounded-2xl bg-muted/60 px-3.5 py-2.5">
                                <p className="text-sm leading-relaxed">
                                    <span className="font-semibold">{c.user_name ?? 'Seseorang'}</span>{' '}
                                    <span className="text-muted-foreground">{c.body}</span>
                                </p>
                                {c.created_at ? (
                                    <p className="mt-0.5 text-[11px] text-muted-foreground/70">
                                        {new Date(c.created_at).toLocaleString('id-ID', {
                                            day: '2-digit',
                                            month: 'short',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        })}
                                    </p>
                                ) : null}
                            </div>
                            {userId !== undefined && c.user_id === userId ? (
                                <button
                                    type="button"
                                    aria-label="Hapus komentar"
                                    disabled={hapus.isPending}
                                    onClick={() => {
                                        if (window.confirm('Hapus komentar ini?')) hapus.mutate(c.id)
                                    }}
                                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                                </button>
                            ) : null}
                        </li>
                    ))}
                </ul>
            )}

            <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                    e.preventDefault()
                    const isi = teks.trim()
                    if (isi) kirim.mutate(isi)
                }}
            >
                <input
                    type="text"
                    value={teks}
                    maxLength={1000}
                    onChange={(e) => setTeks(e.target.value)}
                    placeholder="Tulis komentar…"
                    aria-label="Tulis komentar"
                    className={cn(
                        'h-11 min-w-0 flex-1 rounded-full border border-border bg-card px-4 text-sm outline-none',
                        'focus:border-primary focus:ring-2 focus:ring-ring/30',
                    )}
                />
                <button
                    type="submit"
                    aria-label="Kirim komentar"
                    disabled={!teks.trim() || kirim.isPending}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
                >
                    {kirim.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                        <Send className="h-4 w-4" aria-hidden />
                    )}
                </button>
            </form>
        </div>
    )
}
