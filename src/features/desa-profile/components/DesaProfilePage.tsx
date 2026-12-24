import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import { getDesaPeta, getDesaProfile } from '../api'
import { getSpamIntegrationByDesa } from '@/features/spam-unit/api'
import { getSpmSanitasiIntegrationByDesa } from '@/features/spm-sanitasi/api'
import { SpamCompareCard } from '@/features/spam-unit/components/SpamCompareCard'
import { SpmCompareCard } from '@/features/spm-sanitasi/components/SpmCompareCard'
import { formatDesaNumber } from '@/features/desa/lib/format'
import { formatCurrency } from '@/lib/format'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { buildPekerjaanPins, filterFotoWithCoords } from '@/features/map/utils/map-utils'
import type { Foto } from '@/features/foto/types'
import type { Output } from '@/features/output/types'
import type { Pekerjaan } from '@/features/pekerjaan/types'
import {
    cakupanPersen,
    clampPersenVisual,
    daftarTahun,
    filterPekerjaan,
    formatPersen,
    formatRupiahRingkas,
    paguPerTahun,
    progressBarColor,
    ringkasanStatus,
    sortPekerjaan,
    statusPekerjaan,
    tahunPekerjaan,
    type PekerjaanSort,
    type StatusFilter,
    type StatusPekerjaan,
} from '../lib/desa-profile'
import { DesaPetaMap } from './DesaPetaMap'
import {
    ArrowLeft,
    Building2,
    ChartColumn,
    CheckCircle2,
    ClipboardList,
    Clock,
    Droplets,
    FileText,
    Home,
    Map as MapIcon,
    MapPin,
    Pencil,
    Search,
    Toilet,
    Users,
    XCircle,
    type LucideIcon,
} from 'lucide-react'

const statGridClass = 'grid grid-cols-2 gap-3 lg:grid-cols-4'

function StatCard({
    icon: Icon,
    label,
    value,
    sub,
}: {
    icon: LucideIcon
    label: string
    value: string | number
    sub?: string
}) {
    return (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/30 p-3 sm:p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <Icon className="h-5 w-5 text-primary" />
            </div>
            <div className="min-w-0">
                <p className="truncate text-xs text-muted-foreground">{label}</p>
                <p className="truncate text-base font-bold sm:text-lg">{value}</p>
                {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
            </div>
        </div>
    )
}

function SectionHeader({ icon: Icon, title }: { icon: LucideIcon; title: string }) {
    return (
        <div className="mb-1 flex items-center gap-2">
            <Icon className="h-5 w-5 text-muted-foreground" />
            <h3 className="text-lg font-semibold">{title}</h3>
        </div>
    )
}

/** Donut kecil persen cakupan; visual dibatasi 100, teks nilai asli. */
function DonutPersen({ persen, color }: { persen: number | null; color: string }) {
    const visual = clampPersenVisual(persen)
    const radius = 26
    const keliling = 2 * Math.PI * radius
    return (
        <div className="relative h-16 w-16 shrink-0" aria-hidden>
            <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
                <circle
                    cx="32"
                    cy="32"
                    r={radius}
                    fill="none"
                    strokeWidth="7"
                    className="stroke-muted"
                />
                <circle
                    cx="32"
                    cy="32"
                    r={radius}
                    fill="none"
                    stroke={color}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={`${(visual / 100) * keliling} ${keliling}`}
                />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-xs font-bold">
                {formatPersen(persen)}
            </span>
        </div>
    )
}

function ProgressBar({ value }: { value: number | null | undefined }) {
    return (
        <div className="flex min-w-[110px] items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                <div
                    className="h-full rounded-full transition-all"
                    style={{
                        width: `${clampPersenVisual(value)}%`,
                        backgroundColor: progressBarColor(value),
                    }}
                />
            </div>
            <span className="w-12 shrink-0 text-right text-xs tabular-nums">
                {formatPersen(value)}
            </span>
        </div>
    )
}

function StatusBadge({ status }: { status: StatusPekerjaan }) {
    if (status === 'active')
        return (
            <Badge variant="default" className="gap-1">
                <Clock className="h-3 w-3" />
                Aktif
            </Badge>
        )
    if (status === 'completed')
        return (
            <Badge variant="secondary" className="gap-1">
                <CheckCircle2 className="h-3 w-3" />
                Selesai
            </Badge>
        )
    return (
        <Badge variant="destructive" className="gap-1">
            <XCircle className="h-3 w-3" />
            Batal
        </Badge>
    )
}

function ErrorBagian({ pesan, onRetry }: { pesan: string; onRetry: () => void }) {
    return (
        <div className="flex flex-wrap items-center gap-3 py-4">
            <p className="text-sm text-muted-foreground">{pesan}</p>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                Coba lagi
            </Button>
        </div>
    )
}

function SkeletonStatistik() {
    return (
        <div className={statGridClass}>
            {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-[76px] rounded-lg" />
            ))}
        </div>
    )
}

