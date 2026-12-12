import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams, Link } from '@tanstack/react-router';
import { useUserDetail, useCreateUser, useUpdateUser, useUpdateUserBidangs } from '../hooks/useUsers';
import type { BidangUser, User } from '../types';
import { getAllRoles } from '@/features/roles/api';
import { getAllPermissions } from '@/features/permissions/api';
import type { Role } from '@/features/roles/types';
import type { Permission } from '@/features/permissions/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import PageContainer from '@/components/layout/page-container';
import { ArrowLeft, Save } from 'lucide-react';
import { ApiError } from '@/lib/api-client';
import { useAuthStore } from '@/stores/auth-stores';
import { isAdminUser } from '@/lib/auth-utils';
import { getApiErrorMessage } from '@/lib/api-error-message';
import { BIDANG_RESMI_LIST, kodeBidangTampil, namaBidangTampil } from '@/features/plus/format';

function unwrapUser(payload: unknown): User | null {
    if (!payload || typeof payload !== 'object') return null;
    const obj = payload as Record<string, unknown>;
    if (obj.data && typeof obj.data === 'object' && 'id' in (obj.data as object)) {
        return obj.data as User;
    }
    if ('id' in obj && ('email' in obj || 'name' in obj)) {
        return payload as User;
    }
    return null;
}

