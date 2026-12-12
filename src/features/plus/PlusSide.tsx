import type { ReactNode } from 'react'
import { ArrowLeft, ClipboardList, FileSignature, LayoutGrid, Layers } from 'lucide-react'

import { useAuthStore } from '@/stores/auth-stores'
import { angka, kodeBidangTampil, namaBidangTampil } from '@/features/plus/format'

export type SideBidang = { kode: string; nama: string; warna: string; paket: number }

const NAV = [
    { key: 'ringkasan', href: '/plus', label: 'Ringkasan', icon: LayoutGrid },
    { key: 'pekerjaan', href: '/plus/pekerjaan', label: 'Daftar Pekerjaan', icon: ClipboardList },
    { key: 'kontrak', href: '/plus/kontrak', label: 'Daftar Kontrak', icon: FileSignature },
] as const

export type SideNav = (typeof NAV)[number]['key']

/** Chip pengguna yang sedang masuk (nama + role dari sesi yang sudah ada). */
function ChipPengguna() {
    const user = useAuthStore((s) => s.auth.user)
    if (!user) return null
    const role = user.roles?.length ? user.roles.join(', ') : 'pengguna'
    return (
        <div className='plus-user-chip' title={`${user.name} · ${role}`}>
            <span className='plus-user-avatar' aria-hidden='true'>
                {user.name?.trim().charAt(0).toUpperCase() || '?'}
            </span>
            <span className='plus-user-meta'>
                <b>{user.name}</b>
                <small>{role}</small>
            </span>
        </div>
    )
}

/**
 * Sidebar bersama seluruh halaman arumanis+.
 * Filter bidang adalah struktur utama halaman: pilihan "Semua bidang" selalu
 * eksplisit, dan bidang terpilih terbawa ke halaman lain lewat `?bidang=`.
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
    const hrefNav = (href: string) => (aktif ? `${href}?bidang=${encodeURIComponent(aktif)}` : href)
    const totalPaket = bidang.reduce((a, b) => a + b.paket, 0)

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
                    <small>3 BIDANG PENGAMPU</small>
                    <button
                        type='button'
                        onClick={() => aktif && onToggle(aktif)}
                        className={`plus-bidang-item${aktif === null ? ' aktif' : ''}`}
                        aria-pressed={aktif === null}
                    >
                        <Layers size={14} aria-hidden='true' />
                        <span>Semua bidang</span>
                        <b>{memuatBidang ? '…' : angka(totalPaket)}</b>
                    </button>
                    {memuatBidang && bidang.length === 0
                        ? [0, 1, 2].map((i) => (
                              <div key={i} className='plus-bidang-item plus-skeleton-row' aria-hidden='true'>
                                  <span className='plus-skeleton plus-skeleton-dot' />
                                  <span className='plus-skeleton plus-skeleton-line' />
                              </div>
                          ))
                        : bidang.map((b) => (
                              <button
                                  type='button'
                                  key={b.kode}
                                  onClick={() => onToggle(b.kode)}
                                  className={`plus-bidang-item${aktif === b.kode ? ' aktif' : ''}`}
                                  title={`Bidang ${namaBidangTampil(b.kode, b.nama)}`}
                                  aria-pressed={aktif === b.kode}
                              >
                                  <i style={{ background: b.warna }} />
                                  <span>
                                      {kodeBidangTampil(b.kode)}
                                      <small className='plus-bidang-nama'>{namaBidangTampil(b.kode, b.nama)}</small>
                                  </span>
                                  <b>{angka(b.paket)}</b>
                              </button>
                          ))}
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
                        <span>{item.key === 'ringkasan' ? 'Ringkasan' : item.key === 'pekerjaan' ? 'Pekerjaan' : 'Kontrak'}</span>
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

/** Badge jujur untuk widget yang datanya memang seluruh bidang. */
export function BadgeSeluruhBidang({ tampil }: { tampil: boolean }) {
    if (!tampil) return null
    return (
        <span className='plus-badge-global' title='Endpoint ringkasan belum mendukung filter bidang untuk bagian ini'>
            Seluruh bidang
        </span>
    )
}
