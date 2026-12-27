import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
    Activity,
    Briefcase,
    CircleCheck,
    Download,
    FileWarning,
    Gauge,
    Hammer,
    Package,
    RefreshCw,
    Search,
    Users,
    Wallet,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { getDashboardProgram } from '../api/dashboard'
import { useV2Stats } from '../hooks/use-v2-stats'
import { dateStamp, downloadBlob } from '../lib/download'
import { formatNumber } from '../lib/format'
import {
    hitungSerapanProgram,
    kegiatanKeCsv,
    namaKegiatan,
    saringKegiatan,
    statusKegiatan,
    type UrutanProgram,
} from '../lib/program'
import { formatPersenId, formatRupiahRingkas } from '../lib/sub-kegiatan-realisasi'
import type { ProgramKegiatan, ProgramStats, ProgramStatusKey } from '../types'
import { DashboardStatCard } from './DashboardStatCard'
import { V2PageShell, V2Section } from './DashboardV2Page'

const STATUS_KARTU: Array<{
    key: ProgramStatusKey
    label: string
    keterangan: string
    icon: typeof Hammer
    kelas: string
}> = [
    {
        key: 'belum_berkontrak',
        label: 'Belum berkontrak',
        keterangan: 'Paket aktif tanpa kontrak',
        icon: FileWarning,
        kelas: 'text-amber-600 dark:text-amber-400',
    },
    {
        key: 'berjalan',
        label: 'Berjalan',
        keterangan: 'Berkontrak, progres fisik belum 100%',
        icon: Hammer,
        kelas: 'text-blue-600 dark:text-blue-400',
    },
    {
        key: 'selesai',
        label: 'Selesai',
        keterangan: 'Realisasi fisik tercatat 100%',
        icon: CircleCheck,
        kelas: 'text-emerald-600 dark:text-emerald-400',
    },
    {
        key: 'batal',
        label: 'Batal / tidak aktif',
        keterangan: 'Tidak masuk hitungan progres dan serapan',
        icon: Activity,
        kelas: 'text-muted-foreground',
    },
]

function formatWaktu(iso: string): string {
    const tanggal = new Date(iso)
    if (Number.isNaN(tanggal.getTime())) return iso
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
    }).format(tanggal)
}

function BarPersen({ percent, label }: { percent: number | null; label: string }) {
    if (percent === null) return <span className='text-xs text-muted-foreground'>Belum ada data</span>
    return (
        <div className='min-w-24'>
            <div className='mb-1 text-right text-xs font-medium tabular-nums'>{formatPersenId(percent)}</div>
            <Progress value={Math.min(100, Math.max(0, percent))} aria-label={label} className='h-1.5' />
        </div>
    )
}

function BatangDaftar({
    items,
    kosong,
}: {
    items: Array<{ name: string; value: number }>
    kosong: string
}) {
    const maks = Math.max(1, ...items.map((item) => item.value))
    if (items.length === 0) return <p className='text-sm text-muted-foreground'>{kosong}</p>
    return (
        <ul className='flex flex-col gap-2.5'>
            {items.map((item) => (
                <li key={item.name} className='grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1'>
                    <span className='truncate text-sm' title={item.name}>
                        {item.name}
                    </span>
                    <span className='text-sm font-medium tabular-nums'>{formatNumber(item.value)}</span>
                    <div className='col-span-2 h-1.5 overflow-hidden rounded-full bg-muted'>
                        <div
                            className='h-full rounded-full bg-primary/70'
                            style={{ width: `${Math.max(2, (item.value / maks) * 100)}%` }}
                        />
                    </div>
                </li>
            ))}
        </ul>
    )
}

