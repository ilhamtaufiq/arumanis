/**
 * Tema arumanis+ — opsional dan khusus plus, terpisah dari tema aplikasi
 * klasik. Bawaannya tetap identitas pink-ungu arumanis (`arumanis`, terang);
 * preset lain meniru nama preset klasik (Classic/Brutalist/Soft Pop/
 * Tangerine) dan mode Terang/Gelap/Sistem. Pilihan tersimpan di
 * localStorage per peramban, diterapkan sebagai atribut data pada <html>
 * yang dibaca plus.css.
 */

export type ModeTemaPlus = 'terang' | 'gelap' | 'sistem'
export type PresetTemaPlus = 'arumanis' | 'classic' | 'brutalist' | 'soft-pop' | 'tangerine'

export interface TemaPlus {
    mode: ModeTemaPlus
    preset: PresetTemaPlus
}

export const TEMA_PLUS_BAWAAN: TemaPlus = { mode: 'terang', preset: 'arumanis' }

export const MODE_TEMA_PLUS: { nilai: ModeTemaPlus; label: string }[] = [
    { nilai: 'terang', label: 'Terang' },
    { nilai: 'gelap', label: 'Gelap' },
    { nilai: 'sistem', label: 'Sistem' },
]

export const PRESET_TEMA_PLUS: { nilai: PresetTemaPlus; label: string }[] = [
    { nilai: 'arumanis', label: 'arumanis' },
    { nilai: 'classic', label: 'Classic' },
    { nilai: 'brutalist', label: 'Brutalist' },
    { nilai: 'soft-pop', label: 'Soft Pop' },
    { nilai: 'tangerine', label: 'Tangerine' },
]

const KUNCI_SIMPAN = 'arumanis-plus-tema'

function modeValid(nilai: unknown): nilai is ModeTemaPlus {
    return nilai === 'terang' || nilai === 'gelap' || nilai === 'sistem'
}

function presetValid(nilai: unknown): nilai is PresetTemaPlus {
    return PRESET_TEMA_PLUS.some((p) => p.nilai === nilai)
}

/** Baca tema tersimpan; nilai rusak/absen jatuh ke bawaan pink-ungu terang. */
export function bacaTemaPlus(simpan: Pick<Storage, 'getItem'> | null): TemaPlus {
    try {
        const mentah = simpan?.getItem(KUNCI_SIMPAN)
        if (!mentah) return TEMA_PLUS_BAWAAN
        const parsed = JSON.parse(mentah) as Partial<TemaPlus>
        return {
            mode: modeValid(parsed.mode) ? parsed.mode : TEMA_PLUS_BAWAAN.mode,
            preset: presetValid(parsed.preset) ? parsed.preset : TEMA_PLUS_BAWAAN.preset,
        }
    } catch {
        return TEMA_PLUS_BAWAAN
    }
}

export function simpanTemaPlus(simpan: Pick<Storage, 'setItem'> | null, tema: TemaPlus): void {
    try {
        simpan?.setItem(KUNCI_SIMPAN, JSON.stringify(tema))
    } catch {
        // Penyimpanan penuh/diblokir: tema tetap berlaku selama sesi ini.
    }
}

/** Mode efektif: `sistem` mengikuti preferensi sistem operasi. */
export function modeEfektif(mode: ModeTemaPlus, sistemGelap: boolean): 'terang' | 'gelap' {
    if (mode === 'sistem') return sistemGelap ? 'gelap' : 'terang'
    return mode
}
