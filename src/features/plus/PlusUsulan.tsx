import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
    Calendar,
    Download,
    Droplet,
    Eye,
    FileText,
    Lock,
    Mail,
    MapPin,
    Pencil,
    Save,
    Trash2,
    X,
} from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { normalizeStorageUrl } from '@/lib/storage-url'
import { useAuthStore } from '@/stores/auth-stores'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { downloadUsulanKegiatanExcel } from '@/features/usulan-kegiatan/api'
import {
    useCreateUsulanKegiatan,
    useDeleteUsulanKegiatan,
    useUpdateUsulanKegiatan,
    useUsulanKegiatanList,
} from '@/features/usulan-kegiatan/hooks/useUsulanKegiatan'
import type { UsulanKegiatan, UsulanKegiatanResponse } from '@/features/usulan-kegiatan/types'
import { useKecamatanList } from '@/features/kecamatan/hooks/useKecamatan'
import { useDesaByKecamatan } from '@/features/desa/hooks/useDesa'
import { PlusShell } from '@/features/plus/plus-shell'
import { PesanErrorPlus } from '@/features/plus/akses-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import { angka, labelBidangPenuh, tanggalSingkat, useJudulPlus } from '@/features/plus/format'
import { CariPlus, PagerPlus } from '@/features/plus/paket-shared'
import { bolehUsulanKegiatan } from '@/features/plus/lapangan-bidang'
import { usePeranPlus } from '@/features/plus/lapangan-hooks'

export type PlusUsulanSearch = {
    bidang?: string
    q?: string
    sub?: 'air minum' | 'sanitasi'
    page?: number
}

const PER_HALAMAN = 20

function ChipSubBidang({ sub }: { sub: UsulanKegiatan['sub_bidang'] }) {
    return sub === 'air minum' ? (
        <span className='plus-chip muted'>
            <Droplet size={12} aria-hidden='true' /> Air Minum
        </span>
    ) : (
        <span className='plus-chip ok'>Sanitasi</span>
    )
}

/**
 * Usulan Kegiatan di arumanis+ (klasik /usulan-kegiatan).
 *
 * Lingkup bidang: `sub_bidang` usulan hanya "air minum"/"sanitasi" —
 * keduanya sub-bidang Bidang AMS. Halaman ini karena itu hanya untuk user
 * AMS dan admin; user bidang lain mendapat penjelasan jujur (bukan daftar
 * kosong) dan tidak memanggil API usulan. Ekspor Excel server berisi
 * seluruh usulan AMS, jadi hanya ditawarkan di halaman yang memang sudah
 * terbatas AMS/admin ini. Penegakan server-side = follow-up backend.
 */
