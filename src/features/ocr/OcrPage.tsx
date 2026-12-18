import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { FileUp, Loader2, ScanText } from 'lucide-react'

import { getApiErrorMessage } from '@/lib/api-error-message'
import { Button } from '@/components/ui/button'
import PageContainer from '@/components/layout/page-container'
import type { JenisOcr } from './api'
import {
    ekstrakDokumenTerpadu,
    ekstrakPdfLewatVlm,
    jenisBerkas,
    VLM_MAX_HALAMAN,
    type HasilEkstrakTerpadu,
    type JalurEkstrak,
} from './lib/ekstrak-terpadu'
import { buatPrefillKontrak } from './lib/prefill-kontrak'

const LABEL_FIELD: Record<string, string> = {
    nomor_spk: 'Nomor SPK',
    tanggal_spk: 'Tanggal SPK',
    nilai_kontrak: 'Nilai Kontrak',
    pelaksana: 'Pelaksana',
    waktu_pelaksanaan: 'Waktu Pelaksanaan',
    lokasi: 'Lokasi',
    sumber_dana: 'Sumber Dana',
}

const LABEL_JALUR: Record<JalurEkstrak, string> = {
    prasasti: 'teks digital PDF (prasasti)',
    'vlm-gambar': 'model VLM dari gambar',
    'vlm-render-pdf': 'model VLM dari render halaman PDF',
}

const formatAngka = (nilai: number) =>
    nilai.toLocaleString('id-ID', { maximumFractionDigits: 2 })

/**
 * Ekstrak Dokumen terpadu: PDF digital dibaca prasasti, PDF scan dirender
 * lalu dibaca model VLM lokal, gambar langsung ke VLM. Hasil SPK bisa
 * mengisi form kontrak, hasil nego ditampilkan sebagai tabel item.
 */
