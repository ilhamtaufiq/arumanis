import api from '@/lib/api-client'
import type { DesaPetaResponse, DesaProfileResponse } from '../types'

export const getDesaProfile = async (id: number) => {
  return api.get<DesaProfileResponse>(`/desa/${id}/profile`)
}

/** Foto berkoordinat dan output pekerjaan desa ini saja, untuk pin peta. */
export const getDesaPeta = async (id: number) => {
  return api.get<DesaPetaResponse>(`/desa/${id}/peta`)
}
