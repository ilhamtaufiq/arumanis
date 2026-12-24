import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import {
    ArrowDown,
    ArrowUp,
    BookOpen,
    ChevronLeft,
    ChevronRight,
    Eye,
    FolderOpen,
    RefreshCw,
    Save,
    Trash2,
    Upload,
} from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { getApiErrorMessage } from '@/lib/api-error-message'
import type { Berkas } from '@/features/berkas/types'
import { normalizeStorageUrl } from '@/features/foto/lib/foto-url'
import { gabungkanPdf, type PilihanHalaman, type SumberPdf } from '@/features/buku-kontrak/lib/pdf-utils'
import { renderThumbnail } from '@/features/buku-kontrak/lib/pdf-thumbnail'
import {
    didukung,
    EKSTENSI_DIDUKUNG,
    siapkanFileKonversi,
    ubahKePdf,
} from '@/features/buku-kontrak/lib/convert-to-pdf'
import { unduhBerkasJadiSumber } from '@/features/buku-kontrak/lib/muat-sumber'
import { simpanBukuKontrak } from '@/features/buku-kontrak/lib/simpan'
import {
    ambilPdfPreviewServer,
    buatPreviewServer as buatPreviewServerApi,
    buatSimpanLangsungServer,
    formatUkuran,
    simpanPreviewServer,
    type PeringatanBerkas,
} from '@/features/buku-kontrak/lib/server-preview'
import { BerkasPdfPicker } from '@/features/buku-kontrak/components/BerkasPdfPicker'
import { PreviewGabunganDialog } from '@/features/buku-kontrak/components/PreviewGabunganDialog'
import { PreviewSusunOtomatis } from '@/features/buku-kontrak/components/PreviewSusunOtomatis'
import {
    PekerjaanPicker,
    type PekerjaanTerpilih,
} from '@/features/buku-kontrak/components/PekerjaanPicker'
import { PlusShell } from '@/features/plus/plus-shell'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import { angka, useJudulPlus } from '@/features/plus/format'
import { PenolakanAdminPlus } from '@/features/plus/lapangan-shared'
import { usePeranPlus } from '@/features/plus/lapangan-hooks'

export type PlusBukuKontrakSearch = {
    bidang?: string
}


const kunciHalaman = (sumberId: string, halaman: number) => `${sumberId}:${halaman}`

type Pilihan = { sumberId: string; halaman: number }

/**
 * Buku Kontrak di arumanis+ (klasik /buku-kontrak) — khusus admin, sama
 * seperti route klasiknya (`requireAdmin`). Admin melihat seluruh bidang,
 * jadi pemilih pekerjaan tujuan tidak disaring bidang. Logika gabung PDF,
 * konversi berkas, thumbnail, susunan otomatis, preview gabungan, dan kedua
 * picker klasik dipakai ulang; halaman ini hanya shell/desain plus di
 * sekelilingnya.
 */
