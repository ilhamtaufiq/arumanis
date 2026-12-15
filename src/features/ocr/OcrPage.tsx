import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Loader2, ScanText } from 'lucide-react'

import { getApiErrorMessage } from '@/lib/api-error-message'
import { Button } from '@/components/ui/button'
import PageContainer from '@/components/layout/page-container'
import { ekstrakOcr, type JenisOcr, type OcrResult } from './api'

const LABEL_FIELD: Record<string, string> = {
    nomor_spk: 'Nomor SPK',
    tanggal_spk: 'Tanggal SPK',
    nilai_kontrak: 'Nilai Kontrak',
    pelaksana: 'Pelaksana',
    waktu_pelaksanaan: 'Waktu Pelaksanaan',
    lokasi: 'Lokasi',
    sumber_dana: 'Sumber Dana',
}

/** Ekstrak teks/field dari foto dokumen pakai model VLM lokal (qwen2.5-vl-3b). */
export default function OcrPage() {
    const [file, setFile] = useState<File | null>(null)
    const [preview, setPreview] = useState<string | null>(null)
    const [jenis, setJenis] = useState<JenisOcr>('teks')
    const [loading, setLoading] = useState(false)
    const [hasil, setHasil] = useState<OcrResult | null>(null)
    const [error, setError] = useState<string | null>(null)
    const inputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        if (!file) {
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
    }

    const proses = async () => {
        if (!file) return
        setLoading(true)
        setError(null)
        setHasil(null)
        try {
            setHasil(await ekstrakOcr(file, jenis))
        } catch (e) {
            setError(getApiErrorMessage(e, 'Gagal memproses gambar'))
        } finally {
            setLoading(false)
        }
    }

    const fields = hasil?.fields ? Object.entries(hasil.fields) : []

    return (
        <PageContainer>
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
                <div className="flex items-center gap-2">
                    <ScanText className="h-5 w-5" />
                    <h1 className="text-xl font-semibold">Ekstrak dokumen (OCR)</h1>
                </div>
                <p className="text-sm text-muted-foreground">
                    Unggah foto dokumen atau watermark lapangan. Model berjalan lokal di server (bisa membaca
                    teks/angka; kolom kosong/terpotong ditandai null).
                </p>

                <div className="flex flex-col gap-3 rounded-lg border p-4">
                    <input
                        ref={inputRef}
                        type="file"
                        accept="image/jpeg,image/png"
                        className="hidden"
                        onChange={(e) => pilihFile(e.target.files?.[0] ?? null)}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
                            <ImagePlus className="mr-2 h-4 w-4" />
                            Pilih gambar
                        </Button>
                        <span className="text-sm text-muted-foreground">
                            {file ? `${file.name} (${Math.round(file.size / 1024)} KB)` : 'Belum ada gambar'}
                        </span>
                    </div>

                    {preview ? (
                        <img src={preview} alt="Pratinjau" className="max-h-72 max-w-full rounded border object-contain" />
                    ) : null}

                    <div className="flex flex-wrap items-center gap-3">
                        <label className="text-sm font-medium" htmlFor="jenis-ocr">
                            Jenis
                        </label>
                        <select
                            id="jenis-ocr"
                            value={jenis}
                            onChange={(e) => setJenis(e.target.value as JenisOcr)}
                            className="h-9 rounded-md border bg-background px-2 text-sm"
                        >
                            <option value="teks">Teks bebas (semua yang tertulis)</option>
                            <option value="spk">Dokumen kontrak / SPK (field terstruktur)</option>
                        </select>
                        <Button type="button" onClick={() => void proses()} disabled={!file || loading}>
                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            Ekstrak
                        </Button>
                    </div>
                </div>

                {error ? <div className="rounded-md border border-red-300 p-3 text-sm text-red-700">{error}</div> : null}

                {hasil ? (
                    <div className="flex flex-col gap-3 rounded-lg border p-4">
                        <div className="text-xs text-muted-foreground">
                            selesai dalam {(hasil.ms / 1000).toFixed(1)} detik · jenis {hasil.jenis}
                        </div>
                        {fields.length > 0 ? (
                            <table className="w-full text-sm">
                                <tbody>
                                    {fields.map(([k, v]) => (
                                        <tr key={k} className="border-b last:border-0">
                                            <td className="w-44 py-1.5 pr-2 align-top font-medium">
                                                {LABEL_FIELD[k] ?? k}
                                            </td>
                                            <td className="py-1.5">
                                                {v ?? <span className="text-muted-foreground">tidak terbaca</span>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <pre className="whitespace-pre-wrap rounded bg-muted p-3 text-sm">{hasil.raw || '(kosong)'}</pre>
                        )}
                    </div>
                ) : null}
            </div>
        </PageContainer>
    )
}