export function PlusUsulan({ search }: { search: PlusUsulanSearch }) {
    useJudulPlus('arumanis+ — Usulan Kegiatan')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const { isAdmin } = usePeranPlus()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const boleh = bolehUsulanKegiatan(akses)
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const q = search.q ?? ''
    const sub = search.sub
    const page = search.page && search.page > 0 ? search.page : 1
    // Admin memfilter bidang selain AMS: usulan memang tidak ada di sana.
    const filterBukanAms = aktif !== null && aktif !== 'AMS'

    const [editing, setEditing] = useState<UsulanKegiatan | null>(null)
    const [detail, setDetail] = useState<UsulanKegiatan | null>(null)
    const [menghapus, setMenghapus] = useState<UsulanKegiatan | null>(null)
    const [formKey, setFormKey] = useState(0)
    const [mengunduh, setMengunduh] = useState(false)

    const ubah = (patch: Partial<PlusUsulanSearch>) => {
        const berikut: PlusUsulanSearch = { ...search, ...patch }
        if (!('page' in patch)) berikut.page = undefined
        void navigate({ to: '/plus/usulan-kegiatan', search: berikut })
    }

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/usulan-kegiatan',
            search: { ...search, bidang: aktif ?? undefined, page: undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const listQuery = useUsulanKegiatanList(
        {
            search: q.trim() || undefined,
            sub_bidang: sub,
            page,
            per_page: PER_HALAMAN,
        },
        boleh && !filterBukanAms,
    )
    // Hook resource klasik tidak membawa tipe respons daftar.
    const listData = listQuery.data as UsulanKegiatanResponse | undefined
    const rows = useMemo(() => listData?.data ?? [], [listData])
    const meta = listData?.meta
    const hapusMutation = useDeleteUsulanKegiatan()

    const lingkupLabel = aktif ? labelBidangPenuh(aktif) : labelGabunganBidang(akses)
    const adaFilter = Boolean((aktif && !akses.satuBidang) || q.trim() || sub)
    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }
    const resetFilter = () =>
        void navigate({
            to: '/plus/usulan-kegiatan',
            search: akses.satuBidang && aktif ? { bidang: aktif } : {},
        })

    const chipAktif: ChipFilterAktif[] = [
        ...(aktif && !akses.satuBidang
            ? [{ kunci: 'bidang', label: labelBidangPenuh(aktif), onCabut: () => ubah({ bidang: undefined }) }]
            : []),
        ...(q.trim()
            ? [{ kunci: 'q', label: `Pencarian “${q.trim()}”`, onCabut: () => ubah({ q: undefined }) }]
            : []),
        ...(sub
            ? [
                  {
                      kunci: 'sub',
                      label: sub === 'air minum' ? 'Air Minum' : 'Sanitasi',
                      onCabut: () => ubah({ sub: undefined }),
                  },
              ]
            : []),
    ]

    const unduh = async () => {
        setMengunduh(true)
        try {
            await downloadUsulanKegiatanExcel()
            toast.success('Rekap usulan kegiatan berhasil diunduh')
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal mengunduh rekap usulan kegiatan'))
        } finally {
            setMengunduh(false)
        }
    }

    return (
        <PlusShell
            nav='usulan-kegiatan'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Usulan Kegiatan</b>
                    <span>Sub-bidang Air Minum &amp; Sanitasi · Bidang AMS</span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>Usulan Kegiatan</h1>
                    <p aria-live='polite'>
                        {isAdmin
                            ? 'Kelola daftar usulan kegiatan dari berbagai pengusul untuk sub-bidang Air Minum dan Sanitasi (Bidang AMS).'
                            : 'Ajukan dan pantau usulan kegiatan untuk sub-bidang Air Minum atau Sanitasi (Bidang AMS).'}
                    </p>
                </div>
                {boleh && !filterBukanAms ? (
                    <div className='plus-sipd-aksi'>
                        <button type='button' className='plus-btn' disabled={mengunduh} onClick={() => void unduh()}>
                            <Download size={15} aria-hidden='true' />
                            {mengunduh ? 'Mengunduh…' : 'Unduh Rekap Excel'}
                        </button>
                    </div>
                ) : null}
            </header>

            {!boleh ? (
                <section className='plus-card plus-gerbang' aria-label='Usulan khusus Bidang AMS'>
                    <span className='plus-gerbang-ikon' aria-hidden='true'>
                        <Lock size={22} />
                    </span>
                    <h1>Usulan Kegiatan khusus Bidang AMS</h1>
                    <p>
                        Usulan yang tercatat di sini hanya untuk sub-bidang Air Minum dan Sanitasi,
                        yang berada di bawah {labelBidangPenuh('AMS')}. Akses arumanis+ Anda hanya
                        untuk {lingkupLabel}, jadi daftar dan formulir usulan tidak ditampilkan.
                    </p>
                    <div className='plus-gerbang-aksi'>
                        <a className='plus-btn plus-btn-primary' href='/plus'>
                            Ke ringkasan arumanis+
                        </a>
                    </div>
                </section>
            ) : filterBukanAms ? (
                <section className='plus-card' aria-label='Tidak ada usulan di bidang ini'>
                    <div className='plus-empty'>
                        <p>
                            Usulan Kegiatan hanya ada di {labelBidangPenuh('AMS')} (sub-bidang Air
                            Minum &amp; Sanitasi); tidak ada usulan untuk {lingkupLabel}.
                        </p>
                        <button type='button' className='plus-btn' onClick={() => ubah({ bidang: undefined })}>
                            Lihat usulan AMS
                        </button>
                    </div>
                </section>
            ) : (
                <div className='plus-dua-kolom'>
                    <section className='plus-card' aria-label='Formulir usulan kegiatan'>
                        <FormUsulanPlus
                            key={`${editing?.id ?? 'baru'}-${formKey}`}
                            editing={editing}
                            onSelesai={() => {
                                setEditing(null)
                                setFormKey((k) => k + 1)
                            }}
                            onBatal={() => setEditing(null)}
                        />
                    </section>

                    <section className='plus-card plus-card-daftar' aria-label='Daftar usulan kegiatan'>
                        <div className='plus-seksi-judul'>
                            <div>
                                <h2>{isAdmin ? 'Semua Usulan Kegiatan' : 'Daftar Usulan Anda'}</h2>
                                <p>
                                    {meta
                                        ? `${angka(meta.total)} usulan · sub-bidang Air Minum & Sanitasi`
                                        : 'Sub-bidang Air Minum & Sanitasi'}
                                </p>
                            </div>
                        </div>

                        <PlusFilterBar chipAktif={chipAktif} onReset={adaFilter ? resetFilter : undefined}>
                            <div className='plus-list-bar'>
                                <CariPlus
                                    nilai={q}
                                    onCommit={(baru) => ubah({ q: baru || undefined })}
                                    label='Cari usulan kegiatan'
                                    placeholder='Cari perihal, pengusul, lokasi…'
                                />
                            </div>
                            <div className='plus-filter-chips plus-list-bar-kedua' aria-label='Filter sub-bidang'>
                                {(
                                    [
                                        [undefined, 'Semua sub-bidang'],
                                        ['air minum', 'Air Minum'],
                                        ['sanitasi', 'Sanitasi'],
                                    ] as [PlusUsulanSearch['sub'], string][]
                                ).map(([key, label]) => (
                                    <button
                                        key={label}
                                        type='button'
                                        className={`plus-chip plus-chip-btn${sub === key ? ' ok' : ''}`}
                                        aria-pressed={sub === key}
                                        onClick={() => ubah({ sub: key })}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </PlusFilterBar>

                        {listQuery.isLoading ? (
                            <div className='plus-skeleton-list' aria-label='Memuat daftar usulan'>
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <span key={i} className='plus-skeleton plus-skeleton-blok' />
                                ))}
                            </div>
                        ) : listQuery.isError ? (
                            <PesanErrorPlus
                                error={listQuery.error}
                                fallback='Daftar usulan kegiatan gagal dimuat.'
                                onRetry={() => void listQuery.refetch()}
                            />
                        ) : rows.length === 0 ? (
                            <div className='plus-empty'>
                                <p>
                                    {q.trim() || sub
                                        ? 'Tidak ada usulan yang cocok dengan filter ini.'
                                        : 'Belum ada usulan kegiatan.'}
                                </p>
                                {adaFilter ? (
                                    <button type='button' className='plus-btn' onClick={resetFilter}>
                                        Reset semua filter
                                    </button>
                                ) : null}
                            </div>
                        ) : (
                            <>
                                <div className='plus-table-wrap'>
                                    <table className='plus-table plus-table-paket'>
                                        <thead>
                                            <tr>
                                                <th>Sub-bidang</th>
                                                <th>Perihal</th>
                                                <th>Pengusul</th>
                                                <th>Lokasi</th>
                                                <th>Surat masuk</th>
                                                <th>Tanggal surat</th>
                                                <th className='num'>Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {rows.map((item) => (
                                                <tr key={item.id}>
                                                    <td>
                                                        <ChipSubBidang sub={item.sub_bidang} />
                                                    </td>
                                                    <td>
                                                        <b>{item.perihal}</b>
                                                        <div className='plus-cell-sub'>
                                                            Diajukan {tanggalSingkat(item.created_at)}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        {item.nama_pengusul}
                                                        {isAdmin && item.user?.name ? (
                                                            <div className='plus-cell-sub'>Akun: {item.user.name}</div>
                                                        ) : null}
                                                    </td>
                                                    <td>
                                                        <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                                                            <MapPin size={13} aria-hidden='true' />
                                                            {item.kecamatan?.nama_kecamatan ?? '—'}
                                                        </span>
                                                        <div className='plus-cell-sub'>{item.desa?.nama_desa ?? '—'}</div>
                                                    </td>
                                                    <td>
                                                        {tanggalSingkat(item.tanggal_surat_masuk)}
                                                        <div className='plus-cell-sub'>{item.nomor_surat_masuk || '—'}</div>
                                                    </td>
                                                    <td>{tanggalSingkat(item.tanggal_surat)}</td>
                                                    <td className='num'>
                                                        <div className='plus-aksi-baris'>
                                                            {item.dokumen_url ? (
                                                                <a
                                                                    className='plus-ikon-btn'
                                                                    href={normalizeStorageUrl(item.dokumen_url)}
                                                                    target='_blank'
                                                                    rel='noreferrer'
                                                                    title='Lihat dokumen'
                                                                    aria-label={`Lihat dokumen usulan ${item.perihal}`}
                                                                >
                                                                    <FileText size={16} aria-hidden='true' />
                                                                </a>
                                                            ) : null}
                                                            <button
                                                                type='button'
                                                                className='plus-ikon-btn'
                                                                title='Detail usulan'
                                                                aria-label={`Detail usulan ${item.perihal}`}
                                                                onClick={() => setDetail(item)}
                                                            >
                                                                <Eye size={16} aria-hidden='true' />
                                                            </button>
                                                            <button
                                                                type='button'
                                                                className='plus-ikon-btn'
                                                                title='Edit usulan'
                                                                aria-label={`Edit usulan ${item.perihal}`}
                                                                onClick={() => setEditing(item)}
                                                            >
                                                                <Pencil size={16} aria-hidden='true' />
                                                            </button>
                                                            <button
                                                                type='button'
                                                                className='plus-ikon-btn bahaya'
                                                                title='Hapus usulan'
                                                                aria-label={`Hapus usulan ${item.perihal}`}
                                                                onClick={() => setMenghapus(item)}
                                                            >
                                                                <Trash2 size={16} aria-hidden='true' />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                {meta ? (
                                    <PagerPlus
                                        halaman={meta.current_page}
                                        totalHalaman={meta.last_page}
                                        dari={rows.length === 0 ? 0 : (meta.current_page - 1) * PER_HALAMAN + 1}
                                        sampai={(meta.current_page - 1) * PER_HALAMAN + rows.length}
                                        total={meta.total}
                                        satuan='usulan'
                                        onHalaman={(p) => ubah({ page: p === 1 ? undefined : p })}
                                    />
                                ) : null}
                            </>
                        )}
                    </section>
                </div>
            )}

            <Dialog open={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
                <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-2xl'>
                    {detail ? (
                        <>
                            <DialogHeader>
                                <DialogTitle>{detail.perihal}</DialogTitle>
                            </DialogHeader>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                <ChipSubBidang sub={detail.sub_bidang} />
                                <span className='plus-chip muted'>
                                    <MapPin size={12} aria-hidden='true' />
                                    {detail.desa?.nama_desa ?? '—'}, {detail.kecamatan?.nama_kecamatan ?? '—'}
                                </span>
                            </div>
                            <div className='plus-detail-grid'>
                                <div>
                                    <h4>Ringkasan</h4>
                                    <p>{detail.ringkasan || '—'}</p>
                                    <h4 style={{ marginTop: 12 }}>Pengusul</h4>
                                    <p>{detail.nama_pengusul}</p>
                                </div>
                                <div>
                                    <h4>
                                        <Mail size={12} aria-hidden='true' /> Surat masuk
                                    </h4>
                                    <p>
                                        {detail.nomor_surat_masuk || '—'} ·{' '}
                                        {tanggalSingkat(detail.tanggal_surat_masuk)}
                                    </p>
                                    <h4 style={{ marginTop: 12 }}>
                                        <Calendar size={12} aria-hidden='true' /> Tanggal surat
                                    </h4>
                                    <p>{tanggalSingkat(detail.tanggal_surat)}</p>
                                    <h4 style={{ marginTop: 12 }}>Diajukan</h4>
                                    <p>
                                        {tanggalSingkat(detail.created_at)}
                                        {detail.user?.name ? ` oleh ${detail.user.name}` : ''}
                                    </p>
                                    {detail.dokumen_url ? (
                                        <p style={{ marginTop: 12 }}>
                                            <a
                                                className='plus-btn plus-btn-kecil'
                                                href={normalizeStorageUrl(detail.dokumen_url)}
                                                target='_blank'
                                                rel='noreferrer'
                                            >
                                                <FileText size={14} aria-hidden='true' /> Lihat dokumen
                                            </a>
                                        </p>
                                    ) : null}
                                </div>
                            </div>
                        </>
                    ) : null}
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={menghapus !== null}
                onOpenChange={(open) => {
                    if (!open) setMenghapus(null)
                }}
                title='Hapus usulan ini?'
                desc='Usulan kegiatan akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.'
                confirmText='Hapus'
                destructive
                isLoading={hapusMutation.isPending}
                handleConfirm={() => {
                    if (!menghapus) return
                    hapusMutation.mutate(menghapus.id, {
                        onSuccess: () => setMenghapus(null),
                    })
                }}
            />
        </PlusShell>
    )
}

function FormUsulanPlus({
    editing,
    onSelesai,
    onBatal,
}: {
    editing: UsulanKegiatan | null
    onSelesai: () => void
    onBatal: () => void
}) {
    const namaUser = useAuthStore((s) => s.auth.user?.name)
    const [subBidang, setSubBidang] = useState<'air minum' | 'sanitasi'>(
        editing?.sub_bidang ?? 'air minum',
    )
    const [namaPengusul, setNamaPengusul] = useState(editing?.nama_pengusul ?? namaUser ?? '')
    const [kecamatanId, setKecamatanId] = useState(editing?.kecamatan_id ?? 0)
    const [desaId, setDesaId] = useState(editing?.desa_id ?? 0)
    const [perihal, setPerihal] = useState(editing?.perihal ?? '')
    const [ringkasan, setRingkasan] = useState(editing?.ringkasan ?? '')
    const [tglMasuk, setTglMasuk] = useState(editing?.tanggal_surat_masuk?.slice(0, 10) ?? '')
    const [nomorMasuk, setNomorMasuk] = useState(editing?.nomor_surat_masuk ?? '')
    const [tglSurat, setTglSurat] = useState(editing?.tanggal_surat?.slice(0, 10) ?? '')
    const [file, setFile] = useState<File | null>(null)
    const [menyimpan, setMenyimpan] = useState(false)

    const kecamatanQuery = useKecamatanList()
    const kecamatans =
        (kecamatanQuery.data as { data: { id: number; nama_kecamatan: string }[] } | undefined)
            ?.data ?? []
    const desaQuery = useDesaByKecamatan(kecamatanId, kecamatanId > 0)
    const desaOpsi = useMemo(() => {
        const list = [...(desaQuery.data?.data ?? [])]
        if (editing?.desa?.id && !list.some((d) => d.id === editing.desa!.id)) {
            list.unshift(editing.desa)
        }
        return list
    }, [desaQuery.data, editing])

    const createMutation = useCreateUsulanKegiatan()
    const updateMutation = useUpdateUsulanKegiatan()

    const kirim = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!namaPengusul.trim() || !kecamatanId || !desaId || !perihal.trim() || !tglMasuk || !nomorMasuk.trim() || !tglSurat) {
            toast.error('Silakan isi seluruh field wajib')
            return
        }
        const data = new FormData()
        data.append('sub_bidang', subBidang)
        data.append('nama_pengusul', namaPengusul.trim())
        data.append('kecamatan_id', String(kecamatanId))
        data.append('desa_id', String(desaId))
        data.append('perihal', perihal.trim())
        if (ringkasan.trim()) data.append('ringkasan', ringkasan.trim())
        data.append('tanggal_surat_masuk', tglMasuk)
        data.append('nomor_surat_masuk', nomorMasuk.trim())
        data.append('tanggal_surat', tglSurat)
        if (file) data.append('dokumen', file)

        setMenyimpan(true)
        try {
            if (editing) {
                await updateMutation.mutateAsync({ id: editing.id, data })
                toast.success('Usulan kegiatan berhasil diperbarui')
            } else {
                await createMutation.mutateAsync(data)
                toast.success('Usulan kegiatan berhasil diajukan')
            }
            onSelesai()
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal menyimpan usulan kegiatan'))
        } finally {
            setMenyimpan(false)
        }
    }

    return (
        <>
            <div className='plus-seksi-judul'>
                <div>
                    <h2>{editing ? 'Edit Usulan Kegiatan' : 'Ajukan Usulan Baru'}</h2>
                    <p>Masukkan detail usulan untuk sub-bidang Air Minum atau Sanitasi.</p>
                </div>
            </div>
            <form className='plus-form' onSubmit={(e) => void kirim(e)}>
                <div className='plus-form-grid'>
                    <label className='plus-field'>
                        Sub-bidang *
                        <select
                            className='plus-input'
                            value={subBidang}
                            onChange={(e) => setSubBidang(e.target.value as 'air minum' | 'sanitasi')}
                        >
                            <option value='air minum'>Air Minum</option>
                            <option value='sanitasi'>Sanitasi</option>
                        </select>
                    </label>
                    <label className='plus-field'>
                        Nama pengusul *
                        <input
                            className='plus-input'
                            value={namaPengusul}
                            onChange={(e) => setNamaPengusul(e.target.value)}
                            required
                        />
                    </label>
                </div>
                <div className='plus-form-grid'>
                    <label className='plus-field'>
                        Kecamatan *
                        <select
                            className='plus-input'
                            value={kecamatanId || ''}
                            onChange={(e) => {
                                setKecamatanId(Number(e.target.value))
                                setDesaId(0)
                            }}
                            required
                        >
                            <option value=''>Pilih kecamatan</option>
                            {kecamatans.map((k) => (
                                <option key={k.id} value={k.id}>
                                    {k.nama_kecamatan}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className='plus-field'>
                        Desa *
                        <select
                            className='plus-input'
                            value={desaId || ''}
                            onChange={(e) => setDesaId(Number(e.target.value))}
                            disabled={!kecamatanId}
                            required
                        >
                            <option value=''>{kecamatanId ? 'Pilih desa' : 'Pilih kecamatan dulu'}</option>
                            {desaOpsi.map((d) => (
                                <option key={d.id} value={d.id}>
                                    {d.nama_desa}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
                <label className='plus-field'>
                    Perihal *
                    <input
                        className='plus-input'
                        value={perihal}
                        onChange={(e) => setPerihal(e.target.value)}
                        placeholder='Perihal usulan kegiatan'
                        required
                    />
                </label>
                <label className='plus-field'>
                    Ringkasan
                    <textarea
                        className='plus-input'
                        value={ringkasan}
                        onChange={(e) => setRingkasan(e.target.value)}
                        placeholder='Ringkasan kebutuhan / latar belakang usulan'
                        rows={3}
                    />
                </label>
                <div className='plus-form-grid'>
                    <label className='plus-field'>
                        Tanggal surat masuk *
                        <input
                            className='plus-input'
                            type='date'
                            value={tglMasuk}
                            onChange={(e) => setTglMasuk(e.target.value)}
                            required
                        />
                    </label>
                    <label className='plus-field'>
                        Nomor surat masuk *
                        <input
                            className='plus-input'
                            value={nomorMasuk}
                            onChange={(e) => setNomorMasuk(e.target.value)}
                            required
                        />
                    </label>
                </div>
                <label className='plus-field'>
                    Tanggal surat *
                    <input
                        className='plus-input'
                        type='date'
                        value={tglSurat}
                        onChange={(e) => setTglSurat(e.target.value)}
                        required
                    />
                </label>
                <label className='plus-field'>
                    Dokumen pendukung
                    <input
                        className='plus-input'
                        type='file'
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                    <small>
                        {file
                            ? file.name
                            : editing?.dokumen_url
                              ? 'Dokumen sudah terunggah; pilih file untuk mengganti.'
                              : 'Opsional.'}
                    </small>
                </label>
                <div className='plus-form-aksi'>
                    {editing ? (
                        <button type='button' className='plus-btn' onClick={onBatal} disabled={menyimpan}>
                            <X size={15} aria-hidden='true' /> Batal
                        </button>
                    ) : null}
                    <button type='submit' className='plus-btn plus-btn-primary' disabled={menyimpan}>
                        <Save size={15} aria-hidden='true' />
                        {menyimpan ? 'Memproses…' : editing ? 'Update Usulan' : 'Kirim Usulan'}
                    </button>
                </div>
            </form>
        </>
    )
}
