import type { Desa } from '@/features/desa/types'
import type { Pekerjaan } from '@/features/pekerjaan/types'
import type { SpmSanitasi } from '@/features/spm-sanitasi/types'
import type { UnitSpam } from '@/features/spam-unit/types'

export interface DesaRingkasan {
  kepadatan_penduduk: number | null
  total_pekerjaan: number
  pekerjaan_aktif: number
  pekerjaan_selesai: number
  total_pagu: number
  total_unit_spam: number
  unit_spam_simspam: number
  total_infrastruktur_sanitasi: number
  infrastruktur_berfungsi: number
  total_pemanfaat_kk: number
  total_pemanfaat_jiwa: number
  total_usulan_kegiatan: number
}

export interface DesaProfileData {
  desa: Desa
  ringkasan: DesaRingkasan
  pekerjaan: Pekerjaan[]
  spm_sanitasi: SpmSanitasi[]
  unit_spam: UnitSpam[]
}

export interface DesaProfileResponse {
  data: DesaProfileData
}

/** Foto berkoordinat dari `GET /desa/{id}/peta`, hanya field pin/popup. */
export interface DesaPetaFoto {
    id: number
    pekerjaan_id: number
    koordinat: string
    keterangan: string
    created_at: string | null
}

/** Output pekerjaan desa dari `GET /desa/{id}/peta`, untuk popup pin. */
export interface DesaPetaOutput {
    id: number
    pekerjaan_id: number
    komponen: string
    volume: number
    satuan: string
    penerima_is_optional: boolean
}

export interface DesaPetaResponse {
    data: {
        desa_id: number
        foto: DesaPetaFoto[]
        output: DesaPetaOutput[]
    }
}
