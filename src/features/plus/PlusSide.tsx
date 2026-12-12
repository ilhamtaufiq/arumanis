import type { ReactNode } from 'react'
import { ArrowLeft, ClipboardList, FileSignature, LayoutGrid, Layers, RefreshCw } from 'lucide-react'

import { useAuthStore } from '@/stores/auth-stores'
import { saringBidangDiizinkan } from '@/lib/user-bidang'
import { angka, kodeBidangTampil, namaBidangTampil } from '@/features/plus/format'
import { labelKodeBidangUser, useAksesBidang } from '@/features/plus/use-akses-bidang'

export type SideBidang = { kode: string; nama: string; warna: string; paket: number }

const NAV = [
    { key: 'ringkasan', href: '/plus', label: 'Ringkasan', icon: LayoutGrid },
    { key: 'pekerjaan', href: '/plus/pekerjaan', label: 'Daftar Pekerjaan', icon: ClipboardList },
    { key: 'kontrak', href: '/plus/kontrak', label: 'Daftar Kontrak', icon: FileSignature },
    { key: 'sipd', href: '/plus/sipd', label: 'Sync SIPD', icon: RefreshCw },
] as const

export type SideNav = (typeof NAV)[number]['key']

/**
 * Chip pengguna yang sedang masuk (nama + role + bidang dari sesi).
 * Admin: "Semua bidang"; user terbatas: kode bidangnya; belum ditugaskan
 * dinyatakan apa adanya. Pada API lama (`bidangs` absen, bukan admin)
 * bidang tidak diklaim — hanya role yang ditampilkan.
 */
function ChipPengguna() {
    const user = useAuthStore((s) => s.auth.user)
    const akses = useAksesBidang()
    if (!user) return null
    const role = user.roles?.length ? user.roles.join(', ') : 'pengguna'
    const bidangLabel = akses.isAdmin
        ? 'Semua bidang'
        : akses.mode === 'belum-ditugaskan'
          ? 'Belum ditugaskan ke bidang'
          : akses.mode === 'terbatas'
            ? labelKodeBidangUser(akses)
            : null
    return (
        <div
            className='plus-user-chip'
            title={`${user.name} · ${role}${bidangLabel ? ` · ${bidangLabel}` : ''}`}
        >
            <span className='plus-user-avatar' aria-hidden='true'>
                {user.name?.trim().charAt(0).toUpperCase() || '?'}
            </span>
            <span className='plus-user-meta'>
                <b>{user.name}</b>
                <small>{role}</small>
                {bidangLabel ? <small className='plus-user-bidang'>{bidangLabel}</small> : null}
            </span>
        </div>
    )
}

/**
 * Sidebar bersama seluruh halaman arumanis+.
 * Filter bidang adalah struktur utama halaman: pilihan "Semua bidang" selalu
 * eksplisit, dan bidang terpilih terbawa ke halaman lain lewat `?bidang=`.
 *
 * User per bidang: daftar bidang disaring ke milik user di sini (satu tempat
 * untuk semua halaman plus, termasuk detail). User satu bidang tidak diberi
 * pemilih — bidangnya ditampilkan terkunci aktif agar konteksnya tetap jelas.
 * User belum ditugaskan tidak melihat pemilih sama sekali.
 */
