import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, CalendarRange, Layers, Menu, Palette, X } from 'lucide-react'

import { useAuthStore } from '@/stores/auth-stores'
import { useAppSettingsStore } from '@/stores/app-settings-store'
import { useAppSettingsValues } from '@/hooks/use-app-settings'
import { getDashboardStats } from '@/features/dashboard/api/dashboard'
import { daftarTahunAnggaran } from '@/features/plus/tahun-anggaran'
import {
    bacaTemaPlus,
    modeEfektif,
    MODE_TEMA_PLUS,
    PRESET_TEMA_PLUS,
    simpanTemaPlus,
} from '@/features/plus/plus-tema'
import type { ModeTemaPlus, PresetTemaPlus, TemaPlus } from '@/features/plus/plus-tema'
import { saringBidangDiizinkan } from '@/lib/user-bidang'
import { angka, kodeBidangTampil, namaBidangTampil } from '@/features/plus/format'
import { labelKodeBidangUser, useAksesBidang } from '@/features/plus/use-akses-bidang'
import { navBawahTerlihat, seksiNavTerlihat } from '@/features/plus/plus-nav'
import type { SideNav } from '@/features/plus/plus-nav'

export type SideBidang = { kode: string; nama: string; warna: string; paket: number }

export type { SideNav }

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
 * Dropdown Tahun Anggaran bersama seluruh halaman arumanis+.
 * Mengubah store global yang sama dengan yang dibaca semua halaman plus
 * (persist di localStorage), jadi ganti tahun sekali memuat ulang semuanya.
 * Untuk semua role yang bisa masuk plus; tanpa opsi "Semua Tahun" karena
 * endpoint plus menyaring per tahun spesifik. Daftar tahun menggabungkan
 * `availableYears` statistik dashboard (bila bisa diakses akun ini) dengan
 * tahun terpilih/pengaturan/berjalan dan rentang ±5 tahun — lihat
 * tahun-anggaran.ts. User belum ditugaskan tidak melihatnya: gerbang bidang
 * tetap gerbang, tidak ada data yang bisa ia lihat di tahun mana pun.
 */
function DropdownTahunAnggaran() {
    const akses = useAksesBidang()
    const { tahunAnggaran } = useAppSettingsValues()
    const setTahunAnggaran = useAppSettingsStore((s) => s.setTahunAnggaran)
    const tersediaQuery = useQuery({
        queryKey: ['plus-tahun-tersedia'],
        queryFn: () => getDashboardStats(),
        retry: false,
        staleTime: 60 * 60 * 1000,
        enabled: akses.mode !== 'belum-ditugaskan',
    })
    const daftar = useMemo(
        () =>
            daftarTahunAnggaran({
                terpilih: tahunAnggaran,
                tersedia: tersediaQuery.data?.availableYears ?? [],
            }),
        [tahunAnggaran, tersediaQuery.data?.availableYears],
    )
    if (akses.mode === 'belum-ditugaskan') return null
    return (
        <div className='plus-tahun'>
            <label htmlFor='plus-tahun-anggaran'>
                <CalendarRange size={14} aria-hidden='true' />
                Tahun Anggaran
            </label>
            <select
                id='plus-tahun-anggaran'
                value={tahunAnggaran}
                onChange={(e) => setTahunAnggaran(e.target.value)}
            >
                {daftar.map((tahun) => (
                    <option key={tahun} value={tahun}>
                        TA {tahun}
                    </option>
                ))}
            </select>
        </div>
    )
}

/**
 * Pemilih tema arumanis+ (mode Terang/Gelap/Sistem + preset). Khusus plus
 * dan opsional: bawaan tetap pink-ungu terang, tidak mengubah tema aplikasi
 * klasik. Pilihan tersimpan di localStorage dan diterapkan sebagai atribut
 * data pada <html> yang dibaca plus.css.
 */
