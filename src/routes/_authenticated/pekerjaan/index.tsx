import { createFileRoute, useSearch } from '@tanstack/react-router'
import { lazy } from 'react'
import { RouteSuspense } from '@/components/route-suspense'
import { lazyImport } from '@/lib/utils'
import { ProtectedRoute } from '@/components/ProtectedRoute'

const PekerjaanList = lazy(() =>
    lazyImport(() => import('@/features/pekerjaan/components/PekerjaanList'), 'pekerjaan'),
)

type PekerjaanSearch = { q?: string; kegiatan_id?: number }

export const Route = createFileRoute('/_authenticated/pekerjaan/')({
  validateSearch: (search: Record<string, unknown>): PekerjaanSearch => ({
    q: typeof search.q === 'string' && search.q.trim() !== '' ? search.q : undefined,
    kegiatan_id:
      typeof search.kegiatan_id === 'number' && search.kegiatan_id > 0
        ? search.kegiatan_id
        : typeof search.kegiatan_id === 'string' && /^\d+$/.test(search.kegiatan_id)
          ? Number(search.kegiatan_id)
          : undefined,
  }),
  component: PekerjaanRoute,
})

function PekerjaanRoute() {
  const { q, kegiatan_id } = useSearch({ from: '/_authenticated/pekerjaan/' })
  return (
    <ProtectedRoute requiredPath="/pekerjaan" requiredMethod="GET">
      <RouteSuspense label="Memuat Pekerjaan...">
        <PekerjaanList initialSearch={q ?? ''} initialKegiatanId={kegiatan_id} />
      </RouteSuspense>
    </ProtectedRoute>
  )
}
