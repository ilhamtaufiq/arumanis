import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ExternalLink } from 'lucide-react'

import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { SkeletonDetail } from '@/features/plus/detail-shared'
import { statusWaktu, tanggalPanjang, useBidangSide } from '@/features/plus/detail-helpers'
import { PlusSide } from '@/features/plus/PlusSide'
import { bidangEfektif, bolehAksesBidang } from '@/lib/user-bidang'
import {
    GerbangBelumDitugaskan,
    PenolakanBidang,
    PesanErrorPlus,
} from '@/features/plus/akses-bidang'
import { useAksesBidang } from '@/features/plus/use-akses-bidang'
import {
    angka,
    kodeBidangTampil,
    labelBidangPenuh,
    persen,
    rupiah,
    useJudulPlus,
} from '@/features/plus/format'
import { getKontrakById } from '@/features/kontrak/api/kontrak'
import { useKontrakBerkasList } from '@/features/berkas/hooks/useBerkas'
import { labelAsalBerkas, LABEL_BERKAS_DARI_KONTRAK } from '@/features/berkas/lib/berkas-mirror'
import { namaUnduhBerkas } from '@/features/documents/lib/resolve-berkas-file-name'
import { normalizeStorageUrl } from '@/features/foto/lib/foto-url'
import { safeDownloadFilename } from '@/lib/download-file'
import { deltaNilaiAddendum, formatDeltaNilai, LABEL_JENIS_ADDENDUM, LABEL_STATUS_ADDENDUM } from '@/features/kontrak/lib/addendum-utils'
import { formatPekerjaanLokasi } from '@/lib/wilayah-fields'
import '@/features/plus/plus.css'

/** State daftar kontrak yang terbawa ke detail agar tombol kembali utuh. */
export type PlusKontrakDetailSearch = {
    bidang?: string
    q?: string
    page?: number
}


/**
 * Detail kontrak di lingkungan arumanis+.
 * Sumber data: endpoint kontrak existing yang sama dengan aplikasi klasik
 * (GET /kontrak/:id — pekerjaans, penyedia, addendums, registers ikut di
 * responsnya), jadi tidak ada endpoint baru. Bagian yang datanya tidak ada
 * di respons tidak ditampilkan/dikarang.
 */