export default function UserForm() {
    const params = useParams({ strict: false });
    const id = params.id;
    const navigate = useNavigate();
    const isEdit = !!id;

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [roles, setRoles] = useState<Role[]>([]);
    const [permissions, setPermissions] = useState<Permission[]>([]);
    // Penugasan bidang arumanis+ (khusus admin; route form ini memang
    // admin-only, pemeriksaan di sini pertahanan kedua).
    const authUser = useAuthStore((state) => state.auth.user);
    const isAdmin = isAdminUser(authUser?.roles);
    const [bidangIds, setBidangIds] = useState<number[]>([]);
    // null = penugasan awal tidak diketahui (field bidangs absen di API lama);
    // dalam keadaan itu PUT hanya dikirim bila admin memilih bidang, agar
    // menyimpan form tidak mencabut penugasan yang tidak terlihat.
    const [bidangAwal, setBidangAwal] = useState<number[] | null>(null);
    const [bidangUserEdit, setBidangUserEdit] = useState<BidangUser[]>([]);

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        nip: '',
        jabatan: '',
        roles: [] as string[],
        permissions: [] as string[],
    });

    const { data: userRes, isLoading: loadingDetail = false, isError } = useUserDetail(
        id ? parseInt(id) : 0,
        isEdit
    );

    const createMutation = useCreateUser();
    const updateMutation = useUpdateUser();
    const bidangMutation = useUpdateUserBidangs();

    const isLoading =
        isSubmitting ||
        (isEdit && loadingDetail) ||
        createMutation.isPending ||
        updateMutation.isPending ||
        bidangMutation.isPending;

    // Katalog bidang beserta id-nya datang dari sesi admin (admin menerima
    // ketiga bidang) digabung penugasan user yang sedang diedit. Id tidak
    // ditebak di frontend: tanpa katalog dari API, centang dinonaktifkan.
    const katalogBidang = useMemo(() => {
        const perId = new Map<number, BidangUser>();
        for (const b of [...(authUser?.bidangs ?? []), ...bidangUserEdit]) {
            if (!perId.has(b.id)) perId.set(b.id, b);
        }
        const urutan = BIDANG_RESMI_LIST.map((b) => b.kode);
        return [...perId.values()].sort(
            (a, b) => urutan.indexOf(a.kode.toUpperCase()) - urutan.indexOf(b.kode.toUpperCase()),
        );
    }, [authUser?.bidangs, bidangUserEdit]);

    useEffect(() => {
        const fetchOptions = async () => {
            try {
                // Full catalog — page 1 alone truncates roles/permissions (often 15/page).
                const [allRoles, allPermissions] = await Promise.all([
                    getAllRoles(),
                    getAllPermissions(),
                ]);
                setRoles(allRoles);
                setPermissions(allPermissions);
            } catch (error) {
                console.error('Failed to fetch options:', error);
                toast.error('Gagal memuat data roles/permissions');
            }
        };

        fetchOptions();
    }, []);

    useEffect(() => {
        if (!isEdit || !userRes) return;

        const data = unwrapUser(userRes);
        if (!data) return;

        setBidangIds((data.bidangs ?? []).map((b) => b.id));
        setBidangAwal(data.bidangs ? data.bidangs.map((b) => b.id) : null);
        setBidangUserEdit(data.bidangs ?? []);
        setFormData({
            name: data.name ?? '',
            email: data.email ?? '',
            password: '',
            nip: data.nip || '',
            jabatan: data.jabatan || '',
            roles: (data.roles ?? []).map((r) => r.name),
            permissions: (data.permissions ?? []).map((p) => p.name),
        });
    }, [isEdit, userRes]);

    useEffect(() => {
        if (isError) {
            console.error('Failed to fetch user');
            toast.error('Gagal memuat data user');
            navigate({ to: '/users' });
        }
    }, [isError, navigate]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleRoleChange = (roleName: string, checked: boolean) => {
        setFormData(prev => {
            const newRoles = checked
                ? [...prev.roles, roleName]
                : prev.roles.filter(r => r !== roleName);
            return { ...prev, roles: newRoles };
        });
    };

    const handleBidangChange = (bidangId: number, checked: boolean) => {
        setBidangIds((prev) =>
            checked ? [...prev, bidangId] : prev.filter((id) => id !== bidangId),
        );
    };

    const handlePermissionChange = (permissionName: string, checked: boolean) => {
        setFormData(prev => {
            const newPermissions = checked
                ? [...prev.permissions, permissionName]
                : prev.permissions.filter(p => p !== permissionName);
            return { ...prev, permissions: newPermissions };
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setIsSubmitting(true);
            const { password, ...rest } = formData;
            const payload = password ? formData : rest;

            let userId: number | null = isEdit && id ? parseInt(id) : null;
            if (isEdit && id) {
                await updateMutation.mutateAsync({ id: parseInt(id), data: payload });
            } else {
                if (!password) {
                    toast.error('Password wajib diisi untuk user baru');
                    return;
                }
                const created = await createMutation.mutateAsync(payload);
                userId = unwrapUser(created)?.id ?? null;
            }

            // Penugasan bidang disimpan terpisah lewat PUT /users/:id/bidangs
            // setelah user tersimpan (user baru harus ada dulu untuk ditugaskan).
            const urut = (ids: number[]) => [...ids].sort((a, b) => a - b).join(',');
            const bidangBerubah =
                isAdmin &&
                (bidangAwal === null ? bidangIds.length > 0 : urut(bidangIds) !== urut(bidangAwal));
            if (bidangBerubah) {
                if (!userId) {
                    toast.error(
                        'User tersimpan, tetapi id user tidak terbaca dari respons server sehingga bidang belum ditugaskan. Tugaskan bidang lewat Edit User.',
                    );
                    navigate({ to: '/users' });
                    return;
                }
                try {
                    await bidangMutation.mutateAsync({ id: userId, bidangIds });
                } catch (bidangError) {
                    // Jangan diam-diam sukses: user tersimpan, bidang belum.
                    toast.error(
                        `User tersimpan, tetapi penugasan bidang gagal: ${getApiErrorMessage(bidangError, 'permintaan ditolak server')}. Periksa penugasan lewat Edit User.`,
                    );
                    if (!isEdit) {
                        // User baru sudah terbuat; mengirim ulang form akan
                        // membuat duplikat, jadi lanjutkan dari daftar user.
                        navigate({ to: '/users' });
                    }
                    return;
                }
            }

            toast.success(
                isEdit
                    ? bidangBerubah
                        ? 'User dan penugasan bidang berhasil diperbarui'
                        : 'User berhasil diperbarui'
                    : bidangBerubah
                      ? 'User berhasil ditambahkan beserta penugasan bidangnya'
                      : 'User berhasil ditambahkan',
            );
            navigate({ to: '/users' });
        } catch (error) {
            console.error('Failed to save user:', error);
            const message =
                error instanceof ApiError
                    ? error.message
                    : (error as { message?: string })?.message || 'Gagal menyimpan user';
            toast.error(message);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <PageContainer>
            <div className="w-full space-y-6">
                <div className="flex items-center space-x-4">
                    <Button variant="outline" size="icon" className="rounded-full" asChild>
                        <Link to="/users">
                            <ArrowLeft className="h-4 w-4" />
                        </Link>
                    </Button>
                    <h1 className="text-3xl font-bold tracking-tight">
                        {isEdit ? 'Edit User' : 'Tambah User Baru'}
                    </h1>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Form User</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="space-y-2">
                                <Label htmlFor="name">Nama</Label>
                                <Input
                                    id="name"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="Nama lengkap"
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="email">Email</Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="Email address"
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password">
                                    Password {isEdit && '(Kosongkan jika tidak ingin mengubah)'}
                                </Label>
                                <Input
                                    id="password"
                                    name="password"
                                    type="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder="Password"
                                    required={!isEdit}
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="nip">NIP</Label>
                                    <Input
                                        id="nip"
                                        name="nip"
                                        value={formData.nip}
                                        onChange={handleChange}
                                        placeholder="Nomor Induk Pegawai"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="jabatan">Jabatan</Label>
                                    <Input
                                        id="jabatan"
                                        name="jabatan"
                                        value={formData.jabatan}
                                        onChange={handleChange}
                                        placeholder="Jabatan pegawai"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label>Roles</Label>
                                <div className="border rounded-md p-4">
                                    <ScrollArea className="h-[200px]">
                                        <div className="grid grid-cols-2 gap-4">
                                            {roles.map((role) => (
                                                <div key={role.id} className="flex items-center space-x-2">
                                                    <Checkbox
                                                        id={`role-${role.id}`}
                                                        checked={formData.roles.includes(role.name)}
                                                        onCheckedChange={(checked) => handleRoleChange(role.name, checked as boolean)}
                                                    />
                                                    <Label htmlFor={`role-${role.id}`} className="font-normal cursor-pointer">
                                                        {role.name}
                                                    </Label>
                                                </div>
                                            ))}
                                        </div>
                                    </ScrollArea>
                                </div>
                            </div>

                            {isAdmin ? (
                                <div className="space-y-2">
                                    <Label>Bidang Pengampu arumanis+</Label>
                                    <p className="text-sm text-muted-foreground">
                                        Bidang yang boleh dilihat user ini di arumanis+. Boleh lebih dari
                                        satu. Kosong berarti user belum ditugaskan dan tidak bisa membuka
                                        data arumanis+. User dengan role admin selalu melihat semua bidang.
                                    </p>
                                    <div className="border rounded-md p-4">
                                        {katalogBidang.length > 0 ? (
                                            <>
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                {katalogBidang.map((bidang) => (
                                                    <div key={bidang.id} className="flex items-center space-x-2">
                                                        <Checkbox
                                                            id={`bidang-${bidang.id}`}
                                                            checked={bidangIds.includes(bidang.id)}
                                                            onCheckedChange={(checked) =>
                                                                handleBidangChange(bidang.id, checked as boolean)
                                                            }
                                                        />
                                                        <Label
                                                            htmlFor={`bidang-${bidang.id}`}
                                                            className="font-normal cursor-pointer"
                                                        >
                                                            {kodeBidangTampil(bidang.kode)} —{' '}
                                                            {namaBidangTampil(bidang.kode, bidang.nama)}
                                                        </Label>
                                                    </div>
                                                ))}
                                            </div>
                                            {katalogBidang.length < BIDANG_RESMI_LIST.length ? (
                                                <p className="text-sm text-muted-foreground mt-3">
                                                    Daftar bidang dari server belum lengkap, jadi hanya bidang di
                                                    atas yang bisa diubah. Masuk kembali setelah backend user per
                                                    bidang ter-deploy untuk melihat ketiga bidang.
                                                </p>
                                            ) : null}
                                            </>
                                        ) : (
                                            <>
                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                    {BIDANG_RESMI_LIST.map((bidang) => (
                                                        <div key={bidang.kode} className="flex items-center space-x-2">
                                                            <Checkbox id={`bidang-${bidang.kode}`} disabled />
                                                            <Label
                                                                htmlFor={`bidang-${bidang.kode}`}
                                                                className="font-normal text-muted-foreground"
                                                            >
                                                                {kodeBidangTampil(bidang.kode)} — {bidang.nama}
                                                            </Label>
                                                        </div>
                                                    ))}
                                                </div>
                                                <p className="text-sm text-muted-foreground mt-3">
                                                    Daftar bidang belum dikirim server, jadi penugasan belum bisa
                                                    diubah dari sini. Penugasan tersedia setelah backend user per
                                                    bidang ter-deploy dan Anda masuk kembali.
                                                </p>
                                            </>
                                        )}
                                    </div>
                                </div>
                            ) : null}

                            <div className="space-y-2">
                                <Label>Permissions (Direct)</Label>
                                <div className="border rounded-md p-4">
                                    <ScrollArea className="h-[200px]">
                                        <div className="grid grid-cols-2 gap-4">
                                            {permissions.map((permission) => (
                                                <div key={permission.id} className="flex items-center space-x-2">
                                                    <Checkbox
                                                        id={`perm-${permission.id}`}
                                                        checked={formData.permissions.includes(permission.name)}
                                                        onCheckedChange={(checked) => handlePermissionChange(permission.name, checked as boolean)}
                                                    />
                                                    <Label htmlFor={`perm-${permission.id}`} className="font-normal cursor-pointer">
                                                        {permission.name}
                                                    </Label>
                                                </div>
                                            ))}
                                        </div>
                                    </ScrollArea>
                                </div>
                            </div>

                            <div className="flex justify-end space-x-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => navigate({ to: '/users' })}
                                    disabled={isLoading}
                                >
                                    Batal
                                </Button>
                                <Button type="submit" disabled={isLoading}>
                                    <Save className="mr-2 h-4 w-4" />
                                    {isLoading ? 'Menyimpan...' : 'Simpan'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </PageContainer>
    );
}
