import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Heading } from '@/components/ui/heading'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { cn } from '@/lib/utils'
import { getPenilaianPenyedia, type FilterPenilaian, type PenilaianPaket, type StatusPenilaian } from '../api/penilaian-penyedia'

const PER_HALAMAN = 20

const FILTER: { value: FilterPenilaian; label: string }[] = [
    { value: 'belum', label: 'Belum dinilai' },
    { value: 'sudah', label: 'Sudah dinilai' },
    { value: 'tidak_ditemukan', label: 'Tidak ditemukan di INAPROC' },
]

const BADGE: Record<StatusPenilaian, { label: string; cls: string }> = {
    belum_dinilai: { label: 'Belum dinilai', cls: 'bg-amber-100 text-amber-800' },
    sudah_dinilai: { label: 'Sudah dinilai', cls: 'bg-emerald-100 text-emerald-800' },
    tidak_ditemukan: { label: 'Tidak ditemukan', cls: 'bg-muted text-muted-foreground' },
}

function waktu(iso: string) {
    return new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })
}

/** Paket Arumanis yang belum (atau sudah) dinilai PPK, dicocokkan dengan dashboard INAPROC. */
export function PenilaianPenyediaPage() {
    const qc = useQueryClient()
    const { tahunAnggaran } = useAppSettingsValues()
    const [filter, setFilter] = useState<FilterPenilaian>('belum')
    const [menyegarkan, setMenyegarkan] = useState(false)
    const [halaman, setHalaman] = useState(1)

    const daftar = useQuery({
        queryKey: ['penilaian-penyedia', tahunAnggaran, filter],
        queryFn: () => getPenilaianPenyedia({ tahun: String(tahunAnggaran), status: filter }),
        enabled: !!tahunAnggaran,
        staleTime: 5 * 60_000,
    })

    const perbarui = async () => {
        setMenyegarkan(true)
        try {
            await getPenilaianPenyedia({ tahun: String(tahunAnggaran), refresh: true })
            await qc.invalidateQueries({ queryKey: ['penilaian-penyedia'] })
            toast.success('Data INAPROC diperbarui')
        } catch (e) {
            toast.error((e as Error).message)
        } finally {
            setMenyegarkan(false)
        }
    }

    const res = daftar.data
    const r = res?.ringkasan
    const totalHalaman = Math.max(1, Math.ceil((res?.data.length ?? 0) / PER_HALAMAN))
    const halamanAktif = Math.min(halaman, totalHalaman)
    const tampil = useMemo(
        () => (res?.data ?? []).slice((halamanAktif - 1) * PER_HALAMAN, halamanAktif * PER_HALAMAN),
        [res?.data, halamanAktif],
    )

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <Heading
                    title="Penilaian Penyedia"
                    description={`TA ${tahunAnggaran} · Paket Arumanis dicocokkan dengan penilaian PPK di INAPROC.`}
                />
                <Button variant="outline" size="sm" onClick={perbarui} disabled={menyegarkan || daftar.isFetching}>
                    <RefreshCw className={cn('mr-1.5 h-4 w-4', menyegarkan && 'animate-spin')} />
                    Perbarui data
                </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                    ['Paket aktif', r?.pekerjaan_total],
                    ['Belum dinilai', r?.belum_dinilai],
                    ['Sudah dinilai', r?.sudah_dinilai],
                    ['Tidak ditemukan', r?.tidak_ditemukan],
                    ['Hanya di INAPROC', r?.hanya_di_inaproc],
                ].map(([label, nilai]) => (
                    <Card key={label as string}>
                        <CardContent className="p-4">
                            <p className="text-xs text-muted-foreground">{label}</p>
                            <p className="text-xl font-semibold tabular-nums">{nilai ?? '–'}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div role="tablist" aria-label="Filter penilaian" className="flex flex-wrap gap-2">
                {FILTER.map((f) => (
                    <button
                        key={f.value}
                        type="button"
                        role="tab"
                        aria-selected={filter === f.value}
                        onClick={() => {
                            setFilter(f.value)
                            setHalaman(1)
                        }}
                        className={cn(
                            'rounded-full border px-3.5 py-1.5 text-sm font-medium',
                            filter === f.value ? 'border-primary bg-primary text-primary-foreground' : 'bg-background text-muted-foreground',
                        )}
                    >
                        {f.label}
                    </button>
                ))}
            </div>

            <Card>
                <CardContent className="p-0">
                    {daftar.isLoading ? (
                        <p className="py-10 text-center text-sm text-muted-foreground">Memuat data penilaian…</p>
                    ) : daftar.isError ? (
                        <p className="py-10 text-center text-sm text-red-600">{(daftar.error as Error).message}</p>
                    ) : (res?.data.length ?? 0) === 0 ? (
                        <p className="py-10 text-center text-sm text-muted-foreground">Tidak ada paket di kelompok ini.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2 font-medium">Nama paket</th>
                                        <th className="px-3 py-2 font-medium">Status</th>
                                        <th className="px-3 py-2 font-medium">Dicocokkan lewat</th>
                                        <th className="px-3 py-2 text-right font-medium">Skor</th>
                                        <th className="px-3 py-2 font-medium">Tanggal</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tampil.map((p: PenilaianPaket) => (
                                        <tr key={p.pekerjaan_id} className="border-t">
                                            <td className="px-3 py-2">
                                                <Link to="/pekerjaan/$id" params={{ id: String(p.pekerjaan_id) }} className="font-medium hover:underline">
                                                    {p.nama_paket}
                                                </Link>
                                            </td>
                                            <td className="px-3 py-2">
                                                <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', BADGE[p.status].cls)}>
                                                    {BADGE[p.status].label}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2 text-xs">
                                                {p.cocok_via === 'kode' ? (
                                                    <span className="rounded-full bg-sky-100 px-2 py-0.5 font-semibold text-sky-800">Kode paket</span>
                                                ) : p.cocok_via === 'nama' ? (
                                                    <span className="rounded-full bg-muted px-2 py-0.5 font-semibold text-foreground">Nama paket</span>
                                                ) : (
                                                    <span className="text-muted-foreground">–</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 text-right tabular-nums">{p.skor ?? '–'}</td>
                                            <td className="px-3 py-2 tabular-nums">{p.tanggal_penilaian ?? '–'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
                {(res?.data.length ?? 0) > PER_HALAMAN ? (
                    <div className="flex items-center justify-between gap-3 border-t px-3 py-2 text-sm">
                        <span className="text-muted-foreground tabular-nums">
                            {(halamanAktif - 1) * PER_HALAMAN + 1}–{Math.min(halamanAktif * PER_HALAMAN, res?.data.length ?? 0)} dari {res?.data.length}
                        </span>
                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" disabled={halamanAktif <= 1} onClick={() => setHalaman(halamanAktif - 1)}>
                                Sebelumnya
                            </Button>
                            <span className="tabular-nums text-muted-foreground">
                                {halamanAktif} / {totalHalaman}
                            </span>
                            <Button variant="outline" size="sm" disabled={halamanAktif >= totalHalaman} onClick={() => setHalaman(halamanAktif + 1)}>
                                Berikutnya
                            </Button>
                        </div>
                    </div>
                ) : null}
            </Card>

            {res ? (
                <p className="text-xs text-muted-foreground">
                    Sumber: {res.sumber}. Diambil {waktu(res.diambil_pada)}. Pencocokan memakai kode paket dari kontrak dulu
                    ({res.ringkasan.cocok_via_kode} paket), lalu nama paket yang sudah dirapikan ({res.ringkasan.cocok_via_nama} paket).
                    Paket yang tidak cocok keduanya tampil sebagai "Tidak ditemukan".
                </p>
            ) : null}
        </div>
    )
}
