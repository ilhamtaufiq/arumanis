import { PageShell } from '@/components/shared/PageShell'
import { FileSpreadsheet } from 'lucide-react';
import KontrakTemplateSettings from './KontrakTemplateSettings';
import KontrakPejabatSettings from './KontrakPejabatSettings';
import { KontrakPlaceholderReference } from './KontrakPlaceholderReference';

export default function KontrakTemplatesPage() {
    return (
        <PageShell variant="list">
        <div className="space-y-6">
            <div className="flex items-start gap-3 sm:items-center">
                <FileSpreadsheet className="h-8 w-8 text-primary" />
                <div>
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Template Dokumen Kontrak</h1>
                    <p className="text-muted-foreground">
                        Kelola template SPK, ringkasan, cover, dan BAP. Lihat daftar placeholder yang bisa dipakai di
                        dokumen.
                    </p>
                </div>
            </div>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
                <div className="space-y-6">
                    <KontrakPejabatSettings />
                    <KontrakTemplateSettings />
                </div>
                <KontrakPlaceholderReference />
            </div>
        </div>
        </PageShell>
    );
}