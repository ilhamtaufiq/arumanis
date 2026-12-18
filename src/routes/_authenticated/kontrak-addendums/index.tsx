import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import KontrakAddendumList, { type AddendumListSearch } from '@/features/kontrak/components/KontrakAddendumList'

const addendumListSearchSchema = z.object({
  q: z.string().optional().catch(undefined),
  status: z.enum(['all', 'perlu_dilengkapi', 'draft', 'diajukan', 'diproses', 'disetujui', 'ditolak']).optional().catch(undefined),
  page: z.coerce.number().int().positive().optional().catch(undefined),
  sort: z.enum(['tanggal_addendum', 'nilai_kontrak_sesudah']).optional().catch(undefined),
  direction: z.enum(['asc', 'desc']).optional().catch(undefined),
  tahun: z.string().regex(/^\d{4}$/).optional().catch(undefined),
})

export const Route = createFileRoute('/_authenticated/kontrak-addendums/')({
  validateSearch: addendumListSearchSchema,
  component: KontrakAddendumListRoute,
})

function KontrakAddendumListRoute() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/kontrak-addendums/' })

  // State pencarian/filter/halaman/sortir tinggal di URL agar kembali dari
  // detail tidak kehilangan posisi daftar.
  const onSearchChange = (patch: Partial<AddendumListSearch>) => {
    void navigate({
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
    })
  }

  return (
    <ProtectedRoute requiredPath="/kontrak" requiredMethod="GET">
      <KontrakAddendumList search={search} onSearchChange={onSearchChange} />
    </ProtectedRoute>
  )
}
