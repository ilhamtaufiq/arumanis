import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { formatDistanceToNow } from 'date-fns'
import { isTodayWib, toWib } from '@/lib/wib'
import { id as localeId } from 'date-fns/locale'
import {
    Activity,
    BellRing,
    Briefcase,
    CalendarDays,
    ClipboardList,
    FileText,
    RefreshCw,
    TrendingUp,
    Wallet,
} from 'lucide-react'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BannerNotification } from '@/features/notifications/components/BannerNotification'
import { useEvents } from '@/features/calendar/api'
import { useAuditLogs } from '@/features/calendar/api/audit'
import type { AuditLog, AuditLogPekerjaanTab } from '@/features/calendar/types/audit'
import { getNotifications } from '@/features/notifications/api/notifications'
import { getPekerjaan } from '@/features/pekerjaan/api/pekerjaan'
import { getTiketList } from '@/features/tiket/api/tiket'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { useAuthStore } from '@/stores/auth-stores'
import { getDashboardStats } from '../api/dashboard'
import { formatCurrency, formatNumber } from '../lib/format'
import { DashboardSpmCharts } from './DashboardSpmCharts'
import { DashboardStatCard } from './DashboardStatCard'

function greeting() {
    const hour = new Date().getHours()
    if (hour < 11) return 'Selamat pagi'
    if (hour < 15) return 'Selamat siang'
    if (hour < 18) return 'Selamat sore'
    return 'Selamat malam'
}

const ACTIVITY_LABELS: Record<string, string> = {
    Foto: 'foto dokumentasi',
    Penerima: 'penerima manfaat',
    Pekerjaan: 'paket pekerjaan',
    Event: 'jadwal kegiatan',
    Berkas: 'berkas dokumen',
    Progress: 'progres pekerjaan',
    Kontrak: 'data kontrak',
    KontrakAddendum: 'adendum kontrak',
    Kegiatan: 'kegiatan',
    Output: 'output pekerjaan',
    Penyedia: 'penyedia',
    Pengawas: 'pengawas',
    Pengelola: 'pengelola',
    Tiket: 'tiket',
    TiketComment: 'komentar tiket',
    Blog: 'artikel',
    BlogComment: 'komentar artikel',
    KegiatanRole: 'peran kegiatan',
    OutputBaru: 'output',
    Desa: 'desa',
    Kecamatan: 'kecamatan',
    User: 'pengguna',
    Sk: 'SK',
    UsulanKegiatan: 'usulan kegiatan',
    DraftPekerjaan: 'draf pekerjaan',
    DocumentRegister: 'register dokumen',
    DocumentType: 'jenis dokumen',
    ChecklistItem: 'item checklist',
    UnitChecklist: 'checklist unit',
    UnitSpam: 'unit SPAM',
    SpamAchievement: 'capaian SPAM',
    SpamBudget: 'anggaran SPAM',
    SpmSanitasi: 'SPM sanitasi',
    PetaPeripaan: 'peta perpipaan',
    PanduanPage: 'halaman panduan',
    MenuPermission: 'izin menu',
    RoutePermission: 'izin rute',
    SignatureLibrary: 'pustaka tanda tangan',
    ToolPdf: 'perkakas PDF',
    Tag: 'tag',
    AppSetting: 'pengaturan aplikasi',
    UserDriveItem: 'berkas drive',
}

const NAME_KEYS = [
    'nama_paket',
    'nama_kegiatan',
    'nama',
    'name',
    'title',
    'judul',
    'subjek',
    'nomor_kontrak',
    'keterangan',
]

function pickName(values: Record<string, unknown> | null): string | null {
    if (!values) return null
    for (const key of NAME_KEYS) {
        const v = values[key]
        if (typeof v === 'string' && v.trim()) return v.trim()
    }
    return null
}

function activityVerb(type: string, event: AuditLog['event']): string {
    if (event === 'deleted') return 'menghapus'
    if (event === 'updated') return 'memperbarui'
    switch (type) {
        case 'Foto':
        case 'Berkas':
        case 'UserDriveItem':
            return 'mengunggah'
        case 'Penerima':
            return 'mendaftarkan'
        case 'Event':
        case 'TiketComment':
        case 'BlogComment':
        case 'Blog':
            return 'menambahkan'
        default:
            return 'membuat'
    }
}

function describeActivity(log: AuditLog): string {
    const type = log.auditable_type.split('\\').pop() ?? ''
    const label = ACTIVITY_LABELS[type] ?? (type.toLowerCase().replace(/([a-z])([A-Z])/g, '$1 $2') || 'data')
    const name =
        (type === 'Pekerjaan' ? log.pekerjaan?.nama_paket : null) ??
        pickName(log.new_values) ??
        pickName(log.old_values)
    return `${activityVerb(type, log.event)} ${label}${name ? ` ${name}` : ''}`
}

