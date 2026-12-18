import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Send, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/stores/auth-stores'
import { cn } from '@/lib/utils'
import { createComment, deleteComment, getComments, type CommentableType } from '../api/lounge'
import { loungeKeys } from '../lib/query-keys'
import { waktuLengkap, waktuRelatif } from '../lib/waktu-relatif'

interface CommentSectionProps {
    commentableType: CommentableType
    commentableId: number
    /** Query induk (feed/hitungan) yang ikut disegarkan saat komentar berubah. */
    invalidateKeys?: string[][]
    /** 'utas': balasan berutas ala feed utas (tanpa gelembung, ada garis penghubung). */
    variant?: 'default' | 'utas'
}

/** Daftar komentar + input untuk satu konten Lounge. */
export function CommentSection({
    commentableType,
    commentableId,
    invalidateKeys = [],
    variant = 'default',
}: CommentSectionProps) {
    const utas = variant === 'utas'
    const qc = useQueryClient()
    const userId = useAuthStore((s) => s.auth.user?.id)
    const pengguna = useAuthStore((s) => s.auth.user)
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
        <div className={cn('flex flex-col gap-3', utas ? 'pt-1' : 'border-t border-border/60 pt-3')}>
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
                <p
                    className={cn(
                        'text-sm text-muted-foreground',
                        utas
                            ? 'py-1'
                            : 'rounded-2xl bg-muted/50 px-4 py-3 text-center',
                    )}
                >
                    Belum ada komentar. Mulai obrolannya di bawah.
                </p>
            ) : (
                <ul className={cn('flex flex-col', utas ? 'gap-4' : 'gap-3')}>
                    {items.map((c, indeks) => (
                        <li key={c.id} className="relative flex items-start gap-2.5">
                            {utas && indeks < items.length - 1 ? (
                                <span
                                    aria-hidden
                                    className="absolute bottom-[-1rem] left-4 top-9 w-px -translate-x-1/2 bg-border"
                                />
                            ) : null}
                            <span
                                aria-hidden
                                className={cn(
                                    'relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 font-bold text-primary',
                                    utas ? 'h-8 w-8 text-xs' : 'h-8 w-8 text-xs',
                                )}
                            >
                                {c.user_avatar ? (
                                    <img src={c.user_avatar} alt="" className="h-full w-full object-cover" />
                                ) : (
                                    (c.user_name ?? 'S').trim().charAt(0).toUpperCase() || 'S'
                                )}
                            </span>
                            {utas ? (
                                <div className="min-w-0 flex-1 pt-0.5">
                                    <p className="flex flex-wrap items-baseline gap-x-2">
                                        <span className="text-sm font-semibold">
                                            {c.user_name ?? 'Seseorang'}
                                        </span>
                                        {c.created_at ? (
                                            <time
                                                className="text-xs text-muted-foreground"
                                                dateTime={c.created_at}
                                                title={waktuLengkap(c.created_at)}
                                            >
                                                {waktuRelatif(c.created_at)}
                                            </time>
                                        ) : null}
                                    </p>
                                    <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed">
                                        {c.body}
                                    </p>
                                </div>
                            ) : (
                                <div className="min-w-0 flex-1 rounded-2xl bg-muted/60 px-3.5 py-2.5">
                                    <p className="text-sm leading-relaxed">
                                        <span className="font-semibold">{c.user_name ?? 'Seseorang'}</span>{' '}
                                        <span className="text-muted-foreground">{c.body}</span>
                                    </p>
                                    {c.created_at ? (
                                        <p className="mt-0.5 text-[11px] text-muted-foreground/70">
                                            {waktuLengkap(c.created_at)}
                                        </p>
                                    ) : null}
                                </div>
                            )}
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
                className="flex items-center gap-2.5"
                onSubmit={(e) => {
                    e.preventDefault()
                    const isi = teks.trim()
                    if (isi) kirim.mutate(isi)
                }}
            >
                {utas ? (
                    <span
                        aria-hidden
                        className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 text-xs font-bold text-primary"
                    >
                        {pengguna?.avatar_url || pengguna?.avatar ? (
                            <img
                                src={pengguna.avatar_url ?? pengguna.avatar ?? ''}
                                alt=""
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            (pengguna?.name ?? 'S').trim().charAt(0).toUpperCase() || 'S'
                        )}
                    </span>
                ) : null}
                <input
                    type="text"
                    value={teks}
                    maxLength={1000}
                    onChange={(e) => setTeks(e.target.value)}
                    placeholder={utas ? 'Balas…' : 'Tulis komentar…'}
                    aria-label={utas ? 'Balas cerita' : 'Tulis komentar'}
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
