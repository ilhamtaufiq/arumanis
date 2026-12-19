import { PageShell } from '@/components/shared/PageShell'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { toast } from 'sonner'
import { ArrowRight, CalendarRange, Globe, Megaphone, Pencil, Plus, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDeleteDialog } from '@/components/shared/ConfirmDeleteDialog'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { useDeleteInformasi, useInformasiList } from '../hooks/useInformasi'
import {
    KATEGORI_OPSI,
    kategoriInfo,
    ringkasan,
    rentangTampil,
    STATUS_LABEL,
    STATUS_TONE,
    statusTampil,
} from '../lib/informasi-helpers'
import type { Informasi, InformasiKategori } from '../types'

const SEMUA = 'semua'

const tanggalWaktuFormatter = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

export default function InformasiPage() {
    const [kategori, setKategori] = useState<string>(SEMUA)
    const [deleting, setDeleting] = useState<Informasi | null>(null)

    const filter = kategori === SEMUA ? undefined : (kategori as InformasiKategori)
    const { data, isLoading, isError, refetch } = useInformasiList(filter)
    const deleteMutation = useDeleteInformasi()

    const items = data?.data ?? []
    const isAdmin = data?.is_admin ?? false
    const today = data?.today ?? new Date().toISOString().slice(0, 10)

    const handleDelete = async () => {
        if (!deleting) return
        try {
            await deleteMutation.mutateAsync(deleting.id)
            toast.success('Informasi dihapus')
            setDeleting(null)
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal menghapus informasi'))
        }
    }

    return (
        <PageShell variant="feed" className="max-w-5xl xl:max-w-5xl 2xl:max-w-5xl">
        <div className="space-y-6">
            <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between md:p-6">
                <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Megaphone className="h-5 w-5" aria-hidden />
                    </span>
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">Informasi Arumanis</h1>
                        <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                            Pengumuman, fitur baru, dan jadwal pemeliharaan sistem.
                            {isAdmin && ' Informasi bertanda Publik juga muncul sebagai modal untuk pengunjung halaman depan.'}
                        </p>
                    </div>
                </div>
                {isAdmin && (
                    <Button asChild>
                        <Link to="/informasi/tambah">
                            <Plus className="mr-2 h-4 w-4" />
                            Informasi baru
                        </Link>
                    </Button>
                )}
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter kategori">
                {[{ value: SEMUA, label: 'Semua' }, ...KATEGORI_OPSI].map((k) => (
                    <button
                        key={k.value}
                        type="button"
                        role="tab"
                        aria-selected={kategori === k.value}
                        onClick={() => setKategori(k.value)}
                        className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                            kategori === k.value
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground'
                        }`}
                    >
                        {k.label}
                    </button>
                ))}
            </div>

            {isLoading && (
                <div className="grid gap-4 sm:grid-cols-2" aria-label="Memuat informasi">
                    {[0, 1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-44 w-full rounded-xl" />
                    ))}
                </div>
            )}

            {isError && (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                    <span>Informasi belum bisa dimuat.</span>
                    <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>Coba lagi</Button>
                </div>
            )}

            {!isLoading && !isError && items.length === 0 && (
                <Card className="border-dashed">
                    <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
                        <Megaphone className="h-8 w-8 text-muted-foreground/60" aria-hidden />
                        <p className="font-medium">Belum ada informasi</p>
                        <p className="max-w-sm text-sm text-muted-foreground">
                            {filter
                                ? `Tidak ada informasi kategori ${kategoriInfo(filter).label.toLowerCase()} saat ini.`
                                : 'Pengumuman dan informasi terbaru akan tampil di sini.'}
                        </p>
                    </CardContent>
                </Card>
            )}

            <ul className="grid gap-4 sm:grid-cols-2">
                {items.map((item) => {
                    const info = kategoriInfo(item.kategori)
                    const status = statusTampil(item, today)
                    const rentang = rentangTampil(item)
                    return (
                        <li key={item.id}>
                            <Card className="flex h-full flex-col transition-shadow hover:shadow-md">
                                <CardHeader className="space-y-2 pb-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge className={info.tone}>{info.label}</Badge>
                                        {isAdmin && (
                                            <Badge variant="outline" className={STATUS_TONE[status]}>
                                                {STATUS_LABEL[status]}
                                            </Badge>
                                        )}
                                        {item.tampil_publik && (
                                            <Badge variant="outline" title="Muncul sebagai modal untuk pengunjung publik">
                                                <Globe className="mr-1 h-3 w-3" aria-hidden />
                                                Publik
                                            </Badge>
                                        )}
                                    </div>
                                    <div className="flex items-start justify-between gap-3">
                                        <CardTitle className="text-lg leading-snug">
                                            <Link to="/informasi/$id" params={{ id: String(item.id) }} className="hover:text-primary">
                                                {item.judul}
                                            </Link>
                                        </CardTitle>
                                        {isAdmin && (
                                            <div className="flex shrink-0 gap-1">
                                                <Button asChild variant="ghost" size="icon" aria-label={`Ubah ${item.judul}`}>
                                                    <Link to="/informasi/$id/edit" params={{ id: String(item.id) }}>
                                                        <Pencil className="h-4 w-4" />
                                                    </Link>
                                                </Button>
                                                <Button type="button" variant="ghost" size="icon" onClick={() => setDeleting(item)} aria-label={`Hapus ${item.judul}`}>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                    {rentang && (
                                        <p className="flex items-center gap-1 text-xs text-muted-foreground">
                                            <CalendarRange className="h-3.5 w-3.5" aria-hidden />
                                            {rentang}
                                        </p>
                                    )}
                                </CardHeader>
                                <CardContent className="flex flex-1 flex-col">
                                    <p className="text-sm leading-relaxed text-muted-foreground">{ringkasan(item.isi)}</p>
                                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4 text-xs text-muted-foreground">
                                        {item.created_at && (
                                            <span>Dibuat {tanggalWaktuFormatter.format(new Date(item.created_at))}</span>
                                        )}
                                        <Link
                                            to="/informasi/$id"
                                            params={{ id: String(item.id) }}
                                            className="font-medium text-primary underline-offset-4 hover:underline"
                                        >
                                            Baca selengkapnya
                                            <ArrowRight className="ml-1 inline h-3.5 w-3.5" aria-hidden />
                                        </Link>
                                    </div>
                                </CardContent>
                            </Card>
                        </li>
                    )
                })}
            </ul>

            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                entityName="informasi ini"
                description="Informasi yang dihapus tidak bisa dikembalikan."
                onConfirm={handleDelete}
                isPending={deleteMutation.isPending}
            />
        </div>
        </PageShell>
    )
}