function DetailKegiatan({ item }: { item: ProgramKegiatan }) {
    const serapan = hitungSerapanProgram(item)
    const sisa = serapan.basisValue - item.sp2d_total
    return (
        <div className='flex flex-col gap-5 overflow-y-auto px-4 pb-6'>
            <dl className='grid grid-cols-2 gap-3 text-sm'>
                <div>
                    <dt className='text-xs text-muted-foreground'>Sumber dana</dt>
                    <dd className='font-medium'>{item.sumber_dana || '-'}</dd>
                </div>
                <div>
                    <dt className='text-xs text-muted-foreground'>Pagu kegiatan</dt>
                    <dd className='font-medium tabular-nums'>{formatRupiahRingkas(item.pagu_kegiatan)}</dd>
                </div>
                <div>
                    <dt className='text-xs text-muted-foreground'>Output</dt>
                    <dd className='font-medium tabular-nums'>{formatNumber(item.output)}</dd>
                </div>
                <div>
                    <dt className='text-xs text-muted-foreground'>Penerima manfaat</dt>
                    <dd className='font-medium tabular-nums'>
                        {formatNumber(item.penerima)} ({formatNumber(item.jiwa)} jiwa)
                    </dd>
                </div>
            </dl>

            <div>
                <h3 className='mb-2 text-sm font-semibold'>Status pekerjaan</h3>
                <ul className='grid grid-cols-2 gap-2 text-sm'>
                    {STATUS_KARTU.map(({ key, label }) => (
                        <li key={key} className='rounded-lg border p-2.5'>
                            <span className='block text-lg font-bold tabular-nums'>
                                {formatNumber(key === 'batal' ? item.pekerjaan_batal : item[key])}
                            </span>
                            <span className='text-xs text-muted-foreground'>{label}</span>
                        </li>
                    ))}
                </ul>
            </div>

            <div>
                <h3 className='mb-2 text-sm font-semibold'>Keuangan</h3>
                <dl className='flex flex-col gap-1.5 text-sm'>
                    <div className='flex justify-between gap-3'>
                        <dt className='text-muted-foreground'>Nilai kontrak</dt>
                        <dd className='font-medium tabular-nums'>{formatRupiahRingkas(item.nilai_kontrak)}</dd>
                    </div>
                    <div className='flex justify-between gap-3'>
                        <dt className='text-muted-foreground'>Realisasi SP2D</dt>
                        <dd className='font-medium tabular-nums'>{formatRupiahRingkas(item.sp2d_total)}</dd>
                    </div>
                    <div className='flex justify-between gap-3'>
                        <dt className='text-muted-foreground'>
                            Serapan{serapan.basis ? ` terhadap ${serapan.basis}` : ''}
                        </dt>
                        <dd className='font-medium tabular-nums'>
                            {serapan.percent === null ? 'Belum ada basis' : formatPersenId(serapan.percent)}
                        </dd>
                    </div>
                    {serapan.basis ? (
                        <div className='flex justify-between gap-3'>
                            <dt className='text-muted-foreground'>Sisa belum terserap</dt>
                            <dd className='font-medium tabular-nums'>{formatRupiahRingkas(sisa)}</dd>
                        </div>
                    ) : null}
                    <div className='flex justify-between gap-3'>
                        <dt className='text-muted-foreground'>Progres fisik rata-rata</dt>
                        <dd className='font-medium tabular-nums'>
                            {item.progres_fisik_rata === null
                                ? 'Belum ada data'
                                : `${formatPersenId(item.progres_fisik_rata)} dari ${formatNumber(item.progres_paket_tercatat)} paket tercatat`}
                        </dd>
                    </div>
                </dl>
            </div>

            <div>
                <h3 className='mb-2 text-sm font-semibold'>Output teratas</h3>
                <BatangDaftar items={item.output_teratas} kosong='Belum ada output tercatat.' />
            </div>

            <div>
                <h3 className='mb-2 text-sm font-semibold'>Sebaran kecamatan</h3>
                <BatangDaftar
                    items={item.per_kecamatan.map((wilayah) => ({ name: wilayah.name, value: wilayah.pekerjaan }))}
                    kosong='Belum ada pekerjaan aktif.'
                />
            </div>

            <Button asChild>
                <Link to='/pekerjaan' search={{ kegiatan_id: item.id }}>
                    Lihat pekerjaan kegiatan ini
                </Link>
            </Button>
        </div>
    )
}