function PemilihTemaPlus() {
    const [tema, setTema] = useState<TemaPlus>(() =>
        bacaTemaPlus(typeof window === 'undefined' ? null : window.localStorage),
    )
    useEffect(() => {
        const media = window.matchMedia('(prefers-color-scheme: dark)')
        const terapkan = () => {
            const akar = document.documentElement
            akar.dataset.plusMode = modeEfektif(tema.mode, media.matches)
            akar.dataset.plusPreset = tema.preset
        }
        terapkan()
        media.addEventListener('change', terapkan)
        return () => media.removeEventListener('change', terapkan)
    }, [tema])
    const ubah = (baru: TemaPlus) => {
        setTema(baru)
        simpanTemaPlus(window.localStorage, baru)
    }
    return (
        <div className='plus-tahun plus-tema'>
            <label htmlFor='plus-tema-preset'>
                <Palette size={14} aria-hidden='true' />
                Tema
            </label>
            <div className='plus-tema-mode' role='group' aria-label='Mode tema arumanis+'>
                {MODE_TEMA_PLUS.map((m) => (
                    <button
                        key={m.nilai}
                        type='button'
                        className={tema.mode === m.nilai ? 'aktif' : undefined}
                        aria-pressed={tema.mode === m.nilai}
                        onClick={() => ubah({ ...tema, mode: m.nilai as ModeTemaPlus })}
                    >
                        {m.label}
                    </button>
                ))}
            </div>
            <select
                id='plus-tema-preset'
                value={tema.preset}
                onChange={(e) => ubah({ ...tema, preset: e.target.value as PresetTemaPlus })}
                aria-label='Preset tema arumanis+'
            >
                {PRESET_TEMA_PLUS.map((p) => (
                    <option key={p.nilai} value={p.nilai}>
                        {p.label}
                    </option>
                ))}
            </select>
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
    const [lainnyaTerbuka, setLainnyaTerbuka] = useState(false)
    const navBawah = navBawahTerlihat(akses.isAdmin)
    const aktifDiLainnya = !navBawah.some((item) => item.key === nav)
    useEffect(() => {
        if (!lainnyaTerbuka) return
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setLainnyaTerbuka(false) }
        document.addEventListener('keydown', onKey)
        document.body.style.overflow = 'hidden'
        return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
    }, [lainnyaTerbuka])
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
                        <img src='/arumanis.svg' alt='Logo arumanis' width={500} height={500} />
                    </div>
                    <div>
                        <b>
                            arumanis<i>+</i>
                        </b>
                        <span>
                            e-Monitoring Pekerjaan Terpadu{' '}
                            <br />
                            Disperkim Kab. Cianjur
                        </span>
                    </div>
                </div>

                <ChipPengguna />

                <DropdownTahunAnggaran />

                <PemilihTemaPlus />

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
                    {seksiNavTerlihat(akses.isAdmin).map((seksi) => (
                        <div key={seksi.key} className='plus-nav-seksi'>
                            <small className='plus-nav-seksi-label'>{seksi.label}</small>
                            {seksi.items.map((item) => (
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
                        </div>
                    ))}
                    <a href='/dashboard'>
                        <ArrowLeft size={17} />
                        Kembali ke arumanis
                    </a>
                </nav>

                {footer ? <div className='plus-side-card'>{footer}</div> : null}
            </aside>

            {/* Navigasi bawah untuk layar sempit (sidebar menjadi bilah atas). */}
            <nav className='plus-bottom-nav' aria-label='Navigasi arumanis+ (seluler)'>
                {navBawah.map((item) => (
                    <a
                        key={item.key}
                        href={hrefNav(item.href)}
                        className={item.key === nav ? 'plus-active' : undefined}
                        aria-current={item.key === nav ? 'page' : undefined}
                    >
                        <item.icon size={19} />
                        <span>{item.labelPendek ?? item.label}</span>
                    </a>
                ))}
                <button
                    type='button'
                    onClick={() => setLainnyaTerbuka(true)}
                    className={aktifDiLainnya ? 'plus-active' : undefined}
                    aria-haspopup='dialog'
                    aria-expanded={lainnyaTerbuka}
                >
                    <Menu size={19} />
                    <span>Lainnya</span>
                </button>
            </nav>

            {lainnyaTerbuka ? (
                <div className='plus-sheet-latar' onClick={() => setLainnyaTerbuka(false)}>
                    <div
                        className='plus-sheet-menu'
                        role='dialog'
                        aria-modal='true'
                        aria-label='Semua menu arumanis+'
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className='plus-sheet-kepala'>
                            <b>Semua menu</b>
                            <button type='button' onClick={() => setLainnyaTerbuka(false)} aria-label='Tutup menu'>
                                <X size={20} />
                            </button>
                        </div>
                        <div className='plus-sheet-isi'>
                            {seksiNavTerlihat(akses.isAdmin).map((seksi) => (
                                <div key={seksi.key} className='plus-nav-seksi'>
                                    <small className='plus-nav-seksi-label'>{seksi.label}</small>
                                    {seksi.items.map((item) => (
                                        <a
                                            key={item.key}
                                            href={hrefNav(item.href)}
                                            className={item.key === nav ? 'plus-active' : undefined}
                                            aria-current={item.key === nav ? 'page' : undefined}
                                        >
                                            <item.icon size={18} />
                                            {item.label}
                                        </a>
                                    ))}
                                </div>
                            ))}
                            <a href='/dashboard' className='plus-sheet-keluar'>
                                <ArrowLeft size={18} />
                                Kembali ke arumanis
                            </a>
                        </div>
                    </div>
                </div>
            ) : null}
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
