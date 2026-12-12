import { Lock } from 'lucide-react'

/** Penolakan jelas halaman/bagian khusus admin di arumanis+. */
export function PenolakanAdminPlus({
    judul,
    alasan,
}: {
    judul: string
    alasan: string
}) {
    return (
        <section className='plus-card plus-gerbang' aria-label={judul}>
            <span className='plus-gerbang-ikon' aria-hidden='true'>
                <Lock size={22} />
            </span>
            <h1>{judul}</h1>
            <p>{alasan}</p>
            <div className='plus-gerbang-aksi'>
                <a className='plus-btn plus-btn-primary' href='/plus'>
                    Ke ringkasan arumanis+
                </a>
                <a className='plus-btn' href='/dashboard'>
                    Kembali ke Arumanis
                </a>
            </div>
        </section>
    )
}
