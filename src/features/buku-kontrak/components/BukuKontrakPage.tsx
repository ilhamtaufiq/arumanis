import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
    ArrowDown,
    ArrowUp,
    BookOpen,
    ChevronLeft,
    ChevronRight,
    Eye,
    FolderOpen,
    Loader2,
    Save,
    Trash2,
    Upload,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import PageContainer from '@/components/layout/page-container'
import type { Berkas } from '@/features/berkas/types'
import { normalizeStorageUrl } from '@/features/foto/lib/foto-url'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { gabungkanPdf, type PilihanHalaman, type SumberPdf } from '../lib/pdf-utils'
import { renderThumbnail } from '../lib/pdf-thumbnail'
import { didukung, EKSTENSI_DIDUKUNG, siapkanFileKonversi, ubahKePdf } from '../lib/convert-to-pdf'
import { unduhBerkasJadiSumber } from '../lib/muat-sumber'
import { simpanBukuKontrak } from '../lib/simpan'
import {
    ambilPdfPreviewServer,
    buatPreviewServer as buatPreviewServerApi,
    buatSimpanLangsungServer,
    formatUkuran,
    pisahPeringatanBerkas,
    simpanPreviewServer,
    teksHalamanDideskew,
    type PeringatanBerkas,
} from '../lib/server-preview'
import { BerkasPdfPicker } from './BerkasPdfPicker'
import {
    TabelKontrakBukuKontrak,
    type AksiBarisBukuKontrak,
    type KontrakTerpilih,
} from './TabelKontrakBukuKontrak'
import { PreviewGabunganDialog } from './PreviewGabunganDialog'
import { PreviewSusunOtomatis } from './PreviewSusunOtomatis'


const kunciHalaman = (sumberId: string, halaman: number) => `${sumberId}:${halaman}`

type Pilihan = { sumberId: string; halaman: number }

