import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
    Award,
    Briefcase,
    Building2,
    CalendarDays,
    Camera,
    Eye,
    EyeOff,
    History,
    IdCard,
    KeyRound,
    LogOut,
    Mail,
    Phone,
    Save,
    Shield,
    User as UserIcon,
    Users,
    type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { SignOutDialog } from '@/components/sign-out-dialog'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { getCurrentUser } from '@/features/auth/api'
import { useAuditLogsList } from '@/features/audit-logs/hooks/useAuditLogs'
import type { AuditLog } from '@/features/audit-logs/types'
import { AvatarPickerDialog } from '@/features/profile/components/AvatarPickerDialog'
import { normalizeOptionalText, toFormText } from '@/features/profile/lib/profile-fields'
import { deleteMyAvatar, updateMyProfile, uploadMyAvatar } from '@/features/users/api'
import { userKeys } from '@/features/users/hooks/useUsers'
import type { User, UserFormData, UserGender } from '@/features/users/types'
import { formatUserGenderLabel, isLegacyDicebearAvatarUrl, type AvatarPreset } from '@/lib/user-avatar'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-stores'
import { Kartu } from '../components/mobile-ui'
import { MobileContainer } from '../components/MobileShell'
import { PengalihTema } from '../components/PengalihTema'

const KELAS_INPUT =
    'h-[52px] w-full rounded-2xl bg-muted px-4 text-[15px] outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring/40'

function BarisInfo({ ikon: Ikon, label, nilai }: { ikon: LucideIcon; label: string; nilai?: ReactNode }) {
    return (
        <div className="flex items-center gap-3 py-2.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-container text-primary">
                <Ikon className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-muted-foreground">{label}</span>
                <span className="block truncate text-[15px] font-semibold">{nilai || 'Belum diisi'}</span>
            </span>
        </div>
    )
}

function Bidang({
    id,
    label,
    ikon: Ikon,
    children,
    bantuan,
}: {
    id: string
    label: string
    ikon: LucideIcon
    children: ReactNode
    bantuan?: string
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <label htmlFor={id} className="flex items-center gap-2 text-sm font-bold">
                <Ikon className="h-4 w-4 text-primary" aria-hidden />
                {label}
            </label>
            {children}
            {bantuan ? <p className="text-xs text-muted-foreground">{bantuan}</p> : null}
        </div>
    )
}

/**
 * Profil /m lengkap seperti web (ProfilePage): avatar + ubah avatar,
 * info akun, izin, tab Profil (form edit + ganti password) dan tab
 * Aktivitas (15 aksi terakhir), pengalih terang/gelap, dan keluar.
 * Logika serta endpoint sama persis dengan web — tidak ada endpoint baru.
 */
