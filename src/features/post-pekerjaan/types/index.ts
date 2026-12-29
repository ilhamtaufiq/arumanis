export interface PostPekerjaanParams {
    tahun?: string
    kegiatan_id?: number
    search?: string
    page?: number
    per_page?: number
    [key: string]: string | number | undefined
}
