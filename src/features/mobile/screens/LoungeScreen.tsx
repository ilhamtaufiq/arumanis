import { LoungeContent } from '@/features/lounge/components/LoungePage'
import { MobileContainer } from '../components/MobileShell'

/**
 * Lounge versi mobile: isi sama dengan halaman Lounge (utas satu kolom +
 * shortcut pengumuman), tanpa header sendiri (sudah dari MobileShell).
 */
export function LoungeScreen() {
    return (
        <MobileContainer className='m-lounge px-4 pt-2'>
            <LoungeContent />
        </MobileContainer>
    )
}
