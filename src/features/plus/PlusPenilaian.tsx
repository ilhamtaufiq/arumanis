import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, HelpCircle, Medal, RefreshCw, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import {
    getPenilaianPenyedia,
    type FilterPenilaian,
    type StatusPenilaian,
} from '@/features/penilaian-penyedia/api/penilaian-penyedia'
import {
    getPenilaianPengawas,
    type PenilaianOrang,
    type PenilaianParameter,
} from '@/features/dashboard/api/dashboard'
import { BadgeSeluruhBidang } from '@/features/plus/PlusSide'
import { PlusShell } from '@/features/plus/plus-shell'
import { PesanErrorPlus } from '@/features/plus/akses-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import {
    angka,
    labelBidangPenuh,
    persen,
    tanggalSingkat,
    useJudulPlus,
} from '@/features/plus/format'
import { paginasiKlien } from '@/features/plus/progres-laporan-bidang'
import { CariPlus, PagerPlus } from '@/features/plus/paket-shared'
import {
    gabungPenilaian,
    ringkasPenilaian,
    saringPenilaianBidang,
} from '@/features/plus/lapangan-bidang'
import { useIdLingkupPaket, usePeranPlus } from '@/features/plus/lapangan-hooks'

export type PlusPenilaianSearch = {
    bidang?: string
    q?: string
    status?: FilterPenilaian | 'semua'
    page?: number
    peran?: 'pengawas' | 'konsultan_pengawas'
}

const PER_HALAMAN = 20

const STATUS_LABEL: Record<StatusPenilaian, string> = {
    belum_dinilai: 'Belum dinilai',
    sudah_dinilai: 'Sudah dinilai',
    tidak_ditemukan: 'Tidak ditemukan',
}

/** Kategori skor pengawas, sama dengan aturan server/klasik. */
function kategoriDari(total: number | null): string {
    if (total == null) return 'Belum dinilai'
    if (total >= 85) return 'Sangat baik'
    if (total >= 70) return 'Baik'
    if (total >= 55) return 'Cukup'
    return 'Perlu perhatian'
}

function rataBerbobot(items: { jumlah: number; nilai: number | null }[]): number | null {
    const ada = items.filter((i) => i.nilai != null)
    const bobot = ada.reduce((sum, i) => sum + i.jumlah, 0)
    if (bobot === 0) return null
    return ada.reduce((sum, i) => sum + (i.nilai as number) * i.jumlah, 0) / bobot
}

type BarisPengawas = Omit<PenilaianOrang, 'role'> & { roles: PenilaianOrang['role'][] }

/** Gabungkan baris pengawas bernama sama (logika sama dengan dashboard klasik). */
function gabungPerNama(
    list: PenilaianOrang[],
    kodes: PenilaianParameter['kode'][],
): BarisPengawas[] {
    const groups = new Map<string, PenilaianOrang[]>()
    for (const o of list) {
        const key = (o.nama || '').trim().toLowerCase()
        groups.set(key, [...(groups.get(key) ?? []), o])
    }
    const rows: BarisPengawas[] = []
    for (const items of groups.values()) {
        const jumlah = items.reduce((sum, o) => sum + o.jumlah_paket, 0)
        const total = rataBerbobot(items.map((o) => ({ jumlah: o.jumlah_paket, nilai: o.total })))
        const breakdown = Object.fromEntries(
            kodes.map((k) => [
                k,
                rataBerbobot(items.map((o) => ({ jumlah: o.jumlah_paket, nilai: o.breakdown[k] }))),
            ]),
        ) as PenilaianOrang['breakdown']
        rows.push({
            user_id: items[0].user_id,
            nama: items[0].nama,
            roles: [...new Set(items.map((o) => o.role))],
            jumlah_paket: jumlah,
            total,
            kategori: kategoriDari(total),
            breakdown,
        })
    }
    return rows.sort((a, b) => (b.total ?? -1) - (a.total ?? -1) || b.jumlah_paket - a.jumlah_paket)
}

