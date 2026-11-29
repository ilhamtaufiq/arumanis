import { createFileRoute } from '@tanstack/react-router'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { PenilaianPenyediaPage } from '@/features/penilaian-penyedia/components/PenilaianPenyediaPage'

export const Route = createFileRoute('/_authenticated/penilaian-penyedia/')({
    component: () => (
        <ProtectedRoute requiredPath="/pekerjaan" requiredMethod="GET">
            <Header fixed />
            <Main className="flex flex-col gap-4">
                <PenilaianPenyediaPage />
            </Main>
        </ProtectedRoute>
    ),
})
