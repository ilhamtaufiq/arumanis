import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookOpenCheck, Eye, Loader2, PencilLine, RefreshCw, Save } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Berkas } from '@/features/berkas/types'
import { ekstensiNama, namaUntukKonversi } from '../lib/convert-to-pdf'
import { labelAsalBerkas, namaBerkas, susunOtomatis } from '../lib/susun-otomatis'
import { ambilBerkasKontrak } from '../lib/susunan-bawaan'

type Props = {
    kontrakId: number
    /** Pekerjaan anggota kontrak, untuk urutan dan label asal berkas. */
    anggota: { id: number; nama: string }[]
    /** Sedang mengunduh/mengubah berkas terpilih ke preview halaman. */
    memuatPreview: boolean
    /** Berkas tercentang, sudah urut kategori Cover sampai Uji Kualitas. */
    onMuat: (berkas: Berkas[]) => void
    /** Preview hasil gabungan server-side dari berkas tercentang. */
    onPreviewServer?: (berkas: Berkas[], deskew: boolean) => void
    /** Sedang membuat preview gabungan di server. */
    membuatPreviewServer?: boolean
    /** Buat buku kontrak di server dan langsung simpan, tanpa preview. */
    onBuatSimpanLangsung?: (berkas: Berkas[], deskew: boolean) => void
    /** Sedang membuat & menyimpan langsung di server. */
    membuatSimpanLangsung?: boolean
    /**
     * Alasan jalur server tidak bisa dipakai saat ini (mis. ada berkas
     * manual di editor yang tidak ikut susunan server). Null berarti bisa.
     */
    serverNonaktifAlasan?: string | null
    /** Label kategori yang tidak ada berkasnya, untuk keterangan saat simpan. */
    onTidakAda?: (tidakAda: string[]) => void
    className?: string
}

/** Berkas yang formatnya diketahui bukan PDF akan diubah dulu saat dimuat. */
function akanDiubahKePdf(berkas: Berkas): boolean {
    const ext = ekstensiNama(namaUntukKonversi(namaBerkas(berkas), berkas.mime_type, berkas.file_name))
    return ext !== '' && ext !== 'pdf'
}

/**
 * Preview susunan buku kontrak: berkas kontrak dan anggotanya dicari otomatis sesuai
 * urutan Cover, SPK, Nego, SPSE, Penawaran, Gambar, NPHD, Suket Desa,
 * Uji Kualitas. Keterangan tiap kategori ada atau tidak ada, file bisa
 * dicentang/dilepas, lalu dimuat ke preview halaman untuk digabung jadi
 * satu PDF. Pasang dengan `key={kontrakId}` agar pilihan reset saat
 * kontrak berganti.
 */