/**
 * Penilaian Penyedia (+ Penilaian Pengawas) di arumanis+.
 *
 * Penilaian Penyedia (klasik /penilaian-penyedia): baris per paket tanpa
 * bidang, disaring irisan id paket bidang lingkup dan ringkasannya
 * dihitung ulang dari baris tersaring. Agregat server "hanya di INAPROC"
 * dan "cocok via kode" tidak punya dimensi bidang → badge "Seluruh
 * bidang". Perbarui data INAPROC berdampak global (cache bersama), jadi
 * khusus admin/manager di plus.
 *
 * Penilaian Pengawas (seksi dashboard progres klasik, bukan sub-fitur
 * penilaian-penyedia): agregat per orang tanpa dimensi bidang, dibawa ke
 * halaman ini sebagai bagian kedua khusus admin/manager + badge
 * "Seluruh bidang", sama seperti pola agregat dashboard di paket B.
 */
export function PlusPenilaian({ search }: { search: PlusPenilaianSearch }) {
    useJudulPlus('arumanis+ — Penilaian Penyedia')
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const akses = useAksesBidang()
    const { adminAtauManager } = usePeranPlus()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const { tahunAnggaran } = useAppSettingsValues()
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const q = search.q ?? ''
    const status = search.status ?? 'belum'
    const page = search.page && search.page > 0 ? search.page : 1
    const peran = search.peran ?? 'pengawas'
    const [menyegarkan, setMenyegarkan] = useState(false)

    const ubah = (patch: Partial<PlusPenilaianSearch>) => {
        const berikut: PlusPenilaianSearch = { ...search, ...patch }
        if (!('page' in patch)) berikut.page = undefined
        void navigate({ to: '/plus/penilaian-penyedia', search: berikut })
    }

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/penilaian-penyedia',
            search: { ...search, bidang: aktif ?? undefined, page: undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const lingkup = useIdLingkupPaket(aktif)

    // Tiga panggilan per status filter, sama seperti klasik; digabung agar
    // ringkasan lingkup bidang bisa dihitung dari semua baris.
    const penilaianQuery = useQuery({
        queryKey: ['penilaian-penyedia', 'plus', tahunAnggaran],
        queryFn: async () => {
            const hasil = await Promise.all(
                (['belum', 'sudah', 'tidak_ditemukan'] as FilterPenilaian[]).map((s) =>
                    getPenilaianPenyedia({ tahun: String(tahunAnggaran), status: s }),
                ),
            )
            return {
                sumber: hasil[0]?.sumber,
                diambilPada: hasil[0]?.diambil_pada,
                ringkasanServer: hasil[0]?.ringkasan,
                data: gabungPenilaian(hasil.map((h) => h.data ?? [])),
            }
        },
        enabled: !belumDitugaskan && Boolean(tahunAnggaran),
        staleTime: 5 * 60_000,
    })

    const pengawasQuery = useQuery({
        queryKey: ['penilaian-pengawas', tahunAnggaran],
        queryFn: () => getPenilaianPengawas(tahunAnggaran),
        enabled: adminAtauManager && !belumDitugaskan && Boolean(tahunAnggaran),
        staleTime: 60_000,
    })

    const dalamLingkup = useMemo(
        () => saringPenilaianBidang(penilaianQuery.data?.data ?? [], lingkup.idLingkup),
        [penilaianQuery.data, lingkup.idLingkup],
    )
    const ringkas = useMemo(() => ringkasPenilaian(dalamLingkup), [dalamLingkup])
    const tersaring = useMemo(() => {
        const term = q.trim().toLowerCase()
        return dalamLingkup.filter((r) => {
            if (status === 'belum' && r.status !== 'belum_dinilai') return false
            if (status === 'sudah' && r.status !== 'sudah_dinilai') return false
            if (status === 'tidak_ditemukan' && r.status !== 'tidak_ditemukan') return false
            if (!term) return true
            return [r.nama_paket, r.kode_paket, r.nama_satker]
                .filter(Boolean)
                .join(' ')
                .toLowerCase()
                .includes(term)
        })
    }, [dalamLingkup, q, status])
    const { tampil, halamanTampil, totalHalaman, dari, sampai } = paginasiKlien(
        tersaring,
        page,
        PER_HALAMAN,
    )

    const parameter = pengawasQuery.data?.parameter ?? []
    const barisPengawas = useMemo(
        () =>
            gabungPerNama(
                (pengawasQuery.data?.pengawas ?? []).filter((o) => o.role === peran),
                parameter.map((p) => p.kode),
            ),
        // parameter berasal dari data yang sama; cukup bergantung pada data+peran
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [pengawasQuery.data, peran],
    )

    const lingkupLabel = aktif ? labelBidangPenuh(aktif) : labelGabunganBidang(akses)
    const memuat = penilaianQuery.isLoading || !lingkup.siap
    const adaFilter = Boolean((aktif && !akses.satuBidang) || q.trim() || status !== 'belum')
    const ringkasanServer = penilaianQuery.data?.ringkasanServer

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }
    const resetFilter = () =>
        void navigate({
            to: '/plus/penilaian-penyedia',
            search: akses.satuBidang && aktif ? { bidang: aktif } : {},
        })

    const chipAktif: ChipFilterAktif[] = [
        ...(aktif && !akses.satuBidang
            ? [{ kunci: 'bidang', label: labelBidangPenuh(aktif), onCabut: () => ubah({ bidang: undefined }) }]
            : []),
        ...(q.trim()
            ? [{ kunci: 'q', label: `Pencarian “${q.trim()}”`, onCabut: () => ubah({ q: undefined }) }]
            : []),
        ...(status !== 'belum'
            ? [
                  {
                      kunci: 'status',
                      label:
                          status === 'semua'
                              ? 'Semua status'
                              : status === 'sudah'
                                ? 'Sudah dinilai'
                                : 'Tidak ditemukan di INAPROC',
                      onCabut: () => ubah({ status: undefined }),
                  },
              ]
            : []),
    ]

    const perbarui = async () => {
        setMenyegarkan(true)
        try {
            await getPenilaianPenyedia({ tahun: String(tahunAnggaran), refresh: true })
            await queryClient.invalidateQueries({ queryKey: ['penilaian-penyedia'] })
            toast.success('Data INAPROC diperbarui')
        } catch (error) {
            toast.error(getApiErrorMessage(error, 'Gagal memperbarui data INAPROC'))
        } finally {
            setMenyegarkan(false)
        }
    }

    return (
        <PlusShell
            nav='penilaian-penyedia'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Penilaian Penyedia TA {tahunAnggaran}</b>
                    <span>
                        {memuat
                            ? 'memuat penilaian…'
                            : `${angka(ringkas.belum)} paket belum dinilai · ${lingkupLabel}`}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>Penilaian Penyedia</h1>
                    <p aria-live='polite'>
                        Paket {lingkupLabel} TA {tahunAnggaran} dicocokkan dengan penilaian PPK di
                        INAPROC.
                    </p>
                </div>
                {adminAtauManager ? (
                    <div className='plus-sipd-aksi'>
                        <button
                            type='button'
                            className='plus-btn'
                            disabled={menyegarkan || penilaianQuery.isFetching}
                            onClick={() => void perbarui()}
                        >
                            <RefreshCw
                                size={15}
                                className={menyegarkan ? 'plus-putar' : undefined}
                                aria-hidden='true'
                            />
                            Perbarui data INAPROC
                        </button>
                    </div>
                ) : null}
            </header>

            <section className='plus-kpi plus-sipd-kpi' aria-label='Ringkasan penilaian penyedia'>
                <div className='plus-card'>
                    <small>
                        <TriangleAlert size={13} aria-hidden='true' /> Belum dinilai
                    </small>
                    <div className='plus-val'>
                        {memuat ? <span className='plus-skeleton plus-skeleton-val' /> : angka(ringkas.belum)}
                    </div>
                    <div className='plus-sub'>
                        dari {angka(ringkas.total)} paket · {lingkupLabel}
                    </div>
                </div>
                <div className='plus-card'>
                    <small>
                        <CheckCircle2 size={13} aria-hidden='true' /> Sudah dinilai
                    </small>
                    <div className='plus-val'>
                        {memuat ? <span className='plus-skeleton plus-skeleton-val' /> : angka(ringkas.sudah)}
                    </div>
                    <div className='plus-sub'>
                        rata-rata skor{' '}
                        {ringkas.rataSkor == null ? '—' : ringkas.rataSkor.toFixed(1).replace('.', ',')}
                    </div>
                </div>
                <div className='plus-card'>
                    <small>
                        <HelpCircle size={13} aria-hidden='true' /> Tidak ditemukan
                    </small>
                    <div className='plus-val'>
                        {memuat ? (
                            <span className='plus-skeleton plus-skeleton-val' />
                        ) : (
                            angka(ringkas.tidakDitemukan)
                        )}
                    </div>
                    <div className='plus-sub'>paket tanpa kode yang sama di INAPROC</div>
                </div>
            </section>

            <section className='plus-card plus-card-daftar' aria-label='Daftar penilaian penyedia'>
                <PlusFilterBar chipAktif={chipAktif} onReset={adaFilter ? resetFilter : undefined}>
                    <div className='plus-list-bar'>
                        <CariPlus
                            nilai={q}
                            onCommit={(baru) => ubah({ q: baru || undefined })}
                            label='Cari paket penilaian'
                            placeholder='Cari nama paket atau kode paket…'
                        />
                    </div>
                    <div className='plus-filter-chips plus-list-bar-kedua' aria-label='Filter status penilaian'>
                        {(
                            [
                                ['belum', 'Belum dinilai'],
                                ['sudah', 'Sudah dinilai'],
                                ['tidak_ditemukan', 'Tidak ditemukan di INAPROC'],
                                ['semua', 'Semua'],
                            ] as [NonNullable<PlusPenilaianSearch['status']>, string][]
                        ).map(([key, label]) => (
                            <button
                                key={key}
                                type='button'
                                className={`plus-chip plus-chip-btn${status === key ? ' ok' : ''}`}
                                aria-pressed={status === key}
                                onClick={() => ubah({ status: key === 'belum' ? undefined : key })}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </PlusFilterBar>

                {memuat ? (
                    <div className='plus-skeleton-list' aria-label='Memuat penilaian penyedia'>
                        {Array.from({ length: 5 }).map((_, i) => (
                            <span key={i} className='plus-skeleton plus-skeleton-blok' />
                        ))}
                    </div>
                ) : penilaianQuery.isError ? (
                    <PesanErrorPlus
                        error={penilaianQuery.error}
                        fallback='Data penilaian penyedia gagal dimuat.'
                        onRetry={() => void penilaianQuery.refetch()}
                    />
                ) : tersaring.length === 0 ? (
                    <div className='plus-empty'>
                        <p>
                            {dalamLingkup.length === 0
                                ? `Belum ada paket ${lingkupLabel} pada TA ${tahunAnggaran}.`
                                : 'Tidak ada paket di kelompok ini.'}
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
                                        <th>Nama paket</th>
                                        <th>Status</th>
                                        <th className='num'>Skor</th>
                                        <th>Tanggal penilaian</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {tampil.map((p) => (
                                        <tr key={p.pekerjaan_id}>
                                            <td>
                                                <a
                                                    className='plus-row-link'
                                                    href={`/plus/pekerjaan/${p.pekerjaan_id}`}
                                                >
                                                    {p.nama_paket}
                                                </a>
                                                {p.kode_paket ? (
                                                    <div className='plus-cell-sub plus-mono'>{p.kode_paket}</div>
                                                ) : null}
                                            </td>
                                            <td>
                                                <span
                                                    className={`plus-chip ${
                                                        p.status === 'sudah_dinilai'
                                                            ? 'ok'
                                                            : p.status === 'belum_dinilai'
                                                              ? 'warn'
                                                              : 'muted'
                                                    }`}
                                                >
                                                    {STATUS_LABEL[p.status]}
                                                </span>
                                            </td>
                                            <td className='num'>
                                                {p.skor == null ? '—' : p.skor.toFixed(1).replace('.', ',')}
                                            </td>
                                            <td>{tanggalSingkat(p.tanggal_penilaian)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <PagerPlus
                            halaman={halamanTampil}
                            totalHalaman={totalHalaman}
                            dari={dari}
                            sampai={sampai}
                            total={tersaring.length}
                            satuan='paket'
                            onHalaman={(p) => ubah({ page: p === 1 ? undefined : p })}
                        />
                    </>
                )}

                {penilaianQuery.data ? (
                    <p className='plus-footnote'>
                        Sumber: {penilaianQuery.data.sumber ?? 'INAPROC'}
                        {penilaianQuery.data.diambilPada
                            ? ` · diambil ${new Date(penilaianQuery.data.diambilPada).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })}`
                            : ''}
                        . Paket dicocokkan dengan kode paket kontrak.
                        {ringkasanServer ? (
                            <>
                                {' '}
                                Hanya di INAPROC: {angka(ringkasanServer.hanya_di_inaproc)} · cocok via
                                kode: {angka(ringkasanServer.cocok_via_kode)}
                                <BadgeSeluruhBidang tampil={lingkup.perluSaring} />
                            </>
                        ) : null}
                        {!adminAtauManager
                            ? ' Perbarui data INAPROC khusus admin/manager.'
                            : ''}
                    </p>
                ) : null}
            </section>

            {adminAtauManager ? (
                <section className='plus-card plus-card-daftar' aria-label='Penilaian pengawas'>
                    <div className='plus-seksi-judul'>
                        <div>
                            <h2>
                                <Medal size={17} aria-hidden='true' /> Penilaian Pengawas
                                <BadgeSeluruhBidang tampil={lingkup.perluSaring} />
                            </h2>
                            <p>
                                Peringkat pengawasan TA {tahunAnggaran} dari dashboard progres.
                                Agregat per orang ini tidak punya dimensi bidang.
                            </p>
                        </div>
                        <div className='plus-filter-chips' role='group' aria-label='Filter peran pengawas'>
                            {(
                                [
                                    ['pengawas', 'Pengawas'],
                                    ['konsultan_pengawas', 'Konsultan pengawas'],
                                ] as [NonNullable<PlusPenilaianSearch['peran']>, string][]
                            ).map(([key, label]) => (
                                <button
                                    key={key}
                                    type='button'
                                    className={`plus-chip plus-chip-btn${peran === key ? ' ok' : ''}`}
                                    aria-pressed={peran === key}
                                    onClick={() => ubah({ peran: key === 'pengawas' ? undefined : key })}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                    {parameter.length > 0 ? (
                        <div className='plus-saran' style={{ marginBottom: 14 }}>
                            {parameter.map((p) => (
                                <span key={p.kode} className='plus-chip muted'>
                                    {p.nama} · bobot {p.bobot}
                                </span>
                            ))}
                        </div>
                    ) : null}
                    {pengawasQuery.isLoading ? (
                        <div className='plus-skeleton-list' aria-label='Memuat penilaian pengawas'>
                            {Array.from({ length: 3 }).map((_, i) => (
                                <span key={i} className='plus-skeleton plus-skeleton-blok' />
                            ))}
                        </div>
                    ) : pengawasQuery.isError ? (
                        <PesanErrorPlus
                            error={pengawasQuery.error}
                            fallback='Penilaian pengawas belum bisa dimuat.'
                            onRetry={() => void pengawasQuery.refetch()}
                        />
                    ) : barisPengawas.length === 0 ? (
                        <div className='plus-empty'>
                            <p>
                                Belum ada {peran === 'pengawas' ? 'pengawas' : 'konsultan pengawas'}{' '}
                                yang ditugaskan.
                            </p>
                        </div>
                    ) : (
                        <div className='plus-table-wrap'>
                            <table className='plus-table plus-table-paket'>
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Nama</th>
                                        <th className='num'>Paket</th>
                                        <th className='num'>Skor</th>
                                        <th>Kategori</th>
                                        {parameter.map((p) => (
                                            <th key={p.kode} className='num'>
                                                {p.nama}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {barisPengawas.map((o, i) => (
                                        <tr key={o.user_id}>
                                            <td>{i + 1}</td>
                                            <td>{o.nama || '—'}</td>
                                            <td className='num'>{angka(o.jumlah_paket)}</td>
                                            <td className='num'>
                                                <b>{o.total == null ? '—' : persen(o.total, 1)}</b>
                                            </td>
                                            <td>{o.kategori}</td>
                                            {parameter.map((p) => (
                                                <td key={p.kode} className='num'>
                                                    {o.breakdown[p.kode] == null
                                                        ? '—'
                                                        : persen(o.breakdown[p.kode], 1)}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            ) : null}
        </PlusShell>
    )
}
