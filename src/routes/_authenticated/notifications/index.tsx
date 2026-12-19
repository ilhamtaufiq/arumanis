import { createFileRoute } from '@tanstack/react-router'
import NotificationCenterPage from '@/features/notifications/components/NotificationCenterPage'
import PageContainer from '@/components/layout/page-container'

export const Route = createFileRoute('/_authenticated/notifications/')({
    component: NotificationsPage,
})

function NotificationsPage() {
    return (
        <PageContainer scrollable>
            <div className="min-w-0 flex-1 space-y-4">
                <NotificationCenterPage />
            </div>
        </PageContainer>
    )
}