export default function DesaProfilePage() {
    const params = useParams({ from: '/_authenticated/desa/$id' })
    const desaId = parseInt(params.id)

    const { data, isLoading, error } = useQuery({
        queryKey: ['desa-profile', desaId],
        queryFn: () => getDesaProfile(desaId),
        enabled: !isNaN(desaId),
    })

    const {
        data: spamData,
        isLoading: spamLoading,
        isError: spamError,
        refetch: refetchSpam,
    } = useQuery({
        queryKey: ['desa-profile-spam', desaId],
        queryFn: () => getSpamIntegrationByDesa(desaId),
        enabled: !isNaN(desaId),
    })

    const {
        data: spmData,
        isLoading: spmLoading,
        isError: spmError,
        refetch: refetchSpm,
    } = useQuery({
        queryKey: ['desa-profile-spm', desaId],
        queryFn: () => getSpmSanitasiIntegrationByDesa(desaId),
        enabled: !isNaN(desaId),
    })

    const {
        data: petaData,
        isLoading: petaLoading,
        isError: petaError,
        refetch: refetchPeta,
    } = useQuery({
        queryKey: ['desa-profile-peta', desaId],
        queryFn: () => getDesaPeta(desaId),
        enabled: !isNaN(desaId),
    })

    // Hook harus dipanggil sebelum early return (rules-of-hooks).
    const pekerjaanList = data?.data?.pekerjaan
    const mapPins = useMemo(() => {
        const foto = (petaData?.data.foto ?? []) as unknown as Foto[]
        const output = (petaData?.data.output ?? []) as unknown as Output[]
        return buildPekerjaanPins(filterFotoWithCoords(foto), pekerjaanList ?? [], output)
    }, [petaData, pekerjaanList])

    if (isLoading) return <LoadingState />
    if (error || !data?.data) return <ErrorState desaId={desaId} />

    const { desa, ringkasan, pekerjaan } = data.data
    const spamDetail = spamData?.data
    const spmDetail = spmData?.data
    const jumlahFotoPeta = petaData?.data.foto.length ?? 0

    const cakupanAir = spamDetail ? cakupanPersen(spamDetail.derived.kk, desa.jumlah_kk) : null
    const cakupanSanitasi = spmDetail
        ? cakupanPersen(spmDetail.derived.kk, desa.jumlah_kk)
        : null
    const status = ringkasanStatus(pekerjaan)

    return (
        <div className="space-y-4">
            {/* Header ringkasan desa */}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                    <Button variant="ghost" size="icon" asChild aria-label="Kembali ke daftar desa">
                        <Link to="/desa">
                            <ArrowLeft className="h-5 w-5" />
                        </Link>
                    </Button>
                    <div className="min-w-0">
                        <h1 className="truncate text-2xl font-bold tracking-tight">
                            {desa.nama_desa}
                        </h1>
                        <p className="flex items-center gap-1 text-muted-foreground">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">
                                Kecamatan{' '}
                                {desa.kecamatan?.nama_kecamatan ?? `ID ${desa.kecamatan_id}`}
                            </span>
                        </p>
                    </div>
                </div>
                <Button variant="outline" asChild>
                    <Link to="/desa/$id/edit" params={{ id: params.id }}>
                        <Pencil className="mr-2 h-4 w-4" /> Edit Desa
                    </Link>
                </Button>
            </div>

            {/* Empat KPI kunci */}
            <div className={statGridClass}>
                <div className="rounded-lg border bg-card p-3 sm:p-4">
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Users className="h-3.5 w-3.5" /> Penduduk / KK
                    </p>
                    <p className="mt-1 truncate text-lg font-bold sm:text-xl">
                        {formatDesaNumber(desa.jumlah_penduduk)}
                        <span className="text-sm font-medium text-muted-foreground">
                            {' '}
                            / {formatDesaNumber(desa.jumlah_kk)} KK
                        </span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                        Luas {formatDesaNumber(desa.luas)} Ha
                        {ringkasan.kepadatan_penduduk !== null &&
                            ` · ${formatDesaNumber(ringkasan.kepadatan_penduduk)} jiwa/Ha`}
                    </p>
                </div>

                <div className="flex items-center gap-3 rounded-lg border bg-card p-3 sm:p-4">
                    {spamLoading ? (
                        <Skeleton className="h-16 w-full rounded-lg" />
                    ) : (
                        <>
                            <DonutPersen persen={cakupanAir} color="#0284c7" />
                            <div className="min-w-0">
                                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                    <Droplets className="h-3.5 w-3.5" /> Cakupan Air Minum
                                </p>
                                <p className="mt-0.5 truncate text-sm font-semibold">
                                    {spamDetail
                                        ? `${formatDesaNumber(spamDetail.derived.kk)} KK terlayani`
                                        : '-'}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                    {spamDetail
                                        ? `${formatDesaNumber(spamDetail.derived.sr)} SR · ${spamDetail.unit_count} unit SPAM`
                                        : 'Data belum termuat'}
                                </p>
                            </div>
                        </>
                    )}
                </div>

                <div className="flex items-center gap-3 rounded-lg border bg-card p-3 sm:p-4">
                    {spmLoading ? (
                        <Skeleton className="h-16 w-full rounded-lg" />
                    ) : (
                        <>
                            <DonutPersen persen={cakupanSanitasi} color="#059669" />
                            <div className="min-w-0">
                                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                    <Toilet className="h-3.5 w-3.5" /> Cakupan Sanitasi
                                </p>
                                <p className="mt-0.5 truncate text-sm font-semibold">
                                    {spmDetail
                                        ? `${formatDesaNumber(spmDetail.derived.kk)} KK pemanfaat`
                                        : '-'}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                    {spmDetail
                                        ? `${formatDesaNumber(spmDetail.derived.jiwa)} jiwa · ${spmDetail.infrastruktur_count} infrastruktur`
                                        : 'Data belum termuat'}
                                </p>
                            </div>
                        </>
                    )}
                </div>

                <div className="rounded-lg border bg-card p-3 sm:p-4">
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Building2 className="h-3.5 w-3.5" /> Pekerjaan
                    </p>
                    <p className="mt-1 truncate text-lg font-bold sm:text-xl">
                        {status.aktif}
                        <span className="text-sm font-medium text-muted-foreground">
                            {' '}
                            aktif dari {status.total}
                        </span>
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                        Total pagu {formatRupiahRingkas(ringkasan.total_pagu)}
                    </p>
                </div>
            </div>

            <Tabs defaultValue="ringkasan">
                <TabsList className="w-full justify-start overflow-x-auto sm:w-fit">
                    <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
                    <TabsTrigger value="air-minum">Air Minum</TabsTrigger>
                    <TabsTrigger value="sanitasi">Sanitasi</TabsTrigger>
                    <TabsTrigger value="pekerjaan">
                        Pekerjaan ({pekerjaan.length})
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="ringkasan" className="space-y-4 pt-2">
                    <RingkasanTab
                        pekerjaan={pekerjaan}
                        mapPins={mapPins}
                        jumlahFotoPeta={jumlahFotoPeta}
                        petaLoading={petaLoading}
                        petaError={petaError}
                        onRetryPeta={() => void refetchPeta()}
                        totalUsulan={ringkasan.total_usulan_kegiatan}
                    />
                </TabsContent>

                <TabsContent value="air-minum" className="pt-2">
                    <AirMinumTab
                        detail={spamDetail}
                        loading={spamLoading}
                        error={spamError}
                        onRetry={() => void refetchSpam()}
                    />
                </TabsContent>

                <TabsContent value="sanitasi" className="pt-2">
                    <SanitasiTab
                        detail={spmDetail}
                        loading={spmLoading}
                        error={spmError}
                        onRetry={() => void refetchSpm()}
                    />
                </TabsContent>

                <TabsContent value="pekerjaan" className="pt-2">
                    <PekerjaanTab pekerjaan={pekerjaan} />
                </TabsContent>
            </Tabs>
        </div>
    )
}

