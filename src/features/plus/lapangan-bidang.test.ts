import { describe, expect, it } from 'vitest'

import type { AksesBidang } from '@/lib/user-bidang'
import type { Tiket } from '@/features/tiket/types'
import type { PenilaianPaket } from '@/features/penilaian-penyedia/api/penilaian-penyedia'
import type {
    ChecklistHistoryItem,
    PekerjaanChecklist,
} from '@/features/checklist/types'
import {
    bolehUsulanKegiatan,
    gabungPenilaian,
    ringkasChecklist,
    ringkasPenilaian,
    ringkasTiket,
    saringChecklistBidang,
    saringPenilaianBidang,
    saringRiwayatChecklist,
    saringTiketBidang,
} from './lapangan-bidang'

function tiket(id: number, pekerjaanId: number | null, patch: Partial<Tiket> = {}): Tiket {
    return {
        id,
        user_id: 1,
        pekerjaan_id: pekerjaanId,
        subjek: `Tiket ${id}`,
        deskripsi: '',
        kategori: 'lapangan',
        prioritas: 'medium',
        status: 'open',
        admin_notes: null,
        image_url: null,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
        ...patch,
    }
}

function akses(patch: Partial<AksesBidang>): AksesBidang {
    return {
        mode: 'terbatas',
        isAdmin: false,
        bidangs: [],
        kodeDiizinkan: [],
        satuBidang: false,
        ...patch,
    }
}

describe('saringTiketBidang', () => {
    const rows = [tiket(1, 10), tiket(2, 99), tiket(3, null)]

    it('tanpa lingkup (admin gabungan) semua tampil', () => {
        expect(saringTiketBidang(rows, null, false)).toHaveLength(3)
    })

    it('tiket paket luar lingkup disembunyikan, tiket umum milik sendiri tampil', () => {
        expect(saringTiketBidang(rows, new Set([10]), true).map((t) => t.id)).toEqual([1, 3])
    })

    it('admin memfilter satu bidang: tiket umum ikut disembunyikan', () => {
        expect(saringTiketBidang(rows, new Set([10]), false).map((t) => t.id)).toEqual([1])
    })
})

describe('ringkasTiket', () => {
    it('menghitung status dan prioritas tinggi yang masih aktif', () => {
        const rows = [
            tiket(1, null, { prioritas: 'high' }),
            tiket(2, null, { status: 'pending', prioritas: 'high' }),
            tiket(3, null, { status: 'closed', prioritas: 'high' }),
        ]
        expect(ringkasTiket(rows)).toEqual({
            total: 3,
            open: 1,
            pending: 1,
            closed: 1,
            prioritasTinggiAktif: 2,
        })
    })
})

describe('bolehUsulanKegiatan', () => {
    it('admin dan mode semua boleh', () => {
        expect(bolehUsulanKegiatan(akses({ mode: 'semua', isAdmin: true }))).toBe(true)
        expect(bolehUsulanKegiatan(akses({ mode: 'semua' }))).toBe(true)
    })

    it('user terbatas hanya bila punya AMS', () => {
        expect(bolehUsulanKegiatan(akses({ kodeDiizinkan: ['AMS'] }))).toBe(true)
        expect(bolehUsulanKegiatan(akses({ kodeDiizinkan: ['PKP', 'BANGTAH'] }))).toBe(false)
    })

    it('belum ditugaskan tidak boleh', () => {
        expect(bolehUsulanKegiatan(akses({ mode: 'belum-ditugaskan' }))).toBe(false)
    })
})

function penilaian(id: number, patch: Partial<PenilaianPaket> = {}): PenilaianPaket {
    return {
        pekerjaan_id: id,
        nama_paket: `Paket ${id}`,
        status: 'belum_dinilai',
        skor: null,
        tanggal_penilaian: null,
        nama_satker: null,
        kode_paket: null,
        ...patch,
    }
}

describe('penilaian penyedia', () => {
    const rows = [
        penilaian(1, { status: 'sudah_dinilai', skor: 90 }),
        penilaian(2, { status: 'sudah_dinilai', skor: 70 }),
        penilaian(3, { status: 'tidak_ditemukan' }),
        penilaian(4),
    ]

    it('saring ke lingkup dan ringkasan dihitung dari baris tersaring', () => {
        const tersaring = saringPenilaianBidang(rows, new Set([1, 3, 4]))
        expect(tersaring.map((r) => r.pekerjaan_id)).toEqual([1, 3, 4])
        expect(ringkasPenilaian(tersaring)).toEqual({
            total: 3,
            belum: 1,
            sudah: 1,
            tidakDitemukan: 1,
            rataSkor: 90,
        })
    })

    it('rata skor null bila belum ada yang dinilai', () => {
        expect(ringkasPenilaian([penilaian(1)]).rataSkor).toBeNull()
    })

    it('gabung per status dedupe per paket', () => {
        const gabung = gabungPenilaian([[penilaian(1), penilaian(2)], [penilaian(2), penilaian(3)]])
        expect(gabung.map((r) => r.pekerjaan_id)).toEqual([1, 2, 3])
    })
})

function checklistRow(id: number, centang: number[]): PekerjaanChecklist {
    return {
        id,
        nama_paket: `Paket ${id}`,
        kegiatan: null,
        checklist: Object.fromEntries(
            centang.map((kolom) => [
                kolom,
                { is_checked: true, checked_at: null, checked_by: null, notes: null },
            ]),
        ),
    }
}

describe('checklist', () => {
    const rows = [checklistRow(1, [1, 2]), checklistRow(2, [1]), checklistRow(3, [])]

    it('saring baris dan riwayat ke lingkup', () => {
        expect(saringChecklistBidang(rows, new Set([1, 3])).map((r) => r.id)).toEqual([1, 3])
        const riwayat: ChecklistHistoryItem[] = [1, 2].map((id) => ({
            id,
            pekerjaan_id: id,
            pekerjaan_nama: null,
            kegiatan: null,
            checklist_item_id: 1,
            checklist_item_name: null,
            is_checked: true,
            notes: null,
            user_id: null,
            user_name: null,
            user_email: null,
            created_at: null,
        }))
        expect(saringRiwayatChecklist(riwayat, new Set([2])).map((r) => r.id)).toEqual([2])
        expect(saringRiwayatChecklist(riwayat, null)).toHaveLength(2)
    })

    it('ringkasan atas kolom terlihat', () => {
        expect(ringkasChecklist(rows, [1, 2])).toEqual({
            paket: 3,
            lengkap: 1,
            belumMulai: 1,
            persenSel: 50,
        })
        expect(ringkasChecklist([], [1])).toEqual({
            paket: 0,
            lengkap: 0,
            belumMulai: 0,
            persenSel: 0,
        })
    })
})
