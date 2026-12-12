import { Lock } from 'lucide-react'

import { ApiError } from '@/lib/api-client'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { kodeBidangTampil, namaBidangTampil } from '@/features/plus/format'
import { labelGabunganBidang, useAksesBidang } from '@/features/plus/use-akses-bidang'

/**
 * Gerbang user yang belum ditugaskan ke bidang mana pun (`bidangs: []`
 * eksplisit, bukan admin). Ditampilkan di dalam shell arumanis+ menggantikan
 * dashboard — bukan angka nol yang membingungkan.
 */
export function GerbangBelumDitugaskan() {
    return (
        <section className='plus-card plus-gerbang' aria-label='Belum ditugaskan ke bidang'>
            <span className='plus-gerbang-ikon' aria-hidden='true'>
                <Lock size={22} />
            </span>
            <h1>Akun Anda belum ditugaskan ke bidang</h1>
            <p>
                arumanis+ menampilkan data per bidang pengampu (AMS, PKP, dan Bangtah), dan akun Anda
                belum terdaftar di bidang mana pun, jadi belum ada data yang bisa ditampilkan untuk Anda.
            </p>
            <p>
                Silakan hubungi admin untuk meminta penugasan bidang. Setelah ditugaskan, muat ulang
                halaman ini atau masuk kembali agar akses bidang Anda terbaca.
            </p>
            <div className='plus-gerbang-aksi'>
                <a className='plus-btn plus-btn-primary' href='/dashboard'>
                    Kembali ke Arumanis
                </a>
            </div>
        </section>
    )
}

/** Penolakan jelas untuk detail paket/kontrak di luar bidang user. */
export function PenolakanBidang({ kode, jenis }: { kode?: string | null; jenis: 'paket' | 'kontrak' }) {
    const akses = useAksesBidang()
    return (
        <section className='plus-card plus-gerbang' aria-label='Di luar bidang Anda'>
            <span className='plus-gerbang-ikon' aria-hidden='true'>
                <Lock size={22} />
            </span>
            <h1>{jenis === 'paket' ? 'Paket' : 'Kontrak'} ini di luar bidang Anda</h1>
            <p>
                {kode
                    ? `${jenis === 'paket' ? 'Paket' : 'Kontrak'} ini milik Bidang ${namaBidangTampil(kode)} (${kodeBidangTampil(kode)}), sedangkan akses arumanis+ Anda hanya untuk ${labelGabunganBidang(akses)}.`
                    : `Akses arumanis+ Anda hanya untuk ${labelGabunganBidang(akses)}.`}{' '}
                Detailnya tidak ditampilkan.
            </p>
            <p>Jika Anda merasa seharusnya punya akses, hubungi admin untuk memeriksa penugasan bidang Anda.</p>
            <div className='plus-gerbang-aksi'>
                <a className='plus-btn plus-btn-primary' href={jenis === 'paket' ? '/plus/pekerjaan' : '/plus/kontrak'}>
                    {jenis === 'paket' ? 'Ke daftar pekerjaan bidang Anda' : 'Ke daftar kontrak bidang Anda'}
                </a>
                <a className='plus-btn' href='/plus'>
                    Ke ringkasan
                </a>
            </div>
        </section>
    )
}

/**
 * Pesan error API yang jelas di halaman plus: pesan server (termasuk 403
 * penolakan bidang berbahasa Indonesia dari apiamis) ditampilkan apa adanya,
 * bukan error mentah atau layar kosong.
 */
export function PesanErrorPlus({
    error,
    fallback,
    onRetry,
}: {
    error: unknown
    fallback: string
    onRetry?: () => void
}) {
    const status = error instanceof ApiError ? error.status : null
    const pesan = getApiErrorMessage(error, fallback)
    return (
        <div className='plus-empty plus-error' role='alert'>
            <p>{pesan}</p>
            {status === 403 ? (
                <p>
                    Akses ditolak server. Jika Anda merasa seharusnya punya akses ke bidang ini, hubungi
                    admin untuk memeriksa penugasan bidang Anda.
                </p>
            ) : null}
            {onRetry && status !== 403 ? (
                <button type='button' className='plus-btn' onClick={onRetry}>
                    Coba lagi
                </button>
            ) : null}
        </div>
    )
}
