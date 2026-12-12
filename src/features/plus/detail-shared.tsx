import { persen } from '@/features/plus/format'
import { BULAN_SINGKAT } from '@/features/plus/detail-helpers'

/** Skeleton halaman detail: struktur mirip isi, bukan nol/kosong palsu. */
export function SkeletonDetail({ label }: { label: string }) {
    return (
        <div aria-label={label} aria-busy='true'>
            <div className='plus-skeleton-blok'>
                <span className='plus-skeleton plus-skeleton-line' style={{ width: '38%' }} />
                <span className='plus-skeleton' style={{ height: 120 }} />
            </div>
            <div className='plus-kpi pd-kpi' style={{ marginTop: 14 }}>
                {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className='plus-card'>
                        <span className='plus-skeleton plus-skeleton-line' style={{ width: '55%' }} />
                        <span className='plus-skeleton plus-skeleton-val' style={{ marginTop: 10 }} />
                    </div>
                ))}
            </div>
            <div className='plus-skeleton-blok' style={{ marginTop: 14 }}>
                <span className='plus-skeleton' style={{ height: 180 }} />
                <span className='plus-skeleton' style={{ height: 140 }} />
            </div>
        </div>
    )
}

export type TitikKurva = { bulan: number; nilai: number }

/**
 * Kurva S satu paket: bulan tanpa data menjadi celah (garis terputus),
 * bukan jatuh ke 0. Titik punya tooltip bawaan (<title>) dan ada tabel
 * data sebagai alternatif teks.
 */
export function KurvaSDetail({
    rencana,
    realisasi,
}: {
    rencana: TitikKurva[]
    realisasi: TitikKurva[]
}) {
    const w = 640
    const h = 220
    const pad = 24
    const left = 38
    if (rencana.length === 0 && realisasi.length === 0) {
        return <div className='plus-empty'>Belum ada riwayat rencana/realisasi bulanan.</div>
    }
    const stepX = (w - pad - left) / 11
    const x = (bulan: number) => left + (bulan - 1) * stepX
    const y = (v: number) => h - pad - (Math.min(Math.max(v, 0), 100) / 100) * (h - pad * 2)

    /** Pecah deret menjadi segmen bulan berurutan; celah bulan = garis putus. */
    const segmen = (titik: TitikKurva[]): TitikKurva[][] => {
        const urut = [...titik].sort((a, b) => a.bulan - b.bulan)
        const hasil: TitikKurva[][] = []
        for (const t of urut) {
            const terakhir = hasil[hasil.length - 1]
            if (terakhir && t.bulan === terakhir[terakhir.length - 1].bulan + 1) terakhir.push(t)
            else hasil.push([t])
        }
        return hasil
    }

    const garis = (titik: TitikKurva[], warna: string, label: string, putus: boolean) => (
        <g key={label}>
            {segmen(titik).map((s, i) =>
                s.length > 1 ? (
                    <polyline
                        key={i}
                        points={s.map((t) => `${x(t.bulan)},${y(t.nilai)}`).join(' ')}
                        fill='none'
                        stroke={warna}
                        strokeWidth={putus ? 2 : 2.5}
                        strokeDasharray={putus ? '5 4' : undefined}
                        strokeLinecap='round'
                        strokeLinejoin='round'
                    />
                ) : null,
            )}
            {titik.map((t) => (
                <circle key={`${label}-${t.bulan}`} cx={x(t.bulan)} cy={y(t.nilai)} r='3.5' fill={warna}>
                    <title>{`${label} ${BULAN_SINGKAT[t.bulan - 1] ?? t.bulan}: ${persen(t.nilai, 1)}`}</title>
                </circle>
            ))}
        </g>
    )

    const perBulan = BULAN_SINGKAT.map((nama, i) => ({
        nama,
        rencana: rencana.find((t) => t.bulan === i + 1)?.nilai,
        realisasi: realisasi.find((t) => t.bulan === i + 1)?.nilai,
    })).filter((b) => b.rencana !== undefined || b.realisasi !== undefined)

    return (
        <>
            <svg
                className='plus-svg pd-kurva'
                viewBox={`0 0 ${w} ${h}`}
                role='img'
                aria-label='Kurva S: rencana vs realisasi fisik bulanan. Bulan tanpa data ditampilkan sebagai celah.'
            >
                {[0, 25, 50, 75, 100].map((g) => (
                    <g key={g}>
                        <line
                            x1={left}
                            x2={w - pad}
                            y1={y(g)}
                            y2={y(g)}
                            style={{ stroke: 'var(--p-line)' }}
                            strokeDasharray={g === 0 ? '0' : '3 4'}
                        />
                        <text x={left - 8} y={y(g) + 3} textAnchor='end' fontSize='9.5' style={{ fill: 'var(--p-muted)' }}>
                            {g}
                        </text>
                    </g>
                ))}
                {BULAN_SINGKAT.map((b, i) => (
                    <text key={b} x={x(i + 1)} y={h - 6} textAnchor='middle' fontSize='9.5' style={{ fill: 'var(--p-muted)' }}>
                        {b}
                    </text>
                ))}
                {garis(rencana, '#d6336c', 'Rencana', true)}
                {garis(realisasi, '#7c4dbd', 'Realisasi', false)}
            </svg>
            <div className='plus-legend'>
                <span><i style={{ background: '#d6336c' }} />Rencana</span>
                <span><i style={{ background: '#7c4dbd' }} />Realisasi</span>
                <span className='pd-legend-catatan'>Bulan tanpa data = celah, bukan 0%</span>
            </div>
            <details className='plus-aturan'>
                <summary>Lihat angka per bulan</summary>
                <div className='plus-table-wrap'>
                    <table className='plus-table'>
                        <thead>
                            <tr><th>Bulan</th><th className='num'>Rencana</th><th className='num'>Realisasi</th></tr>
                        </thead>
                        <tbody>
                            {perBulan.map((b) => (
                                <tr key={b.nama}>
                                    <td>{b.nama}</td>
                                    <td className='num'>{b.rencana !== undefined ? persen(b.rencana, 1) : '—'}</td>
                                    <td className='num'>{b.realisasi !== undefined ? persen(b.realisasi, 1) : '—'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </>
    )
}
