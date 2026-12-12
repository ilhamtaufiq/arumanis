import { useEffect, useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { BellRing, CheckCircle2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'

import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import { getActionInbox } from '@/features/data-quality/api'
import type { ActionInboxItem } from '@/features/data-quality/types'
import { filterActionInboxItems } from '@/features/action-inbox/lib/filter-actions'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { PlusShell } from '@/features/plus/plus-shell'
import { BadgeSeluruhBidang } from '@/features/plus/PlusSide'
import { PesanErrorPlus } from '@/features/plus/akses-bidang'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { PlusFilterBar } from '@/features/plus/PlusFilterBar'
import type { ChipFilterAktif } from '@/features/plus/PlusFilterBar'
import { angka, labelBidangPenuh, useJudulPlus } from '@/features/plus/format'
import { kelompokkanAksi, petakanHrefAksi } from '@/features/plus/monitoring-bidang'

export type PlusButuhTindakanSearch = {
    bidang?: string
    sumber?: string
    tingkat?: 'high' | 'medium' | 'low'
}

const LABEL_TINGKAT: Record<ActionInboxItem['severity'], string> = {
    high: 'Tinggi',
    medium: 'Sedang',
    low: 'Rendah',
}

const KELAS_TINGKAT: Record<ActionInboxItem['severity'], string> = {
    high: 'plus-chip plus-chip-tinggi',
    medium: 'plus-chip plus-chip-sedang',
    low: 'plus-chip muted',
}

/**
 * Butuh Tindakan di arumanis+: inbox aksi harian yang sama dengan halaman
 * klasik /action-inbox (endpoint + guard count>0 yang sama), dengan shell
 * plus, pengelompokan per sumber masalah, dan tautan yang dipetakan ke
 * halaman plus bila padanannya ada.
 *
 * Lingkup bidang: endpoint mengembalikan hitungan agregat tanpa dimensi
 * bidang, jadi angka di halaman ini selalu seluruh bidang dan dinyatakan
 * dengan badge jujur — filter bidang di URL tetap diteruskan ke halaman
 * tujuan (mis. Kualitas Data) yang memang bisa menyaring per bidang.
 */
export function PlusButuhTindakan({ search }: { search: PlusButuhTindakanSearch }) {
    useJudulPlus('arumanis+ — Butuh Tindakan')
    const navigate = useNavigate()
    const akses = useAksesBidang()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'
    const { tahunAnggaran } = useAppSettingsValues()
    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    const sumber = search.sumber?.trim() || null
    const tingkat = search.tingkat ?? null

    useEffect(() => {
        if (belumDitugaskan || aktifDiminta === aktif) return
        void navigate({
            to: '/plus/butuh-tindakan',
            search: { ...search, bidang: aktif ?? undefined },
            replace: true,
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [aktif, aktifDiminta, belumDitugaskan])

    const inboxQuery = useQuery({
        queryKey: ['action-inbox', tahunAnggaran, 'exclude-canceled'],
        queryFn: () => getActionInbox(tahunAnggaran),
        refetchInterval: 5 * 60_000,
        enabled: !belumDitugaskan,
    })

    const data = inboxQuery.data?.data
    const semuaAksi = useMemo(() => filterActionInboxItems(data?.actions), [data?.actions])
    const kelompokSemua = useMemo(() => kelompokkanAksi(semuaAksi), [semuaAksi])
    const aksiTampil = useMemo(
        () =>
            semuaAksi.filter(
                (a) =>
                    (!sumber || (a.source?.trim() || 'Lainnya') === sumber) &&
                    (!tingkat || a.severity === tingkat),
            ),
        [semuaAksi, sumber, tingkat],
    )
    const kelompok = useMemo(() => kelompokkanAksi(aksiTampil), [aksiTampil])
    const totalCount = semuaAksi.reduce((a, i) => a + (Number(i.count) || 0), 0)
    const adaFilter = Boolean(sumber || tingkat)

    const ubah = (patch: Partial<PlusButuhTindakanSearch>) =>
        void navigate({ to: '/plus/butuh-tindakan', search: { ...search, ...patch } })

    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        ubah({ bidang: aktif === bersih ? undefined : bersih })
    }

    const chipAktif: ChipFilterAktif[] = [
        ...(aktif && !akses.satuBidang
            ? [
                  {
                      kunci: 'bidang',
                      label: labelBidangPenuh(aktif),
                      onCabut: () => ubah({ bidang: undefined }),
                  },
              ]
            : []),
        ...(sumber
            ? [{ kunci: 'sumber', label: `Sumber: ${sumber}`, onCabut: () => ubah({ sumber: undefined }) }]
            : []),
        ...(tingkat
            ? [
                  {
                      kunci: 'tingkat',
                      label: `Tingkat: ${LABEL_TINGKAT[tingkat]}`,
                      onCabut: () => ubah({ tingkat: undefined }),
                  },
              ]
            : []),
    ]

    const muatUlang = async () => {
        const hasil = await inboxQuery.refetch()
        if (hasil.isError) toast.error('Gagal memuat ulang Butuh Tindakan')
        else toast.success('Butuh Tindakan diperbarui')
    }

    return (
        <PlusShell
            nav='butuh-tindakan'
            aktif={aktif}
            onToggleBidang={pilihBidang}
            footer={
                <>
                    <b>Butuh Tindakan TA {tahunAnggaran}</b>
                    <span>
                        {inboxQuery.isLoading
                            ? 'memuat inbox…'
                            : `${angka(semuaAksi.length)} jenis masalah · ${angka(totalCount)} item (seluruh bidang)`}
                    </span>
                </>
            }
        >
            <header className='plus-hero plus-hero-ringkas'>
                <div>
                    <h1>
                        Butuh Tindakan
                        {/* Selalu: hitungan agregat endpoint ini memang seluruh
                            bidang, termasuk untuk user satu bidang. */}
                        <BadgeSeluruhBidang tampil />
                    </h1>
                    <p aria-live='polite'>
                        Inbox aksi harian TA {tahunAnggaran}: kualitas data, tiket, dan kontrak
                        mendekati selesai. Paket dibatalkan tidak dihitung.
                        {data?.generated_at
                            ? ` Diperbarui ${new Date(data.generated_at).toLocaleString('id-ID')}.`
                            : ''}
                    </p>
                    <p className='plus-hint plus-hint-bidang'>
                        Endpoint inbox belum menyediakan rincian per bidang, jadi hitungan di halaman
                        ini gabungan seluruh bidang
                        {aktif
                            ? ` — filter ${labelBidangPenuh(aktif)} diteruskan ke halaman tujuan yang bisa menyaring per bidang`
                            : akses.mode === 'terbatas'
                              ? `, bukan hanya ${labelGabunganBidang(akses)}`
                              : ''}
                        .
                    </p>
                </div>
                <div className='plus-sipd-aksi'>
                    <button
                        type='button'
                        className='plus-btn'
                        onClick={() => void muatUlang()}
                        disabled={inboxQuery.isFetching}
                    >
                        <RefreshCw size={15} aria-hidden='true' /> Muat ulang
                    </button>
                </div>
            </header>

            <section className='plus-card plus-card-daftar' aria-label='Daftar butuh tindakan'>
                <PlusFilterBar
                    chipAktif={chipAktif}
                    onReset={
                        adaFilter || (aktif && !akses.satuBidang)
                            ? () =>
                                  void navigate({
                                      to: '/plus/butuh-tindakan',
                                      search: akses.satuBidang && aktif ? { bidang: aktif } : {},
                                  })
                            : undefined
                    }
                >
                    <div className='plus-list-bar'>
                        <span className='plus-filter-label'>
                            <BellRing size={15} aria-hidden='true' />{' '}
                            {inboxQuery.isLoading
                                ? 'Memuat…'
                                : `${angka(aksiTampil.length)} dari ${angka(semuaAksi.length)} jenis masalah`}
                        </span>
                    </div>
                    {kelompokSemua.length > 0 ? (
                        <div className='plus-filter-chips plus-list-bar-kedua' aria-label='Ringkasan per sumber'>
                            <button
                                type='button'
                                className={`plus-chip plus-chip-btn${!sumber ? ' ok' : ''}`}
                                aria-pressed={!sumber}
                                onClick={() => ubah({ sumber: undefined })}
                            >
                                Semua sumber · {angka(totalCount)}
                            </button>
                            {kelompokSemua.map((k) => (
                                <button
                                    key={k.source}
                                    type='button'
                                    className={`plus-chip plus-chip-btn${sumber === k.source ? ' ok' : ''}`}
                                    aria-pressed={sumber === k.source}
                                    onClick={() =>
                                        ubah({ sumber: sumber === k.source ? undefined : k.source })
                                    }
                                >
                                    {k.source} · {angka(k.totalCount)}
                                </button>
                            ))}
                        </div>
                    ) : null}
                    <div className='plus-filter-chips plus-list-bar-kedua' aria-label='Filter tingkat urgensi'>
                        {(['high', 'medium', 'low'] as const).map((t) => (
                            <button
                                key={t}
                                type='button'
                                className={`plus-chip plus-chip-btn${tingkat === t ? ' ok' : ''}`}
                                aria-pressed={tingkat === t}
                                onClick={() => ubah({ tingkat: tingkat === t ? undefined : t })}
                            >
                                Tingkat {LABEL_TINGKAT[t]}
                            </button>
                        ))}
                    </div>
                </PlusFilterBar>

                {inboxQuery.isLoading ? (
                    <div className='plus-skeleton-list' aria-label='Memuat butuh tindakan'>
                        {Array.from({ length: 4 }).map((_, i) => (
                            <span key={i} className='plus-skeleton plus-skeleton-blok' />
                        ))}
                    </div>
                ) : inboxQuery.isError ? (
                    <PesanErrorPlus
                        error={inboxQuery.error}
                        fallback='Gagal memuat Butuh Tindakan.'
                        onRetry={() => void inboxQuery.refetch()}
                    />
                ) : semuaAksi.length === 0 ? (
                    <div className='plus-empty'>
                        <CheckCircle2 size={28} aria-hidden='true' />
                        <p>
                            <b>Tidak ada aksi mendesak.</b>
                        </p>
                        <p>Kualitas data, tiket, dan kontrak dalam kondisi aman untuk sekarang.</p>
                    </div>
                ) : aksiTampil.length === 0 ? (
                    <div className='plus-empty'>
                        <p>Tidak ada masalah yang cocok dengan filter ini.</p>
                        <button
                            type='button'
                            className='plus-btn'
                            onClick={() => ubah({ sumber: undefined, tingkat: undefined })}
                        >
                            Cabut filter sumber &amp; tingkat
                        </button>
                    </div>
                ) : (
                    kelompok.map((k) => (
                        <div key={k.source} className='plus-aksi-kelompok'>
                            <h2 className='plus-aksi-kelompok-judul'>
                                {k.source}
                                <span className='plus-chip muted'>{angka(k.totalCount)} item</span>
                            </h2>
                            <ul className='plus-aksi-list'>
                                {k.items.map((aksi) => (
                                    <li key={aksi.id} className='plus-aksi-item'>
                                        <div className='plus-aksi-isi'>
                                            <div className='plus-aksi-meta'>
                                                <span className={KELAS_TINGKAT[aksi.severity]}>
                                                    {LABEL_TINGKAT[aksi.severity]}
                                                </span>
                                                <span className='plus-chip muted'>
                                                    Jumlah: {angka(aksi.count)}
                                                </span>
                                            </div>
                                            <b>{aksi.title}</b>
                                            <p>{aksi.detail}</p>
                                        </div>
                                        <a
                                            className='plus-btn plus-btn-primary plus-aksi-tangani'
                                            href={petakanHrefAksi(aksi.href, aktif)}
                                        >
                                            Tangani
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))
                )}
            </section>
        </PlusShell>
    )
}