export function ProfilScreen() {
    const queryClient = useQueryClient()
    const { auth } = useAuthStore()
    const [keluarBuka, setKeluarBuka] = useState(false)
    const [tab, setTab] = useState<'profil' | 'aktivitas'>('profil')
    const [isSaving, setIsSaving] = useState(false)
    const [isAvatarUpdating, setIsAvatarUpdating] = useState(false)
    const [showPassword, setShowPassword] = useState(false)
    const [confirmPassword, setConfirmPassword] = useState('')
    const [isAvatarDialogOpen, setIsAvatarDialogOpen] = useState(false)
    const [userData, setUserData] = useState<User | null>(null)

    // Data diri sendiri dari /me: endpoint /users/{id} hanya untuk admin.
    const { data: fetchedUser, isLoading, isError, refetch } = useQuery({
        queryKey: userKeys.detail(auth.user?.id ?? 0),
        queryFn: getCurrentUser,
        enabled: !!auth.user?.id,
    })
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        nip: '',
        jabatan: '',
        whatsapp: '',
        unit_kerja: '',
        pangkat_golongan: '',
        gender: '' as UserGender | '',
        password: '',
    })

    // Aktivitas user (audit log) — endpoint existing, filter user_id.
    const { data: activityRes, isLoading: activityLoading } = useAuditLogsList(
        { user_id: auth.user?.id ?? 0, per_page: 15 },
        !!auth.user?.id,
    )

    useEffect(() => {
        if (!fetchedUser) return
        setUserData(fetchedUser)
        setFormData({
            name: fetchedUser.name || '',
            email: fetchedUser.email || '',
            nip: fetchedUser.nip || '',
            jabatan: fetchedUser.jabatan || '',
            whatsapp: toFormText(fetchedUser.whatsapp),
            unit_kerja: toFormText(fetchedUser.unit_kerja),
            pangkat_golongan: toFormText(fetchedUser.pangkat_golongan),
            gender: fetchedUser.gender || '',
            password: '',
        })
    }, [fetchedUser])

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target
        setFormData((prev) => ({ ...prev, [name]: value }))
    }

    const passwordStrength = useMemo(() => {
        const pw = formData.password
        if (!pw) return null
        let score = 0
        if (pw.length >= 8) score++
        if (pw.length >= 12) score++
        if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++
        if (/\d/.test(pw)) score++
        if (/[^a-zA-Z0-9]/.test(pw)) score++
        const levels = [
            { label: 'Lemah', tone: 'bg-red-500', max: 2 },
            { label: 'Sedang', tone: 'bg-amber-500', max: 4 },
            { label: 'Kuat', tone: 'bg-emerald-500', max: 5 },
        ] as const
        const level = score <= 2 ? levels[0] : score <= 4 ? levels[1] : levels[2]
        return { score, ...level }
    }, [formData.password])

    const passwordMismatch = Boolean(formData.password) && confirmPassword !== formData.password
    const passwordTooShort = Boolean(formData.password) && formData.password.length < 6

    const activity = activityRes?.data ?? []
    const permissionNames = useMemo(() => {
        const perms = userData?.permissions ?? []
        return perms.map((p) => p.name).sort()
    }, [userData?.permissions])

    const activeGender = formData.gender || userData?.gender || null
    const genderLabel = formatUserGenderLabel(activeGender)
    const rawAvatar = userData?.avatar ?? null
    // Avatar DiceBear lama diabaikan → jatuh ke preset 3D default.
    const storedAvatar = rawAvatar && !isLegacyDicebearAvatarUrl(rawAvatar) ? rawAvatar : null
    const uploadedAvatar = userData?.avatar_url ?? null

    const syncAuthUser = (patch: {
        name?: string
        email?: string
        gender?: string | null
        avatar?: string | null
        avatar_url?: string | null
    }) => {
        if (!auth.user) return
        auth.setUser({
            ...auth.user,
            name: patch.name ?? auth.user.name,
            email: patch.email ?? auth.user.email,
            gender: patch.gender !== undefined ? patch.gender : auth.user.gender,
            avatar: patch.avatar !== undefined ? patch.avatar : auth.user.avatar,
            avatar_url: patch.avatar_url !== undefined ? patch.avatar_url : auth.user.avatar_url,
        })
    }

    const applyAvatarUpdate = async (updated: User) => {
        setUserData(updated)
        syncAuthUser({ avatar: updated.avatar ?? null, avatar_url: updated.avatar_url ?? null })
        if (auth.user?.id) {
            await queryClient.invalidateQueries({ queryKey: userKeys.detail(auth.user.id) })
        }
    }

    /** Bungkus aksi avatar: state loading + toast error, lempar ulang agar dialog tetap terbuka. */
    const withAvatarAction = async (action: () => Promise<void>, errorMessage: string) => {
        if (!auth.user?.id) return
        try {
            setIsAvatarUpdating(true)
            await action()
        } catch (error) {
            console.error(errorMessage, error)
            toast.error(errorMessage)
            throw error
        } finally {
            setIsAvatarUpdating(false)
        }
    }

    const persistAvatar = async (avatar: string | null) => {
        let updated = await updateMyProfile({
            name: userData?.name ?? auth.user?.name,
            email: userData?.email ?? auth.user?.email,
            avatar,
        })
        // Foto upload selalu menang — hapus agar pilihan preset/default terlihat.
        if (updated.avatar_url) {
            updated = await deleteMyAvatar()
        }
        await applyAvatarUpdate(updated)
    }

    const handleSelectPreset = (preset: AvatarPreset) =>
        withAvatarAction(async () => {
            await persistAvatar(preset.url)
            toast.success('Avatar diperbarui')
        }, 'Gagal memperbarui avatar')

    const handleUploadAvatarFile = (file: File) =>
        withAvatarAction(async () => {
            await applyAvatarUpdate(await uploadMyAvatar(file))
            toast.success('Foto profil berhasil diunggah')
        }, 'Gagal mengunggah foto')

    const handleRemoveUploadedAvatar = () =>
        withAvatarAction(async () => {
            await applyAvatarUpdate(await deleteMyAvatar())
            toast.success('Foto upload dihapus')
        }, 'Gagal menghapus foto')

    const handleResetAvatar = () =>
        withAvatarAction(async () => {
            await persistAvatar(null)
            toast.success('Avatar dikembalikan ke default')
        }, 'Gagal mengembalikan avatar')

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!auth.user?.id) return
        if (passwordTooShort) {
            toast.error('Password minimal 6 karakter')
            return
        }
        if (passwordMismatch) {
            toast.error('Konfirmasi password tidak cocok')
            return
        }

        try {
            setIsSaving(true)
            const { password, unit_kerja, pangkat_golongan, ...rest } = formData
            const nextGender = formData.gender || null

            const payload: Partial<UserFormData> = {
                ...rest,
                gender: nextGender,
                unit_kerja: normalizeOptionalText(unit_kerja),
                pangkat_golongan: normalizeOptionalText(pangkat_golongan),
                ...(password ? { password } : {}),
            }

            // PUT /auth/profile — self-service, tidak butuh role admin.
            const updated = await updateMyProfile(payload)

            setUserData(updated)
            syncAuthUser({
                name: formData.name,
                email: formData.email,
                gender: nextGender,
            })

            await queryClient.invalidateQueries({ queryKey: userKeys.detail(auth.user.id) })

            setFormData((prev) => ({ ...prev, password: '' }))
            setConfirmPassword('')
            setShowPassword(false)
            toast.success('Profil berhasil diperbarui')
        } catch (error) {
            console.error('Failed to update profile:', error)
            toast.error('Gagal menyimpan profil')
        } finally {
            setIsSaving(false)
        }
    }

    const formatEvent = (log: AuditLog) => {
        const type = log.auditable_type.split('\\').pop() ?? log.auditable_type
        const eventLabel = log.event === 'created' ? 'dibuat' : log.event === 'updated' ? 'diperbarui' : 'dihapus'
        return `${type} ${eventLabel}`
    }

    return (
        <MobileContainer as='main' className='flex flex-col gap-5 px-4 pt-2'>
            <h1 className="m-display text-[32px] font-extrabold tracking-tight">Profil</h1>

            {isLoading ? (
                <Kartu>
                    <p className="py-6 text-center text-sm text-muted-foreground">Memuat profil…</p>
                </Kartu>
            ) : isError && !userData ? (
                <Kartu className="flex flex-col items-center gap-3 text-center">
                    <p className="text-sm text-error">Profil gagal dimuat.</p>
                    <button
                        type="button"
                        onClick={() => void refetch()}
                        className="min-h-11 rounded-full bg-muted px-5 text-sm font-semibold"
                    >
                        Coba lagi
                    </button>
                </Kartu>
            ) : (
                <>
                    <Kartu className="flex flex-col items-center gap-3 text-center">
                        <button
                            type="button"
                            className="group relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            onClick={() => setIsAvatarDialogOpen(true)}
                            aria-label="Ubah avatar"
                        >
                            <UserAvatar
                                className="m-grad-bg h-24 w-24 text-white"
                                fallbackClassName="m-grad-bg text-2xl font-bold text-white"
                                avatar={storedAvatar}
                                avatarUrl={uploadedAvatar}
                                gender={activeGender}
                                name={formData.name || userData?.name}
                                email={formData.email || userData?.email}
                                id={userData?.id}
                            />
                            <span className="absolute bottom-0 right-0 grid h-9 w-9 place-items-center rounded-full border-[3px] border-card bg-primary text-primary-foreground shadow">
                                <Camera className="h-4 w-4" aria-hidden />
                            </span>
                        </button>
                        <div className="min-w-0">
                            <h2 className="m-display truncate text-2xl font-extrabold tracking-tight">
                                {formData.name || userData?.name || auth.user?.name || 'Pengguna'}
                            </h2>
                            <p className="truncate text-sm text-muted-foreground">{formData.email || userData?.email}</p>
                        </div>
                        {(userData?.roles?.length ?? 0) > 0 ? (
                            <div className="flex flex-wrap justify-center gap-1.5">
                                {userData?.roles?.map((role) => (
                                    <span
                                        key={role.id}
                                        className="rounded-full bg-primary-container px-3 py-1 text-xs font-bold capitalize text-on-primary-container"
                                    >
                                        {role.name}
                                    </span>
                                ))}
                            </div>
                        ) : null}
                        <button
                            type="button"
                            onClick={() => setIsAvatarDialogOpen(true)}
                            disabled={isAvatarUpdating || isSaving}
                            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-muted text-sm font-bold transition-opacity active:opacity-80 disabled:opacity-60"
                        >
                            <Camera className="h-4 w-4 text-primary" aria-hidden />
                            Ubah avatar
                        </button>
                        <AvatarPickerDialog
                            open={isAvatarDialogOpen}
                            onOpenChange={setIsAvatarDialogOpen}
                            currentAvatar={storedAvatar}
                            uploadedAvatar={uploadedAvatar}
                            gender={activeGender}
                            busy={isAvatarUpdating}
                            onSelectPreset={handleSelectPreset}
                            onUpload={handleUploadAvatarFile}
                            onRemoveUpload={handleRemoveUploadedAvatar}
                            onReset={handleResetAvatar}
                            className="m-theme max-h-[92dvh] overflow-y-auto rounded-[28px]"
                        />
                    </Kartu>

                    <section aria-label="Info akun">
                        <Kartu className="py-3">
                            <h2 className="m-display pb-1 text-xl font-extrabold tracking-tight">Info akun</h2>
                            <div className="divide-y divide-border">
                                <BarisInfo ikon={Users} label="Jenis kelamin" nilai={activeGender ? genderLabel : undefined} />
                                <BarisInfo ikon={IdCard} label="NIP" nilai={userData?.nip} />
                                <BarisInfo ikon={Briefcase} label="Jabatan" nilai={userData?.jabatan} />
                                <BarisInfo ikon={Phone} label="WhatsApp" nilai={toFormText(userData?.whatsapp) || undefined} />
                                <BarisInfo ikon={Building2} label="Unit kerja" nilai={toFormText(userData?.unit_kerja) || undefined} />
                                <BarisInfo
                                    ikon={Award}
                                    label="Pangkat / golongan"
                                    nilai={toFormText(userData?.pangkat_golongan) || undefined}
                                />
                                <BarisInfo
                                    ikon={CalendarDays}
                                    label="Anggota sejak"
                                    nilai={
                                        userData?.created_at
                                            ? new Date(userData.created_at).toLocaleDateString('id-ID', {
                                                  day: 'numeric',
                                                  month: 'long',
                                                  year: 'numeric',
                                              })
                                            : undefined
                                    }
                                />
                            </div>
                            {permissionNames.length > 0 ? (
                                <div className="border-t border-border pt-4">
                                    <div className="mb-2 flex items-center justify-between">
                                        <span className="flex items-center gap-2 text-sm font-bold">
                                            <KeyRound className="h-4 w-4 text-primary" aria-hidden />
                                            Izin
                                        </span>
                                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold tabular-nums">
                                            {permissionNames.length}
                                        </span>
                                    </div>
                                    <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                                        {permissionNames.map((name) => (
                                            <span key={name} className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium">
                                                {name}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ) : null}
                        </Kartu>
                    </section>

                    <div role="tablist" aria-label="Profil dan aktivitas" className="grid grid-cols-2 gap-1 rounded-full bg-card p-1 shadow-[0_3px_12px_rgba(20,20,20,0.06)]">
                        {(
                            [
                                { value: 'profil', label: 'Profil' },
                                { value: 'aktivitas', label: 'Aktivitas' },
                            ] as const
                        ).map((t) => (
                            <button
                                key={t.value}
                                type="button"
                                role="tab"
                                aria-selected={tab === t.value}
                                onClick={() => setTab(t.value)}
                                className={cn(
                                    'min-h-11 rounded-full text-sm font-bold transition-colors',
                                    tab === t.value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground active:bg-muted',
                                )}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>

                    {tab === 'profil' ? (
                        <Kartu>
                            <h2 className="m-display text-xl font-extrabold tracking-tight">Edit profil</h2>
                            <p className="mb-5 mt-1 text-sm text-muted-foreground">
                                Tanpa avatar pilihan, sistem menampilkan avatar 3D default sesuai jenis kelamin. Ketuk foto profil
                                untuk memilih avatar atau mengunggah foto sendiri.
                            </p>
                            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                                <Bidang id="m-gender" label="Jenis kelamin" ikon={Users}>
                                    <select
                                        id="m-gender"
                                        value={formData.gender || 'unset'}
                                        onChange={(e) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                gender: e.target.value === 'unset' ? '' : (e.target.value as UserGender),
                                            }))
                                        }
                                        className={KELAS_INPUT}
                                    >
                                        <option value="unset">Belum diisi</option>
                                        <option value="male">Laki-laki</option>
                                        <option value="female">Perempuan</option>
                                        <option value="other">Lainnya</option>
                                    </select>
                                </Bidang>

                                <Bidang id="m-name" label="Nama lengkap" ikon={UserIcon}>
                                    <input
                                        id="m-name"
                                        name="name"
                                        value={formData.name}
                                        onChange={handleChange}
                                        placeholder="Nama lengkap"
                                        required
                                        autoComplete="name"
                                        className={KELAS_INPUT}
                                    />
                                </Bidang>

                                <Bidang id="m-email" label="Email" ikon={Mail}>
                                    <input
                                        id="m-email"
                                        name="email"
                                        type="email"
                                        value={formData.email}
                                        onChange={handleChange}
                                        placeholder="Email"
                                        required
                                        autoComplete="email"
                                        className={KELAS_INPUT}
                                    />
                                </Bidang>

                                <Bidang id="m-nip" label="NIP" ikon={IdCard}>
                                    <input
                                        id="m-nip"
                                        name="nip"
                                        value={formData.nip}
                                        onChange={handleChange}
                                        placeholder="Nomor Induk Pegawai"
                                        inputMode="numeric"
                                        className={KELAS_INPUT}
                                    />
                                </Bidang>

                                <Bidang id="m-jabatan" label="Jabatan" ikon={Briefcase}>
                                    <input
                                        id="m-jabatan"
                                        name="jabatan"
                                        value={formData.jabatan}
                                        onChange={handleChange}
                                        placeholder="Jabatan"
                                        className={KELAS_INPUT}
                                    />
                                </Bidang>

                                <Bidang
                                    id="m-whatsapp"
                                    label="Nomor WhatsApp"
                                    ikon={Phone}
                                    bantuan="Dipakai untuk menghubungi Anda terkait pekerjaan. Kosongkan untuk menghapus."
                                >
                                    <input
                                        id="m-whatsapp"
                                        name="whatsapp"
                                        type="tel"
                                        inputMode="tel"
                                        value={formData.whatsapp}
                                        onChange={handleChange}
                                        maxLength={20}
                                        placeholder="mis. 081234567890 atau +62 812-3456-7890"
                                        autoComplete="tel"
                                        className={KELAS_INPUT}
                                    />
                                </Bidang>

                                <Bidang id="m-unit-kerja" label="Unit kerja" ikon={Building2}>
                                    <input
                                        id="m-unit-kerja"
                                        name="unit_kerja"
                                        value={formData.unit_kerja}
                                        onChange={handleChange}
                                        maxLength={255}
                                        placeholder="mis. Dinas Pekerjaan Umum"
                                        className={KELAS_INPUT}
                                    />
                                </Bidang>

                                <Bidang
                                    id="m-pangkat"
                                    label="Pangkat / golongan"
                                    ikon={Award}
                                    bantuan="Unit kerja dan pangkat/golongan dipakai di laporan SKP."
                                >
                                    <input
                                        id="m-pangkat"
                                        name="pangkat_golongan"
                                        value={formData.pangkat_golongan}
                                        onChange={handleChange}
                                        maxLength={255}
                                        placeholder="mis. Penata Muda Tk. I / III/b"
                                        className={KELAS_INPUT}
                                    />
                                </Bidang>

                                <div className="flex flex-col gap-4 rounded-[22px] bg-muted/60 p-4">
                                    <h3 className="flex items-center gap-2 text-sm font-bold">
                                        <Shield className="h-4 w-4 text-primary" aria-hidden />
                                        Ganti kata sandi
                                    </h3>
                                    <Bidang id="m-password" label="Password baru (kosongkan jika tidak ingin mengubah)" ikon={KeyRound}>
                                        <div className="relative">
                                            <input
                                                id="m-password"
                                                name="password"
                                                type={showPassword ? 'text' : 'password'}
                                                value={formData.password}
                                                onChange={handleChange}
                                                placeholder="Password baru"
                                                autoComplete="new-password"
                                                className={cn(KELAS_INPUT, 'bg-card pr-12')}
                                                aria-invalid={passwordTooShort || passwordMismatch}
                                            />
                                            <button
                                                type="button"
                                                className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground active:bg-muted"
                                                onClick={() => setShowPassword((v) => !v)}
                                                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                                            >
                                                {showPassword ? <EyeOff className="h-5 w-5" aria-hidden /> : <Eye className="h-5 w-5" aria-hidden />}
                                            </button>
                                        </div>
                                    </Bidang>
                                    {passwordStrength ? (
                                        <div className="flex flex-col gap-1.5" aria-live="polite">
                                            <div className="flex gap-1">
                                                {[1, 2, 3, 4, 5].map((i) => (
                                                    <div
                                                        key={i}
                                                        className={cn(
                                                            'h-1.5 flex-1 rounded-full',
                                                            i <= passwordStrength.score ? passwordStrength.tone : 'bg-border',
                                                        )}
                                                    />
                                                ))}
                                            </div>
                                            <p className="text-xs text-muted-foreground">Kekuatan password: {passwordStrength.label}</p>
                                        </div>
                                    ) : null}
                                    {passwordTooShort ? <p className="text-xs font-semibold text-error">Password minimal 6 karakter</p> : null}
                                    {formData.password ? (
                                        <Bidang id="m-confirm-password" label="Konfirmasi password baru" ikon={KeyRound}>
                                            <input
                                                id="m-confirm-password"
                                                name="confirmPassword"
                                                type={showPassword ? 'text' : 'password'}
                                                value={confirmPassword}
                                                onChange={(e) => setConfirmPassword(e.target.value)}
                                                placeholder="Ulangi password baru"
                                                autoComplete="new-password"
                                                aria-invalid={passwordMismatch}
                                                className={cn(KELAS_INPUT, 'bg-card')}
                                            />
                                            {passwordMismatch ? (
                                                <p className="text-xs font-semibold text-error">Konfirmasi password tidak cocok</p>
                                            ) : null}
                                        </Bidang>
                                    ) : null}
                                </div>

                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="m-cta-bg flex min-h-14 w-full items-center justify-between rounded-full py-1.5 pl-6 pr-1.5 text-base font-bold text-white ring-1 ring-white/10 transition-opacity active:opacity-90 disabled:opacity-60"
                                >
                                    <span>{isSaving ? 'Menyimpan…' : 'Simpan perubahan'}</span>
                                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-white">
                                        <Save className="h-5 w-5" aria-hidden />
                                    </span>
                                </button>
                            </form>
                        </Kartu>
                    ) : (
                        <Kartu>
                            <h2 className="m-display flex items-center gap-2 text-xl font-extrabold tracking-tight">
                                <History className="h-5 w-5 text-primary" aria-hidden />
                                Aktivitas terakhir
                            </h2>
                            <p className="mb-5 mt-1 text-sm text-muted-foreground">15 aksi terakhir Anda di sistem</p>
                            {activityLoading ? (
                                <div className="flex flex-col gap-3" aria-label="Memuat aktivitas">
                                    {Array.from({ length: 5 }).map((_, i) => (
                                        <div key={i} className="h-12 animate-pulse rounded-2xl bg-muted" />
                                    ))}
                                </div>
                            ) : activity.length === 0 ? (
                                <p className="py-10 text-center text-sm text-muted-foreground">Belum ada aktivitas tercatat</p>
                            ) : (
                                <ol className="relative flex flex-col gap-4 border-l-2 border-border pl-5">
                                    {activity.map((log) => (
                                        <li key={log.id} className="relative">
                                            <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-card bg-primary" aria-hidden />
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span
                                                    className={cn(
                                                        'rounded-full px-2 py-0.5 text-[10px] font-bold',
                                                        log.event === 'created' && 'bg-success-container text-on-success-container',
                                                        log.event === 'updated' && 'bg-primary-container text-on-primary-container',
                                                        log.event === 'deleted' && 'bg-error-container text-on-error-container',
                                                    )}
                                                >
                                                    {log.event}
                                                </span>
                                                <span className="text-sm font-semibold">{formatEvent(log)}</span>
                                                <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                                                    {new Date(log.created_at).toLocaleString('id-ID', {
                                                        day: 'numeric',
                                                        month: 'short',
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                    })}
                                                </span>
                                            </div>
                                            {log.ip_address ? <p className="mt-0.5 text-xs text-muted-foreground">IP {log.ip_address}</p> : null}
                                        </li>
                                    ))}
                                </ol>
                            )}
                        </Kartu>
                    )}
                </>
            )}

            <section aria-label="Tampilan">
                <Kartu>
                    <h2 className="m-display text-xl font-extrabold tracking-tight">Tampilan</h2>
                    <p className="mb-4 mt-1 text-sm text-muted-foreground">
                        Mode terang / gelap. Pilihan tersimpan dan berlaku juga di web.
                    </p>
                    <PengalihTema />
                </Kartu>
            </section>

            <section aria-label="Keluar" className="pt-1">
                <button
                    type="button"
                    onClick={() => setKeluarBuka(true)}
                    className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-error-container text-base font-bold text-on-error-container transition-opacity active:opacity-90"
                >
                    <LogOut className="h-5 w-5" aria-hidden />
                    Keluar dari akun
                </button>
                <p className="mt-5 text-center text-xs text-muted-foreground">arumanis · Air Minum & Sanitasi Cianjur</p>
            </section>

            <SignOutDialog open={keluarBuka} onOpenChange={setKeluarBuka} />
        </MobileContainer>
    )
}