function IsiProgram({ data, tahun }: { data: ProgramStats; tahun: string }) {
    const [cari, setCari] = useState('')
    const [sumberDana, setSumberDana] = useState('semua')
    const [status, setStatus] = useState<ProgramStatusKey | null>(null)
    const [urutan, setUrutan] = useState<UrutanProgram>('pekerjaan')
    const [wilayahMode, setWilayahMode] = useState<'pekerjaan' | 'output'>('pekerjaan')
    const [semuaKomponen, setSemuaKomponen] = useState(false)
    const [terpilih, setTerpilih] = useState<ProgramKegiatan | null>(null)

    const ringkasan = data.ringkasan
    const serapanTotal = hitungSerapanProgram({
        sp2d_total: ringkasan.total_sp2d,
        nilai_kontrak: ringkasan.total_nilai_kontrak,
        pagu_pekerjaan_aktif: ringkasan.total_pagu_pekerjaan_aktif,
    })
    const sumberDanaOpsi = useMemo(
        () => [...new Set(data.kegiatan.map((item) => item.sumber_dana).filter(Boolean))] as string[],
        [data.kegiatan],
    )
    const kegiatanTampil = useMemo(
        () => saringKegiatan(data.kegiatan, { cari, sumberDana, status, urutan }),
        [data.kegiatan, cari, sumberDana, status, urutan],
    )
    const komponenTampil = semuaKomponen ? data.output_per_komponen : data.output_per_komponen.slice(0, 8)
    const totalPenerimaTipe = data.penerima.individu + data.penerima.komunal
    const persenIndividu = totalPenerimaTipe > 0 ? (data.penerima.individu / totalPenerimaTipe) * 100 : 0

    const unduhCsv = () => {
        downloadBlob(
            new Blob([kegiatanKeCsv(kegiatanTampil)], { type: 'text/csv;charset=utf-8' }),
            `program-${tahun}-${dateStamp()}.csv`,
        )
    }

    return (
        <div className='flex flex-col gap-6'>
            <header>
                <h1 className='text-xl font-bold tracking-tight'>Program Tahun Anggaran {tahun}</h1>
                <p className='mt-1 max-w-3xl text-sm text-muted-foreground'>
                    Capaian kegiatan, pekerjaan, output, dan penerima manfaat. Progres fisik adalah rata-rata
                    realisasi fisik estimasi terbaru per paket aktif yang tercatat; serapan adalah realisasi SP2D
                    terhadap nilai kontrak, atau pagu pekerjaan aktif bila belum ada nilai kontrak. Paket batal
                    tidak masuk hitungan progres dan serapan.
                </p>
                <p className='mt-1 text-xs text-muted-foreground'>
                    Sumber data: data pekerjaan arumanis. Diperbarui {formatWaktu(data.diperbarui_pada)} WIB.
                </p>
            </header>

            <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6'>
                <DashboardStatCard
                    title='Kegiatan'
                    value={formatNumber(ringkasan.total_kegiatan)}
                    icon={Activity}
                    description={sumberDanaOpsi.length > 0 ? `Sumber dana: ${sumberDanaOpsi.join(', ')}` : 'Program/kegiatan terdaftar'}
                    variant='info'
                    compact
                />
                <DashboardStatCard
                    title='Pekerjaan aktif'
                    value={formatNumber(ringkasan.total_pekerjaan_aktif)}
                    icon={Briefcase}
                    description={`${formatNumber(ringkasan.total_pekerjaan_batal)} batal dikeluarkan dari hitungan`}
                    variant='success'
                    compact
                />
                <DashboardStatCard
                    title='Output'
                    value={formatNumber(ringkasan.total_output)}
                    icon={Package}
                    description={
                        data.output_per_komponen[0]
                            ? `Terbanyak: ${data.output_per_komponen[0].name} (${formatNumber(data.output_per_komponen[0].value)})`
                            : 'Output pekerjaan aktif'
                    }
                    variant='primary'
                    compact
                />
                <DashboardStatCard
                    title='Penerima manfaat'
                    value={formatNumber(ringkasan.total_penerima)}
                    icon={Users}
                    description={`${formatNumber(ringkasan.total_jiwa)} jiwa`}
                    compact
                />
                <DashboardStatCard
                    title='Progres fisik rata-rata'
                    value={ringkasan.progres_fisik_rata === null ? '-' : formatPersenId(ringkasan.progres_fisik_rata)}
                    icon={Gauge}
                    description={`Dari ${formatNumber(ringkasan.progres_paket_tercatat)} paket aktif tercatat`}
                    variant='info'
                    compact
                />
                <DashboardStatCard
                    title='Serapan SP2D'
                    value={serapanTotal.percent === null ? '-' : formatPersenId(serapanTotal.percent)}
                    icon={Wallet}
                    description={`${formatRupiahRingkas(ringkasan.total_sp2d)} dari ${serapanTotal.basis ?? 'basis'} ${formatRupiahRingkas(serapanTotal.basisValue)}`}
                    variant='warning'
                    compact
                />
            </div>

            <V2Section
                title='Status pekerjaan'
                description='Klik kartu untuk menyaring tabel kegiatan; klik lagi untuk melepas saringan.'
            >
                <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
                    {STATUS_KARTU.map(({ key, label, keterangan, icon: Icon, kelas }) => (
                        <button
                            key={key}
                            type='button'
                            aria-pressed={status === key}
                            onClick={() => setStatus(status === key ? null : key)}
                            className={cn(
                                'rounded-xl border bg-card p-4 text-left transition hover:shadow-md',
                                status === key && 'border-primary ring-1 ring-primary',
                            )}
                        >
                            <span className='flex items-center justify-between gap-3'>
                                <span className='text-[11px] font-semibold uppercase tracking-wider text-muted-foreground'>
                                    {label}
                                </span>
                                <Icon className={cn('h-4 w-4', kelas)} />
                            </span>
                            <span className='mt-2 block text-2xl font-bold tabular-nums'>
                                {formatNumber(data.status[key])}
                            </span>
                            <span className='mt-1 block text-xs text-muted-foreground'>{keterangan}</span>
                        </button>
                    ))}
                </div>
            </V2Section>

            <V2Section
                title='Kegiatan'
                description='Rincian per kegiatan. Klik baris untuk melihat detail status, keuangan, output, dan sebaran kecamatan.'
            >
                <div className='flex flex-wrap items-center gap-2'>
                    <div className='relative min-w-52 flex-1 sm:max-w-xs'>
                        <Search className='pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                        <Input
                            value={cari}
                            onChange={(event) => setCari(event.target.value)}
                            placeholder='Cari kegiatan...'
                            aria-label='Cari kegiatan'
                            className='pl-8'
                        />
                    </div>
                    <Select value={sumberDana} onValueChange={setSumberDana}>
                        <SelectTrigger className='w-44' aria-label='Filter sumber dana'>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value='semua'>Semua sumber dana</SelectItem>
                            {sumberDanaOpsi.map((opsi) => (
                                <SelectItem key={opsi} value={opsi}>
                                    {opsi}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select value={urutan} onValueChange={(value) => setUrutan(value as UrutanProgram)}>
                        <SelectTrigger className='w-48' aria-label='Urutkan kegiatan'>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value='pekerjaan'>Pekerjaan terbanyak</SelectItem>
                            <SelectItem value='nama'>Nama kegiatan</SelectItem>
                            <SelectItem value='progres'>Progres fisik tertinggi</SelectItem>
                            <SelectItem value='serapan'>Serapan tertinggi</SelectItem>
                        </SelectContent>
                    </Select>
                    {status ? (
                        <Button variant='outline' size='sm' onClick={() => setStatus(null)}>
                            Hapus filter status
                        </Button>
                    ) : null}
                    <Button variant='outline' size='sm' className='ml-auto' onClick={unduhCsv}>
                        <Download className='h-4 w-4' />
                        Unduh CSV
                    </Button>
                </div>

                <div className='overflow-x-auto rounded-xl border bg-card'>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className='min-w-64'>Kegiatan</TableHead>
                                <TableHead>Sumber dana</TableHead>
                                <TableHead className='text-right'>Pekerjaan</TableHead>
                                <TableHead className='text-right'>Output</TableHead>
                                <TableHead className='text-right'>Penerima</TableHead>
                                <TableHead className='min-w-32'>Progres fisik</TableHead>
                                <TableHead className='min-w-32'>Serapan SP2D</TableHead>
                                <TableHead>Status</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {kegiatanTampil.map((item) => {
                                const serapan = hitungSerapanProgram(item)
                                return (
                                    <TableRow
                                        key={item.id}
                                        className='cursor-pointer'
                                        onClick={() => setTerpilih(item)}
                                        tabIndex={0}
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter' || event.key === ' ') {
                                                event.preventDefault()
                                                setTerpilih(item)
                                            }
                                        }}
                                        aria-label={`Detail ${namaKegiatan(item)}`}
                                    >
                                        <TableCell>
                                            <span className='block font-medium leading-snug'>{namaKegiatan(item)}</span>
                                            {item.nama_program ? (
                                                <span className='mt-0.5 block text-xs text-muted-foreground'>
                                                    {item.nama_program}
                                                </span>
                                            ) : null}
                                        </TableCell>
                                        <TableCell>
                                            {item.sumber_dana ? <Badge variant='secondary'>{item.sumber_dana}</Badge> : '-'}
                                        </TableCell>
                                        <TableCell className='text-right tabular-nums'>
                                            <span className='block font-medium'>{formatNumber(item.pekerjaan_aktif)}</span>
                                            <span className='block text-xs text-muted-foreground'>
                                                {formatNumber(item.belum_berkontrak)} belum berkontrak,{' '}
                                                {formatNumber(item.selesai)} selesai
                                            </span>
                                        </TableCell>
                                        <TableCell className='text-right tabular-nums'>{formatNumber(item.output)}</TableCell>
                                        <TableCell className='text-right tabular-nums'>
                                            <span className='block font-medium'>{formatNumber(item.penerima)}</span>
                                            <span className='block text-xs text-muted-foreground'>
                                                {formatNumber(item.jiwa)} jiwa
                                            </span>
                                        </TableCell>
                                        <TableCell>
                                            <BarPersen percent={item.progres_fisik_rata} label={`Progres fisik ${namaKegiatan(item)}`} />
                                        </TableCell>
                                        <TableCell>
                                            <BarPersen percent={serapan.percent} label={`Serapan SP2D ${namaKegiatan(item)}`} />
                                            {serapan.basis ? (
                                                <span className='mt-1 block text-right text-[11px] text-muted-foreground'>
                                                    dari {serapan.basis}
                                                </span>
                                            ) : null}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant='outline'>{statusKegiatan(item)}</Badge>
                                        </TableCell>
                                    </TableRow>
                                )
                            })}
                            {kegiatanTampil.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={8} className='py-8 text-center text-sm text-muted-foreground'>
                                        Tidak ada kegiatan yang cocok dengan saringan.
                                    </TableCell>
                                </TableRow>
                            ) : null}
                        </TableBody>
                    </Table>
                </div>
            </V2Section>

            <div className='grid grid-cols-1 gap-6 xl:grid-cols-3'>
                <V2Section title='Sebaran kecamatan' description='Pekerjaan aktif dan output per kecamatan.'>
                    <div className='rounded-xl border bg-card p-4'>
                        <div className='mb-4 flex gap-2' role='group' aria-label='Mode sebaran kecamatan'>
                            {(['pekerjaan', 'output'] as const).map((mode) => (
                                <Button
                                    key={mode}
                                    size='sm'
                                    variant={wilayahMode === mode ? 'default' : 'outline'}
                                    aria-pressed={wilayahMode === mode}
                                    onClick={() => setWilayahMode(mode)}
                                >
                                    {mode === 'pekerjaan' ? 'Pekerjaan' : 'Output'}
                                </Button>
                            ))}
                        </div>
                        <BatangDaftar
                            items={[...data.per_kecamatan]
                                .sort((a, b) => b[wilayahMode] - a[wilayahMode])
                                .slice(0, 10)
                                .map((wilayah) => ({ name: wilayah.name, value: wilayah[wilayahMode] }))}
                            kosong='Belum ada pekerjaan aktif.'
                        />
                    </div>
                </V2Section>

                <V2Section title='Output per komponen' description='Komponen output pekerjaan aktif, terurut terbanyak.'>
                    <div className='rounded-xl border bg-card p-4'>
                        <BatangDaftar items={komponenTampil} kosong='Belum ada output tercatat.' />
                        {data.output_per_komponen.length > 8 ? (
                            <Button
                                variant='ghost'
                                size='sm'
                                className='mt-3'
                                onClick={() => setSemuaKomponen(!semuaKomponen)}
                            >
                                {semuaKomponen
                                    ? 'Tampilkan lebih sedikit'
                                    : `Lihat semua ${formatNumber(data.output_per_komponen.length)} komponen`}
                            </Button>
                        ) : null}
                    </div>
                </V2Section>

                <V2Section title='Penerima manfaat' description='Komposisi penerima individu dan komunal.'>
                    <div className='rounded-xl border bg-card p-4'>
                        <div
                            className='flex h-4 overflow-hidden rounded-full bg-muted'
                            role='img'
                            aria-label={`Individu ${formatNumber(data.penerima.individu)}, komunal ${formatNumber(data.penerima.komunal)}`}
                        >
                            <div className='h-full bg-primary/80' style={{ width: `${persenIndividu}%` }} />
                            <div className='h-full bg-amber-500/80' style={{ width: `${100 - persenIndividu}%` }} />
                        </div>
                        <ul className='mt-4 flex flex-col gap-2 text-sm'>
                            <li className='flex items-center justify-between gap-3'>
                                <span className='flex items-center gap-2'>
                                    <span className='h-2.5 w-2.5 rounded-full bg-primary/80' />
                                    Individu
                                </span>
                                <span className='font-medium tabular-nums'>
                                    {formatNumber(data.penerima.individu)} ({formatPersenId(persenIndividu)})
                                </span>
                            </li>
                            <li className='flex items-center justify-between gap-3'>
                                <span className='flex items-center gap-2'>
                                    <span className='h-2.5 w-2.5 rounded-full bg-amber-500/80' />
                                    Komunal
                                </span>
                                <span className='font-medium tabular-nums'>
                                    {formatNumber(data.penerima.komunal)} ({formatPersenId(100 - persenIndividu)})
                                </span>
                            </li>
                        </ul>
                        <p className='mt-3 text-xs text-muted-foreground'>
                            Total {formatNumber(ringkasan.total_penerima)} penerima, {formatNumber(ringkasan.total_jiwa)} jiwa.
                        </p>
                    </div>
                </V2Section>
            </div>

            <Sheet open={terpilih !== null} onOpenChange={(open) => !open && setTerpilih(null)}>
                <SheetContent side='right' className='w-full sm:max-w-md'>
                    {terpilih ? (
                        <>
                            <SheetHeader>
                                <SheetTitle className='leading-snug'>{namaKegiatan(terpilih)}</SheetTitle>
                                <SheetDescription>
                                    {[terpilih.nama_program, terpilih.nama_kegiatan].filter(Boolean).join(' — ') ||
                                        `Tahun anggaran ${tahun}`}
                                </SheetDescription>
                            </SheetHeader>
                            <DetailKegiatan item={terpilih} />
                        </>
                    ) : null}
                </SheetContent>
            </Sheet>
        </div>
    )
}