export function PlusKontrakDetail({
    id,
    search,
}: {
    id: string
    search: PlusKontrakDetailSearch
}) {
    useJudulPlus('arumanis+ — Detail Kontrak')
    const { tahunAnggaran } = useAppSettingsValues()
    const navigate = useNavigate()
    const { bidangSide, memuatBidang } = useBidangSide(tahunAnggaran)
    const akses = useAksesBidang()
    const belumDitugaskan = akses.mode === 'belum-ditugaskan'

    const aktifDiminta = search.bidang?.trim() ? search.bidang.trim().toUpperCase() : null
    const aktif = bidangEfektif(akses, aktifDiminta)
    // Bidang kontrak hanya diketahui frontend dari state daftar yang terbawa
    // (?bidang=): respons GET /kontrak/:id klasik tidak membawa kode bidang
    // (hanya sub_bidang kegiatan). Bila bidang terbawa di luar izin, detail
    // tidak diambil sama sekali. Tanpa ?bidang=, penegakan bidang kontrak
    // bergantung pada server — lihat catatan di PR.
    const luarIzinDariSearch =
        akses.mode === 'terbatas' && aktifDiminta !== null && !bolehAksesBidang(akses, aktifDiminta)

    const query = useQuery({
        queryKey: ['kontrak', id],
        queryFn: () => getKontrakById(Number(id)),
        staleTime: 30_000,
        enabled: !belumDitugaskan && !luarIzinDariSearch,
    })
    const k = query.data?.data

    // Berkas mirror satu sumber: berkas kontrak + berkas pekerjaan
    // anggota/konsolidasi tanpa duplikat (GET /berkas?kontrak_id=).
    const berkasQuery = useKontrakBerkasList(
        Number(id),
        !belumDitugaskan && !luarIzinDariSearch,
    )
    const berkasKontrak = berkasQuery.data?.data ?? []

    const keDaftar = () =>
        navigate({ to: '/plus/kontrak', search: { ...search, bidang: aktif ?? undefined } })
    const pilihBidang = (kode: string) => {
        const bersih = kode.toUpperCase()
        if (akses.satuBidang || !bolehAksesBidang(akses, bersih)) return
        void navigate({
            to: '/plus/kontrak',
            search: { bidang: aktif === bersih ? undefined : bersih },
        })
    }

    const shell = (isi: ReactNode) => (
        <div className='plus-root pd-root'>
            <PlusSide
                bidang={bidangSide}
                aktif={aktif}
                onToggle={pilihBidang}
                nav='kontrak'
                memuatBidang={memuatBidang}
            />
            <main className='plus-main'>{isi}</main>
        </div>
    )

    if (belumDitugaskan) {
        return shell(<GerbangBelumDitugaskan />)
    }
    if (luarIzinDariSearch) {
        return shell(<PenolakanBidang kode={aktifDiminta} jenis='kontrak' />)
    }
    if (query.isLoading) {
        return shell(<SkeletonDetail label='Memuat detail kontrak' />)
    }
    if (query.isError || !k) {
        return shell(
            <section className='plus-card'>
                <h2>Detail kontrak tidak bisa dimuat</h2>
                {query.isError ? (
                    <PesanErrorPlus
                        error={query.error}
                        fallback='Permintaan ke server gagal. Periksa koneksi lalu coba lagi.'
                        onRetry={() => void query.refetch()}
                    />
                ) : (
                    <p className='plus-hint'>Kontrak tidak ditemukan.</p>
                )}
                <div className='pd-aksi-baris'>
                    <button type='button' className='plus-btn' onClick={keDaftar}>
                        Kembali ke daftar kontrak
                    </button>
                </div>
            </section>,
        )
    }

    const paket = k.pekerjaans ?? []
    const kegiatan = paket[0]?.kegiatan ?? k.kegiatan
    const nilaiAwal = k.nilai_kontrak ?? null
    const nilaiBerjalan = k.nilai_kontrak_berjalan ?? null
    const nilaiEfektif = nilaiBerjalan ?? nilaiAwal
    const tglSelesaiEfektif = k.tgl_selesai_berjalan ?? k.tgl_selesai
    const adaPerubahanNilai = nilaiBerjalan !== null && nilaiAwal !== null && nilaiBerjalan !== nilaiAwal
    const adaPerubahanWaktu = Boolean(
        k.tgl_selesai_berjalan && k.tgl_selesai && k.tgl_selesai_berjalan !== k.tgl_selesai,
    )
    const totalPaguPaket = paket.reduce((a, p) => a + (Number(p.pagu) || 0), 0)
    const fisikDiketahui = paket
        .map((p) => p.progress_estimasi_fisik ?? p.progress_total)
        .filter((v): v is number => typeof v === 'number')
    const fisikRata =
        fisikDiketahui.length > 0
            ? fisikDiketahui.reduce((a, b) => a + b, 0) / fisikDiketahui.length
            : null
    const waktu = statusWaktu({ tglSelesai: tglSelesaiEfektif, fisik: fisikRata })
    const addendums = [...(k.addendums ?? [])].sort((a, b) => a.addendum_ke - b.addendum_ke)
    const registers = [...(k.registers ?? [])].sort((a, b) =>
        (a.tanggal ?? '').localeCompare(b.tanggal ?? ''),
    )
    const durasiHari =
        k.tgl_spmk && tglSelesaiEfektif
            ? Math.round(
                  (new Date(`${tglSelesaiEfektif.slice(0, 10)}T00:00:00`).getTime() -
                      new Date(`${k.tgl_spmk.slice(0, 10)}T00:00:00`).getTime()) /
                      86_400_000,
              )
            : null
    const bidangDariSearch = aktif ? bidangSide.find((b) => b.kode.toUpperCase() === aktif) : undefined

    return shell(
        <>
            <nav className='pd-crumb' aria-label='Jejak halaman'>
                <button type='button' onClick={keDaftar} className='pd-back'>← Daftar kontrak</button>
                <span className='pd-sep' aria-hidden='true'>/</span>
                <span className='pd-mono'>Kontrak #{k.id}</span>
                <span className='pd-actions'>
                    <a className='plus-btn' href={`/kontrak/${k.id}`}>
                        Buka di arumanis klasik <ExternalLink size={14} aria-hidden='true' />
                    </a>
                </span>
            </nav>

            {/* ---------- Header kontrak ---------- */}
            <section className='plus-card pd-hero pd-hero-kontrak'>
                <div>
                    <span className='pd-kode'>
                        Kontrak #{k.id}
                        {kegiatan?.tahun_anggaran ? ` · TA ${kegiatan.tahun_anggaran}` : ''}
                    </span>
                    <h1>{k.spk || 'Kontrak tanpa nomor SPK'}</h1>
                    <p className='pd-meta'>
                        Penyedia: <b>{k.penyedia?.nama ?? '—'}</b>
                        {kegiatan?.nama_kegiatan ? <><br />Kegiatan: {kegiatan.nama_kegiatan}</> : null}
                        {kegiatan?.nama_sub_kegiatan ? <><br />Sub kegiatan: {kegiatan.nama_sub_kegiatan}</> : null}
                    </p>
                    <div className='pd-tags'>
                        <span className={`plus-chip${waktu.nada === 'ok' ? ' ok' : waktu.nada === 'bad' || waktu.nada === 'warn' ? ' warn' : ' muted'}`}>
                            {waktu.label}
                        </span>
                        {bidangDariSearch ? (
                            <span className='plus-chip'>{labelBidangPenuh(bidangDariSearch.kode, bidangDariSearch.nama)}</span>
                        ) : aktif ? (
                            <span className='plus-chip'>Bidang {kodeBidangTampil(aktif)}</span>
                        ) : null}
                        {kegiatan?.sub_bidang ? <span className='plus-chip muted'>{kegiatan.sub_bidang}</span> : null}
                        <span className='plus-chip'>{angka(paket.length)} paket dinaungi</span>
                        {addendums.length > 0 ? (
                            <span className='plus-chip warn'>{angka(addendums.length)}× addendum</span>
                        ) : null}
                        <span className={`plus-chip${k.is_checklist_complete ? ' ok' : ' muted'}`}>
                            Checklist dokumen {k.is_checklist_complete ? 'lengkap' : 'belum lengkap'}
                        </span>
                    </div>
                </div>
                <div className='pd-nilai-blok'>
                    <small>Nilai kontrak{adaPerubahanNilai ? ' berjalan' : ''}</small>
                    <div className='pd-nilai-besar'>{nilaiEfektif !== null ? rupiah(nilaiEfektif) : '—'}</div>
                    <span>
                        {adaPerubahanNilai
                            ? `Nilai awal ${rupiah(nilaiAwal)}`
                            : totalPaguPaket > 0
                                ? `Total pagu paket ${rupiah(totalPaguPaket)}`
                                : 'Nilai sesuai SPK'}
                    </span>
                    {fisikRata !== null ? (
                        <div className='pd-bar'>
                            <small>
                                <span>Rata-rata fisik paket</span>
                                <span>{persen(fisikRata, 1)}</span>
                            </small>
                            <span className='plus-track'>
                                <i style={{ width: `${Math.min(fisikRata, 100)}%` }} />
                            </span>
                        </div>
                    ) : null}
                </div>
            </section>

            {/* ---------- KPI ---------- */}
            <section className='plus-kpi pd-kpi' aria-label='Angka kunci kontrak'>
                <div className='plus-card'>
                    <small>Nilai kontrak</small>
                    <div className='plus-val'>{nilaiEfektif !== null ? rupiah(nilaiEfektif) : '—'}</div>
                    <div className='plus-sub'>
                        {adaPerubahanNilai ? `Awal ${rupiah(nilaiAwal)} · berubah via addendum` : 'Sesuai SPK'}
                    </div>
                </div>
                <div className='plus-card'>
                    <small>Paket dinaungi</small>
                    <div className='plus-val'>{angka(paket.length)} paket</div>
                    <div className='plus-sub'>
                        {totalPaguPaket > 0 ? `Total pagu ${rupiah(totalPaguPaket)}` : 'Pagu paket tidak tercatat'}
                    </div>
                </div>
                <div className='plus-card'>
                    <small>Masa pelaksanaan</small>
                    <div className='plus-val'>
                        {durasiHari !== null && durasiHari >= 0 ? `${angka(durasiHari)} hari` : '—'}
                    </div>
                    <div className='plus-sub'>
                        SPMK {tanggalPanjang(k.tgl_spmk)} · selesai {tanggalPanjang(tglSelesaiEfektif)}
                    </div>
                </div>
                <div className='plus-card'>
                    <small>Waktu pelaksanaan</small>
                    <div className={`plus-val pd-val-${waktu.nada}`}>{waktu.label}</div>
                    <div className='plus-sub'>{waktu.ket}</div>
                </div>
            </section>

            {/* ---------- Paket dalam kontrak ---------- */}
            <section className='plus-card'>
                <h2>Paket dalam kontrak ini</h2>
                <p className='plus-hint'>Klik paket untuk membuka detail pekerjaannya di arumanis+</p>
                {paket.length === 0 ? (
                    <div className='plus-empty'>Belum ada paket yang tertaut ke kontrak ini.</div>
                ) : (
                    <div className='plus-table-wrap'>
                        <table className='plus-table'>
                            <thead>
                                <tr>
                                    <th>Paket</th>
                                    <th>Lokasi</th>
                                    <th className='num'>Pagu</th>
                                    <th className='num'>Fisik</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {paket.map((p) => {
                                    const fisik = p.progress_estimasi_fisik ?? p.progress_total
                                    return (
                                        <tr key={p.id}>
                                            <td>
                                                <Link to='/plus/pekerjaan/$id' params={{ id: String(p.id) }}>
                                                    {p.nama_paket}
                                                </Link>
                                                <span className='pd-sel-kecil'>Paket #{p.id}</span>
                                            </td>
                                            <td>{formatPekerjaanLokasi(p, { kecamatanPrefix: 'Kec. ', empty: '—' })}</td>
                                            <td className='num pd-nowrap'>{rupiah(p.pagu)}</td>
                                            <td className='num'>{typeof fisik === 'number' ? persen(fisik, 1) : '—'}</td>
                                            <td>
                                                <span className={`plus-chip${p.status === 'canceled' ? ' warn' : ' ok'}`}>
                                                    {p.status === 'canceled' ? 'Batal' : 'Aktif'}
                                                </span>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* ---------- Berkas (mirror satu sumber) ---------- */}
            <section className='plus-card'>
                <h2>Berkas</h2>
                <p className='plus-hint'>
                    Berkas tersimpan sekali di kontrak dan tampil juga di semua pekerjaan
                    terkait/konsolidasi
                </p>
                {berkasQuery.isLoading ? (
                    <div className='plus-empty'>Memuat berkas…</div>
                ) : berkasQuery.isError ? (
                    <div className='plus-empty'>
                        Berkas kontrak tidak bisa dimuat.{' '}
                        <button
                            type='button'
                            className='plus-btn'
                            onClick={() => void berkasQuery.refetch()}
                        >
                            Coba lagi
                        </button>
                    </div>
                ) : berkasKontrak.length === 0 ? (
                    <div className='plus-empty'>Belum ada berkas untuk kontrak ini.</div>
                ) : (
                    <div className='plus-table-wrap'>
                        <table className='plus-table'>
                            <thead>
                                <tr>
                                    <th>Jenis dokumen</th>
                                    <th>Asal</th>
                                    <th>Tanggal</th>
                                    <th>Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {berkasKontrak.map((b) => {
                                    const asal = labelAsalBerkas(b)
                                    const url = normalizeStorageUrl(b.berkas_url)
                                    return (
                                        <tr key={b.id}>
                                            <td>
                                                <b>{b.jenis_dokumen}</b>
                                                <span className='pd-sel-kecil pd-mono-wrap'>
                                                    {namaUnduhBerkas(b)}
                                                </span>
                                            </td>
                                            <td>
                                                {asal === LABEL_BERKAS_DARI_KONTRAK ? (
                                                    <span className='plus-chip'>{asal}</span>
                                                ) : (
                                                    asal
                                                )}
                                            </td>
                                            <td className='pd-nowrap'>{tanggalPanjang(b.created_at)}</td>
                                            <td className='pd-nowrap'>
                                                <a
                                                    className='plus-btn'
                                                    href={url}
                                                    target='_blank'
                                                    rel='noreferrer'
                                                >
                                                    Buka
                                                </a>{' '}
                                                <a
                                                    className='plus-btn'
                                                    href={url}
                                                    download={safeDownloadFilename(
                                                        namaUnduhBerkas(b),
                                                        `berkas_${b.id}`,
                                                    )}
                                                >
                                                    Unduh
                                                </a>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* ---------- Dokumen kontrak & penyedia ---------- */}
            <section className='plus-grid'>
                <div className='plus-card'>
                    <h2>Dokumen & tanggal kontrak</h2>
                    <dl className='pd-info'>
                        <div><dt>Nomor SPK</dt><dd className='pd-mono-wrap'>{k.spk || '—'}</dd></div>
                        <div><dt>Tanggal SPK</dt><dd>{tanggalPanjang(k.tgl_spk)}</dd></div>
                        <div><dt>Nomor SPPBJ</dt><dd className='pd-mono-wrap'>{k.sppbj || '—'}</dd></div>
                        <div><dt>Tanggal SPPBJ</dt><dd>{tanggalPanjang(k.tgl_sppbj)}</dd></div>
                        <div><dt>Nomor SPMK</dt><dd className='pd-mono-wrap'>{k.spmk || '—'}</dd></div>
                        <div><dt>Tanggal SPMK</dt><dd>{tanggalPanjang(k.tgl_spmk)}</dd></div>
                        <div>
                            <dt>Target selesai</dt>
                            <dd>
                                {tanggalPanjang(tglSelesaiEfektif)}
                                {adaPerubahanWaktu ? ` (awal ${tanggalPanjang(k.tgl_selesai)})` : ''}
                            </dd>
                        </div>
                        {k.kode_paket ? (
                            <div><dt>Kode paket LPSE</dt><dd className='pd-mono-wrap'>{k.kode_paket}</dd></div>
                        ) : null}
                        {k.kode_rup ? (
                            <div><dt>Kode RUP</dt><dd className='pd-mono-wrap'>{k.kode_rup}</dd></div>
                        ) : null}
                    </dl>
                </div>
                <div className='plus-card'>
                    <h2>Penyedia</h2>
                    {k.penyedia ? (
                        <dl className='pd-info'>
                            <div><dt>Nama</dt><dd>{k.penyedia.nama}</dd></div>
                            {k.penyedia.direktur ? (
                                <div><dt>Direktur</dt><dd>{k.penyedia.direktur}</dd></div>
                            ) : null}
                            {k.penyedia.alamat ? (
                                <div><dt>Alamat</dt><dd>{k.penyedia.alamat}</dd></div>
                            ) : null}
                            {k.penyedia.bank ? (
                                <div><dt>Bank</dt><dd>{k.penyedia.bank}</dd></div>
                            ) : null}
                        </dl>
                    ) : (
                        <div className='plus-empty'>Data penyedia tidak tersedia.</div>
                    )}
                    <p className='plus-footnote'>
                        Pengelolaan kontrak (edit, cetak SPK, addendum baru) tetap di arumanis klasik;
                        halaman ini untuk membaca dan memantau.
                    </p>
                </div>
            </section>

            {/* ---------- Addendum ---------- */}
            <section className='plus-card'>
                <h2>Addendum</h2>
                <p className='plus-hint'>Perubahan nilai/waktu/teknis selama kontrak berjalan</p>
                {addendums.length === 0 ? (
                    <div className='plus-empty'>Belum ada addendum untuk kontrak ini.</div>
                ) : (
                    <div className='plus-table-wrap'>
                        <table className='plus-table'>
                            <thead>
                                <tr>
                                    <th>Addendum</th>
                                    <th>Jenis</th>
                                    <th>Nilai kontrak</th>
                                    <th>Target selesai</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {addendums.map((a) => (
                                    <tr key={a.id}>
                                        <td>
                                            <b>Ke-{a.addendum_ke}</b>
                                            <span className='pd-sel-kecil pd-mono-wrap'>{a.nomor_addendum || '—'}</span>
                                            <span className='pd-sel-kecil'>{tanggalPanjang(a.tanggal_addendum)}</span>
                                        </td>
                                        <td>{LABEL_JENIS_ADDENDUM[a.jenis_addendum] ?? a.jenis_addendum}</td>
                                        <td className='pd-nowrap'>
                                            {a.nilai_kontrak_sebelum !== null || a.nilai_kontrak_sesudah !== null
                                                ? `${a.nilai_kontrak_sebelum !== null ? rupiah(a.nilai_kontrak_sebelum) : '—'} → ${a.nilai_kontrak_sesudah !== null ? rupiah(a.nilai_kontrak_sesudah) : '—'}`
                                                : '—'}
                                            <span className='pd-sel-kecil'>
                                                {formatDeltaNilai(deltaNilaiAddendum(a.nilai_kontrak_sebelum, a.nilai_kontrak_sesudah))}
                                            </span>
                                        </td>
                                        <td className='pd-nowrap'>
                                            {a.tgl_selesai_sebelum || a.tgl_selesai_sesudah
                                                ? `${tanggalPanjang(a.tgl_selesai_sebelum)} → ${tanggalPanjang(a.tgl_selesai_sesudah)}`
                                                : 'Tidak berubah'}
                                        </td>
                                        <td>
                                            <span className={`plus-chip${a.status === 'disetujui' ? ' ok' : a.status === 'ditolak' ? ' warn' : ' muted'}`}>
                                                {LABEL_STATUS_ADDENDUM[a.status] ?? a.status}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* ---------- Register dokumen & pembayaran ---------- */}
            {registers.length > 0 ? (
                <section className='plus-card'>
                    <h2>Register dokumen & pembayaran</h2>
                    <p className='plus-hint'>Dokumen tercatat untuk kontrak ini, termasuk pembayaran bila ada</p>
                    <div className='plus-table-wrap'>
                        <table className='plus-table'>
                            <thead>
                                <tr>
                                    <th>Jenis</th>
                                    <th>Nomor</th>
                                    <th>Tanggal</th>
                                    <th className='num'>Nilai</th>
                                </tr>
                            </thead>
                            <tbody>
                                {registers.map((r) => (
                                    <tr key={r.id}>
                                        <td>{r.type?.name ?? r.type?.code ?? 'Dokumen'}</td>
                                        <td className='pd-mono-wrap'>{r.nomor || '—'}</td>
                                        <td className='pd-nowrap'>{tanggalPanjang(r.tanggal)}</td>
                                        <td className='num pd-nowrap'>
                                            {r.nilai !== null && r.nilai !== undefined ? rupiah(r.nilai) : '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>
            ) : null}

            <footer className='plus-foot'>
                <button type='button' className='pd-back' onClick={keDaftar}>
                    <ArrowLeft size={14} aria-hidden='true' /> Kembali ke daftar kontrak
                </button>
            </footer>
        </>,
    )
}