export function PlusBukuKontrak({ search }: { search: PlusBukuKontrakSearch }) {
    useJudulPlus('arumanis+ — Buku Kontrak')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const { isAdmin } = usePeranPlus()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)

    const queryClient = useQueryClient()
    const inputRef = useRef<HTMLInputElement>(null)
    const [sumber, setSumber] = useState<SumberPdf[]>([])
    const [dikecualikan, setDikecualikan] = useState<Set<string>>(new Set())
    const [thumbs, setThumbs] = useState<Record<string, string>>({})
    const [dipilih, setDipilih] = useState<Pilihan | null>(null)
    const [pratinjau, setPratinjau] = useState<string | null>(null)
    const [pratinjauMemuat, setPratinjauMemuat] = useState(false)
    const [pekerjaan, setPekerjaan] = useState<PekerjaanTerpilih | null>(null)
    const [membaca, setMembaca] = useState(false)
    const [menyimpan, setMenyimpan] = useState(false)
    const [pickerOpen, setPickerOpen] = useState(false)
    const [kategoriTidakAda, setKategoriTidakAda] = useState<string[]>([])
    const [previewGabungan, setPreviewGabungan] = useState<{
        url: string
        halaman: number
        ukuran?: number
        warnings?: PeringatanBerkas[]
        token?: string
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

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/buku-kontrak',
            search: { bidang: aktif ?? undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    // Render thumbnail satu per satu di latar belakang (sama seperti klasik).
    const sudahDirender = useRef<Set<string>>(new Set())
    useEffect(() => {
        if (!isAdmin) return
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
    }, [isAdmin, sumber])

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

    const semuaHalaman = useMemo(
        () =>
            sumber.flatMap((s) =>
                Array.from({ length: s.jumlahHalaman }, (_, h) => ({
                    sumberId: s.id,
                    halaman: h,
                })),
            ),
        [sumber],
    )
    const indeksDipilih = dipilih
        ? semuaHalaman.findIndex(
              (p) => p.sumberId === dipilih.sumberId && p.halaman === dipilih.halaman,
          )
        : -1
    const pindahPratinjau = (arah: -1 | 1) => {
        const j = indeksDipilih + arah
        if (j >= 0 && j < semuaHalaman.length) setDipilih(semuaHalaman[j])
    }

    const totalHalaman = sumber.reduce((a, s) => a + s.jumlahHalaman, 0)
    const halamanDipilih = sumber.reduce(
        (a, s) =>
            a +
            Array.from({ length: s.jumlahHalaman }, (_, h) => h).filter(
                (h) => !dikecualikan.has(kunciHalaman(s.id, h)),
            ).length,
        0,
    )

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        void navigate({
            to: '/plus/buku-kontrak',
            search: { bidang: aktif === bersih ? undefined : bersih },
        })
    }

    if (!isAdmin) {
        return (
            <PlusShell nav='buku-kontrak' aktif={aktif} onToggleBidang={pilihBidang} tanpaGerbang>
                <header className='plus-hero plus-hero-ringkas'>
                    <div>
                        <h1>Buku Kontrak</h1>
                        <p>
                            Tambahkan beberapa berkas, atur urutan dan halaman, lalu simpan hasil
                            gabungannya sebagai berkas pekerjaan.
                        </p>
                    </div>
                </header>
                <PenolakanAdminPlus
                    judul='Buku Kontrak khusus admin'
                    alasan='Sama seperti halaman klasiknya, Buku Kontrak di arumanis+ hanya untuk admin karena hasil gabungannya disimpan sebagai berkas pekerjaan mana pun lintas bidang.'
                />
            </PlusShell>
        )
    }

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

    const ambilDariBerkas = async (pilih: Berkas[]) => {
        setMembaca(true)
        const files: File[] = []
        try {
            for (const b of pilih) {
                const nama = b.original_name || b.file_name || `berkas_${b.id}`
                try {
                    const res = await fetch(normalizeStorageUrl(b.berkas_url), { credentials: 'include' })
                    if (!res.ok) throw new Error(`status ${res.status}`)
                    files.push(
                        await siapkanFileKonversi(await res.blob(), nama, b.mime_type, b.file_name),
                    )
                } catch {
                    toast.error(`${nama} tidak bisa diunduh.`)
                }
            }
        } finally {
            setMembaca(false)
        }
        await tambahFile(files)
    }

    /** Ganti pekerjaan: sumber otomatis pekerjaan lama dibuang, manual tetap. */
    const handlePekerjaanChange = (baru: PekerjaanTerpilih) => {
        if (pekerjaan && pekerjaan.id !== baru.id && sumberOtomatisIds.current.size > 0) {
            const otomatis = sumberOtomatisIds.current
            setSumber((s) => s.filter((x) => !otomatis.has(x.id)))
            setDikecualikan((d) => new Set([...d].filter((k) => !otomatis.has(k.split(':')[0]))))
            setDipilih((p) => (p && otomatis.has(p.sumberId) ? null : p))
            sumberOtomatisIds.current = new Set()
        }
        setKategoriTidakAda([])
        setPekerjaan(baru)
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

    /** Gabungkan berkas tercentang di server dan tampilkan preview-nya. */
    const buatPreviewServer = async (pilih: Berkas[]) => {
        if (!pekerjaan || pilih.length === 0) return
        if (adaSumberManual) {
            toast.error(serverNonaktifAlasan ?? 'Preview server tidak bisa dipakai.')
            return
        }
        setMembuatPreviewServer(true)
        try {
            const preview = await buatPreviewServerApi(
                pekerjaan.id,
                pilih.map((b) => b.id),
            )
            const blob = await ambilPdfPreviewServer(preview.token)
            if (previewGabunganUrl.current) URL.revokeObjectURL(previewGabunganUrl.current)
            const url = URL.createObjectURL(blob)
            previewGabunganUrl.current = url
            setPreviewGabungan({
                url,
                halaman: preview.halaman,
                ukuran: preview.ukuran,
                warnings: preview.warnings,
                token: preview.token,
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
    const buatSimpanLangsung = async (pilih: Berkas[]) => {
        if (!pekerjaan || pilih.length === 0) return
        if (adaSumberManual) {
            toast.error(serverNonaktifAlasan ?? 'Jalur server tidak bisa dipakai.')
            return
        }
        setMembuatSimpanLangsung(true)
        try {
            const hasil = await buatSimpanLangsungServer(
                pekerjaan.id,
                pilih.map((b) => b.id),
                `Buku Kontrak - ${pekerjaan.nama}.pdf`,
            )
            await queryClient.invalidateQueries({ queryKey: ['berkas'] })
            await queryClient.invalidateQueries({
                queryKey: ['buku-kontrak', 'susun-otomatis'],
            })
            toast.success(
                `Buku kontrak (${hasil.halaman} halaman, ${formatUkuran(hasil.ukuran)}) disimpan di berkas pekerjaan.${
                    kategoriTidakAda.length > 0
                        ? ` Belum ada: ${kategoriTidakAda.join(', ')}.`
                        : ''
                }`,
            )
            if (hasil.warnings.length > 0) {
                toast.warning(
                    `${hasil.warnings.length} berkas tidak ikut tergabung dan tidak tersimpan di buku kontrak.`,
                    {
                        description: hasil.warnings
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

    /** Simpan preview server apa adanya jadi berkas pekerjaan. */
    const simpanDariPreviewServer = async () => {
        if (!pekerjaan || !previewGabungan?.token) return
        const { token, halaman, warnings } = previewGabungan
        setMenyimpan(true)
        try {
            await simpanPreviewServer(token, `Buku Kontrak - ${pekerjaan.nama}.pdf`)
            await queryClient.invalidateQueries({ queryKey: ['berkas'] })
            await queryClient.invalidateQueries({
                queryKey: ['buku-kontrak', 'susun-otomatis'],
            })
            tutupPreviewGabungan()
            const catatan = [
                kategoriTidakAda.length > 0
                    ? `Belum ada: ${kategoriTidakAda.join(', ')}.`
                    : '',
                warnings && warnings.length > 0
                    ? `${warnings.length} berkas tidak ikut tergabung.`
                    : '',
            ]
                .filter(Boolean)
                .join(' ')
            toast.success(
                `Buku kontrak (${halaman} halaman) disimpan di berkas pekerjaan.${catatan ? ` ${catatan}` : ''}`,
            )
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal menyimpan buku kontrak'))
        } finally {
            setMenyimpan(false)
        }
    }

    const handleSimpan = async () => {
        if (!pekerjaan) {
            toast.error('Pilih pekerjaan tujuan dulu.')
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
            const file = new File(
                [new Blob([bytes], { type: 'application/pdf' })],
                `Buku Kontrak - ${pekerjaan.nama}.pdf`,
                { type: 'application/pdf' },
            )
            // Endpoint khusus buku kontrak: tanpa batas ukuran upload.
            await simpanBukuKontrak(pekerjaan.id, file)
            await queryClient.invalidateQueries({ queryKey: ['berkas'] })
            toast.success(
                kategoriTidakAda.length > 0
                    ? `Buku kontrak (${total} halaman) disimpan di berkas pekerjaan. Belum ada: ${kategoriTidakAda.join(', ')}.`
                    : `Buku kontrak (${total} halaman) disimpan di berkas pekerjaan.`,
            )
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal menyimpan buku kontrak'))
        } finally {
            setMenyimpan(false)
        }
    }

    const dipilihAktif =
        dipilih !== null && !dikecualikan.has(kunciHalaman(dipilih.sumberId, dipilih.halaman))
    const namaSumberDipilih = dipilih
        ? sumber.find((s) => s.id === dipilih.sumberId)?.nama
        : undefined

    return (
        <PlusShell
            nav='buku-kontrak'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Buku Kontrak</b>
                    <span>
                        {angka(sumber.length)} berkas · {angka(halamanDipilih)} dari{' '}
                        {angka(totalHalaman)} halaman dipilih
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>
                        <BookOpen size={24} aria-hidden='true' /> Buku Kontrak
                    </h1>
                    <p>
                        Pilih pekerjaan, berkasnya dicari otomatis sesuai urutan buku kontrak untuk
                        di-preview, lalu digabung jadi satu PDF dan disimpan sebagai berkas pekerjaan.
                        Khusus admin, seluruh bidang.
                    </p>
                </div>
            </header>

            <section className='plus-card' aria-label='Pekerjaan tujuan dan sumber berkas'>
                <div className='plus-seksi-judul'>
                    <div>
                        <h2>Pekerjaan Tujuan</h2>
                        <p>Buku kontrak hasil gabungan disimpan ke berkas pekerjaan ini.</p>
                    </div>
                </div>
                <PekerjaanPicker value={pekerjaan} onChange={handlePekerjaanChange} />
                <div className='plus-aksi-bawah' style={{ marginTop: 16 }}>
                    <button
                        type='button'
                        className='plus-btn'
                        onClick={() => inputRef.current?.click()}
                        disabled={membaca}
                    >
                        {membaca ? (
                            <RefreshCw size={15} className='plus-putar' aria-hidden='true' />
                        ) : (
                            <Upload size={15} aria-hidden='true' />
                        )}
                        Upload file
                    </button>
                    <button
                        type='button'
                        className='plus-btn'
                        onClick={() => setPickerOpen(true)}
                        disabled={membaca || pekerjaan === null}
                        title={pekerjaan === null ? 'Pilih pekerjaan tujuan dulu' : undefined}
                    >
                        <FolderOpen size={15} aria-hidden='true' />
                        Pilih dari berkas pekerjaan
                    </button>
                    <input
                        ref={inputRef}
                        type='file'
                        accept={EKSTENSI_DIDUKUNG.map((e) => `.${e}`).join(',')}
                        multiple
                        className='plus-sr-only'
                        aria-label='Upload file sumber buku kontrak'
                        onChange={(e) => {
                            const daftar = e.target.files ? Array.from(e.target.files) : []
                            void tambahFile(daftar)
                            e.target.value = ''
                        }}
                    />
                    <span className='plus-cell-sub' aria-live='polite'>
                        {angka(sumber.length)} berkas · {angka(halamanDipilih)} dari{' '}
                        {angka(totalHalaman)} halaman dipilih
                    </span>
                </div>
            </section>

            {pekerjaan ? (
                <section className='plus-card' aria-label='Susunan otomatis buku kontrak'>
                    <PreviewSusunOtomatis
                        key={`${pekerjaan.id}-${pekerjaan.konsolidasi?.kontrakId ?? 0}`}
                        pekerjaanId={pekerjaan.id}
                        konsolidasi={pekerjaan.konsolidasi ?? null}
                        memuatPreview={membaca}
                        onMuat={(pilih) => void muatOtomatis(pilih)}
                        onPreviewServer={(pilih) => void buatPreviewServer(pilih)}
                        membuatPreviewServer={membuatPreviewServer}
                        onBuatSimpanLangsung={(pilih) => void buatSimpanLangsung(pilih)}
                        membuatSimpanLangsung={membuatSimpanLangsung}
                        serverNonaktifAlasan={serverNonaktifAlasan}
                        onTidakAda={setKategoriTidakAda}
                    />
                </section>
            ) : null}

            <section className='plus-card' aria-label='Susun halaman buku kontrak'>
                {sumber.length === 0 ? (
                    <div className='plus-empty'>
                        <p>
                            Belum ada berkas di preview. Muat dari preview susunan di atas, upload
                            file, atau pilih dari berkas pekerjaan untuk mulai.
                        </p>
                    </div>
                ) : (
                    <div className='plus-buku-grid'>
                        <aside className='plus-buku-sisi' aria-label='Daftar halaman per berkas'>
                            <div className='plus-seksi-judul' style={{ marginBottom: 0 }}>
                                <h2 style={{ fontSize: 15 }}>Halaman</h2>
                                <button
                                    type='button'
                                    className='plus-btn plus-btn-kecil'
                                    onClick={() => setDikecualikan(new Set())}
                                >
                                    Sertakan semua
                                </button>
                            </div>
                            {sumber.map((s, index) => (
                                <section key={s.id} aria-label={s.nama}>
                                    <div
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 6,
                                            marginBottom: 8,
                                        }}
                                    >
                                        <b
                                            style={{
                                                minWidth: 0,
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                                fontSize: 12.5,
                                            }}
                                            title={s.nama}
                                        >
                                            {index + 1}. {s.nama}
                                        </b>
                                        <span className='plus-aksi-baris'>
                                            <button
                                                type='button'
                                                className='plus-ikon-btn'
                                                onClick={() => pindah(index, -1)}
                                                disabled={index === 0}
                                                aria-label={`Naikkan urutan ${s.nama}`}
                                            >
                                                <ArrowUp size={15} aria-hidden='true' />
                                            </button>
                                            <button
                                                type='button'
                                                className='plus-ikon-btn'
                                                onClick={() => pindah(index, 1)}
                                                disabled={index === sumber.length - 1}
                                                aria-label={`Turunkan urutan ${s.nama}`}
                                            >
                                                <ArrowDown size={15} aria-hidden='true' />
                                            </button>
                                            <button
                                                type='button'
                                                className='plus-ikon-btn bahaya'
                                                onClick={() => hapusSumber(s.id)}
                                                aria-label={`Hapus berkas ${s.nama}`}
                                            >
                                                <Trash2 size={15} aria-hidden='true' />
                                            </button>
                                        </span>
                                    </div>
                                    <div className='plus-buku-halaman'>
                                        {Array.from({ length: s.jumlahHalaman }, (_, h) => {
                                            const kunci = kunciHalaman(s.id, h)
                                            const aktifHalaman = !dikecualikan.has(kunci)
                                            const terpilih =
                                                dipilih?.sumberId === s.id && dipilih.halaman === h
                                            return (
                                                <button
                                                    key={kunci}
                                                    type='button'
                                                    className={`plus-buku-kartu${terpilih ? ' terpilih' : ''}${aktifHalaman ? '' : ' dikeluarkan'}`}
                                                    onClick={() => setDipilih({ sumberId: s.id, halaman: h })}
                                                    aria-label={`Pratinjau halaman ${h + 1} ${s.nama}`}
                                                    aria-pressed={terpilih}
                                                >
                                                    {thumbs[kunci] ? (
                                                        <img src={thumbs[kunci]} alt='' />
                                                    ) : (
                                                        <span
                                                            style={{
                                                                display: 'flex',
                                                                aspectRatio: '1 / 1.4',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                            }}
                                                        >
                                                            <RefreshCw
                                                                size={16}
                                                                className='plus-putar'
                                                                aria-hidden='true'
                                                            />
                                                        </span>
                                                    )}
                                                    <span className='plus-buku-kartu-kaki'>
                                                        <span>Hal {h + 1}</span>
                                                        <input
                                                            type='checkbox'
                                                            className='plus-centang-besar'
                                                            checked={aktifHalaman}
                                                            onClick={(e) => e.stopPropagation()}
                                                            onChange={() => togglePilihan(s.id, h)}
                                                            aria-label={`Sertakan halaman ${h + 1} ${s.nama}`}
                                                        />
                                                    </span>
                                                </button>
                                            )
                                        })}
                                    </div>
                                </section>
                            ))}
                        </aside>

                        <section className='plus-buku-pratinjau' aria-label='Pratinjau halaman'>
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                    borderBottom: '1px solid var(--p-line)',
                                    padding: '10px 14px',
                                }}
                            >
                                <b
                                    style={{
                                        minWidth: 0,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                        fontSize: 13.5,
                                    }}
                                >
                                    {dipilih
                                        ? `${namaSumberDipilih ?? ''} · halaman ${dipilih.halaman + 1} dari ${sumber.find((s) => s.id === dipilih.sumberId)?.jumlahHalaman ?? 0}`
                                        : 'Pilih halaman di panel kiri'}
                                </b>
                                <span className='plus-aksi-baris'>
                                    <button
                                        type='button'
                                        className='plus-ikon-btn'
                                        onClick={() => pindahPratinjau(-1)}
                                        disabled={indeksDipilih <= 0}
                                        aria-label='Halaman sebelumnya'
                                    >
                                        <ChevronLeft size={16} aria-hidden='true' />
                                    </button>
                                    <button
                                        type='button'
                                        className='plus-ikon-btn'
                                        onClick={() => pindahPratinjau(1)}
                                        disabled={
                                            indeksDipilih < 0 ||
                                            indeksDipilih >= semuaHalaman.length - 1
                                        }
                                        aria-label='Halaman berikutnya'
                                    >
                                        <ChevronRight size={16} aria-hidden='true' />
                                    </button>
                                    {dipilih ? (
                                        <button
                                            type='button'
                                            className={`plus-btn plus-btn-kecil${dipilihAktif ? '' : ' plus-btn-primary'}`}
                                            onClick={() => togglePilihan(dipilih.sumberId, dipilih.halaman)}
                                        >
                                            {dipilihAktif ? 'Keluarkan halaman' : 'Sertakan halaman'}
                                        </button>
                                    ) : null}
                                </span>
                            </div>
                            <div className='plus-buku-pratinjau-isi'>
                                {!dipilih ? (
                                    <p className='plus-cell-sub'>Belum ada halaman yang dipilih.</p>
                                ) : pratinjauMemuat || !pratinjau ? (
                                    <RefreshCw size={22} className='plus-putar' aria-hidden='true' />
                                ) : (
                                    <img
                                        src={pratinjau}
                                        alt={`Pratinjau halaman ${dipilih.halaman + 1}`}
                                        className={dipilihAktif ? undefined : 'dikeluarkan'}
                                    />
                                )}
                            </div>
                        </section>
                    </div>
                )}
                <div className='plus-form-aksi' style={{ marginTop: 16 }}>
                    <button
                        type='button'
                        className='plus-btn'
                        onClick={() => void buatPreviewGabungan()}
                        disabled={membuatPreview || sumber.length === 0}
                    >
                        {membuatPreview ? (
                            <RefreshCw size={15} className='plus-putar' aria-hidden='true' />
                        ) : (
                            <Eye size={15} aria-hidden='true' />
                        )}
                        Preview hasil gabungan
                    </button>
                    <button
                        type='button'
                        className='plus-btn plus-btn-primary'
                        onClick={() => void handleSimpan()}
                        disabled={menyimpan || sumber.length === 0}
                    >
                        {menyimpan ? (
                            <RefreshCw size={15} className='plus-putar' aria-hidden='true' />
                        ) : (
                            <Save size={15} aria-hidden='true' />
                        )}
                        Gabungkan &amp; simpan ke berkas
                    </button>
                </div>
            </section>

            <BerkasPdfPicker
                open={pickerOpen}
                onOpenChange={setPickerOpen}
                pekerjaanId={pekerjaan?.id ?? null}
                onPilih={(pilih) => void ambilDariBerkas(pilih)}
            />

            <PreviewGabunganDialog
                url={previewGabungan?.url ?? null}
                jumlahHalaman={previewGabungan?.halaman ?? 0}
                ukuran={previewGabungan?.ukuran}
                warnings={previewGabungan?.warnings}
                onSimpan={
                    previewGabungan?.token
                        ? () => void simpanDariPreviewServer()
                        : undefined
                }
                menyimpan={menyimpan}
                onTutup={tutupPreviewGabungan}
            />
        </PlusShell>
    )
}