/** Halaman Program: ringkasan per kegiatan, status pekerjaan, wilayah, output, dan penerima. */
export function DashboardProgramView() {
    const { tahunAnggaran, canViewStats } = useV2Stats()
    const query = useQuery({
        queryKey: ['dashboard-program', tahunAnggaran],
        queryFn: () => getDashboardProgram(tahunAnggaran),
        enabled: canViewStats,
        staleTime: 60_000,
    })

    return (
        <V2PageShell>
            {query.isLoading ? (
                <div className='flex flex-col gap-4' aria-label='Memuat halaman Program'>
                    <Skeleton className='h-8 w-72' />
                    <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
                        {Array.from({ length: 6 }).map((_, index) => (
                            <Skeleton key={index} className='h-24' />
                        ))}
                    </div>
                    <Skeleton className='h-64' />
                </div>
            ) : query.isError || !query.data ? (
                <div className='rounded-2xl border border-destructive/50 bg-card p-8 text-center'>
                    <p className='text-sm font-medium'>Gagal memuat data Program.</p>
                    <p className='mt-1 text-sm text-muted-foreground'>
                        {query.error instanceof Error ? query.error.message : 'Data belum tersedia.'}
                    </p>
                    <Button
                        variant='outline'
                        size='sm'
                        className='mt-4'
                        onClick={() => void query.refetch()}
                        disabled={query.isFetching}
                    >
                        <RefreshCw className={query.isFetching ? 'animate-spin' : ''} />
                        Coba lagi
                    </Button>
                </div>
            ) : (
                <IsiProgram data={query.data} tahun={query.data.tahun ?? tahunAnggaran} />
            )}
        </V2PageShell>
    )
}