function RingkasanTab({
    pekerjaan,
    mapPins,
    jumlahFotoPeta,
    petaLoading,
    petaError,
    onRetryPeta,
    totalUsulan,
}: {
    pekerjaan: Pekerjaan[]
    mapPins: ReturnType<typeof buildPekerjaanPins>
    jumlahFotoPeta: number
    petaLoading: boolean
    petaError: boolean
    onRetryPeta: () => void
    totalUsulan: number
}) {
    const status = ringkasanStatus(pekerjaan)
    const perTahun = paguPerTahun(pekerjaan)
    const paguMaks = Math.max(0, ...perTahun.map((t) => t.pagu))
    const persenStatus = (n: number) => (status.total > 0 ? (n / status.total) * 100 : 0)

    return (
        <>
            <Card>
                <CardHeader className="pb-3">
                    <SectionHeader icon={MapIcon} title="Peta Lokasi Pekerjaan" />
                    <CardDescription>
                        {mapPins.length > 0
                            ? `${mapPins.length} titik pekerjaan dari ${jumlahFotoPeta} foto berkoordinat di desa ini`
                            : 'Pin berdasarkan foto dokumentasi yang memiliki koordinat'}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {petaLoading ? (
                        <Skeleton className="h-[380px] w-full rounded-lg" />
                    ) : petaError ? (
                        <ErrorBagian
                            pesan="Gagal memuat titik peta desa ini. Bagian lain halaman tetap bisa dipakai."
                            onRetry={onRetryPeta}
                        />
                    ) : (
                        <DesaPetaMap pins={mapPins} />
                    )}
                </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                    <CardHeader className="pb-3">
                        <SectionHeader icon={ChartColumn} title="Pagu per Tahun Anggaran" />
                        <CardDescription>
                            Total pagu pekerjaan desa ini menurut tahun kegiatan
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {perTahun.length === 0 ? (
                            <p className="py-4 text-sm text-muted-foreground">
                                Belum ada pekerjaan di desa ini.
                            </p>
                        ) : (
                            <div className="flex items-end gap-3 overflow-x-auto pb-1">
                                {perTahun.map((t) => (
                                    <div
                                        key={t.label}
                                        className="flex min-w-[72px] flex-1 flex-col items-center gap-1.5"
                                    >
                                        <span className="text-xs font-semibold tabular-nums">
                                            {formatRupiahRingkas(t.pagu)}
                                        </span>
                                        <div className="flex h-32 w-full items-end rounded-md bg-muted/40">
                                            <div
                                                className="w-full rounded-md bg-primary/80"
                                                style={{
                                                    height: `${paguMaks > 0 ? Math.max(3, (t.pagu / paguMaks) * 100) : 0}%`,
                                                }}
                                                title={`${t.label}: ${formatCurrency(t.pagu)} (${t.jumlah} pekerjaan)`}
                                            />
                                        </div>
                                        <span className="text-center text-xs text-muted-foreground">
                                            {t.label}
                                            <span className="block">{t.jumlah} paket</span>
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>

                <div className="space-y-4">
                    <Card>
                        <CardHeader className="pb-3">
                            <SectionHeader icon={ClipboardList} title="Status Pekerjaan" />
                            <CardDescription>
                                Selesai dihitung dari progress 100% atau status selesai
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {status.total === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Belum ada pekerjaan di desa ini.
                                </p>
                            ) : (
                                <>
                                    <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                                        <div
                                            className="bg-primary"
                                            style={{ width: `${persenStatus(status.aktif)}%` }}
                                        />
                                        <div
                                            className="bg-emerald-500"
                                            style={{ width: `${persenStatus(status.selesai)}%` }}
                                        />
                                        <div
                                            className="bg-destructive"
                                            style={{ width: `${persenStatus(status.batal)}%` }}
                                        />
                                    </div>
                                    <div className="grid grid-cols-3 gap-3 text-center">
                                        <div>
                                            <p className="text-lg font-bold">{status.aktif}</p>
                                            <p className="text-xs text-muted-foreground">Aktif</p>
                                        </div>
                                        <div>
                                            <p className="text-lg font-bold">{status.selesai}</p>
                                            <p className="text-xs text-muted-foreground">Selesai</p>
                                        </div>
                                        <div>
                                            <p className="text-lg font-bold">{status.batal}</p>
                                            <p className="text-xs text-muted-foreground">Batal</p>
                                        </div>
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <SectionHeader icon={FileText} title="Usulan Kegiatan" />
                        </CardHeader>
                        <CardContent>
                            {totalUsulan > 0 ? (
                                <p className="text-sm">
                                    <span className="text-lg font-bold">{totalUsulan}</span>{' '}
                                    usulan kegiatan tercatat untuk desa ini.
                                </p>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    Belum ada usulan kegiatan untuk desa ini.
                                </p>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    )
}

type SpamDetail = NonNullable<
    Awaited<ReturnType<typeof getSpamIntegrationByDesa>>['data']
>
type SpmDetail = NonNullable<
    Awaited<ReturnType<typeof getSpmSanitasiIntegrationByDesa>>['data']
>

function AirMinumTab({
    detail,
    loading,
    error,
    onRetry,
}: {
    detail: SpamDetail | undefined
    loading: boolean
    error: boolean
    onRetry: () => void
}) {
    return (
        <Card>
            <CardHeader className="pb-3">
                <SectionHeader icon={Droplets} title="Infrastruktur Air Minum" />
            </CardHeader>
            <CardContent>
                {loading ? (
                    <SkeletonStatistik />
                ) : error || !detail ? (
                    <ErrorBagian
                        pesan="Gagal memuat data infrastruktur air minum."
                        onRetry={onRetry}
                    />
                ) : (
                    <div className="space-y-4">
                        <div className={statGridClass}>
                            <StatCard icon={Droplets} label="Total Unit" value={detail.unit_count} />
                            <StatCard
                                icon={CheckCircle2}
                                label="Paket Tertaut"
                                value={detail.linked_count ?? 0}
                            />
                            <StatCard
                                icon={Home}
                                label="SR Capaian"
                                value={formatDesaNumber(detail.derived.sr)}
                            />
                            <StatCard
                                icon={Users}
                                label="KK Capaian"
                                value={formatDesaNumber(detail.derived.kk)}
                            />
                        </div>

                        <SpamCompareCard derived={detail.derived} manual={detail.manual} />

                        {detail.units.length > 0 ? (
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Unit</TableHead>
                                            <TableHead>Sistem Layanan</TableHead>
                                            <TableHead>SIMSPAM</TableHead>
                                            <TableHead>POKMAS</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {detail.units.map((u) => (
                                            <TableRow key={u.id}>
                                                <TableCell className="font-medium">
                                                    {u.name || '-'}
                                                </TableCell>
                                                <TableCell>{u.sistem_layanan || '-'}</TableCell>
                                                <TableCell>
                                                    <Badge
                                                        variant={u.is_simspam ? 'default' : 'outline'}
                                                    >
                                                        {u.is_simspam ? 'Ya' : 'Tidak'}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>{u.pokmas || '-'}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <p className="py-4 text-sm text-muted-foreground">
                                Belum ada unit SPAM terdaftar di desa ini.
                            </p>
                        )}

                        {detail.pekerjaan.length > 0 && (
                            <div className="space-y-2">
                                <h4 className="text-sm font-semibold">
                                    Paket Pekerjaan Air Minum ({detail.pekerjaan.length})
                                </h4>
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Nama Paket</TableHead>
                                                <TableHead>Tahun</TableHead>
                                                <TableHead>Progress</TableHead>
                                                <TableHead>Capaian</TableHead>
                                                <TableHead className="text-right">
                                                    Nilai Kontrak
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {detail.pekerjaan.map((p) => (
                                                <TableRow key={p.id}>
                                                    <TableCell className="font-medium">
                                                        <Link
                                                            to="/pekerjaan/$id"
                                                            params={{ id: p.id.toString() }}
                                                            className="hover:underline"
                                                        >
                                                            {p.nama_paket}
                                                        </Link>
                                                    </TableCell>
                                                    <TableCell>{p.tahun_anggaran || '-'}</TableCell>
                                                    <TableCell>
                                                        <ProgressBar value={p.progress_total} />
                                                    </TableCell>
                                                    <TableCell>
                                                        {p.sr} SR / {p.kk} KK
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        {formatCurrency(p.nilai_kontrak)}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    )
}

function SanitasiTab({
    detail,
    loading,
    error,
    onRetry,
}: {
    detail: SpmDetail | undefined
    loading: boolean
    error: boolean
    onRetry: () => void
}) {
    return (
        <Card>
            <CardHeader className="pb-3">
                <SectionHeader icon={Toilet} title="Infrastruktur Sanitasi" />
            </CardHeader>
            <CardContent>
                {loading ? (
                    <SkeletonStatistik />
                ) : error || !detail ? (
                    <ErrorBagian
                        pesan="Gagal memuat data infrastruktur sanitasi."
                        onRetry={onRetry}
                    />
                ) : (
                    <div className="space-y-4">
                        <div className={statGridClass}>
                            <StatCard
                                icon={Building2}
                                label="Total Infrastruktur"
                                value={detail.infrastruktur_count}
                            />
                            <StatCard
                                icon={CheckCircle2}
                                label="Paket Tertaut"
                                value={detail.linked_count}
                            />
                            <StatCard
                                icon={Home}
                                label="Pemanfaat KK"
                                value={formatDesaNumber(detail.derived.kk)}
                            />
                            <StatCard
                                icon={Users}
                                label="Pemanfaat Jiwa"
                                value={formatDesaNumber(detail.derived.jiwa)}
                            />
                        </div>

                        <SpmCompareCard
                            infrastrukturCount={detail.infrastruktur_count}
                            derived={detail.derived}
                            manual={detail.manual}
                        />

                        {detail.infrastruktur.length > 0 ? (
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama Infrastruktur</TableHead>
                                            <TableHead>Jenis</TableHead>
                                            <TableHead>Pemanfaat KK</TableHead>
                                            <TableHead>Pekerjaan Tertaut</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {detail.infrastruktur.map((infra) => (
                                            <TableRow key={infra.id}>
                                                <TableCell className="font-medium">
                                                    {infra.nama_infrastruktur}
                                                </TableCell>
                                                <TableCell>{infra.jenis}</TableCell>
                                                <TableCell>
                                                    {formatDesaNumber(infra.jumlah_pemanfaat_kk)}
                                                </TableCell>
                                                <TableCell>
                                                    {infra.linked_pekerjaan_count}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <p className="py-4 text-sm text-muted-foreground">
                                Belum ada infrastruktur sanitasi di desa ini.
                            </p>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    )
}

function PekerjaanTab({ pekerjaan }: { pekerjaan: Pekerjaan[] }) {
    const [search, setSearch] = useState('')
    const [tahun, setTahun] = useState('all')
    const [status, setStatus] = useState<StatusFilter>('all')
    const [sort, setSort] = useState<PekerjaanSort>('pagu-desc')
    const [selected, setSelected] = useState<Pekerjaan | null>(null)

    const tahunOptions = useMemo(() => daftarTahun(pekerjaan), [pekerjaan])
    const adaTanpaTahun = useMemo(
        () => pekerjaan.some((p) => tahunPekerjaan(p) === null),
        [pekerjaan],
    )
    const hasil = useMemo(
        () => sortPekerjaan(filterPekerjaan(pekerjaan, { search, tahun, status }), sort),
        [pekerjaan, search, tahun, status, sort],
    )

    return (
        <Card>
            <CardHeader className="pb-3">
                <SectionHeader icon={Building2} title="Daftar Pekerjaan" />
                <CardDescription>
                    Menampilkan {hasil.length} dari {pekerjaan.length} pekerjaan di desa ini
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_160px_160px_180px]">
                    <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari nama paket..."
                            className="pl-8"
                            aria-label="Cari nama paket"
                        />
                    </div>
                    <Select value={tahun} onValueChange={setTahun}>
                        <SelectTrigger aria-label="Filter tahun anggaran">
                            <SelectValue placeholder="Semua tahun" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua tahun</SelectItem>
                            {tahunOptions.map((t) => (
                                <SelectItem key={t} value={t}>
                                    TA {t}
                                </SelectItem>
                            ))}
                            {adaTanpaTahun && (
                                <SelectItem value="tanpa-tahun">Tanpa tahun</SelectItem>
                            )}
                        </SelectContent>
                    </Select>
                    <Select
                        value={status}
                        onValueChange={(v) => setStatus(v as StatusFilter)}
                    >
                        <SelectTrigger aria-label="Filter status">
                            <SelectValue placeholder="Semua status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua status</SelectItem>
                            <SelectItem value="active">Aktif</SelectItem>
                            <SelectItem value="completed">Selesai</SelectItem>
                            <SelectItem value="canceled">Batal</SelectItem>
                        </SelectContent>
                    </Select>
                    <Select value={sort} onValueChange={(v) => setSort(v as PekerjaanSort)}>
                        <SelectTrigger aria-label="Urutkan pekerjaan">
                            <SelectValue placeholder="Urutkan" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="pagu-desc">Pagu terbesar</SelectItem>
                            <SelectItem value="pagu-asc">Pagu terkecil</SelectItem>
                            <SelectItem value="progress-desc">Progress tertinggi</SelectItem>
                            <SelectItem value="progress-asc">Progress terendah</SelectItem>
                            <SelectItem value="nama-asc">Nama A-Z</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                {pekerjaan.length === 0 ? (
                    <p className="py-4 text-sm text-muted-foreground">
                        Belum ada pekerjaan di desa ini.
                    </p>
                ) : hasil.length === 0 ? (
                    <p className="py-4 text-sm text-muted-foreground">
                        Tidak ada pekerjaan yang cocok dengan pencarian/filter.
                    </p>
                ) : (
                    <>
                        {/* Tabel desktop */}
                        <div className="hidden overflow-x-auto md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Nama Paket</TableHead>
                                        <TableHead>Tahun</TableHead>
                                        <TableHead>Kode Rekening</TableHead>
                                        <TableHead className="text-right">Pagu</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Progress</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {hasil.map((p) => (
                                        <TableRow key={p.id}>
                                            <TableCell className="max-w-[360px] font-medium">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelected(p)}
                                                    className="text-left hover:underline"
                                                >
                                                    {p.nama_paket}
                                                </button>
                                            </TableCell>
                                            <TableCell>{tahunPekerjaan(p) ?? '-'}</TableCell>
                                            <TableCell className="font-mono text-xs">
                                                {p.kode_rekening || '-'}
                                            </TableCell>
                                            <TableCell className="text-right tabular-nums">
                                                {formatCurrency(p.pagu)}
                                            </TableCell>
                                            <TableCell>
                                                <StatusBadge status={statusPekerjaan(p)} />
                                            </TableCell>
                                            <TableCell>
                                                <ProgressBar value={p.progress_total} />
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        {/* Kartu mobile */}
                        <div className="space-y-2 md:hidden">
                            {hasil.map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => setSelected(p)}
                                    className="w-full rounded-lg border p-3 text-left"
                                >
                                    <span className="flex items-start justify-between gap-2">
                                        <span className="min-w-0 font-medium">{p.nama_paket}</span>
                                        <StatusBadge status={statusPekerjaan(p)} />
                                    </span>
                                    <span className="mt-1 block text-xs text-muted-foreground">
                                        TA {tahunPekerjaan(p) ?? '-'} · {formatCurrency(p.pagu)}
                                    </span>
                                    <span className="mt-2 block">
                                        <ProgressBar value={p.progress_total} />
                                    </span>
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </CardContent>

            <Sheet open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
                <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
                    {selected && (
                        <>
                            <SheetHeader>
                                <SheetTitle className="pr-6 text-left">
                                    {selected.nama_paket}
                                </SheetTitle>
                                <SheetDescription className="text-left">
                                    Ringkasan pekerjaan di desa ini
                                </SheetDescription>
                            </SheetHeader>
                            <div className="space-y-4 px-4 pb-6">
                                <div className="flex items-center gap-2">
                                    <StatusBadge status={statusPekerjaan(selected)} />
                                    <Badge variant="outline">
                                        TA {tahunPekerjaan(selected) ?? '-'}
                                    </Badge>
                                </div>
                                <div>
                                    <p className="mb-1 text-xs text-muted-foreground">
                                        Progress pekerjaan
                                    </p>
                                    <ProgressBar value={selected.progress_total} />
                                </div>
                                <dl className="space-y-2 text-sm">
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">Pagu</dt>
                                        <dd className="font-medium tabular-nums">
                                            {formatCurrency(selected.pagu)}
                                        </dd>
                                    </div>
                                    <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">Kode rekening</dt>
                                        <dd className="break-all text-right font-mono text-xs">
                                            {selected.kode_rekening || '-'}
                                        </dd>
                                    </div>
                                    {selected.kegiatan?.nama_sub_kegiatan && (
                                        <div className="flex justify-between gap-4">
                                            <dt className="shrink-0 text-muted-foreground">
                                                Sub kegiatan
                                            </dt>
                                            <dd className="text-right">
                                                {selected.kegiatan.nama_sub_kegiatan}
                                            </dd>
                                        </div>
                                    )}
                                </dl>
                                <Button asChild className="w-full">
                                    <Link
                                        to="/pekerjaan/$id"
                                        params={{ id: selected.id.toString() }}
                                    >
                                        Buka detail pekerjaan
                                    </Link>
                                </Button>
                            </div>
                        </>
                    )}
                </SheetContent>
            </Sheet>
        </Card>
    )
}

function LoadingState() {
    return (
        <div className="space-y-4">
            <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-md" />
                <div>
                    <Skeleton className="h-7 w-48" />
                    <Skeleton className="mt-1 h-4 w-32" />
                </div>
            </div>
            <div className={statGridClass}>
                {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-[92px] rounded-lg" />
                ))}
            </div>
            <Skeleton className="h-11 w-full max-w-md rounded-lg" />
            <Skeleton className="h-[420px] w-full rounded-lg" />
        </div>
    )
}

function ErrorState({ desaId }: { desaId: number }) {
    return (
        <div className="space-y-6">
            <Button variant="ghost" size="icon" asChild aria-label="Kembali ke daftar desa">
                <Link to="/desa">
                    <ArrowLeft className="h-5 w-5" />
                </Link>
            </Button>
            <div className="flex min-h-[300px] flex-col items-center justify-center gap-3">
                <p className="text-lg font-semibold text-muted-foreground">
                    Gagal memuat data desa
                </p>
                <p className="text-sm text-muted-foreground">ID: {desaId}</p>
                <Button variant="outline" asChild>
                    <Link to="/desa">Kembali ke daftar desa</Link>
                </Button>
            </div>
        </div>
    )
}