export default function BukuKontrakPage() {
    const queryClient = useQueryClient()
    const inputRef = useRef<HTMLInputElement>(null)
    const [sumber, setSumber] = useState<SumberPdf[]>([])
    const [dikecualikan, setDikecualikan] = useState<Set<string>>(new Set())
    const [thumbs, setThumbs] = useState<Record<string, string>>({})
    const [dipilih, setDipilih] = useState<Pilihan | null>(null)
    const [pratinjau, setPratinjau] = useState<string | null>(null)
    const [pratinjauMemuat, setPratinjauMemuat] = useState(false)
    const [kontrak, setKontrak] = useState<KontrakTerpilih | null>(null)
    const [membaca, setMembaca] = useState(false)
    const [menyimpan, setMenyimpan] = useState(false)
    const [pickerOpen, setPickerOpen] = useState(false)
    const [kategoriTidakAda, setKategoriTidakAda] = useState<string[]>([])
    const [previewGabungan, setPreviewGabungan] = useState<{
        url: string
        halaman: number
        ukuran?: number
        warnings?: PeringatanBerkas[]
        halamanDideskew?: number
        token?: string
        /** Kontrak tujuan preview server; dari panel detail atau baris tabel. */
        kontrakId?: number
        namaFile?: string
        judul?: string
        tidakAda?: string[]
    } | null>(null)
    const [membuatPreviewServer, setMembuatPreviewServer] = useState(false)
    const [membuatSimpanLangsung, setMembuatSimpanLangsung] = useState(false)
    const [membuatPreview, setMembuatPreview] = useState(false)
    // Id sumber hasil susunan otomatis, agar muat ulang hanya mengganti yang
    // otomatis dan upload/pilihan manual tidak ikut terhapus.
    const sumberOtomatisIds = useRef<Set<string>>(new Set())
    const previewGabunganUrl = useRef<string | null>(null)

    useEffect(
        () => () => {
            if (previewGabunganUrl.current) URL.revokeObjectURL(previewGabunganUrl.current)
        },
        [],
    )

    // Render thumbnail satu per satu di latar belakang. Halaman yang sudah jadi tidak diulang.
    const sudahDirender = useRef<Set<string>>(new Set())
    useEffect(() => {
        let batal = false
        ;(async () => {
            for (const s of sumber) {
                for (let h = 0; h < s.jumlahHalaman; h++) {
                    if (batal) return
                    const kunci = kunciHalaman(s.id, h)
                    if (sudahDirender.current.has(kunci)) continue
                    sudahDirender.current.add(kunci)
                    try {
                        const gambar = await renderThumbnail(s.id, s.bytes, h, 160)
                        if (!batal) setThumbs((t) => ({ ...t, [kunci]: gambar }))
                    } catch {
                        // Halaman yang gagal dirender tetap bisa dipilih tanpa pratinjau.
                    }
                }
            }
        })()
        return () => {
            batal = true
        }
    }, [sumber])

    // Pratinjau besar untuk halaman yang dipilih.
    useEffect(() => {
        if (!dipilih) {
            setPratinjau(null)
            return
        }
        const src = sumber.find((s) => s.id === dipilih.sumberId)
        if (!src) return
        let batal = false
        setPratinjauMemuat(true)
        renderThumbnail(src.id, src.bytes, dipilih.halaman, 900)
            .then((gambar) => {
                if (!batal) setPratinjau(gambar)
            })
            .catch(() => {
                if (!batal) setPratinjau(null)
            })
            .finally(() => {
                if (!batal) setPratinjauMemuat(false)
            })
        return () => {
            batal = true
        }
    }, [dipilih, sumber])

    // Halaman berurutan dari semua file, untuk navigasi sebelum/sesudah di pratinjau.
    const semuaHalaman = useMemo(
        () =>
            sumber.flatMap((s) =>
                Array.from({ length: s.jumlahHalaman }, (_, h) => ({ sumberId: s.id, halaman: h })),
            ),
        [sumber],
    )
    const indeksDipilih = dipilih
        ? semuaHalaman.findIndex((p) => p.sumberId === dipilih.sumberId && p.halaman === dipilih.halaman)
        : -1
    const pindahPratinjau = (arah: -1 | 1) => {
        const j = indeksDipilih + arah
        if (j >= 0 && j < semuaHalaman.length) setDipilih(semuaHalaman[j])
    }

    const totalHalaman = sumber.reduce((a, s) => a + s.jumlahHalaman, 0)
    const halamanDipilih = sumber.reduce(
        (a, s) =>
            a + Array.from({ length: s.jumlahHalaman }, (_, h) => h).filter((h) => !dikecualikan.has(kunciHalaman(s.id, h))).length,
        0,
    )

    /**
     * Tambahkan file ke daftar sumber. Setiap file diubah dulu ke PDF: PDF dipakai apa adanya,
     * gambar, spreadsheet, dan dokumen ikut dikonversi. Dipakai untuk upload dan berkas kontrak.
     */
    const tambahFile = async (daftar: File[]) => {
        setMembaca(true)
        try {
            const baru: SumberPdf[] = []
            for (const berkas of daftar) {
                const file = await siapkanFileKonversi(berkas, berkas.name, berkas.type)
                if (!didukung(file.name)) {
                    toast.error(`${berkas.name}: format belum didukung.`)
                    continue
                }
                try {
                    baru.push(await ubahKePdf(file))
                } catch (error) {
                    const alasan = error instanceof Error ? error.message : 'gagal diubah'
                    toast.error(`${file.name} tidak bisa diubah ke PDF: ${alasan}`)
                }
            }
            if (baru.length > 0) {
                setSumber((s) => [...s, ...baru])
                if (!dipilih) setDipilih({ sumberId: baru[0].id, halaman: 0 })
            }
        } finally {
            setMembaca(false)
        }
    }

    const handleTambahFile = async (daftar: FileList | null) => {
        if (!daftar) return
        await tambahFile(Array.from(daftar))
        if (inputRef.current) inputRef.current.value = ''
    }

    /** Unduh berkas dari berkas kontrak ke memori, lalu tambahkan seperti upload biasa. */
    const ambilDariBerkas = async (pilih: Berkas[]) => {
        setMembaca(true)
        const files: File[] = []
        try {
            for (const b of pilih) {
                const nama = b.original_name || b.file_name || `berkas_${b.id}`
                try {
                    const res = await fetch(normalizeStorageUrl(b.berkas_url), { credentials: 'include' })
                    if (!res.ok) throw new Error(`status ${res.status}`)
                    files.push(await siapkanFileKonversi(await res.blob(), nama, b.mime_type, b.file_name))
                } catch {
                    toast.error(`${nama} tidak bisa diunduh.`)
                }
            }
        } finally {
            setMembaca(false)
        }
        await tambahFile(files)
    }

    /** Ganti kontrak: sumber otomatis kontrak lama dibuang, manual tetap. */
    const handleKontrakChange = (baru: KontrakTerpilih) => {
        if (kontrak && kontrak.id !== baru.id && sumberOtomatisIds.current.size > 0) {
            const otomatis = sumberOtomatisIds.current
            setSumber((s) => s.filter((x) => !otomatis.has(x.id)))
            setDikecualikan((d) => new Set([...d].filter((k) => !otomatis.has(k.split(':')[0]))))
            setDipilih((p) => (p && otomatis.has(p.sumberId) ? null : p))
            sumberOtomatisIds.current = new Set()
        }
        setKategoriTidakAda([])
        setKontrak(baru)
    }

    /**
     * Muat berkas hasil susunan otomatis ke preview halaman, urut kategori.
     * File bukan PDF diubah dulu ke PDF. Muat ulang mengganti sumber otomatis
     * sebelumnya saja; bila semua gagal, preview lama dipertahankan.
     */
    const muatOtomatis = async (pilih: Berkas[]) => {
        setMembaca(true)
        try {
            const baru = await unduhBerkasJadiSumber(pilih, (nama, alasan) =>
                toast.error(`${nama} ${alasan}.`),
            )
            if (baru.length === 0) {
                toast.error('Tidak ada berkas yang berhasil dimuat ke preview.')
                return
            }
            const otomatisLama = sumberOtomatisIds.current
            sumberOtomatisIds.current = new Set(baru.map((s) => s.id))
            setSumber((s) => [...baru, ...s.filter((x) => !otomatisLama.has(x.id))])
            setDikecualikan((d) => new Set([...d].filter((k) => !otomatisLama.has(k.split(':')[0]))))
            setDipilih({ sumberId: baru[0].id, halaman: 0 })
            toast.success(`${baru.length} berkas dimuat ke preview sesuai urutan buku kontrak.`)
        } finally {
            setMembaca(false)
        }
    }

    const pindah = (index: number, arah: -1 | 1) =>
        setSumber((s) => {
            const j = index + arah
            if (j < 0 || j >= s.length) return s
            const n = [...s]
            ;[n[index], n[j]] = [n[j], n[index]]
            return n
        })

    const hapusSumber = (id: string) => {
        setSumber((s) => s.filter((x) => x.id !== id))
        setDikecualikan((d) => new Set([...d].filter((k) => !k.startsWith(`${id}:`))))
        setDipilih((p) => (p && p.sumberId === id ? null : p))
    }

    const togglePilihan = (sumberId: string, halaman: number) =>
        setDikecualikan((d) => {
            const n = new Set(d)
            const kunci = kunciHalaman(sumberId, halaman)
            if (n.has(kunci)) n.delete(kunci)
            else n.add(kunci)
            return n
        })

    const sertakanSemua = () => setDikecualikan(new Set())

    /** Halaman yang ikut digabung, sesuai urutan sumber saat ini. */
    const pilihanTerpilih = (): { pilihan: PilihanHalaman[]; total: number } => {
        const pilihan: PilihanHalaman[] = sumber.map((s) => ({
            sumberId: s.id,
            halaman: Array.from({ length: s.jumlahHalaman }, (_, h) => h).filter(
                (h) => !dikecualikan.has(kunciHalaman(s.id, h)),
            ),
        }))
        return { pilihan, total: pilihan.reduce((a, g) => a + g.halaman.length, 0) }
    }

    /** Gabungkan jadi satu PDF dan tampilkan dulu, belum disimpan ke berkas. */
    const buatPreviewGabungan = async () => {
        const { pilihan, total } = pilihanTerpilih()
        if (total === 0) {
            toast.error('Tidak ada halaman yang dipilih.')
            return
        }
        setMembuatPreview(true)
        try {
            const bytes = await gabungkanPdf(sumber, pilihan)
            if (previewGabunganUrl.current) URL.revokeObjectURL(previewGabunganUrl.current)
            const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
            previewGabunganUrl.current = url
            setPreviewGabungan({ url, halaman: total })
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal membuat preview buku kontrak'))
        } finally {
            setMembuatPreview(false)
        }
    }

    const tutupPreviewGabungan = () => {
        if (previewGabunganUrl.current) URL.revokeObjectURL(previewGabunganUrl.current)
        previewGabunganUrl.current = null
        setPreviewGabungan(null)
    }

    // Berkas di editor yang bukan hasil susunan otomatis (upload manual /
    // pilihan picker) tidak ikut susunan server; jalur server dimatikan
    // selama masih ada, supaya tidak diam-diam hilang dari hasil gabungan.
    const adaSumberManual = sumber.some((x) => !sumberOtomatisIds.current.has(x.id))
    const serverNonaktifAlasan = adaSumberManual
        ? 'Jalur server nonaktif: ada berkas manual di editor halaman yang tidak ikut susunan otomatis. Hapus berkas manual itu, atau gabungkan lewat editor halaman (browser).'
        : null

    /** Segarkan tabel kontrak agar status buku kontrak baris berubah. */
    const segarkanTabelKontrak = () =>
        queryClient.invalidateQueries({ queryKey: ['buku-kontrak', 'kontrak'] })

    /**
     * Target jalur server: panel detail kontrak terpilih, atau satu
     * baris tabel (Generate/Preview per kontrak). Baris tabel tidak
     * terpengaruh berkas manual di editor halaman.
     */
    type TargetServer = { kontrak: KontrakTerpilih; tidakAda: string[]; dariBaris?: boolean }

    /** Gabungkan berkas tercentang di server dan tampilkan preview-nya. */
    const buatPreviewServer = async (berkasIds: number[], target?: TargetServer, deskew = true) => {
        const tujuan = target ?? (kontrak ? { kontrak, tidakAda: kategoriTidakAda } : null)
        if (!tujuan || berkasIds.length === 0) return
        if (!target?.dariBaris && adaSumberManual) {
            toast.error(serverNonaktifAlasan ?? 'Preview server tidak bisa dipakai.')
            return
        }
        setMembuatPreviewServer(true)
        try {
            const preview = await buatPreviewServerApi(tujuan.kontrak.id, berkasIds, deskew)
            const blob = await ambilPdfPreviewServer(preview.token)
            if (previewGabunganUrl.current) URL.revokeObjectURL(previewGabunganUrl.current)
            const url = URL.createObjectURL(blob)
            previewGabunganUrl.current = url
            setPreviewGabungan({
                url,
                halaman: preview.halaman,
                ukuran: preview.ukuran,
                warnings: preview.warnings,
                halamanDideskew: preview.halaman_dideskew,
                token: preview.token,
                kontrakId: tujuan.kontrak.id,
                namaFile: tujuan.kontrak.namaFile,
                judul: tujuan.kontrak.judul,
                tidakAda: tujuan.tidakAda,
            })
        } catch (error) {
            toast.error(
                getApiErrorMessage(error, 'Gagal membuat preview buku kontrak di server'),
            )
        } finally {
            setMembuatPreviewServer(false)
        }
    }


    /** Buat buku kontrak di server dan langsung simpan, tanpa preview. */
    const buatSimpanLangsung = async (berkasIds: number[], target?: TargetServer, deskew = true) => {
        const tujuan = target ?? (kontrak ? { kontrak, tidakAda: kategoriTidakAda } : null)
        if (!tujuan || berkasIds.length === 0) return
        if (!target?.dariBaris && adaSumberManual) {
            toast.error(serverNonaktifAlasan ?? 'Jalur server tidak bisa dipakai.')
            return
        }
        setMembuatSimpanLangsung(true)
        try {
            const hasil = await buatSimpanLangsungServer(
                tujuan.kontrak.id,
                berkasIds,
                tujuan.kontrak.namaFile,
                deskew,
            )
            await queryClient.invalidateQueries({ queryKey: ['berkas'] })
            await queryClient.invalidateQueries({
                queryKey: ['buku-kontrak', 'susun-otomatis'],
            })
            await segarkanTabelKontrak()
            const teksDeskew = teksHalamanDideskew(hasil.halaman_dideskew)
            toast.success(
                `Buku kontrak ${tujuan.kontrak.judul} (${hasil.halaman} halaman, ${formatUkuran(hasil.ukuran)}) disimpan shared satu file untuk kontrak itu.${
                    teksDeskew ? ` ${teksDeskew}` : ''
                }${
                    tujuan.tidakAda.length > 0
                        ? ` Belum ada: ${tujuan.tidakAda.join(', ')}.`
                        : ''
                }`,
            )
            const { gagal, tetapTergabung } = pisahPeringatanBerkas(hasil.warnings)
            if (gagal.length > 0) {
                toast.warning(
                    `${gagal.length} berkas tidak ikut tergabung dan tidak tersimpan di buku kontrak.`,
                    {
                        description: gagal.map((w) => `${w.nama}: ${w.alasan}`).join('\n'),
                        duration: 15000,
                    },
                )
            }
            if (tetapTergabung.length > 0) {
                toast.info(
                    `${tetapTergabung.length} berkas tetap tergabung apa adanya (deskew dilewati) dan tersimpan di buku kontrak.`,
                    {
                        description: tetapTergabung
                            .map((w) => `${w.nama}: ${w.alasan}`)
                            .join('\n'),
                        duration: 15000,
                    },
                )
            }
        } catch (error) {
            toast.error(
                getApiErrorMessage(error, 'Gagal membuat dan menyimpan buku kontrak di server'),
            )
        } finally {
            setMembuatSimpanLangsung(false)
        }
    }

    /** Generate/Preview satu baris tabel dari susunan bawaan kontrak itu. */
    const aksiBarisTabel = async (
        aksi: AksiBarisBukuKontrak,
        terpilih: KontrakTerpilih,
        berkasIds: number[],
        tidakAda: string[],
    ) => {
        const target: TargetServer = { kontrak: terpilih, tidakAda, dariBaris: true }
        // Generate/Preview per baris tanpa dialog susunan: deskew selalu menyala.
        if (aksi === 'generate') await buatSimpanLangsung(berkasIds, target, true)
        else await buatPreviewServer(berkasIds, target, true)
    }

    /** Simpan preview server apa adanya jadi berkas shared kontrak. */
    const simpanDariPreviewServer = async () => {
        if (!previewGabungan?.token) return
        const { token, halaman, warnings, halamanDideskew } = previewGabungan
        const namaFile = previewGabungan.namaFile ?? kontrak?.namaFile
        if (!namaFile) return
        const tidakAda = previewGabungan.tidakAda ?? kategoriTidakAda
        setMenyimpan(true)
        try {
            await simpanPreviewServer(token, namaFile)
            await queryClient.invalidateQueries({ queryKey: ['berkas'] })
            await queryClient.invalidateQueries({
                queryKey: ['buku-kontrak', 'susun-otomatis'],
            })
            await segarkanTabelKontrak()
            tutupPreviewGabungan()
            const { gagal, tetapTergabung } = pisahPeringatanBerkas(warnings)
            const catatan = [
                teksHalamanDideskew(halamanDideskew) ?? '',
                tidakAda.length > 0 ? `Belum ada: ${tidakAda.join(', ')}.` : '',
                gagal.length > 0 ? `${gagal.length} berkas tidak ikut tergabung.` : '',
                tetapTergabung.length > 0
                    ? `${tetapTergabung.length} berkas tetap tergabung apa adanya (deskew dilewati).`
                    : '',
            ]
                .filter(Boolean)
                .join(' ')
            toast.success(
                `Buku kontrak${previewGabungan.judul ? ` ${previewGabungan.judul}` : ''} (${halaman} halaman) disimpan shared satu file untuk kontrak itu.${catatan ? ` ${catatan}` : ''}`,
            )
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal menyimpan buku kontrak'))
        } finally {
            setMenyimpan(false)
        }
    }

    const handleSimpan = async () => {
        if (!kontrak) {
            toast.error('Pilih kontrak dulu.')
            return
        }
        const { pilihan, total } = pilihanTerpilih()
        if (total === 0) {
            toast.error('Tidak ada halaman yang dipilih.')
            return
        }

        setMenyimpan(true)
        try {
            const bytes = await gabungkanPdf(sumber, pilihan)
            const file = new File([new Blob([bytes], { type: 'application/pdf' })], kontrak.namaFile, {
                type: 'application/pdf',
            })
            // Endpoint khusus buku kontrak: tanpa batas ukuran upload.
            await simpanBukuKontrak(kontrak.id, file)
            await queryClient.invalidateQueries({ queryKey: ['berkas'] })
            await segarkanTabelKontrak()
            toast.success(
                kategoriTidakAda.length > 0
                    ? `Buku kontrak (${total} halaman) disimpan shared untuk kontrak ini. Belum ada: ${kategoriTidakAda.join(', ')}.`
                    : `Buku kontrak (${total} halaman) disimpan shared untuk kontrak ini.`,
            )
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal menyimpan buku kontrak'))
        } finally {
            setMenyimpan(false)
        }
    }

    const dipilihAktif = dipilih !== null && !dikecualikan.has(kunciHalaman(dipilih.sumberId, dipilih.halaman))
    const namaSumberDipilih = dipilih ? sumber.find((s) => s.id === dipilih.sumberId)?.nama : undefined

    return (
        <PageContainer>
            <div className="space-y-4">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl md:text-3xl font-bold tracking-tight">
                        <BookOpen className="h-6 w-6 text-primary" />
                        Buku Kontrak
                    </h1>
                    <p className="text-muted-foreground text-sm md:text-base">
                        Tabel kontrak beserta kelengkapan sembilan kategori dan status buku kontraknya.
                        Generate atau Preview langsung per baris dari susunan bawaan, atau klik baris untuk
                        membuka susunan detail dan memilih berkasnya. Hasilnya digabung jadi satu PDF dan
                        disimpan shared satu file untuk kontrak itu. Upload dan pilih berkas manual tetap bisa.
                    </p>
                </div>

                <div className="space-y-2">
                    <p className="text-sm font-medium">Kontrak</p>
                    <TabelKontrakBukuKontrak
                        value={kontrak}
                        onChange={handleKontrakChange}
                        onAksiBaris={aksiBarisTabel}
                    />
                </div>

                {kontrak ? (
                    <PreviewSusunOtomatis
                        key={kontrak.id}
                        kontrakId={kontrak.id}
                        anggota={kontrak.anggota}
                        memuatPreview={membaca}
                        onMuat={(pilih) => void muatOtomatis(pilih)}
                        onPreviewServer={(pilih, deskew) => void buatPreviewServer(pilih.map((b) => b.id), undefined, deskew)}
                        membuatPreviewServer={membuatPreviewServer}
                        onBuatSimpanLangsung={(pilih, deskew) => void buatSimpanLangsung(pilih.map((b) => b.id), undefined, deskew)}
                        membuatSimpanLangsung={membuatSimpanLangsung}
                        serverNonaktifAlasan={serverNonaktifAlasan}
                        onTidakAda={setKategoriTidakAda}
                        className="rounded-lg border p-4"
                    />
                ) : null}

                <div className="flex flex-wrap items-center gap-3">
                    <Button variant="outline" className="gap-2" onClick={() => inputRef.current?.click()} disabled={membaca}>
                        {membaca ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        Upload file
                    </Button>
                    <Button
                        variant="outline"
                        className="gap-2"
                        onClick={() => setPickerOpen(true)}
                        disabled={membaca || kontrak === null}
                        title={kontrak === null ? 'Pilih kontrak dulu' : undefined}
                    >
                        <FolderOpen className="h-4 w-4" />
                        Pilih dari berkas kontrak
                    </Button>
                    <input
                        ref={inputRef}
                        type="file"
                        accept={EKSTENSI_DIDUKUNG.map((e) => `.${e}`).join(',')}
                        multiple
                        className="hidden"
                        onChange={(e) => void handleTambahFile(e.target.files)}
                    />
                    <span className="text-sm text-muted-foreground">
                        {sumber.length} berkas · {halamanDipilih} dari {totalHalaman} halaman dipilih
                    </span>
                </div>

                {sumber.length === 0 ? (
                    <p className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">
                        Belum ada berkas di preview. Muat dari preview susunan di atas, upload file, atau pilih dari
                        berkas kontrak untuk mulai.
                    </p>
                ) : (
                    <div className="flex h-[75vh] min-h-[480px] flex-col overflow-hidden rounded-lg border md:flex-row">
                        {/* Panel kiri: daftar halaman per berkas */}
                        <aside className="flex max-h-[40vh] w-full shrink-0 flex-col border-b md:max-h-none md:w-64 md:border-b-0 md:border-r">
                            <div className="flex items-center justify-between border-b px-3 py-2 text-sm font-medium">
                                <span>Halaman</span>
                                <Button variant="ghost" size="sm" onClick={sertakanSemua} className="h-7 px-2 text-xs">
                                    Sertakan semua
                                </Button>
                            </div>
                            <div className="flex-1 space-y-4 overflow-y-auto p-2">
                                {sumber.map((s, index) => (
                                    <section key={s.id} className="space-y-2">
                                        <div className="flex items-center justify-between gap-1">
                                            <p className="min-w-0 truncate text-xs font-semibold" title={s.nama}>
                                                {index + 1}. {s.nama}
                                            </p>
                                            <div className="flex shrink-0">
                                                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => pindah(index, -1)} disabled={index === 0} aria-label="Naikkan urutan">
                                                    <ArrowUp className="h-3 w-3" />
                                                </Button>
                                                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => pindah(index, 1)} disabled={index === sumber.length - 1} aria-label="Turunkan urutan">
                                                    <ArrowDown className="h-3 w-3" />
                                                </Button>
                                                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => hapusSumber(s.id)} aria-label="Hapus berkas">
                                                    <Trash2 className="h-3 w-3 text-destructive" />
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            {Array.from({ length: s.jumlahHalaman }, (_, h) => {
                                                const kunci = kunciHalaman(s.id, h)
                                                const aktif = !dikecualikan.has(kunci)
                                                const terpilih = dipilih?.sumberId === s.id && dipilih.halaman === h
                                                return (
                                                    <div
                                                        key={kunci}
                                                        role="button"
                                                        tabIndex={0}
                                                        onClick={() => setDipilih({ sumberId: s.id, halaman: h })}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter' || e.key === ' ') setDipilih({ sumberId: s.id, halaman: h })
                                                        }}
                                                        className={`cursor-pointer rounded-md border p-1 text-xs ${terpilih ? 'border-primary ring-1 ring-primary' : ''} ${aktif ? '' : 'opacity-40'}`}
                                                    >
                                                        <div className="flex aspect-[1/1.4] items-center justify-center overflow-hidden rounded bg-muted">
                                                            {thumbs[kunci] ? (
                                                                <img src={thumbs[kunci]} alt={`Halaman ${h + 1}`} className="h-full w-full object-contain" />
                                                            ) : (
                                                                <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                                                            )}
                                                        </div>
                                                        <div className="mt-1 flex items-center justify-between">
                                                            <span>Hal {h + 1}</span>
                                                            <input
                                                                type="checkbox"
                                                                checked={aktif}
                                                                onClick={(e) => e.stopPropagation()}
                                                                onChange={() => togglePilihan(s.id, h)}
                                                                aria-label={`Sertakan halaman ${h + 1}`}
                                                            />
                                                        </div>
                                                    </div>
                                                )
                                            })}
                                        </div>
                                    </section>
                                ))}
                            </div>
                        </aside>

                        {/* Panel kanan: pratinjau halaman yang dipilih */}
                        <section className="flex min-h-0 flex-1 flex-col">
                            <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
                                <p className="min-w-0 truncate text-sm font-medium">
                                    {dipilih
                                        ? `${namaSumberDipilih ?? ''} · halaman ${dipilih.halaman + 1} dari ${sumber.find((s) => s.id === dipilih.sumberId)?.jumlahHalaman ?? 0}`
                                        : 'Pilih halaman di panel kiri'}
                                </p>
                                <div className="flex shrink-0 items-center gap-1">
                                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => pindahPratinjau(-1)} disabled={indeksDipilih <= 0} aria-label="Halaman sebelumnya">
                                        <ChevronLeft className="h-4 w-4" />
                                    </Button>
                                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => pindahPratinjau(1)} disabled={indeksDipilih < 0 || indeksDipilih >= semuaHalaman.length - 1} aria-label="Halaman berikutnya">
                                        <ChevronRight className="h-4 w-4" />
                                    </Button>
                                    {dipilih ? (
                                        <Button
                                            variant={dipilihAktif ? 'outline' : 'default'}
                                            size="sm"
                                            className="ml-2 h-8"
                                            onClick={() => togglePilihan(dipilih.sumberId, dipilih.halaman)}
                                        >
                                            {dipilihAktif ? 'Keluarkan halaman' : 'Sertakan halaman'}
                                        </Button>
                                    ) : null}
                                </div>
                            </div>
                            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-muted/40 p-4">
                                {!dipilih ? (
                                    <p className="text-sm text-muted-foreground">Belum ada halaman yang dipilih.</p>
                                ) : pratinjauMemuat || !pratinjau ? (
                                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                ) : (
                                    <img
                                        src={pratinjau}
                                        alt={`Pratinjau halaman ${dipilih.halaman + 1}`}
                                        className={`max-h-full max-w-full bg-white shadow ${dipilihAktif ? '' : 'opacity-40'}`}
                                    />
                                )}
                            </div>
                        </section>
                    </div>
                )}

                <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                    <Button
                        variant="outline"
                        onClick={() => void buatPreviewGabungan()}
                        disabled={membuatPreview || sumber.length === 0}
                        className="gap-2"
                    >
                        {membuatPreview ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
                        Preview hasil gabungan
                    </Button>
                    <Button onClick={handleSimpan} disabled={menyimpan || sumber.length === 0} className="gap-2">
                        {menyimpan ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        Gabungkan & simpan ke berkas
                    </Button>
                </div>
            </div>

            <BerkasPdfPicker
                open={pickerOpen}
                onOpenChange={setPickerOpen}
                kontrakId={kontrak?.id ?? null}
                onPilih={(pilih) => void ambilDariBerkas(pilih)}
            />

            <PreviewGabunganDialog
                url={previewGabungan?.url ?? null}
                jumlahHalaman={previewGabungan?.halaman ?? 0}
                ukuran={previewGabungan?.ukuran}
                warnings={previewGabungan?.warnings}
                halamanDideskew={previewGabungan?.halamanDideskew}
                onSimpan={
                    previewGabungan?.token
                        ? () => void simpanDariPreviewServer()
                        : undefined
                }
                menyimpan={menyimpan}
                onTutup={tutupPreviewGabungan}
            />
        </PageContainer>
    )
}