/** Kalimat operasional untuk satu aktivitas. Konteks paket ditampilkan terpisah di baris kedua. */
/** Kalimat aktivitas, konteks paket, dan tujuan klik (halaman pekerjaan dan tab-nya). */
function kalimatAktivitas(log: AuditLog): {
    kalimat: string
    konteks: string | null
    tujuan: { id: number; tab: AuditLogPekerjaanTab | null } | null
} {
    const type = log.auditable_type.split('\\').pop() ?? ''
    const oleh = log.user?.name ?? 'Seseorang'
    const nomor = log.auditable_id ? ` (#${log.auditable_id})` : ''
    const konteks = type === 'Pekerjaan' ? null : (log.pekerjaan?.nama_paket ?? null)
    // Paket yang sudah dihapus tidak punya halaman tujuan.
    const tujuan =
        log.event !== 'deleted' && log.pekerjaan?.id
            ? { id: log.pekerjaan.id, tab: log.pekerjaan.tab ?? null }
            : null
    if (log.event === 'created' && (type === 'Foto' || type === 'Berkas')) {
        const nama = type === 'Foto' ? 'Foto dokumentasi baru' : 'Berkas baru'
        return { kalimat: `${nama}${nomor} diunggah oleh ${oleh}`, konteks, tujuan }
    }
    return { kalimat: `${oleh} ${describeActivity(log)}`, konteks, tujuan }
}

