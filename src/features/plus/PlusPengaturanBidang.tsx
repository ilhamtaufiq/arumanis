import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Check, Lock, RefreshCw, Save, Search, X } from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { useAuthStore } from '@/stores/auth-stores'
import { useUpdateUserBidangs, useUsersList } from '@/features/users/hooks/useUsers'
import type { User, UserResponse } from '@/features/users/types'
import { PlusShell } from '@/features/plus/plus-shell'
import { PesanErrorPlus } from '@/features/plus/akses-bidang'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import {
    angka,
    kodeBidangTampil,
    labelBidangPenuh,
    namaBidangTampil,
    useJudulPlus,
} from '@/features/plus/format'
import {
    katalogBidangPengaturan,
    penugasanBerubah,
    ringkasanPenugasan,
    userAdalahAdmin,
} from '@/features/plus/pengaturan-bidang'

export type PlusPengaturanBidangSearch = {
    bidang?: string
    q?: string
    page?: number
}

type UmpanBalik = { jenis: 'sukses' | 'gagal'; pesan: string }

/**
 * Pengaturan Bidang arumanis+ (khusus admin): penugasan bidang per user
 * tanpa keluar ke form user klasik. Memakai API yang sama —
 * `GET /users` (daftar admin menyertakan `bidangs`) dan
 * `PUT /users/:id/bidangs` — katalog id bidang dari sesi admin.
 *
 * Admin selalu melihat semua bidang: baris admin tidak bisa diubah di
 * sini agar tidak ada kesan admin bisa mencabut akses bidangnya sendiri.
 * Non-admin tidak melihat menu ini dan route ini menolaknya dengan jelas
 * (tanpa memanggil API daftar user).
 */
