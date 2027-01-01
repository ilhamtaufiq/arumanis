import type { ReactNode } from 'react';
import type { KontrakAddendumPayload } from '../types';
import {
    formatRupiahAddendum,
    LABEL_JENIS_ADDENDUM,
    LABEL_JENIS_NOMOR_ADDENDUM,
    subtotalItemAddendum,
    totalItemsAddendum,
    type KesalahanFormAddendum,
    type KodeJenisNomorAddendum,
} from '../lib/addendum-utils';
import type { KontrakAddendumItem } from '../types';
import { Button } from '@/components/ui/button';
import { Plus, Trash2 } from 'lucide-react';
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
    /** Pilihan jenis dokumen nomor addendum (Add/Add-T); tanpa ini dropdown tidak tampil. */
    jenisNomor?: KodeJenisNomorAddendum;
    onJenisNomorChange?: (jenis: KodeJenisNomorAddendum) => void;
};

function FieldError({ message }: { message?: string }) {
    if (!message) return null;
    return <p className="text-xs text-destructive" role="alert">{message}</p>;
}

/**
 * Isian form addendum bersama (panel, edit detail, register-gap) dengan
 * error inline per field. Isian dipertahankan pemanggil saat simpan gagal.
 */
export function AddendumFormFields({ form, onChange, errors, nomorAction, nomorHint, jenisNomor, onJenisNomorChange }: Props) {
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
            {jenisNomor && onJenisNomorChange && (
                <div className="space-y-2">
                    <Label>Jenis Nomor Addendum</Label>
                    <Select
                        value={jenisNomor}
                        onValueChange={(value: KodeJenisNomorAddendum) => onJenisNomorChange(value)}
                        disabled={Boolean(form.nomor_addendum)}
                    >
                        <SelectTrigger aria-label="Jenis Nomor Addendum">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {Object.entries(LABEL_JENIS_NOMOR_ADDENDUM).map(([value, label]) => (
                                <SelectItem key={value} value={value}>{label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                        {form.nomor_addendum
                            ? 'Nomor sudah dibuat; kosongkan nomor untuk mengganti jenisnya.'
                            : 'Mengikuti metode pengadaan kontrak induk; ubah bila tidak sesuai.'}
                    </p>
                </div>
            )}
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
            <div className="space-y-3 md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label>Rincian Item CCO</Label>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => set({ items: [...(form.items ?? []), { nama_item: '' }] })}
                    >
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Tambah Item
                    </Button>
                </div>
                {(form.items ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                        Belum ada rincian item. Tambahkan bila addendum mengubah volume atau harga item pekerjaan.
                    </p>
                ) : (
                    <div className="space-y-3">
                        {(form.items ?? []).map((item, index) => {
                            const ubahItem = (patch: Partial<KontrakAddendumItem>) => {
                                const items = [...(form.items ?? [])];
                                items[index] = { ...items[index], ...patch };
                                set({ items });
                            };
                            const angka = (nilai: string) => (nilai === '' ? null : Number(nilai));
                            const subtotalSesudah = subtotalItemAddendum(
                                item.volume_sesudah, item.harga_sesudah, item.subtotal_sesudah,
                            );
                            return (
                                <div key={item.id ?? index} className="rounded-lg border p-3">
                                    <div className="flex items-start gap-2">
                                        <div className="flex-1 space-y-2">
                                            <Label htmlFor={`item-nama-${index}`}>Nama Item</Label>
                                            <Input
                                                id={`item-nama-${index}`}
                                                value={item.nama_item || ''}
                                                onChange={(event) => ubahItem({ nama_item: event.target.value })}
                                            />
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="icon"
                                            className="mt-6 border-destructive/40 text-destructive hover:bg-destructive/10"
                                            aria-label={`Hapus item ${item.nama_item || index + 1}`}
                                            onClick={() => set({
                                                items: (form.items ?? []).filter((_, i) => i !== index),
                                            })}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                                        <div className="space-y-1">
                                            <Label htmlFor={`item-vol-sebelum-${index}`}>Volume Sebelum</Label>
                                            <Input id={`item-vol-sebelum-${index}`} type="number" min={0} step="any"
                                                value={item.volume_sebelum ?? ''}
                                                onChange={(e) => ubahItem({ volume_sebelum: angka(e.target.value), subtotal_sebelum: null })} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label htmlFor={`item-harga-sebelum-${index}`}>Harga Sebelum</Label>
                                            <Input id={`item-harga-sebelum-${index}`} type="number" min={0} step="any"
                                                value={item.harga_sebelum ?? ''}
                                                onChange={(e) => ubahItem({ harga_sebelum: angka(e.target.value), subtotal_sebelum: null })} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label htmlFor={`item-vol-sesudah-${index}`}>Volume Sesudah</Label>
                                            <Input id={`item-vol-sesudah-${index}`} type="number" min={0} step="any"
                                                value={item.volume_sesudah ?? ''}
                                                onChange={(e) => ubahItem({ volume_sesudah: angka(e.target.value), subtotal_sesudah: null })} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label htmlFor={`item-harga-sesudah-${index}`}>Harga Sesudah</Label>
                                            <Input id={`item-harga-sesudah-${index}`} type="number" min={0} step="any"
                                                value={item.harga_sesudah ?? ''}
                                                onChange={(e) => ubahItem({ harga_sesudah: angka(e.target.value), subtotal_sesudah: null })} />
                                        </div>
                                    </div>
                                    <p className="mt-2 text-xs text-muted-foreground">
                                        Subtotal sesudah: {formatRupiahAddendum(subtotalSesudah)}
                                    </p>
                                </div>
                            );
                        })}
                        <div className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
                            <p>Total item sebelum: {formatRupiahAddendum(totalItemsAddendum(form.items, 'sebelum'))}</p>
                            <p>
                                Total item sesudah: {formatRupiahAddendum(totalItemsAddendum(form.items, 'sesudah'))}
                                {' '}· Nilai kontrak sesudah: {formatRupiahAddendum(form.nilai_kontrak_sesudah)}
                            </p>
                            {totalItemsAddendum(form.items, 'sesudah') !== null
                                && form.nilai_kontrak_sesudah !== null
                                && form.nilai_kontrak_sesudah !== undefined
                                && totalItemsAddendum(form.items, 'sesudah') !== form.nilai_kontrak_sesudah && (
                                <p className="text-xs text-amber-700 dark:text-amber-300">
                                    Total item sesudah berbeda dari nilai kontrak sesudah. Periksa kembali rincian atau nilai kontrak.
                                </p>
                            )}
                        </div>
                    </div>
                )}
                <FieldError message={errors.items} />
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
