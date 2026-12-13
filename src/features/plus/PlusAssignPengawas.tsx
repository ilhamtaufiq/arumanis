import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search, UserMinus, UserPlus, X } from 'lucide-react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { getApiErrorMessage } from '@/lib/api-error-message'
import type { BidangUser } from '@/lib/user-bidang'
import {
    assignPekerjaan,
    deleteAssignment,
    getAssignments,
    getAvailableUsers,
} from '@/features/user-pekerjaan/api/user-pekerjaan'
import type { UserPekerjaanAssignment } from '@/features/user-pekerjaan/api/user-pekerjaan'
import { getUser, getUsers } from '@/features/users/api'
import type { UserResponse } from '@/features/users/types'
import { PesanErrorPlus } from '@/features/plus/akses-bidang'
import {
    assignmentUntukPaket,
    diLuarBidangPaket,
    tandaiKandidatPengawas,
} from '@/features/plus/assign-pengawas'
import { tanggalPanjang } from '@/features/plus/detail-helpers'
import { kodeBidangTampil } from '@/features/plus/format'

/**
 * Pengawas Lapangan (assign pekerjaan) di detail paket arumanis+,
 * khusus admin. Memakai endpoint admin existing:
 * `GET /user-pekerjaan` (memuat id assignment untuk cabut; endpoint
 * per-pekerjaan tidak memuatnya), `GET /user-pekerjaan/available-users`,
 * `POST /user-pekerjaan`, `DELETE /user-pekerjaan/:id`.
 *
 * Ini berbeda dari pengawas personil master (pekerjaan.pengawas_id):
 * user yang ditugaskan di sini bisa membuka paket ini di panel
 * pengawasan dan otomatis mendapat role pengawas.
 *
 * Non-admin tidak merender seksi ini sama sekali dan tidak memanggil
 * endpoint admin-nya (akan 403).
 */
