import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import api from '@/lib/api-client'
import EmbeddedFotoForm from '@/features/pekerjaan/components/EmbeddedFotoForm'
import { MOBILE_CONTAINER_CLASS, MobileContainer } from '../components/MobileShell'

type DetailRingkas = { id: number; nama_paket: string }

/**
 * Input progres & foto pekerjaan dari dalam /m, memakai form, API, dan
 * validasi yang sama dengan tab Foto di desktop (EmbeddedFotoForm),
 * ditambah kompres foto sebelum upload dan kamera belakang langsung.
 */
export function ProgresFotoScreen({ id }: { id: number }) {
    const navigate = useNavigate()
    const qc = useQueryClient()

    // Cache yang sama dengan layar detail, jadi nama paket biasanya
    // sudah tersedia tanpa permintaan baru.
    const detail = useQuery({
        queryKey: ['mobile-proyek-detail', id],
        queryFn: async () => (await api.get<{ data: DetailRingkas } | DetailRingkas>(`/pekerjaan/${id}`)) as unknown,
        staleTime: 30_000,
    })
    const raw = detail.data as { data?: DetailRingkas } | DetailRingkas | undefined
    const namaPaket = raw ? ('data' in raw && raw.data ? raw.data.nama_paket : (raw as DetailRingkas).nama_paket) : undefined

    const selesai = () => {
        void qc.invalidateQueries({ queryKey: ['mobile-proyek-detail', id] })
        void navigate({ to: '/m/proyek/$id' as never, params: { id: String(id) } as never })
    }

    return (
        <>
            <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-xl" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
                <div className={`${MOBILE_CONTAINER_CLASS} flex h-16 items-center gap-1 px-3`}>
                    <Link
                        to={'/m/proyek/$id' as never}
                        params={{ id: String(id) } as never}
                        aria-label="Kembali ke detail pekerjaan"
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card shadow-[0_3px_12px_rgba(20,20,20,0.08)] active:bg-muted"
                    >
                        <ArrowLeft className="h-5 w-5" aria-hidden />
                    </Link>
                    <span className="m-display truncate text-lg font-extrabold tracking-tight">Input progres & foto</span>
                </div>
            </header>
            <MobileContainer as='main' className='flex flex-col gap-4 px-4 pb-8 pt-4'>
                {namaPaket ? <h1 className="m-display text-2xl font-extrabold leading-tight tracking-tight">{namaPaket}</h1> : null}
                <EmbeddedFotoForm
                    pekerjaanId={id}
                    kompresFoto
                    captureKamera
                    antreanOffline
                    labelAntrean={namaPaket ? `Foto pekerjaan — ${namaPaket}` : `Foto pekerjaan #${id}`}
                    onSuccess={selesai}
                />
            </MobileContainer>
        </>
    )
}
