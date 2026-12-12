import type { ReactNode } from 'react'
import { ArrowLeft, ClipboardList, FileSignature, LayoutGrid } from 'lucide-react'

export type SideBidang = { kode: string; nama: string; warna: string; paket: number }

const NAV = [
    { key: 'ringkasan', href: '/plus', label: 'Ringkasan', icon: LayoutGrid },
    { key: 'pekerjaan', href: '/plus/pekerjaan', label: 'Daftar Pekerjaan', icon: ClipboardList },
    { key: 'kontrak', href: '/plus/kontrak', label: 'Daftar Kontrak', icon: FileSignature },
] as const

export type SideNav = (typeof NAV)[number]['key']

/** Sidebar bersama seluruh halaman arumanis+. */
export function PlusSide({
    bidang,
    aktif,
    onToggle,
    nav,
    footer,
}: {
    bidang: SideBidang[]
    aktif: string | null
    onToggle: (kode: string) => void
    nav: SideNav
    footer?: ReactNode
}) {
    return (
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

            <div className='plus-bidang'>
                <small>{bidang.length || 3} BIDANG PENGAMPU</small>
                {bidang.map((b) => (
                    <button
                        type='button'
                        key={b.kode}
                        onClick={() => onToggle(b.kode)}
                        className={`plus-bidang-item${aktif === b.kode ? ' aktif' : ''}`}
                        title={b.nama}
                        aria-pressed={aktif === b.kode}
                    >
                        <i style={{ background: b.warna }} />
                        <span>{b.kode}</span>
                        <b>{b.paket}</b>
                    </button>
                ))}
                {aktif ? (
                    <button type='button' className='plus-bidang-reset' onClick={() => onToggle(aktif)}>
                        Tampilkan semua bidang
                    </button>
                ) : null}
            </div>

            <nav className='plus-nav'>
                {NAV.map((item) => (
                    <a key={item.key} href={item.href} className={item.key === nav ? 'plus-active' : undefined}>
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
    )
}