export function PlusPengaturanBidang({ search }: { search: PlusPengaturanBidangSearch }) {
    useJudulPlus('arumanis+ — Pengaturan Bidang')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const authUser = useAuthStore((s) => s.auth.user)
    const isAdmin = akses.isAdmin
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const q = search.q ?? ''
    const page = search.page && search.page > 0 ? search.page : 1

    const [cariLokal, setCariLokal] = useState(q)
    useEffect(() => setCariLokal(q), [q])
    useEffect(() => {
        if (cariLokal === q) return
        const t = window.setTimeout(() => {
            void navigate({
                to: '/plus/pengaturan-bidang',
                search: { ...search, q: cariLokal.trim() || undefined, page: undefined },
                replace: true,
            })
        }, 400)
        return () => window.clearTimeout(t)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cariLokal])

    const usersQuery = useUsersList({ page, search: q.trim() || undefined }, isAdmin)
    const simpanMutation = useUpdateUserBidangs()
    // Hook resource klasik tidak membawa tipe respons daftar; bentuknya UserResponse.
    const usersData = usersQuery.data as UserResponse | undefined
    const users: User[] = useMemo(() => usersData?.data ?? [], [usersData])
    const meta = usersData?.meta
    const katalog = useMemo(
        () => katalogBidangPengaturan(authUser?.bidangs, users.map((u) => u.bidangs)),
        [authUser?.bidangs, users],
    )
    const ringkasan = useMemo(() => ringkasanPenugasan(users), [users])

    // Pilihan centang lokal per user (override di atas data server) dan
    // umpan balik simpan terakhir per user.
    const [pilihan, setPilihan] = useState<Record<number, number[]>>({})
    const [umpanBalik, setUmpanBalik] = useState<Record<number, UmpanBalik>>({})
    const [menyimpanId, setMenyimpanId] = useState<number | null>(null)

    const ubah = (patch: Partial<PlusPengaturanBidangSearch>) => {
        const berikut: PlusPengaturanBidangSearch = { ...search, ...patch }
        if (!('page' in patch)) berikut.page = undefined
        void navigate({ to: '/plus/pengaturan-bidang', search: berikut })
    }

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (!bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }

    const chipAktif: ChipFilterAktif[] = q.trim()
        ? [
              {
                  kunci: 'q',
                  label: `Pencarian “${q.trim()}”`,
                  onCabut: () => {
                      setCariLokal('')
                      ubah({ q: undefined })
                  },
              },
          ]
        : []

    const simpan = async (user: User, bidangIds: number[]) => {
        setMenyimpanId(user.id)
        setUmpanBalik((sebelumnya) => {
            const berikut = { ...sebelumnya }
            delete berikut[user.id]
            return berikut
        })
        try {
            await simpanMutation.mutateAsync({ id: user.id, bidangIds })
            const label = bidangIds.length
                ? katalog
                      .filter((b) => bidangIds.includes(b.id))
                      .map((b) => kodeBidangTampil(b.kode))
                      .join(', ')
                : 'tidak ada bidang (akses arumanis+ dicabut)'
            setUmpanBalik((sebelumnya) => ({
                ...sebelumnya,
                [user.id]: { jenis: 'sukses', pesan: `Tersimpan: ${user.name} → ${label}.` },
            }))
            toast.success(`Penugasan bidang ${user.name} tersimpan`)
            // Data server dimuat ulang oleh invalidasi hook; override lokal
            // dibersihkan agar tampilan mengikuti data server terbaru.
            setPilihan((sebelumnya) => {
                const berikut = { ...sebelumnya }
                delete berikut[user.id]
                return berikut
            })
        } catch (error) {
            const pesan = getApiErrorMessage(error, 'Gagal menyimpan penugasan bidang.')
            setUmpanBalik((sebelumnya) => ({
                ...sebelumnya,
                [user.id]: { jenis: 'gagal', pesan: `Gagal menyimpan: ${pesan}` },
            }))
            toast.error(`Gagal menyimpan penugasan ${user.name}`)
        } finally {
            setMenyimpanId(null)
        }
    }

    if (!isAdmin) {
        return (
            <PlusShell nav='pengaturan-bidang' aktif={aktif} onToggleBidang={pilihBidang} tanpaGerbang>
                <section className='plus-card plus-gerbang' aria-label='Khusus admin'>
                    <span className='plus-gerbang-ikon' aria-hidden='true'>
                        <Lock size={22} />
                    </span>
                    <h1>Pengaturan Bidang khusus admin</h1>
                    <p>
                        Halaman ini hanya untuk admin: di sinilah penugasan bidang (AMS, PKP, Bangtah)
                        setiap pengguna arumanis+ diatur. Akun Anda bukan admin, jadi halaman ini tidak
                        bisa dibuka.
                    </p>
                    <p>
                        Jika penugasan bidang Anda terasa keliru, hubungi admin untuk memeriksanya.
                    </p>
                    <div className='plus-gerbang-aksi'>
                        <a className='plus-btn plus-btn-primary' href='/plus'>
                            Ke ringkasan arumanis+
                        </a>
                    </div>
                </section>
            </PlusShell>
        )
    }

    return (
        <PlusShell
            nav='pengaturan-bidang'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Pengaturan Bidang</b>
                    <span>
                        {usersQuery.isLoading
                            ? 'memuat daftar user…'
                            : `${angka(meta?.total ?? users.length)} user · ${angka(ringkasan.belumDitugaskan)} belum ditugaskan di halaman ini`}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>Pengaturan Bidang</h1>
                    <p aria-live='polite'>
                        Tentukan bidang pengampu setiap pengguna arumanis+: AMS (Air Minum dan
                        Sanitasi), PKP (Perumahan dan Permukiman), dan Bangtah (Bangunan Gedung dan
                        Pertanahan). User hanya melihat bidang yang ditugaskan; user tanpa bidang
                        terkunci dari arumanis+ sampai ditugaskan.
                    </p>
                    <p className='plus-hint plus-hint-bidang'>
                        Admin selalu melihat semua bidang dan tidak diatur di halaman ini. Perubahan
                        berlaku setelah user memuat ulang atau masuk kembali.
                    </p>
                </div>
                <div className='plus-sipd-aksi'>
                    <button
                        type='button'
                        className='plus-btn'
                        onClick={() => void usersQuery.refetch()}
                        disabled={usersQuery.isFetching}
                    >
                        <RefreshCw size={15} aria-hidden='true' /> Muat ulang
                    </button>
                </div>
            </header>

            <section className='plus-card plus-card-daftar' aria-label='Penugasan bidang per user'>
                <PlusFilterBar
                    chipAktif={chipAktif}
                    onReset={
                        chipAktif.length > 0
                            ? () => {
                                  setCariLokal('')
                                  ubah({ q: undefined })
                              }
                            : undefined
                    }
                >
                    <div className='plus-list-bar'>
                        <label className='plus-search'>
                            <Search size={15} aria-hidden='true' />
                            <input
                                value={cariLokal}
                                onChange={(e) => setCariLokal(e.target.value)}
                                placeholder='Cari nama / email user…'
                                aria-label='Cari user'
                            />
                            {cariLokal ? (
                                <button
                                    type='button'
                                    className='plus-search-clear'
                                    aria-label='Bersihkan pencarian'
                                    onClick={() => setCariLokal('')}
                                >
                                    <X size={15} aria-hidden='true' />
                                </button>
                            ) : null}
                        </label>
                        <span className='plus-filter-label' aria-live='polite'>
                            {usersQuery.isLoading
                                ? 'Memuat…'
                                : `${angka(meta?.total ?? users.length)} user${q.trim() ? ` untuk “${q.trim()}”` : ''} · ${angka(ringkasan.belumDitugaskan)} belum ditugaskan di halaman ini`}
                        </span>
                    </div>
                </PlusFilterBar>

                {katalog.length === 0 && !usersQuery.isLoading ? (
                    <p className='plus-peringatan' role='note'>
                        Katalog bidang belum terbaca dari sesi/API, jadi centang dinonaktifkan agar id
                        bidang tidak ditebak. Muat ulang halaman; bila tetap kosong, backend belum
                        mengirim data bidang.
                    </p>
                ) : null}

                {usersQuery.isLoading ? (
                    <div className='plus-skeleton-list' aria-label='Memuat daftar user'>
                        {Array.from({ length: 5 }).map((_, i) => (
                            <span key={i} className='plus-skeleton plus-skeleton-blok' />
                        ))}
                    </div>
                ) : usersQuery.isError ? (
                    <PesanErrorPlus
                        error={usersQuery.error}
                        fallback='Gagal memuat daftar user.'
                        onRetry={() => void usersQuery.refetch()}
                    />
                ) : users.length === 0 ? (
                    <div className='plus-empty'>
                        <p>
                            <b>Tidak ada user yang cocok{q.trim() ? ` dengan “${q.trim()}”` : ''}.</b>
                        </p>
                        {q.trim() ? (
                            <button
                                type='button'
                                className='plus-btn'
                                onClick={() => {
                                    setCariLokal('')
                                    ubah({ q: undefined })
                                }}
                            >
                                Cabut pencarian
                            </button>
                        ) : null}
                    </div>
                ) : (
                    <ul className='plus-user-list'>
                        {users.map((user) => {
                            const admin = userAdalahAdmin(user.roles)
                            const awal = user.bidangs ? user.bidangs.map((b) => b.id) : null
                            const terpilih = pilihan[user.id] ?? awal ?? []
                            const berubah = !admin && penugasanBerubah(awal, terpilih)
                            const feedback = umpanBalik[user.id]
                            const roleLabel = (user.roles ?? []).map((r) => r.name).join(', ') || 'pengguna'
                            return (
                                <li key={user.id} className='plus-user-row'>
                                    <div className='plus-user-identitas'>
                                        <span className='plus-user-avatar plus-user-avatar-gelap' aria-hidden='true'>
                                            {user.name?.trim().charAt(0).toUpperCase() || '?'}
                                        </span>
                                        <div>
                                            <b>
                                                {user.name}
                                                {authUser?.id === user.id ? ' (Anda)' : ''}
                                            </b>
                                            <div className='plus-cell-sub'>
                                                {user.email} · {roleLabel}
                                            </div>
                                            <div className='plus-user-chip-bidang'>
                                                {admin ? (
                                                    <span className='plus-chip ok'>Admin — semua bidang</span>
                                                ) : awal === null ? (
                                                    <span className='plus-chip muted'>
                                                        Penugasan tidak diketahui (API lama)
                                                    </span>
                                                ) : awal.length === 0 ? (
                                                    <span className='plus-chip warn'>Belum ditugaskan</span>
                                                ) : (
                                                    (user.bidangs ?? []).map((b) => (
                                                        <span key={b.id} className='plus-chip'>
                                                            {kodeBidangTampil(b.kode)}
                                                        </span>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {admin ? (
                                        <p className='plus-user-admin-catatan'>
                                            Admin selalu melihat AMS, PKP, dan Bangtah — penugasannya tidak
                                            diubah di sini.
                                        </p>
                                    ) : (
                                        <div className='plus-user-atur'>
                                            <fieldset className='plus-bidang-centang'>
                                                <legend className='plus-sr-only'>
                                                    Bidang untuk {user.name}
                                                </legend>
                                                {katalog.map((b) => {
                                                    const dicentang = terpilih.includes(b.id)
                                                    return (
                                                        <label
                                                            key={b.id}
                                                            className={`plus-centang${dicentang ? ' aktif' : ''}`}
                                                            title={labelBidangPenuh(b.kode, b.nama)}
                                                        >
                                                            <input
                                                                type='checkbox'
                                                                checked={dicentang}
                                                                disabled={katalog.length === 0 || menyimpanId === user.id}
                                                                onChange={(e) =>
                                                                    setPilihan((sebelumnya) => ({
                                                                        ...sebelumnya,
                                                                        [user.id]: e.target.checked
                                                                            ? [...terpilih, b.id]
                                                                            : terpilih.filter((id) => id !== b.id),
                                                                    }))
                                                                }
                                                            />
                                                            <span>
                                                                <b>{kodeBidangTampil(b.kode)}</b>
                                                                <small>{namaBidangTampil(b.kode, b.nama)}</small>
                                                            </span>
                                                        </label>
                                                    )
                                                })}
                                            </fieldset>
                                            <div className='plus-user-simpan'>
                                                <button
                                                    type='button'
                                                    className='plus-btn plus-btn-primary'
                                                    disabled={!berubah || menyimpanId === user.id}
                                                    onClick={() => void simpan(user, terpilih)}
                                                >
                                                    <Save size={15} aria-hidden='true' />
                                                    {menyimpanId === user.id ? 'Menyimpan…' : 'Simpan'}
                                                </button>
                                                {berubah ? (
                                                    <button
                                                        type='button'
                                                        className='plus-btn'
                                                        disabled={menyimpanId === user.id}
                                                        onClick={() =>
                                                            setPilihan((sebelumnya) => {
                                                                const berikut = { ...sebelumnya }
                                                                delete berikut[user.id]
                                                                return berikut
                                                            })
                                                        }
                                                    >
                                                        Batalkan perubahan
                                                    </button>
                                                ) : null}
                                            </div>
                                            {feedback ? (
                                                <p
                                                    className={`plus-umpan-balik ${feedback.jenis}`}
                                                    role={feedback.jenis === 'gagal' ? 'alert' : 'status'}
                                                >
                                                    {feedback.jenis === 'sukses' ? (
                                                        <Check size={15} aria-hidden='true' />
                                                    ) : (
                                                        <X size={15} aria-hidden='true' />
                                                    )}{' '}
                                                    {feedback.pesan}
                                                </p>
                                            ) : null}
                                        </div>
                                    )}
                                </li>
                            )
                        })}
                    </ul>
                )}

                {meta && meta.last_page > 1 ? (
                    <div className='plus-pager'>
                        <button
                            type='button'
                            className='plus-btn'
                            disabled={page <= 1}
                            onClick={() => ubah({ page: page - 1 > 1 ? page - 1 : undefined })}
                        >
                            Sebelumnya
                        </button>
                        <span>
                            Halaman {angka(page)} / {angka(meta.last_page)}
                        </span>
                        <button
                            type='button'
                            className='plus-btn'
                            disabled={page >= meta.last_page}
                            onClick={() => ubah({ page: page + 1 })}
                        >
                            Berikutnya
                        </button>
                    </div>
                ) : null}
            </section>
        </PlusShell>
    )
}
