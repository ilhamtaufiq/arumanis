import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

/** Dialog tolak addendum: alasan penolakan wajib diisi. */
export function RejectAddendumDialog({
    open,
    onOpenChange,
    pending,
    onConfirm,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    pending: boolean;
    onConfirm: (alasanPenolakan: string) => void;
}) {
    const [alasan, setAlasan] = useState('');
    const [error, setError] = useState('');
    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                if (!next) {
                    setAlasan('');
                    setError('');
                }
                onOpenChange(next);
            }}
        >
            <DialogContent className="sm:max-w-[520px]">
                <DialogHeader>
                    <DialogTitle>Tolak Addendum</DialogTitle>
                    <DialogDescription>
                        Addendum berstatus Ditolak. Pengaju dapat memperbaiki data lalu
                        mengajukannya kembali; pengeditan mengembalikannya menjadi Draft.
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-2">
                    <Label htmlFor="alasan-penolakan">Alasan penolakan</Label>
                    <Textarea
                        id="alasan-penolakan"
                        value={alasan}
                        aria-invalid={Boolean(error)}
                        placeholder="Tulis alasan penolakan (wajib)"
                        onChange={(event) => {
                            setAlasan(event.target.value);
                            if (event.target.value.trim()) setError('');
                        }}
                    />
                    {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
                        Batal
                    </Button>
                    <Button
                        variant="destructive"
                        disabled={pending}
                        onClick={() => {
                            if (!alasan.trim()) {
                                setError('Alasan penolakan wajib diisi.');
                                return;
                            }
                            onConfirm(alasan.trim());
                        }}
                    >
                        {pending ? 'Menolak…' : 'Tolak Addendum'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/** Konfirmasi generik untuk aksi workflow addendum (ajukan/proses/setujui/hapus). */
export function ConfirmAddendumDialog({
    open,
    onOpenChange,
    title,
    description,
    confirmLabel,
    pending,
    destructive,
    onConfirm,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    confirmLabel: string;
    pending: boolean;
    destructive?: boolean;
    onConfirm: () => void;
}) {
    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{description}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={pending}>Batal</AlertDialogCancel>
                    <AlertDialogAction
                        disabled={pending}
                        className={destructive ? 'bg-destructive text-white hover:bg-destructive/90' : undefined}
                        onClick={(event) => {
                            event.preventDefault();
                            onConfirm();
                        }}
                    >
                        {pending ? 'Memproses…' : confirmLabel}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