export default function OcrPage() {
    const navigate = useNavigate()
    const [file, setFile] = useState<File | null>(null)
    const [preview, setPreview] = useState<string | null>(null)
    const [jenis, setJenis] = useState<JenisOcr>('teks')
    const [loading, setLoading] = useState(false)
    const [status, setStatus] = useState<string | null>(null)
    const [hasil, setHasil] = useState<HasilEkstrakTerpadu | null>(null)
    const [error, setError] = useState<string | null>(null)
    const inputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        if (!file || jenisBerkas(file) !== 'gambar') {
            setPreview(null)
            return
        }
        const url = URL.createObjectURL(file)
        setPreview(url)
        return () => URL.revokeObjectURL(url)
    }, [file])

    const pilihFile = (f: File | null) => {
        setFile(f)
        setHasil(null)
        setError(null)
        setStatus(null)
    }

    const jalankan = async (proses: () => Promise<HasilEkstrakTerpadu>) => {
        setLoading(true)
        setError(null)
        try {
            setHasil(await proses())
        } catch (e) {
            setError(getApiErrorMessage(e, 'Gagal memproses dokumen'))
        } finally {
            setLoading(false)
            setStatus(null)
        }
    }

    const proses = () => {
        if (!file) return
        setHasil(null)
        void jalankan(() => ekstrakDokumenTerpadu(file, jenis, {}, setStatus))
    }

    // PDF digital jenis SPK: teks prasasti ditampilkan apa adanya; field
    // terstruktur hanya bila pengguna meminta model membaca halamannya.
    const bacaFieldSpkDenganModel = () => {
        if (!file) return
        void jalankan(() => ekstrakPdfLewatVlm(file, 'spk', {}, setStatus))
    }

    const fields = hasil?.fields ? Object.entries(hasil.fields) : []
    const prefill = hasil?.jenis === 'spk' ? buatPrefillKontrak(hasil.fields) : {}
    const adaPrefill = Object.keys(prefill).length > 0
    const nego = hasil?.jenis === 'nego' ? hasil.nego : null

    return (
        <PageContainer>
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 lg:max-w-5xl xl:max-w-6xl">
                <div className="flex items-center gap-2">
                    <ScanText className="h-5 w-5" />
                    <h1 className="text-xl font-semibold">Ekstrak dokumen</h1>
                </div>
                <p className="text-sm text-muted-foreground">
                    Unggah PDF atau foto dokumen (JPEG/PNG). PDF digital dibaca dari teksnya langsung;
                    PDF hasil scan dan gambar dibaca model lokal di server (maks {VLM_MAX_HALAMAN} halaman
                    pertama untuk PDF scan). Kolom yang kosong/terpotong ditandai tidak terbaca.
                </p>

                <div className="flex flex-col gap-3 rounded-lg border p-4">
                    <input
                        ref={inputRef}
                        type="file"
                        accept="application/pdf,image/jpeg,image/png"
                        className="hidden"
                        onChange={(e) => pilihFile(e.target.files?.[0] ?? null)}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
                            <FileUp className="mr-2 h-4 w-4" />
                            Pilih berkas
                        </Button>
                        <span className="min-w-0 break-all text-sm text-muted-foreground">
                            {file ? `${file.name} (${Math.round(file.size / 1024)} KB)` : 'Belum ada berkas'}
                        </span>
                    </div>

                    {preview ? (
                        <img src={preview} alt="Pratinjau" className="max-h-72 max-w-full rounded border object-contain" />
                    ) : null}

                    <div className="flex flex-wrap items-center gap-3">
                        <label className="text-sm font-medium" htmlFor="jenis-ekstrak">
                            Jenis
                        </label>
                        <select
                            id="jenis-ekstrak"
                            value={jenis}
                            onChange={(e) => setJenis(e.target.value as JenisOcr)}
                            className="h-9 max-w-full rounded-md border bg-background px-2 text-sm"
                        >
                            <option value="teks">Teks bebas (semua yang tertulis)</option>
                            <option value="spk">Dokumen kontrak / SPK (field terstruktur)</option>
                            <option value="nego">Hasil nego / RAB (tabel item)</option>
                        </select>
                        <Button type="button" onClick={proses} disabled={!file || loading}>
                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            Ekstrak
                        </Button>
                        {loading && status ? (
                            <span className="min-w-0 break-all text-sm text-muted-foreground">{status}</span>
                        ) : null}
                    </div>
                </div>

                {error ? <div className="rounded-md border border-red-300 p-3 text-sm text-red-700">{error}</div> : null}

                {hasil ? (
                    <div className="flex flex-col gap-3 rounded-lg border p-4">
                        <div className="text-xs text-muted-foreground">
                            selesai dalam {(hasil.ms / 1000).toFixed(1)} detik · jenis {hasil.jenis} · jalur{' '}
                            {LABEL_JALUR[hasil.jalur]}
                            {hasil.jalur === 'vlm-render-pdf' && hasil.totalHalaman !== null
                                ? ` (${hasil.halamanDiproses} dari ${hasil.totalHalaman} halaman)`
                                : ''}
                            {hasil.jalur === 'prasasti' && hasil.totalHalaman !== null
                                ? ` (${hasil.totalHalaman} halaman)`
                                : ''}
                        </div>

                        {hasil.terpotong ? (
                            <div className="rounded-md border border-amber-300 p-3 text-sm text-amber-800">
                                Keluaran model terpotong batas token; hasil bisa tidak lengkap. Periksa
                                dokumen aslinya sebelum memakai hasil ini.
                            </div>
                        ) : null}
                        {hasil.peringatan.map((pesan) => (
                            <div key={pesan} className="rounded-md border border-amber-300 p-3 text-sm text-amber-800">
                                {pesan}
                            </div>
                        ))}

                        {hasil.jenis === 'spk' && hasil.jalur === 'prasasti' ? (
                            <div className="flex flex-col gap-2 rounded-md border p-3 text-sm">
                                <p>
                                    PDF ini punya teks digital, jadi isinya ditampilkan apa adanya di bawah.
                                    Field terstruktur (nomor SPK, tanggal, nilai) hanya bisa dibaca model
                                    dari gambar halaman; jalankan bila ingin mengisi form kontrak otomatis.
                                    Hasil teks di bawah akan diganti hasil baca model (maks {VLM_MAX_HALAMAN}{' '}
                                    halaman pertama).
                                </p>
                                <div>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={bacaFieldSpkDenganModel}
                                        disabled={loading}
                                    >
                                        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                        Baca field terstruktur dengan model
                                    </Button>
                                </div>
                            </div>
                        ) : null}

                        {fields.length > 0 ? (
                            <>
                                <table className="w-full table-fixed text-sm sm:table-auto">
                                    <tbody>
                                        {fields.map(([k, v]) => (
                                            <tr key={k} className="border-b last:border-0">
                                                <td className="w-32 break-words py-1.5 pr-2 align-top font-medium sm:w-44">
                                                    {LABEL_FIELD[k] ?? k}
                                                </td>
                                                <td className="break-words py-1.5">
                                                    {v ?? <span className="text-muted-foreground">tidak terbaca</span>}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {adaPrefill ? (
                                    <div className="flex flex-wrap items-center gap-3">
                                        <Button
                                            type="button"
                                            onClick={() => void navigate({ to: '/kontrak/new', search: prefill })}
                                        >
                                            Isi form kontrak
                                        </Button>
                                        <span className="text-xs text-muted-foreground">
                                            Nomor SPK, tanggal, dan nilai yang terbaca menjadi nilai awal form;
                                            periksa dan lengkapi sebelum menyimpan.
                                        </span>
                                    </div>
                                ) : (
                                    <p className="text-xs text-muted-foreground">
                                        Tidak ada field yang cukup terbaca untuk mengisi form kontrak otomatis.
                                    </p>
                                )}
                            </>
                        ) : null}

                        {nego && nego.items.length > 0 ? (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="border-b text-left">
                                                <th className="py-1.5 pr-2 font-medium">Uraian</th>
                                                <th className="py-1.5 pr-2 font-medium">Satuan</th>
                                                <th className="py-1.5 pr-2 text-right font-medium">Volume</th>
                                                <th className="py-1.5 pr-2 text-right font-medium">Harga satuan</th>
                                                <th className="py-1.5 text-right font-medium">Jumlah</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {nego.items.map((item, i) => (
                                                <tr key={`${item.uraian}-${i}`} className="border-b last:border-0">
                                                    <td className="py-1.5 pr-2">
                                                        {item.uraian}
                                                        <span className="block text-xs text-muted-foreground">{item.grup}</span>
                                                    </td>
                                                    <td className="py-1.5 pr-2">{item.satuan}</td>
                                                    <td className="py-1.5 pr-2 text-right">{formatAngka(item.volume)}</td>
                                                    <td className="py-1.5 pr-2 text-right">{formatAngka(item.hargaSatuan)}</td>
                                                    <td className="py-1.5 text-right">
                                                        {formatAngka(item.volume * item.hargaSatuan)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="text-sm">
                                    <div>
                                        Total item (termasuk PPN 11%):{' '}
                                        <span className="font-semibold">Rp{formatAngka(Math.round(nego.importGrandTotal))}</span>
                                    </div>
                                    {nego.pdfGrandTotal !== null ? (
                                        <div className="text-muted-foreground">
                                            Total nilai negosiasi tertulis di dokumen: Rp
                                            {formatAngka(Math.round(nego.pdfGrandTotal))}
                                        </div>
                                    ) : null}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Tabel ini hasil baca saja. Untuk menganalisa RAB buka{' '}
                                    <Link to="/rab-analyzer" search={{ pekerjaanId: undefined }} className="underline">
                                        Analisa RAB
                                    </Link>
                                    ; untuk mengimpor item nego ke progress, gunakan import Hasil Nego pada
                                    halaman pekerjaan terkait.
                                </p>
                            </>
                        ) : null}

                        {fields.length === 0 && !(nego && nego.items.length > 0) ? (
                            <pre className="whitespace-pre-wrap break-all rounded bg-muted p-3 text-sm">{hasil.raw || '(kosong)'}</pre>
                        ) : (
                            <details>
                                <summary className="cursor-pointer text-sm text-muted-foreground">
                                    Teks mentah hasil ekstraksi
                                </summary>
                                <pre className="mt-2 whitespace-pre-wrap break-all rounded bg-muted p-3 text-sm">
                                    {hasil.raw || '(kosong)'}
                                </pre>
                            </details>
                        )}
                    </div>
                ) : null}
            </div>
        </PageContainer>
    )
}
