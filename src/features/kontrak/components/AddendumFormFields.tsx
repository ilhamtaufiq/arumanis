import type { ReactNode } from 'react';
import type { KontrakAddendumPayload } from '../types';
import { LABEL_JENIS_ADDENDUM, type KesalahanFormAddendum } from '../lib/addendum-utils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CurrencyInput } from '@/components/shared/CurrencyInput';
import { DatePickerField } from '@/components/shared/DatePickerField';

type Props = {
    form: KontrakAddendumPayload;
    onChange: (form: KontrakAddendumPayload) => void;
    errors: KesalahanFormAddendum;
    /** Slot di samping kolom nomor, mis. tombol Buat nomor. */
    nomorAction?: ReactNode;
    nomorHint?: string;
};

function FieldError({ message }: { message?: string }) {
    if (!message) return null;
    return <p className="text-xs text-destructive" role="alert">{message}</p>;
}

/**
 * Isian form addendum bersama (panel, edit detail, register-gap) dengan
 * error inline per field. Isian dipertahankan pemanggil saat simpan gagal.
 */
export function AddendumFormFields({ form, onChange, errors, nomorAction, nomorHint }: Props) {
    const set = (patch: Partial<KontrakAddendumPayload>) => onChange({ ...form, ...patch });
    return (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
                <Label htmlFor="addendum-ke">Addendum ke</Label>
                <Input
                    id="addendum-ke"
                    type="number"
                    min={1}
                    step={1}
                    value={form.addendum_ke}
                    aria-invalid={Boolean(errors.addendum_ke)}
                    onChange={(event) => set({ addendum_ke: Number(event.target.value) })}
                />
                <FieldError message={errors.addendum_ke} />
            </div>
            <div className="space-y-2">
                <Label>Tanggal Addendum</Label>
                <DatePickerField
                    value={form.tanggal_addendum}
                    onChange={(tanggal_addendum) => set({ tanggal_addendum })}
                />
                <FieldError message={errors.tanggal_addendum} />
            </div>
            <div className="space-y-2">
                <Label>Jenis Addendum</Label>
                <Select
                    value={form.jenis_addendum}
                    onValueChange={(value: KontrakAddendumPayload['jenis_addendum']) =>
                        set({ jenis_addendum: value })}
                >
                    <SelectTrigger aria-label="Jenis Addendum">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {Object.entries(LABEL_JENIS_ADDENDUM).map(([value, label]) => (
                            <SelectItem key={value} value={value}>{label}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <FieldError message={errors.jenis_addendum} />
            </div>
            <div className="space-y-2">
                <Label htmlFor="nomor-addendum">Nomor Addendum</Label>
                <div className="flex gap-2">
                    <Input
                        id="nomor-addendum"
                        className="flex-1"
                        value={form.nomor_addendum || ''}
                        placeholder="Nomor addendum (wajib sebelum diajukan)"
                        onChange={(event) => set({ nomor_addendum: event.target.value })}
                    />
                    {nomorAction}
                </div>
                {nomorHint && <p className="text-xs text-muted-foreground">{nomorHint}</p>}
            </div>
            <div className="space-y-2">
                <Label>Nilai Sebelum</Label>
                <CurrencyInput
                    name="nilai_kontrak_sebelum"
                    value={form.nilai_kontrak_sebelum || 0}
                    onChange={(_name, value) => set({ nilai_kontrak_sebelum: value })}
                />
                <FieldError message={errors.nilai_kontrak_sebelum} />
            </div>
            <div className="space-y-2">
                <Label>Nilai Sesudah</Label>
                <CurrencyInput
                    name="nilai_kontrak_sesudah"
                    value={form.nilai_kontrak_sesudah || 0}
                    onChange={(_name, value) => set({ nilai_kontrak_sesudah: value })}
                />
                <FieldError message={errors.nilai_kontrak_sesudah} />
            </div>
            <div className="space-y-2">
                <Label>Tgl. Selesai Sebelum</Label>
                <DatePickerField
                    value={form.tgl_selesai_sebelum || ''}
                    onChange={(tgl_selesai_sebelum) => set({ tgl_selesai_sebelum })}
                />
                <FieldError message={errors.tgl_selesai_sebelum} />
            </div>
            <div className="space-y-2">
                <Label>Tgl. Selesai Sesudah</Label>
                <DatePickerField
                    value={form.tgl_selesai_sesudah || ''}
                    onChange={(tgl_selesai_sesudah) => set({ tgl_selesai_sesudah })}
                />
                <FieldError message={errors.tgl_selesai_sesudah} />
            </div>
            <div className="space-y-2 md:col-span-2">
                <Label htmlFor="alasan-addendum">Alasan</Label>
                <Textarea
                    id="alasan-addendum"
                    value={form.alasan || ''}
                    aria-invalid={Boolean(errors.alasan)}
                    onChange={(event) => set({ alasan: event.target.value })}
                />
                <FieldError message={errors.alasan} />
            </div>
            <div className="space-y-2 md:col-span-2">
                <Label htmlFor="deskripsi-addendum">Deskripsi Perubahan</Label>
                <Textarea
                    id="deskripsi-addendum"
                    value={form.deskripsi_perubahan || ''}
                    onChange={(event) => set({ deskripsi_perubahan: event.target.value })}
                />
            </div>
        </div>
    );
}