export function PreviewSusunOtomatis({
    kontrakId,
    anggota,
    memuatPreview,
    onMuat,
    onPreviewServer,
    membuatPreviewServer,
    onBuatSimpanLangsung,
    membuatSimpanLangsung,
    serverNonaktifAlasan,
    onTidakAda,
    className,
}: Props) {
    const [terpilih, setTerpilih] = useState<Set<number> | null>(null)
    // Luruskan halaman scan yang miring saat generate di server; default menyala.
    const [deskew, setDeskew] = useState(true)

    const { data: berkasList, isLoading, isError, refetch, isFetching } = useQuery({
        queryKey: ['buku-kontrak', 'susun-otomatis', `kontrak-${kontrakId}`],
        // Agregat kontrak semua halaman; sama dengan susunan bawaan
        // tombol Generate/Preview per baris tabel.
        queryFn: () => ambilBerkasKontrak(kontrakId),
    })

    const susunan = useMemo(
        () =>
            berkasList ? susunOtomatis(berkasList, anggota.map((a) => a.id)) : null,
        [berkasList, anggota],
    )

    // Default semua berkas hasil susunan tercentang.
    useEffect(() => {
        if (susunan && terpilih === null) {
            setTerpilih(new Set(susunan.kategori.flatMap((k) => k.berkas.map((b) => b.id))))
        }
    }, [susunan, terpilih])

    const onTidakAdaRef = useRef(onTidakAda)
    onTidakAdaRef.current = onTidakAda
    useEffect(() => {
        onTidakAdaRef.current?.(susunan?.tidakAda ?? [])
    }, [susunan])

    const toggle = (id: number) =>
        setTerpilih((s) => {
            const n = new Set(
                s ?? susunan?.kategori.flatMap((k) => k.berkas.map((b) => b.id)) ?? [],
            )
            if (n.has(id)) n.delete(id)
            else n.add(id)
            return n
        })

    // Sebelum pilihan awal terpasang, semua berkas dianggap tercentang.
    const berkasTerpilih = susunan
        ? susunan.kategori.flatMap((k) => k.berkas.filter((b) => terpilih === null || terpilih.has(b.id)))
        : []

    return (
        <section className={className} aria-label="Preview susunan buku kontrak">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <h2 className="flex items-center gap-2 text-base font-semibold">
                        <BookOpenCheck className="h-5 w-5 text-primary" />
                        Preview susunan buku kontrak
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        Berkas kontrak dan semua pekerjaan anggota ({anggota.length} paket)
                        langsung digabung dalam satu susunan sesuai urutan Cover, SPK, Nego, SPSE,
                        Penawaran, Gambar, NPHD, Suket Desa, Uji Kualitas, tidak terpisah per
                        pekerjaan. Lepas centang berkas yang tidak perlu ikut. File yang bukan PDF
                        akan diubah dulu ke PDF.
                    </p>
                </div>
                {susunan ? (
                    <Badge variant={susunan.tidakAda.length === 0 ? 'default' : 'secondary'}>
                        {susunan.lengkap} dari {susunan.totalKategori} kategori lengkap
                    </Badge>
                ) : null}
            </div>

            {isLoading ? (
                <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Mencari berkas kontrak...
                </div>
            ) : isError ? (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <p className="text-sm text-destructive">Gagal memuat berkas kontrak.</p>
                    <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
                        Coba lagi
                    </Button>
                </div>
            ) : susunan ? (
                <>
                    {susunan.tidakAda.length > 0 ? (
                        <p className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
                            Belum ada: {susunan.tidakAda.join(', ')}. Buku kontrak tetap bisa dibuat dan disimpan
                            tanpa kategori tersebut.
                        </p>
                    ) : null}

                    <ol className="mt-4 space-y-2">
                        {susunan.kategori.map((kategori, index) => (
                            <li key={kategori.kunci} className="rounded-md border px-3 py-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-sm font-medium">
                                        {index + 1}. {kategori.label}
                                    </span>
                                    {kategori.ada ? (
                                        <Badge variant="outline">Ada · {kategori.berkas.length} berkas</Badge>
                                    ) : (
                                        <Badge variant="destructive">Tidak ada</Badge>
                                    )}
                                </div>
                                {kategori.ada ? (
                                    <ul className="mt-2 space-y-1">
                                        {kategori.berkas.map((berkas) => (
                                            <li key={berkas.id}>
                                                <label className="flex cursor-pointer items-start gap-2 text-sm">
                                                    <input
                                                        type="checkbox"
                                                        className="mt-1"
                                                        checked={terpilih === null || terpilih.has(berkas.id)}
                                                        onChange={() => toggle(berkas.id)}
                                                        aria-label={`Sertakan ${namaBerkas(berkas)}`}
                                                    />
                                                    <span className="min-w-0">
                                                        <span className="block break-all">{namaBerkas(berkas)}</span>
                                                        <span className="block text-xs text-muted-foreground">
                                                            {berkas.jenis_dokumen}
                                                            {` · dari ${labelAsalBerkas(berkas, anggota)}`}
                                                            {akanDiubahKePdf(berkas) ? ' · akan diubah ke PDF' : ''}
                                                        </span>
                                                    </span>
                                                </label>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Tidak ditemukan di berkas kontrak dan semua pekerjaan
                                        anggota.
                                    </p>
                                )}
                            </li>
                        ))}
                    </ol>

                    {onPreviewServer || onBuatSimpanLangsung ? (
                        <div className="mt-4">
                            <label className="flex cursor-pointer items-start gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    className="mt-1"
                                    checked={deskew}
                                    onChange={(e) => setDeskew(e.target.checked)}
                                    disabled={membuatPreviewServer || membuatSimpanLangsung}
                                />
                                <span>
                                    <span className="block font-medium">
                                        Luruskan halaman scan (deskew)
                                    </span>
                                    <span className="block text-xs text-muted-foreground">
                                        Hanya halaman scan yang miring yang diluruskan saat
                                        generate di server; berkas asli tidak diubah.
                                    </span>
                                </span>
                            </label>
                        </div>
                    ) : null}

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                        {onPreviewServer ? (
                            <Button
                                onClick={() => onPreviewServer(berkasTerpilih, deskew)}
                                disabled={
                                    membuatPreviewServer ||
                                    membuatSimpanLangsung ||
                                    memuatPreview ||
                                    berkasTerpilih.length === 0 ||
                                    Boolean(serverNonaktifAlasan)
                                }
                                title={serverNonaktifAlasan ?? undefined}
                                className="gap-2"
                            >
                                {membuatPreviewServer ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Eye className="h-4 w-4" />
                                )}
                                Preview hasil gabungan di server ({berkasTerpilih.length} berkas)
                            </Button>
                        ) : null}
                        {onBuatSimpanLangsung ? (
                            <Button
                                variant="secondary"
                                onClick={() => onBuatSimpanLangsung(berkasTerpilih, deskew)}
                                disabled={
                                    membuatSimpanLangsung ||
                                    membuatPreviewServer ||
                                    memuatPreview ||
                                    berkasTerpilih.length === 0 ||
                                    Boolean(serverNonaktifAlasan)
                                }
                                title={serverNonaktifAlasan ?? undefined}
                                className="gap-2"
                            >
                                {membuatSimpanLangsung ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Save className="h-4 w-4" />
                                )}
                                Buat &amp; simpan langsung ({berkasTerpilih.length} berkas)
                            </Button>
                        ) : null}
                        <Button
                            variant="outline"
                            onClick={() => onMuat(berkasTerpilih)}
                            disabled={
                                memuatPreview ||
                                membuatPreviewServer ||
                                membuatSimpanLangsung ||
                                berkasTerpilih.length === 0
                            }
                            className="gap-2"
                        >
                            {memuatPreview ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <PencilLine className="h-4 w-4" />
                            )}
                            Muat ke editor halaman (browser)
                        </Button>
                        <span className="text-sm text-muted-foreground">
                            Preview server menggabungkan berkas tercentang apa adanya di server,
                            lalu bisa disimpan dari dialog preview. Buat &amp; simpan langsung
                            menggabungkan dan menyimpan shared untuk kontrak ini tanpa preview.
                            Editor halaman
                            mengunduh berkas ke browser untuk mengatur urutan dan mengeluarkan
                            halaman tertentu.
                        </span>
                        {serverNonaktifAlasan ? (
                            <span className="w-full text-sm text-amber-700 dark:text-amber-300">
                                {serverNonaktifAlasan}
                            </span>
                        ) : null}
                    </div>
                </>
            ) : null}
        </section>
    )
}