export function PlusSide({
    bidang,
    aktif,
    onToggle,
    nav,
    footer,
    memuatBidang = false,
}: {
    bidang: SideBidang[]
    aktif: string | null
    /** Dipanggil dengan kode bidang, atau kode aktif yang sama untuk melepas filter. */
    onToggle: (kode: string) => void
    nav: SideNav
    footer?: ReactNode
    /** Data bidang belum tiba: tampilkan placeholder, bukan angka 0 palsu. */
    memuatBidang?: boolean
}) {
    const akses = useAksesBidang()
    const bidangTampil = saringBidangDiizinkan(bidang, akses)
    const hrefNav = (href: string) => (aktif ? `${href}?bidang=${encodeURIComponent(aktif)}` : href)
    const totalPaket = bidangTampil.reduce((a, b) => a + b.paket, 0)
    const judulBidang =
        akses.mode === 'semua' ? '3 BIDANG PENGAMPU' : akses.satuBidang ? 'BIDANG ANDA' : 'BIDANG PENGAMPU ANDA'
    const labelSemua = akses.mode === 'terbatas' ? 'Semua bidang saya' : 'Semua bidang'
    const jumlahSkeleton = akses.mode === 'terbatas' ? akses.bidangs.length : 3

    return (
        <>
            <aside className='plus-side'>
                <div className='plus-brand'>
                    <div className='plus-brand-logo'>
                        <img src='/arumanis.svg' alt='Logo Arumanis' width={500} height={500} />
                    </div>
                    <div>
                        <b>
                            arumanis<i>+</i>
                        </b>
                        <span>
                            e-Monitoring Pekerjaan Terpadu
                            <br />
                            Disperkim Kab. Cianjur
                        </span>
                    </div>
                </div>

                <ChipPengguna />

                <div className='plus-bidang' role='group' aria-label='Filter bidang pengampu'>
                    <small>{judulBidang}</small>
                    {akses.mode === 'belum-ditugaskan' ? (
                        <p className='plus-bidang-belum'>
                            Akun Anda belum ditugaskan ke bidang mana pun. Hubungi admin untuk meminta
                            penugasan.
                        </p>
                    ) : (
                        <>
                            {!akses.satuBidang ? (
                                <button
                                    type='button'
                                    onClick={() => aktif && onToggle(aktif)}
                                    className={`plus-bidang-item${aktif === null ? ' aktif' : ''}`}
                                    aria-pressed={aktif === null}
                                >
                                    <Layers size={14} aria-hidden='true' />
                                    <span>{labelSemua}</span>
                                    <b>{memuatBidang ? '…' : angka(totalPaket)}</b>
                                </button>
                            ) : null}
                            {memuatBidang && bidangTampil.length === 0
                                ? Array.from({ length: jumlahSkeleton }).map((_, i) => (
                                      <div key={i} className='plus-bidang-item plus-skeleton-row' aria-hidden='true'>
                                          <span className='plus-skeleton plus-skeleton-dot' />
                                          <span className='plus-skeleton plus-skeleton-line' />
                                      </div>
                                  ))
                                : bidangTampil.map((b) =>
                                      akses.satuBidang ? (
                                          <div
                                              key={b.kode}
                                              className='plus-bidang-item aktif plus-bidang-terkunci'
                                              aria-current='true'
                                              title={`Bidang ${namaBidangTampil(b.kode, b.nama)} — satu-satunya bidang Anda`}
                                          >
                                              <i style={{ background: b.warna }} />
                                              <span>
                                                  {kodeBidangTampil(b.kode)}
                                                  <small className='plus-bidang-nama'>
                                                      {namaBidangTampil(b.kode, b.nama)}
                                                  </small>
                                              </span>
                                              <b>{angka(b.paket)}</b>
                                          </div>
                                      ) : (
                                          <button
                                              type='button'
                                              key={b.kode}
                                              onClick={() => onToggle(b.kode)}
                                              className={`plus-bidang-item${aktif === b.kode.toUpperCase() ? ' aktif' : ''}`}
                                              title={`Bidang ${namaBidangTampil(b.kode, b.nama)}`}
                                              aria-pressed={aktif === b.kode.toUpperCase()}
                                          >
                                              <i style={{ background: b.warna }} />
                                              <span>
                                                  {kodeBidangTampil(b.kode)}
                                                  <small className='plus-bidang-nama'>
                                                      {namaBidangTampil(b.kode, b.nama)}
                                                  </small>
                                              </span>
                                              <b>{angka(b.paket)}</b>
                                          </button>
                                      ),
                                  )}
                            {akses.satuBidang && !memuatBidang && bidangTampil.length === 0 ? (
                                <div className='plus-bidang-item aktif plus-bidang-terkunci' aria-current='true'>
                                    <span>
                                        {labelKodeBidangUser(akses)}
                                        <small className='plus-bidang-nama'>
                                            {namaBidangTampil(akses.bidangs[0]?.kode, akses.bidangs[0]?.nama)}
                                        </small>
                                    </span>
                                </div>
                            ) : null}
                        </>
                    )}
                </div>

                <nav className='plus-nav' aria-label='Navigasi arumanis+'>
                    {NAV.map((item) => (
                        <a
                            key={item.key}
                            href={hrefNav(item.href)}
                            className={item.key === nav ? 'plus-active' : undefined}
                            aria-current={item.key === nav ? 'page' : undefined}
                        >
                            <item.icon size={17} />
                            {item.label}
                        </a>
                    ))}
                    <a href='/dashboard'>
                        <ArrowLeft size={17} />
                        Kembali ke Arumanis
                    </a>
                </nav>

                {footer ? <div className='plus-side-card'>{footer}</div> : null}
            </aside>

            {/* Navigasi bawah untuk layar sempit (sidebar menjadi bilah atas). */}
            <nav className='plus-bottom-nav' aria-label='Navigasi arumanis+ (seluler)'>
                {NAV.map((item) => (
                    <a
                        key={item.key}
                        href={hrefNav(item.href)}
                        className={item.key === nav ? 'plus-active' : undefined}
                        aria-current={item.key === nav ? 'page' : undefined}
                    >
                        <item.icon size={19} />
                        <span>{item.key === 'ringkasan' ? 'Ringkasan' : item.key === 'pekerjaan' ? 'Pekerjaan' : item.key === 'kontrak' ? 'Kontrak' : 'SIPD'}</span>
                    </a>
                ))}
                <a href='/dashboard'>
                    <ArrowLeft size={19} />
                    <span>Arumanis</span>
                </a>
            </nav>
        </>
    )
}

/**
 * Badge jujur untuk widget yang datanya gabungan (bukan bidang terpilih):
 * "Seluruh bidang" untuk admin/API lama, "Semua bidang Anda" untuk user
 * multi-bidang. User satu bidang tidak memerlukannya — gabungannya memang
 * bidangnya sendiri.
 */
export function BadgeSeluruhBidang({
    tampil,
    label = 'Seluruh bidang',
}: {
    tampil: boolean
    label?: string
}) {
    if (!tampil) return null
    return (
        <span className='plus-badge-global' title='Endpoint ringkasan belum mendukung filter bidang untuk bagian ini'>
            {label}
        </span>
    )
}
