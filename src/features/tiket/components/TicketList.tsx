import { useState, useEffect } from 'react';
import type { Tiket, TiketStatus, TiketKategori, TiketPrioritas } from '../types';
import { useBulkUpdateTiket, useDeleteTiket, useTiketList } from '../hooks/useTiket';
import TicketCommentList from './TicketCommentList';
import TicketCommentForm from './TicketCommentForm';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
    Pencil,
    Trash2,
    Loader2,
    AlertCircle,
    MessageSquare,
    Clock,
    CheckCircle2,
    AlertTriangle,
    ImageIcon,
    Eye,
    EyeOff,
    ChevronDown,
    MapPin,
    FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { orEmpty } from '@/lib/utils';

interface TicketListProps {
    pekerjaanId?: number;
    isAdmin?: boolean;
    onEdit?: (tiket: Tiket) => void;
    refreshTrigger?: number;
    defaultTicketId?: number;
}

export default function TicketList({ pekerjaanId, isAdmin, onEdit, refreshTrigger, defaultTicketId }: TicketListProps) {
    const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [showClosed, setShowClosed] = useState(false);

    const { data: tiketRes, isLoading: loading, isFetching, isError, error, refetch } = useTiketList({
        pekerjaan_id: pekerjaanId,
        per_page: 100,
    });
    const tikets = orEmpty(tiketRes?.data as Tiket[] | undefined);
    const deleteMutation = useDeleteTiket();
    const bulkUpdateMutation = useBulkUpdateTiket();
    const isBulkUpdating = bulkUpdateMutation.isPending;

    const selectedTicket = selectedTicketId ? tikets.find(t => t.id === selectedTicketId) : null;

    const filteredTikets = showClosed ? tikets : tikets.filter(t => t.status !== 'closed');

    const handleSelectAll = (checked: boolean) => {
        if (checked) {
            setSelectedIds(filteredTikets.map(t => t.id));
        } else {
            setSelectedIds([]);
        }
    };

    const handleSelectOne = (id: number, checked: boolean) => {
        if (checked) {
            setSelectedIds(prev => [...prev, id]);
        } else {
            setSelectedIds(prev => prev.filter(i => i !== id));
        }
    };

    const handleBulkStatusUpdate = (status: TiketStatus) => {
        if (selectedIds.length === 0) return;

        bulkUpdateMutation.mutate(
            { ids: selectedIds, status },
            {
                onSuccess: () => {
                    toast.success(`${selectedIds.length} tiket berhasil diubah menjadi ${status}`);
                    setSelectedIds([]);
                },
                onError: (bulkError) => {
                    console.error('Bulk update failed:', bulkError);
                    toast.error('Gagal melakukan update massal');
                },
            },
        );
    };

    useEffect(() => {
        if (!loading && defaultTicketId && tikets.length > 0) {
            setSelectedTicketId(defaultTicketId);
        }
    }, [defaultTicketId, loading, tikets]);

    useEffect(() => {
        if (refreshTrigger) {
            refetch();
        }
    }, [refreshTrigger, refetch]);

    useEffect(() => {
        if (isError) {
            console.error('Failed to fetch tickets:', error);
            toast.error('Gagal memuat data tiket');
        }
    }, [isError, error]);

    const handleDelete = (id: number) => {
        deleteMutation.mutate(id);
    };

    const getStatusBadge = (status: TiketStatus) => {
        switch (status) {
            case 'open':
                return <Badge variant="secondary" className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-blue-200"><Clock className="w-3 h-3 mr-1" /> Open</Badge>;
            case 'pending':
                return <Badge variant="secondary" className="bg-yellow-100 text-yellow-700 hover:bg-yellow-200 border-yellow-200"><Clock className="w-3 h-3 mr-1" /> Pending</Badge>;
            case 'closed':
                return <Badge variant="secondary" className="bg-green-100 text-green-700 hover:bg-green-200 border-green-200"><CheckCircle2 className="w-3 h-3 mr-1" /> Closed</Badge>;
            default:
                return <Badge>{status}</Badge>;
        }
    };

    const getKategoriBadge = (kategori: TiketKategori) => {
        switch (kategori) {
            case 'bug':
                return <Badge variant="destructive" className="bg-red-100 text-red-700 hover:bg-red-200 border-red-200"><AlertCircle className="w-3 h-3 mr-1" /> Bug</Badge>;
            case 'request':
                return <Badge variant="secondary" className="bg-purple-100 text-purple-700 hover:bg-purple-200 border-purple-200"><MessageSquare className="w-3 h-3 mr-1" /> Request</Badge>;
            case 'lapangan':
                return <Badge variant="secondary" className="bg-orange-100 text-orange-700 hover:bg-orange-200 border-orange-200"><MapPin className="w-3 h-3 mr-1" /> Lapangan</Badge>;
            case 'document':
                return <Badge variant="secondary" className="bg-blue-100 text-blue-700 hover:bg-blue-200 border-blue-200"><FileText className="w-3 h-3 mr-1" /> Dokumen</Badge>;
            default:
                return <Badge variant="outline">Other</Badge>;
        }
    };

    const getPrioritasBadge = (prioritas: TiketPrioritas) => {
        switch (prioritas) {
            case 'high':
                return <span className="text-red-600 font-medium flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> High</span>;
            case 'medium':
                return <span className="text-yellow-600 font-medium whitespace-nowrap">Medium</span>;
            case 'low':
                return <span className="text-green-600 font-medium whitespace-nowrap">Low</span>;
            default:
                return <span className="whitespace-nowrap">{prioritas}</span>;
        }
    };

    const renderAksi = (tiket: (typeof filteredTikets)[number]) => (

        <div className="flex items-center justify-end gap-1">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                            title="Diskusi & Detail"
                                            onClick={() => setSelectedTicketId(tiket.id)}
                                        >
                                            <MessageSquare className="h-4 w-4" />
                                        </Button>

                                        {(isAdmin || tiket.status === 'open') && (
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8"
                                                onClick={() => onEdit?.(tiket)}
                                            >
                                                <Pencil className="h-4 w-4" />
                                            </Button>
                                        )}
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                                    disabled={!isAdmin && tiket.status !== 'open'}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>Hapus Tiket</AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        Apakah Anda yakin ingin menghapus tiket ini? Tindakan ini tidak dapat dibatalkan.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>Batal</AlertDialogCancel>
                                                    <AlertDialogAction onClick={() => handleDelete(tiket.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                                        Hapus
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </div>

    );

    return (
        <div className="space-y-4">
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-muted/30 p-3 rounded-lg border border-dashed">
                <div className="flex items-center gap-2">
                    <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => setShowClosed(!showClosed)}
                        className={showClosed ? "bg-primary/5 border-primary/20" : ""}
                    >
                        {showClosed ? (
                            <><Eye className="w-4 h-4 mr-2" /> Sembunyikan Closed</>
                        ) : (
                            <><EyeOff className="w-4 h-4 mr-2" /> Tampilkan Closed</>
                        )}
                    </Button>
                    
                    {isAdmin && selectedIds.length > 0 && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="default" size="sm" disabled={isBulkUpdating}>
                                    {isBulkUpdating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ChevronDown className="w-4 h-4 mr-2" />}
                                    Aksi Massal ({selectedIds.length})
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-48">
                                <DropdownMenuLabel>Ubah Status Menjadi:</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => handleBulkStatusUpdate('open')}>
                                    <Clock className="w-4 h-4 mr-2 text-blue-500" /> Open
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleBulkStatusUpdate('pending')}>
                                    <Clock className="w-4 h-4 mr-2 text-yellow-500" /> Pending
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleBulkStatusUpdate('closed')}>
                                    <CheckCircle2 className="w-4 h-4 mr-2 text-green-500" /> Closed
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
                
                <div className="text-xs text-muted-foreground italic">
                    Menampilkan {filteredTikets.length} dari {tikets.length} tiket
                </div>
            </div>

            <div className="relative hidden rounded-md border overflow-x-auto md:block">
                {loading && tikets.length === 0 && (
                    <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                )}

                {isFetching && tikets.length > 0 && (
                    <div className="absolute inset-0 bg-white/50 dark:bg-black/50 z-10 flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    </div>
                )}
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            {isAdmin && (
                                <TableHead className="w-[40px]">
                                    <Checkbox 
                                        checked={selectedIds.length === filteredTikets.length && filteredTikets.length > 0}
                                        onCheckedChange={(checked) => handleSelectAll(!!checked)}
                                        aria-label="Select all"
                                    />
                                </TableHead>
                            )}
                            <TableHead className="hidden min-w-[150px] md:table-cell">Status</TableHead>
                            <TableHead className="min-w-[300px]">Subjek & Deskripsi</TableHead>
                            <TableHead className="hidden min-w-[120px] md:table-cell">Kategori</TableHead>
                            <TableHead className="hidden min-w-[100px] md:table-cell">Prioritas</TableHead>
                            <TableHead className="hidden min-w-[120px] md:table-cell">Tanggal</TableHead>
                            <TableHead className="text-right sticky right-0 bg-background shadow-[-10px_0_10px_-5px_rgba(0,0,0,0.1)] z-10">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredTikets.length === 0 && !loading ? (
                            <TableRow>
                                <TableCell colSpan={isAdmin ? 7 : 6} className="text-center py-12 text-muted-foreground">
                                    <div className="flex flex-col items-center gap-2">
                                        <MessageSquare className="h-8 w-8 opacity-20" />
                                        <p>{showClosed ? "Belum ada tiket yang diajukan." : "Tidak ada tiket aktif (semua closed)."}</p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : filteredTikets.length > 0 ? (
                            filteredTikets.map((tiket) => (
                                <TableRow key={tiket.id} className="group hover:bg-muted/30 transition-colors">
                                    {isAdmin && (
                                        <TableCell>
                                            <Checkbox 
                                                checked={selectedIds.includes(tiket.id)}
                                                onCheckedChange={(checked) => handleSelectOne(tiket.id, !!checked)}
                                                aria-label={`Select ticket ${tiket.id}`}
                                            />
                                        </TableCell>
                                    )}
                                    <TableCell className="hidden md:table-cell">
                                    <div className="flex flex-col gap-1">
                                        {getStatusBadge(tiket.status)}
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="flex flex-col gap-1 min-w-[200px]">
                                        {/* Di layar kecil, status pindah ke sini karena kolomnya disembunyikan. */}
                                        <div className="md:hidden">{getStatusBadge(tiket.status)}</div>
                                        <div className="flex items-start gap-3">
                                            {tiket.image_url && (
                                                <Dialog>
                                                    <DialogTrigger asChild>
                                                        <div className="shrink-0 w-12 h-12 rounded border bg-muted flex items-center justify-center overflow-hidden cursor-zoom-in group-hover:border-primary/30 transition-colors">
                                                            <img
                                                                src={tiket.image_url}
                                                                alt="Attachment"
                                                                className="w-full h-full object-cover"
                                                                onError={(e) => {
                                                                    (e.target as HTMLImageElement).src = '';
                                                                    (e.target as HTMLImageElement).className = 'hidden';
                                                                }}
                                                            />
                                                        </div>
                                                    </DialogTrigger>
                                                    <DialogContent className="sm:max-w-3xl">
                                                        <DialogHeader>
                                                            <DialogTitle>Lampiran: {tiket.subjek}</DialogTitle>
                                                        </DialogHeader>
                                                        <div className="mt-2 text-xs text-muted-foreground flex items-center gap-1 mb-2">
                                                            <ImageIcon className="h-3 w-3" /> Gambar dikirim pada {new Date(tiket.created_at).toLocaleDateString()} oleh {tiket.user?.name}
                                                        </div>
                                                        <div className="rounded-lg overflow-hidden border bg-muted flex items-center justify-center max-h-[70vh]">
                                                            <img
                                                                src={tiket.image_url}
                                                                alt="Lampiran"
                                                                className="max-w-full max-h-full object-contain shadow-2xl"
                                                            />
                                                        </div>
                                                    </DialogContent>
                                                </Dialog>
                                            )}
                                            <div className="flex-1 flex flex-col gap-1">
                                                <span className="font-semibold text-foreground">{tiket.subjek}</span>
                                                <span className="text-xs text-muted-foreground line-clamp-2">{tiket.deskripsi}</span>
                                            </div>
                                        </div>
                                        {tiket.admin_notes && (
                                            <div className="mt-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-100 dark:border-yellow-900/30 rounded text-xs italic">
                                                <span className="font-bold text-yellow-800 dark:text-yellow-500">Note Admin:</span> {tiket.admin_notes}
                                            </div>
                                        )}
                                        {isAdmin && tiket.user && (
                                            <span className="text-[10px] text-muted-foreground mt-1">Oleh: {tiket.user.name}</span>
                                        )}
                                    </div>
                                </TableCell>
                                <TableCell className="hidden md:table-cell">
                                    {getKategoriBadge(tiket.kategori)}
                                </TableCell>
                                <TableCell className="hidden md:table-cell">
                                    {getPrioritasBadge(tiket.prioritas)}
                                </TableCell>
                                <TableCell className="hidden text-xs text-muted-foreground whitespace-nowrap md:table-cell">
                                    {new Date(tiket.created_at).toLocaleDateString('id-ID', {
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric'
                                    })}
                                </TableCell>
                                <TableCell className="text-right sticky right-0 bg-background shadow-[-10px_0_10px_-5px_rgba(0,0,0,0.1)]">
                                    {renderAksi(tiket)}
                                </TableCell>
                            </TableRow>
                            ))
                        ) : null}
                    </TableBody>
                </Table>
            </div>

            {/* Di ponsel tabel diganti kartu: judul, status, dan aksi langsung terlihat. */}
            <div className="flex flex-col gap-3 md:hidden">
                {filteredTikets.map((tiket) => (
                    <div key={tiket.id} className="flex flex-col gap-2 rounded-lg border bg-background p-4">
                        <div className="flex items-start justify-between gap-2">
                            {getStatusBadge(tiket.status)}
                            <span className="text-xs text-muted-foreground">
                                {new Date(tiket.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                            </span>
                        </div>
                        <p className="font-medium leading-snug">{tiket.subjek}</p>
                        {tiket.deskripsi ? <p className="line-clamp-2 text-sm text-muted-foreground">{tiket.deskripsi}</p> : null}
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                            {getKategoriBadge(tiket.kategori)}
                            {getPrioritasBadge(tiket.prioritas)}
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t pt-2">
                            <span className="min-w-0 truncate text-xs text-muted-foreground">Oleh: {tiket.user?.name ?? '-'}</span>
                            {renderAksi(tiket)}
                        </div>
                    </div>
                ))}
                {!loading && filteredTikets.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">Belum ada tiket.</p>
                ) : null}
            </div>

            <Dialog open={!!selectedTicketId} onOpenChange={(open) => !open && setSelectedTicketId(null)}>
                <DialogContent className="sm:max-w-2xl sm:max-w-3xl lg:max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
                    {selectedTicket && (
                        <>
                            <DialogHeader className="p-6 pb-2 border-b">
                                <div className="flex items-center justify-between gap-4">
                                    <DialogTitle className="text-xl">{selectedTicket.subjek}</DialogTitle>
                                    <div className="flex items-center gap-2">
                                        {getStatusBadge(selectedTicket.status)}
                                    </div>
                                </div>
                            </DialogHeader>

                            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                                {/* Ticket Detail Info */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-6 border-b">
                                    <div className="space-y-4">
                                        <div>
                                            <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-1">Deskripsi</h4>
                                            <p className="text-sm whitespace-pre-wrap leading-relaxed">{selectedTicket.deskripsi}</p>
                                        </div>
                                        <div className="flex flex-wrap gap-4">
                                            <div>
                                                <h4 className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Kategori</h4>
                                                {getKategoriBadge(selectedTicket.kategori)}
                                            </div>
                                            <div>
                                                <h4 className="text-[10px] font-semibold text-muted-foreground uppercase mb-1">Prioritas</h4>
                                                {getPrioritasBadge(selectedTicket.prioritas)}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-4">
                                        {selectedTicket.image_url && (
                                            <div>
                                                <h4 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">Lampiran</h4>
                                                <div className="rounded-lg border bg-muted overflow-hidden max-w-[200px]">
                                                    <img src={selectedTicket.image_url} alt="Attachment" className="w-full h-auto cursor-zoom-in" onClick={() => window.open(selectedTicket.image_url!, '_blank')} />
                                                </div>
                                            </div>
                                        )}
                                        <div className="grid grid-cols-2 gap-2 text-xs">
                                            <div>
                                                <span className="text-muted-foreground block">Dibuat Pada</span>
                                                <span>{new Date(selectedTicket.created_at).toLocaleString()}</span>
                                            </div>
                                            <div>
                                                <span className="text-muted-foreground block">Pelapor</span>
                                                <span>{selectedTicket.user?.name}</span>
                                            </div>
                                            {selectedTicket.pekerjaan && (
                                                <div className="col-span-2">
                                                    <span className="text-muted-foreground block">Terkait Pekerjaan</span>
                                                    <span className="text-primary font-medium">{selectedTicket.pekerjaan.nama_paket}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Discussion Thread */}
                                <div>
                                    <h4 className="text-sm font-bold flex items-center gap-2 mb-4">
                                        <MessageSquare className="h-4 w-4" />
                                        Diskusi & Balasan
                                    </h4>
                                    <TicketCommentList comments={selectedTicket.comments || []} />
                                    <TicketCommentForm tiketId={selectedTicket.id} onSuccess={() => refetch()} />
                                </div>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