export function PlusAssignPengawas({
    pekerjaanId,
    kodeBidang,
    isAdmin,
}: {
    pekerjaanId: number
    kodeBidang: string | null
    isAdmin: boolean
}) {
    const queryClient = useQueryClient()
    const [cari, setCari] = useState('')
    const [cariDebounced, setCariDebounced] = useState('')
    const [terpilihId, setTerpilihId] = useState<number | null>(null)
    const [cabut, setCabut] = useState<UserPekerjaanAssignment | null>(null)

    useEffect(() => {
        const t = window.setTimeout(() => setCariDebounced(cari.trim()), 400)
        return () => window.clearTimeout(t)
    }, [cari])

    const assignmentQuery = useQuery({
        queryKey: ['plus-assign-pengawas', pekerjaanId],
        queryFn: getAssignments,
        enabled: isAdmin,
        staleTime: 15_000,
    })
    const assignmentPaket = useMemo(
        () => assignmentUntukPaket(assignmentQuery.data ?? [], pekerjaanId),
        [assignmentQuery.data, pekerjaanId],
    )

    // Bidangs user ter-assign (peringatan lunak di luar bidang paket):
    // detail user admin membawa bidangs; kegagalan baca tidak menghalangi.
    const bidangsTerassignQueries = useQueries({
        queries: assignmentPaket.map((a) => ({
            queryKey: ['plus-assign-pengawas-user', a.user_id],
            queryFn: () => getUser(a.user_id),
            enabled: isAdmin,
            staleTime: 60_000,
            retry: false,
        })),
    })
    const bidangsTerassign = useMemo(() => {
        const peta = new Map<number, BidangUser[] | null | undefined>()
        assignmentPaket.forEach((a, i) => {
            const user = bidangsTerassignQueries[i]?.data
            if (user) peta.set(a.user_id, user.bidangs)
        })
        return peta
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [assignmentPaket, bidangsTerassignQueries.map((q) => q.dataUpdatedAt).join(',')])

    const cariAktif = cariDebounced.length >= 2
    const kandidatQuery = useQuery({
        queryKey: ['plus-assign-pengawas-kandidat', cariDebounced],
        queryFn: () => getAvailableUsers(cariDebounced),
        enabled: isAdmin && cariAktif,
        staleTime: 15_000,
    })
    // Bidangs kandidat dari daftar user admin dengan kata kunci yang sama.
    const kandidatBidangsQuery = useQuery({
        queryKey: ['plus-assign-pengawas-kandidat-bidangs', cariDebounced],
        queryFn: () => getUsers({ search: cariDebounced }),
        enabled: isAdmin && cariAktif,
        staleTime: 15_000,
        retry: false,
    })
    const kandidat = useMemo(() => {
        const bidangsPerUser = new Map<number, BidangUser[] | null | undefined>()
        const daftar = (kandidatBidangsQuery.data as UserResponse | undefined)?.data ?? []
        for (const u of daftar) bidangsPerUser.set(u.id, u.bidangs)
        return tandaiKandidatPengawas(
            kandidatQuery.data ?? [],
            assignmentPaket,
            kodeBidang,
            bidangsPerUser,
        ).slice(0, 8)
    }, [kandidatQuery.data, kandidatBidangsQuery.data, assignmentPaket, kodeBidang])
    const terpilih = kandidat.find((u) => u.id === terpilihId && !u.sudahDitugaskan) ?? null

    const segarkan = () =>
        queryClient.invalidateQueries({ queryKey: ['plus-assign-pengawas', pekerjaanId] })

    const tugaskanMutation = useMutation({
        mutationFn: (userId: number) =>
            assignPekerjaan({ user_id: userId, pekerjaan_ids: [pekerjaanId] }),
        onSuccess: async () => {
            toast.success(
                terpilih
                    ? `${terpilih.name} ditugaskan sebagai pengawas lapangan paket ini`
                    : 'Pengawas lapangan ditugaskan',
            )
            setTerpilihId(null)
            setCari('')
            await segarkan()
        },
        onError: (error) =>
            toast.error(getApiErrorMessage(error, 'Gagal menugaskan pengawas lapangan.')),
    })

    const cabutMutation = useMutation({
        mutationFn: (assignmentId: number) => deleteAssignment(assignmentId),
        onSuccess: async () => {
            toast.success(
                cabut
                    ? `Penugasan ${cabut.user_name} dicabut dari paket ini`
                    : 'Penugasan dicabut',
            )
            setCabut(null)
            await segarkan()
        },
        onError: (error) =>
            toast.error(getApiErrorMessage(error, 'Gagal mencabut penugasan.')),
    })

    if (!isAdmin) return null

    return (
        <section className='plus-card pd-assign' aria-label='Pengawas lapangan'>
            <h2>Pengawas Lapangan</h2>
            <p className='plus-hint'>
                User yang ditugaskan di sini bisa membuka paket ini di panel pengawasan dan
                otomatis mendapat role pengawas. Berbeda dari pengawas personil pada Informasi
                paket di atas.
            </p>

            {assignmentQuery.isLoading ? (
                <div className='plus-skeleton-list' aria-label='Memuat pengawas lapangan'>
                    <span className='plus-skeleton plus-skeleton-line' />
                    <span className='plus-skeleton plus-skeleton-line' />
                </div>
            ) : assignmentQuery.isError ? (
                <PesanErrorPlus
                    error={assignmentQuery.error}
                    fallback='Daftar pengawas lapangan tidak bisa dimuat.'
                    onRetry={() => void assignmentQuery.refetch()}
                />
            ) : assignmentPaket.length === 0 ? (
                <div className='plus-empty'>Belum ada pengawas lapangan ditugaskan.</div>
            ) : (
                <ul className='pd-assign-list'>
                    {assignmentPaket.map((a) => {
                        const luarBidang = diLuarBidangPaket(
                            bidangsTerassign.get(a.user_id),
                            kodeBidang,
                        )
                        return (
                            <li key={a.id}>
                                <span className='pd-assign-teks'>
                                    <b>{a.user_name}</b>
                                    <small>
                                        {a.user_email}
                                        {a.created_at
                                            ? ` · ditugaskan ${tanggalPanjang(a.created_at)}`
                                            : ''}
                                    </small>
                                    {luarBidang ? (
                                        <small className='pd-assign-peringatan'>
                                            Belum ditugaskan ke bidang{' '}
                                            {kodeBidang ? kodeBidangTampil(kodeBidang) : 'paket ini'}{' '}
                                            di arumanis+ — atur di Pengaturan Bidang bila perlu.
                                        </small>
                                    ) : null}
                                </span>
                                <button
                                    type='button'
                                    className='plus-btn pd-assign-cabut'
                                    onClick={() => setCabut(a)}
                                    disabled={cabutMutation.isPending}
                                    aria-label={`Cabut penugasan ${a.user_name}`}
                                >
                                    <UserMinus size={15} aria-hidden='true' />
                                    Cabut
                                </button>
                            </li>
                        )
                    })}
                </ul>
            )}

            <div className='pd-assign-pilih'>
                <label className='plus-search' aria-label='Cari user untuk ditugaskan'>
                    <Search size={16} aria-hidden='true' />
                    <input
                        value={cari}
                        onChange={(e) => {
                            setCari(e.target.value)
                            setTerpilihId(null)
                        }}
                        placeholder='Cari nama atau email user…'
                        autoComplete='off'
                    />
                    {cari ? (
                        <button
                            type='button'
                            className='plus-search-clear'
                            aria-label='Bersihkan pencarian'
                            onClick={() => {
                                setCari('')
                                setTerpilihId(null)
                            }}
                        >
                            <X size={15} aria-hidden='true' />
                        </button>
                    ) : null}
                </label>
                <button
                    type='button'
                    className='plus-btn plus-btn-primary'
                    disabled={!terpilih || tugaskanMutation.isPending}
                    onClick={() => terpilih && tugaskanMutation.mutate(terpilih.id)}
                >
                    <UserPlus size={15} aria-hidden='true' />
                    {tugaskanMutation.isPending ? 'Menugaskan…' : 'Tugaskan'}
                </button>
            </div>

            {cari.trim().length > 0 && !cariAktif ? (
                <p className='plus-hint'>Ketik minimal 2 huruf untuk mencari user.</p>
            ) : null}
            {cariAktif && kandidatQuery.isLoading ? (
                <p className='plus-hint' role='status'>
                    Mencari user…
                </p>
            ) : null}
            {cariAktif && kandidatQuery.isError ? (
                <PesanErrorPlus
                    error={kandidatQuery.error}
                    fallback='Pencarian user gagal.'
                    onRetry={() => void kandidatQuery.refetch()}
                />
            ) : null}
            {cariAktif && !kandidatQuery.isLoading && !kandidatQuery.isError ? (
                kandidat.length === 0 ? (
                    <div className='plus-empty'>
                        Tidak ada user yang cocok dengan “{cariDebounced}”.
                    </div>
                ) : (
                    <ul className='pd-assign-kandidat' aria-label='Hasil pencarian user'>
                        {kandidat.map((u) => (
                            <li key={u.id}>
                                <button
                                    type='button'
                                    className={`pd-assign-kandidat-item${
                                        terpilihId === u.id ? ' terpilih' : ''
                                    }`}
                                    disabled={u.sudahDitugaskan}
                                    aria-pressed={terpilihId === u.id}
                                    onClick={() => setTerpilihId(u.id)}
                                >
                                    <span className='pd-assign-teks'>
                                        <b>{u.name}</b>
                                        <small>{u.email}</small>
                                        {u.diLuarBidangPaket ? (
                                            <small className='pd-assign-peringatan'>
                                                Belum ditugaskan ke bidang{' '}
                                                {kodeBidang
                                                    ? kodeBidangTampil(kodeBidang)
                                                    : 'paket ini'}{' '}
                                                di arumanis+ — tetap bisa ditugaskan sebagai
                                                pengawas lapangan.
                                            </small>
                                        ) : null}
                                    </span>
                                    {u.sudahDitugaskan ? (
                                        <span className='plus-chip ok'>Sudah ditugaskan</span>
                                    ) : terpilihId === u.id ? (
                                        <span className='plus-chip'>Terpilih</span>
                                    ) : null}
                                </button>
                            </li>
                        ))}
                    </ul>
                )
            ) : null}

            <ConfirmDialog
                open={cabut !== null}
                onOpenChange={(open) => {
                    if (!open) setCabut(null)
                }}
                title='Cabut penugasan pengawas lapangan?'
                desc={
                    cabut
                        ? `${cabut.user_name} tidak lagi bisa membuka paket ini di panel pengawasan lewat penugasan ini. Role pengawas dan penugasan bidangnya tidak berubah.`
                        : ''
                }
                cancelBtnText='Batal'
                confirmText={cabutMutation.isPending ? 'Mencabut…' : 'Cabut penugasan'}
                destructive
                isLoading={cabutMutation.isPending}
                handleConfirm={() => cabut && cabutMutation.mutate(cabut.id)}
            />
        </section>
    )
}
