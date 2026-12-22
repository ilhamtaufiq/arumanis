import { Download, ExternalLink, FileText, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useKontrakBerkasList } from '@/features/berkas/hooks/useBerkas';
import {
    labelAsalBerkas,
    LABEL_BERKAS_DARI_KONTRAK,
} from '@/features/berkas/lib/berkas-mirror';
import { namaUnduhBerkas } from '@/features/documents/lib/resolve-berkas-file-name';
import { normalizeStorageUrl } from '@/features/foto/lib/foto-url';
import { safeDownloadFilename } from '@/lib/download-file';

/**
 * Bagian Berkas pada detail kontrak klasik (mirror satu sumber):
 * berkas tersimpan sekali di kontrak dan tampil di halaman kontrak
 * serta semua pekerjaan terkait/konsolidasi. Daftar ini berisi berkas
 * kontrak + berkas pekerjaan anggota tanpa duplikat
 * (GET /berkas?kontrak_id={id}&per_page=100).
 */
export function KontrakBerkasCard({ kontrakId }: { kontrakId: number }) {
    const { data, isLoading, isError, refetch } = useKontrakBerkasList(kontrakId);
    const berkasList = data?.data ?? [];

    return (
        <Card className="border-border/40 shadow-sm overflow-hidden bg-card/50 backdrop-blur-sm">
            <CardHeader className="bg-muted/30 border-b border-border/40 py-4">
                <div className="flex items-center gap-2 text-primary font-semibold">
                    <FileText className="w-5 h-5" />
                    <span>Berkas</span>
                </div>
                <p className="text-sm text-muted-foreground">
                    Berkas tersimpan sekali di kontrak dan tampil juga di semua
                    pekerjaan terkait/konsolidasi.
                </p>
            </CardHeader>
            <CardContent className="p-0">
                {isLoading ? (
                    <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : isError ? (
                    <div className="flex flex-col items-center gap-3 py-8 text-center">
                        <p className="text-sm text-muted-foreground">
                            Berkas kontrak tidak bisa dimuat.
                        </p>
                        <Button variant="outline" size="sm" onClick={() => void refetch()}>
                            Coba lagi
                        </Button>
                    </div>
                ) : berkasList.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                        Belum ada berkas untuk kontrak ini.
                    </p>
                ) : (
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Jenis Dokumen</TableHead>
                                    <TableHead>Asal</TableHead>
                                    <TableHead>Tanggal</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {berkasList.map((berkas) => {
                                    const asal = labelAsalBerkas(berkas);
                                    const url = normalizeStorageUrl(berkas.berkas_url);
                                    return (
                                        <TableRow key={berkas.id}>
                                            <TableCell className="font-medium">
                                                <div className="flex min-w-0 flex-col">
                                                    <span>{berkas.jenis_dokumen}</span>
                                                    <span
                                                        className="max-w-64 truncate text-xs font-normal text-muted-foreground"
                                                        title={namaUnduhBerkas(berkas)}
                                                    >
                                                        {namaUnduhBerkas(berkas)}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {asal === LABEL_BERKAS_DARI_KONTRAK ? (
                                                    <Badge variant="secondary">{asal}</Badge>
                                                ) : (
                                                    <span className="text-sm">{asal}</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="whitespace-nowrap">
                                                {new Date(berkas.created_at).toLocaleDateString('id-ID', {
                                                    year: 'numeric',
                                                    month: 'long',
                                                    day: 'numeric',
                                                })}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <Button asChild variant="ghost" size="sm">
                                                        <a href={url} target="_blank" rel="noreferrer">
                                                            <ExternalLink className="h-4 w-4 mr-1" />
                                                            Buka
                                                        </a>
                                                    </Button>
                                                    <Button asChild variant="ghost" size="icon" title="Unduh berkas">
                                                        <a
                                                            href={url}
                                                            download={safeDownloadFilename(
                                                                namaUnduhBerkas(berkas),
                                                                `berkas_${berkas.id}`,
                                                            )}
                                                        >
                                                            <Download className="h-4 w-4" />
                                                        </a>
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
