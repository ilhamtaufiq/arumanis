import { LoungeContent } from '@/features/lounge/components/LoungePage'

/**
 * Lounge versi mobile: isi sama dengan halaman Lounge (utas satu kolom +
 * shortcut pengumuman), tanpa header sendiri (sudah dari MobileShell).
 */
export function LoungeScreen() {
    return (
        <div className="w-full px-4 pb-6 pt-2">
            <LoungeContent />
        </div>
    )
}
