import { useCallback, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Download, Eye, Loader2, ScanLine, Plus, Trash2, TriangleAlert, X } from 'lucide-react'

import { getApiErrorMessage } from '@/lib/api-error-message'
import PageContainer from '@/components/layout/page-container'
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import {
    ambilPdfScanTersimpan,
    daftarScanTersimpan,
    hapusScanTersimpan,
    unduhScanTersimpan,
    type ScanTersimpan,
} from './api'
import { formatTanggalScan, formatUkuranScan } from './lib/doc-scan-logika'

/**
 * /doc-scan: daftar hasil scan dokumen yang tersimpan di server milik
 * pengguna. Tabel di desktop, kartu di mobile; unduh PDF dan hapus
 * dengan konfirmasi. Scan baru membuka /m/scan.
 */
export default function DocScanPage() {
    const [daftar, setDaftar] = useState<ScanTersimpan[]>([])
    const [memuat, setMemuat] = useState(true)
    const [galat, setGalat] = useState<string | null>(null)
    const [hapusTarget, setHapusTarget] = useState<ScanTersimpan | null>(null)
    const [menghapus, setMenghapus] = useState(false)
    const [galatHapus, setGalatHapus] = useState<string | null>(null)
    const [pratinjau, setPratinjau] = useState<{ scan: ScanTersimpan; url: string } | null>(null)
    const [memuatPratinjau, setMemuatPratinjau] = useState<number | null>(null)

    const bukaPratinjau = async (scan: ScanTersimpan) => {
        setMemuatPratinjau(scan.id)
        try {
            const blob = await ambilPdfScanTersimpan(scan.id)
            setPratinjau({ scan, url: URL.createObjectURL(blob) })
        } catch (e) {
            setGalat(getApiErrorMessage(e, 'Pratinjau hasil scan gagal dimuat.'))
        } finally {
            setMemuatPratinjau(null)
        }
    }

    const tutupPratinjau = () => {
        if (pratinjau) URL.revokeObjectURL(pratinjau.url)
        setPratinjau(null)
    }

    const muat = useCallback(async () => {
        setMemuat(true)
        setGalat(null)
        try {
            setDaftar(await daftarScanTersimpan())
        } catch (e) {
            setGalat(getApiErrorMessage(e, 'Daftar hasil scan gagal dimuat.'))
        } finally {
            setMemuat(false)
        }
    }, [])

    useEffect(() => {
        void muat()
    }, [muat])

    const konfirmasiHapus = async () => {
        if (!hapusTarget || menghapus) return
        setMenghapus(true)
        setGalatHapus(null)
        try {
            await hapusScanTersimpan(hapusTarget.id)
            setDaftar((lama) => lama.filter((s) => s.id !== hapusTarget.id))
            setHapusTarget(null)
        } catch (e) {
            setGalatHapus(getApiErrorMessage(e, 'Hasil scan gagal dihapus. Coba lagi.'))
        } finally {
            setMenghapus(false)
        }
    }

    const aksi = (scan: ScanTersimpan) => (
        <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={memuatPratinjau === scan.id} onClick={() => void bukaPratinjau(scan)}>
                {memuatPratinjau === scan.id ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : <Eye className="mr-1.5 h-4 w-4" aria-hidden />}
                Pratinjau
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => unduhScanTersimpan(scan)}>
                <Download className="mr-1.5 h-4 w-4" aria-hidden />
                Unduh PDF
            </Button>
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => {
                    setGalatHapus(null)
                    setHapusTarget(scan)
                }}
            >
                <Trash2 className="mr-1.5 h-4 w-4" aria-hidden />
                Hapus
            </Button>
        </div>
    )

    return (
        <PageContainer>
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 lg:max-w-5xl xl:max-w-6xl">
                <div className="flex flex-wrap items-center gap-2">
                    <ScanLine className="h-5 w-5" aria-hidden />
                    <h1 className="text-xl font-semibold">Hasil scan tersimpan</h1>
                    <div className="ml-auto">
                        <Button asChild>
                            <Link to={'/m/scan' as never}>
                                <Plus className="mr-1.5 h-4 w-4" aria-hidden />
                                Scan baru
                            </Link>
                        </Button>
                    </div>
                </div>
                <p className="text-sm text-muted-foreground">
                    PDF hasil scan dokumen yang Anda simpan ke server dari halaman scan arumanis.
                    Daftar ini hanya berisi hasil scan milik Anda.
                </p>

                {memuat ? (
                    <div
                        className="flex items-center gap-2 rounded-lg border p-4 text-sm text-muted-foreground"
                        role="status"
                    >
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                        Memuat daftar hasil scan…
                    </div>
                ) : galat ? (
                    <div className="flex flex-col gap-3 rounded-lg border border-red-300 p-4 text-sm text-red-700">
                        <p className="flex items-start gap-2">
                            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                            {galat}
                        </p>
                        <div>
                            <Button type="button" variant="outline" onClick={() => void muat()}>
                                Coba lagi
                            </Button>
                        </div>
                    </div>
                ) : daftar.length === 0 ? (
                    <div className="flex flex-col items-start gap-3 rounded-lg border p-4 text-sm text-muted-foreground">
                        <p>
                            Belum ada hasil scan tersimpan. Scan dokumen lalu pilih
                            {' “Simpan ke server” '}agar PDF-nya muncul di sini.
                        </p>
                        <Button asChild variant="outline">
                            <Link to={'/m/scan' as never}>
                                <Plus className="mr-1.5 h-4 w-4" aria-hidden />
                                Scan baru
                            </Link>
                        </Button>
                    </div>
                ) : (
                    <>
                        {/* Tabel desktop */}
                        <div className="hidden rounded-lg border md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Judul</TableHead>
                                        <TableHead>Tanggal</TableHead>
                                        <TableHead className="text-right">Halaman</TableHead>
                                        <TableHead className="text-right">Ukuran</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {daftar.map((scan) => (
                                        <TableRow key={scan.id}>
                                            <TableCell className="max-w-xs break-words font-medium">
                                                {scan.judul}
                                            </TableCell>
                                            <TableCell className="whitespace-nowrap text-muted-foreground">
                                                {formatTanggalScan(scan.created_at)}
                                            </TableCell>
                                            <TableCell className="text-right">{scan.jumlah_halaman}</TableCell>
                                            <TableCell className="whitespace-nowrap text-right">
                                                {formatUkuranScan(scan.ukuran_bytes)}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex justify-end">{aksi(scan)}</div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        {/* Kartu mobile */}
                        <ul className="flex flex-col gap-3 md:hidden">
                            {daftar.map((scan) => (
                                <li key={scan.id} className="flex flex-col gap-2 rounded-lg border p-4">
                                    <p className="break-words font-medium">{scan.judul}</p>
                                    <p className="text-sm text-muted-foreground">
                                        {formatTanggalScan(scan.created_at)} · {scan.jumlah_halaman} halaman ·{' '}
                                        {formatUkuranScan(scan.ukuran_bytes)}
                                    </p>
                                    {aksi(scan)}
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </div>

            {pratinjau ? (
                <div className="fixed inset-0 z-50 flex flex-col bg-black/90" role="dialog" aria-modal="true" aria-label={`Pratinjau ${pratinjau.scan.judul}`}>
                    <div className="flex items-center gap-2 px-4 py-3 text-white">
                        <p className="min-w-0 flex-1 truncate font-medium">{pratinjau.scan.judul}</p>
                        <Button type="button" variant="outline" size="sm" onClick={() => unduhScanTersimpan(pratinjau.scan)}>
                            <Download className="mr-1.5 h-4 w-4" aria-hidden /> Unduh PDF
                        </Button>
                        <button type="button" onClick={tutupPratinjau} aria-label="Tutup pratinjau" className="grid h-10 w-10 place-items-center rounded-full bg-white/10">
                            <X className="h-5 w-5" aria-hidden />
                        </button>
                    </div>
                    <iframe src={pratinjau.url} title={`Pratinjau ${pratinjau.scan.judul}`} className="min-h-0 flex-1 bg-white" />
                </div>
            ) : null}

            <AlertDialog
                open={hapusTarget !== null}
                onOpenChange={(terbuka) => {
                    if (!terbuka && !menghapus) setHapusTarget(null)
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Hapus hasil scan?</AlertDialogTitle>
                        <AlertDialogDescription>
                            {hapusTarget
                                ? `“${hapusTarget.judul}” (${hapusTarget.jumlah_halaman} halaman) akan dihapus dari server dan tidak bisa dikembalikan.`
                                : ''}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    {galatHapus ? (
                        <p className="rounded-md border border-red-300 p-3 text-sm text-red-700" role="alert">
                            {galatHapus}
                        </p>
                    ) : null}
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={menghapus}>Batal</AlertDialogCancel>
                        <AlertDialogAction
                            disabled={menghapus}
                            onClick={(e) => {
                                e.preventDefault()
                                void konfirmasiHapus()
                            }}
                        >
                            {menghapus ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : null}
                            {menghapus ? 'Menghapus…' : galatHapus ? 'Coba hapus lagi' : 'Hapus'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </PageContainer>
    )
}