export function Dashboard() {
    const { tahunAnggaran } = useAppSettingsValues()
    const user = useAuthStore((s) => s.auth.user)
    const canViewStats =
        user?.roles?.some((role) => role === 'admin' || role === 'manager') ?? false

    const statsQuery = useQuery({
        queryKey: ['dashboard-stats', tahunAnggaran],
        queryFn: () => getDashboardStats(tahunAnggaran),
        enabled: canViewStats,
        staleTime: 60_000,
    })

    const { data: events } = useEvents()

    const { data: notifData } = useQuery({
        queryKey: ['dashboard-mini', 'notifications'],
        queryFn: () => getNotifications(true),
        staleTime: 30_000,
    })

    const { data: tiketData } = useQuery({
        queryKey: ['dashboard-mini', 'tiket'],
        queryFn: () => getTiketList({ per_page: 5, status: 'open' }),
        staleTime: 30_000,
    })

    const { data: activityData, isLoading: activityLoading } = useAuditLogs({ per_page: 6 })

    const { data: progressData, isLoading: progressLoading } = useQuery({
        queryKey: ['dashboard-mini', 'progress-incomplete', tahunAnggaran],
        queryFn: async () => {
            const res = await getPekerjaan({
                per_page: 50,
                tahun: tahunAnggaran,
                status: 'active',
                summary: true,
                // Paket konsultan tidak ikut daftar progres fisik.
                is_konsultan: 0,
            })
            return (res.data ?? [])
                .map((p) => ({
                    id: p.id,
                    nama_paket: p.nama_paket,
                    fisik: Number(p.progress_estimasi_fisik ?? 0),
                    keuangan: Number(p.progress_estimasi_keuangan ?? 0),
                }))
                .filter((p) => p.fisik < 100)
                .sort((a, b) => a.fisik - b.fisik)
                .slice(0, 5)
        },
        staleTime: 60_000,
    })

    const stats = statsQuery.data
    const todayEvents =
        events?.filter((e) => isTodayWib(toWib(e.start))).slice(0, 5) ?? []
    const recentActivity = activityData?.data?.slice(0, 6) ?? []
    const unread = notifData?.notifications?.slice(0, 3) ?? []
    // biome-ignore lint: tiket response shape varies, read defensively
    const tiketList: Array<{ id: number; subjek: string }> = (
        tiketData as unknown as { data?: Array<{ id: number; subjek: string }> }
    )?.data?.slice(0, 3) ?? []

    const todayLabel = new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    })

    return (
        <>
            <BannerNotification />
            <Header fixed />
            <Main fluid className="w-full max-w-none px-3 pb-8 pt-4 sm:px-5">
                <div className="flex w-full min-w-0 flex-col gap-6">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <h1 className="truncate text-xl font-semibold tracking-tight">
                                {greeting()}
                                {user?.name ? `, ${user.name}` : ''}
                            </h1>
                            <p className="text-sm text-muted-foreground">
                                {todayLabel} · TA {tahunAnggaran}
                            </p>
                        </div>
                        {canViewStats ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => void statsQuery.refetch()}
                                disabled={statsQuery.isFetching}
                            >
                                <RefreshCw className={statsQuery.isFetching ? 'animate-spin' : ''} />
                                {statsQuery.isFetching ? 'Memuat…' : 'Muat ulang'}
                            </Button>
                        ) : null}
                    </div>

                    {canViewStats ? (
                        <section aria-label="Ringkasan">
                            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                <DashboardStatCard
                                    title="Kegiatan"
                                    value={formatNumber(stats?.totalKegiatan ?? 0)}
                                    icon={ClipboardList}
                                    description={`TA ${tahunAnggaran}`}
                                    isLoading={statsQuery.isLoading}
                                    variant="info"
                                    compact
                                />
                                <DashboardStatCard
                                    title="Pekerjaan"
                                    value={formatNumber(stats?.totalPekerjaan ?? 0)}
                                    icon={Briefcase}
                                    description="Paket aktif"
                                    isLoading={statsQuery.isLoading}
                                    variant="primary"
                                    compact
                                />
                                <DashboardStatCard
                                    title="Kontrak"
                                    value={formatNumber(stats?.totalKontrak ?? 0)}
                                    icon={FileText}
                                    description="Kontrak aktif"
                                    isLoading={statsQuery.isLoading}
                                    variant="warning"
                                    compact
                                />
                                <DashboardStatCard
                                    title="Nilai kontrak"
                                    value={formatCurrency(stats?.totalNilaiKontrak ?? 0)}
                                    icon={Wallet}
                                    description="Total nilai kontrak"
                                    isLoading={statsQuery.isLoading}
                                    variant="success"
                                    compact
                                />
                            </div>
                        </section>
                    ) : null}

                    <DashboardSpmCharts />

                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <Card className="rounded-xl border border-border/70 bg-card/60 backdrop-blur-md shadow-sm">
                            <CardHeader className="pb-3">
                                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                    <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                                        <CalendarDays className="h-5 w-5 text-primary shrink-0" />
                                        Hari ini
                                    </CardTitle>
                                    <p className="text-xs sm:text-sm text-muted-foreground">
                                        Total {todayEvents.length} kegiatan
                                    </p>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {todayEvents.length === 0 ? (
                                    <div className="py-5 text-center text-sm text-muted-foreground">
                                        <p>Tidak ada kegiatan hari ini.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto min-w-0">
                                        <ul className="divide-y divide-border/40">
                                            {todayEvents.map((e) => (
                                                <li key={e.id} className="flex items-start gap-3 py-2.5 min-w-0">
                                                    <span className="w-12 shrink-0 text-xs sm:text-sm font-semibold tabular-nums text-muted-foreground pt-0.5">
                                                        {new Date(e.start).toLocaleTimeString('id-ID', {
                                                            hour: '2-digit',
                                                            minute: '2-digit',
                                                            timeZone: 'Asia/Jakarta',
                                                        })}
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                        <span className="block truncate text-sm font-medium">{e.title}</span>
                                                        {e.location ? (
                                                            <span className="block truncate text-xs text-muted-foreground mt-0.5">
                                                                {e.location}
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                <Button variant="link" size="sm" className="mt-3 h-auto p-0 text-xs font-semibold text-primary" asChild>
                                    <Link to="/calendar">Buka kalender →</Link>
                                </Button>
                            </CardContent>
                        </Card>

                        <Card className="rounded-xl border border-border/70 bg-card/60 backdrop-blur-md shadow-sm">
                            <CardHeader className="pb-3">
                                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                    <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                                        <BellRing className="h-5 w-5 shrink-0 text-muted-foreground" />
                                        Perlu perhatian
                                    </CardTitle>
                                    <p className="text-xs sm:text-sm text-muted-foreground">
                                        Total {unread.length + tiketList.length} items
                                    </p>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {unread.length === 0 && tiketList.length === 0 ? (
                                    <div className="py-5 text-center text-sm text-muted-foreground">
                                        <p>Tidak ada yang mendesak.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto min-w-0">
                                        <ul className="divide-y divide-border/40">
                                            {unread.map((n) => (
                                                <li key={n.id} className="py-2.5 min-w-0">
                                                    <p className="truncate text-sm font-medium">{n.data.title}</p>
                                                    <p className="truncate text-xs text-muted-foreground mt-0.5">
                                                        {n.data.message}
                                                    </p>
                                                </li>
                                            ))}
                                            {tiketList.map((t) => (
                                                <li key={`tiket-${t.id}`} className="py-2.5 min-w-0">
                                                    <div className="flex items-center justify-between gap-2 min-w-0">
                                                        <p className="truncate text-sm font-medium">{t.subjek}</p>
                                                        <Badge variant="outline" className="text-[10px] h-5 px-1.5 shrink-0">
                                                            Tiket #{t.id}
                                                        </Badge>
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                <div className="mt-3 flex flex-wrap items-center gap-y-1 gap-x-3 text-xs">
                                    <Button variant="link" size="sm" className="h-auto p-0 font-semibold" asChild>
                                        <Link to="/pekerjaan">Pekerjaan</Link>
                                    </Button>
                                    <span className="text-muted-foreground/40">•</span>
                                    <Button variant="link" size="sm" className="h-auto p-0 font-semibold" asChild>
                                        <Link to="/dashboard/progres">Rekap Progress</Link>
                                    </Button>
                                    <span className="text-muted-foreground/40">•</span>
                                    <Button variant="link" size="sm" className="h-auto p-0 font-semibold" asChild>
                                        <Link to="/tiket">Tiket</Link>
                                    </Button>
                                    <span className="text-muted-foreground/40">•</span>
                                    <Button variant="link" size="sm" className="h-auto p-0 font-semibold" asChild>
                                        <Link to="/map">Peta</Link>
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <CardTitle className="flex items-center gap-2">
                                    <TrendingUp className="h-5 w-5" />
                                    Progress estimasi belum 100%
                                </CardTitle>
                                <p className="text-sm text-muted-foreground">
                                    Total {(progressData ?? []).length} paket
                                </p>
                            </div>
                        </CardHeader>
                        <CardContent>
                            {progressLoading ? (
                                <div className="flex items-center justify-center py-6">
                                    <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : (progressData ?? []).length === 0 ? (
                                <div className="py-6 text-center text-sm text-muted-foreground">
                                    <p>Semua paket sudah 100%.</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <ul className="divide-y">
                                        {(progressData ?? []).map((p) => (
                                            <li key={p.id}>
                                                <Link
                                                    to="/pekerjaan/$id"
                                                    params={{ id: String(p.id) }}
                                                    className="flex items-center gap-3 py-2.5"
                                                >
                                                    <span className="min-w-0 flex-1 truncate text-sm">
                                                        {p.nama_paket}
                                                    </span>
                                                    <div className="flex w-36 shrink-0 flex-col gap-1 sm:w-44">
                                                        <div className="flex items-center justify-between text-xs tabular-nums">
                                                            <span className={p.fisik > 0 ? 'font-semibold text-foreground' : 'text-muted-foreground'}>
                                                                Fisik {p.fisik}%
                                                            </span>
                                                            <span className="text-muted-foreground">Keu {p.keuangan}%</span>
                                                        </div>
                                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                                                            <div
                                                                className="h-full rounded-full bg-primary"
                                                                style={{ width: `${Math.min(100, Math.max(0, p.fisik))}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                            <Button variant="link" size="sm" className="mt-2 h-auto p-0" asChild>
                                <Link to="/dashboard/progres">Buka rekap progress →</Link>
                            </Button>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <CardTitle className="flex items-center gap-2">
                                    <Activity className="h-5 w-5" />
                                    Update terbaru dari pengguna
                                </CardTitle>
                                <p className="text-sm text-muted-foreground">
                                    Total {recentActivity.length} aktivitas
                                </p>
                            </div>
                        </CardHeader>
                        <CardContent>
                            {activityLoading ? (
                                <div className="flex items-center justify-center py-6">
                                    <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : recentActivity.length === 0 ? (
                                <div className="py-6 text-center text-sm text-muted-foreground">
                                    <p>Belum ada aktivitas tercatat.</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <ul className="divide-y">
                                        {recentActivity.map((log) => {
                                            const { kalimat, konteks, tujuan } = kalimatAktivitas(log)
                                            const isi = (
                                                <>
                                                    <div className="min-w-0">
                                                        <p className="line-clamp-2 text-sm leading-snug">{kalimat}</p>
                                                        {konteks ? (
                                                            <p className="truncate text-xs text-muted-foreground mt-0.5">{konteks}</p>
                                                        ) : null}
                                                    </div>
                                                    <span className="shrink-0 pt-0.5 text-xs text-muted-foreground">
                                                        {formatDistanceToNow(new Date(log.created_at), {
                                                            addSuffix: true,
                                                            locale: localeId,
                                                        })}
                                                    </span>
                                                </>
                                            )
                                            return (
                                            <li key={log.id} className="py-2.5">
                                                {tujuan ? (
                                                    <Link
                                                        to="/pekerjaan/$id"
                                                        params={{ id: String(tujuan.id) }}
                                                        search={tujuan.tab ? { tab: tujuan.tab } : {}}
                                                        className="-mx-2 flex items-start justify-between gap-3 rounded-md px-2 transition-colors hover:bg-muted/40"
                                                    >
                                                        {isi}
                                                    </Link>
                                                ) : (
                                                    <div className="flex items-start justify-between gap-3">{isi}</div>
                                                )}
                                            </li>
                                            )
                                        })}
                                    </ul>
                                </div>
                            )}
                            <Button variant="link" size="sm" className="mt-2 h-auto p-0" asChild>
                                <Link to="/audit-logs">Lihat semua aktivitas →</Link>
                            </Button>
                        </CardContent>
                    </Card>
                    </div>
                </div>
            </Main>
        </>
    )
}
