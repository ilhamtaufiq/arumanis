import { describe, expect, it } from 'vitest'
import {
    aksiAddendum,
    bangunTimelineAddendum,
    defaultJenisNomorAddendum,
    deltaHariAddendum,
    deltaNilaiAddendum,
    formatDeltaNilai,
    formatRupiahAddendum,
    formatTanggalAddendum,
    JUMLAH_NOMOR_GENERATE_ADDENDUM,
    labelStatusAddendum,
    payloadNomorLampiran,
    petakanNomorGenerateAddendum,
    petakanBarisExportAddendum,
    ringkasAddendum,
    sortAddendumUntukServer,
    toastOverride,
    totalItemsAddendum,
    validasiFormAddendum,
} from '../addendum-utils'
import { buildAttachmentChecklist } from '../addendum-constants'
import type { KontrakAddendum } from '../../types'

describe('labelStatusAddendum', () => {
    it('memakai satu kamus label rapi', () => {
        expect(labelStatusAddendum('draft')).toBe('Draft')
        expect(labelStatusAddendum('diajukan')).toBe('Diajukan')
        expect(labelStatusAddendum('diproses')).toBe('Diproses')
        expect(labelStatusAddendum('disetujui')).toBe('Disetujui')
        expect(labelStatusAddendum('ditolak')).toBe('Ditolak')
        expect(labelStatusAddendum('perlu_dilengkapi')).toBe('Perlu dilengkapi')
        expect(labelStatusAddendum(null)).toBe('—')
    })
})

describe('format addendum', () => {
    it('nilai null tampil —, bukan Rp0', () => {
        expect(formatRupiahAddendum(null)).toBe('—')
        expect(formatRupiahAddendum(undefined)).toBe('—')
        expect(formatRupiahAddendum(0)).toContain('0')
    })

    it('tanggal Indonesia dd/mm/yyyy tanpa geser zona', () => {
        expect(formatTanggalAddendum('2026-12-18')).toBe('18/12/2026')
        expect(formatTanggalAddendum('2026-01-05T00:00:00.000Z')).toBe('05/01/2026')
        expect(formatTanggalAddendum(null)).toBe('—')
    })
})

describe('delta addendum', () => {
    it('menghitung selisih Rp dan persen', () => {
        const delta = deltaNilaiAddendum(100_000_000, 110_000_000)
        expect(delta.selisih).toBe(10_000_000)
        expect(delta.persen).toBeCloseTo(10)
        expect(formatDeltaNilai(delta)).toContain('10%')
    })

    it('menandai tidak berubah dan nilai kosong', () => {
        expect(deltaNilaiAddendum(5, 5).tidakBerubah).toBe(true)
        expect(formatDeltaNilai(deltaNilaiAddendum(5, 5))).toBe('Tidak berubah')
        expect(deltaNilaiAddendum(null, 5).selisih).toBeNull()
        expect(formatDeltaNilai(deltaNilaiAddendum(null, null))).toBe('—')
    })

    it('menghitung selisih hari', () => {
        expect(deltaHariAddendum('2026-12-01', '2026-12-31')).toBe(30)
        expect(deltaHariAddendum('2026-12-31', '2026-12-01')).toBe(-30)
        expect(deltaHariAddendum(null, '2026-12-01')).toBeNull()
    })
})

describe('validasiFormAddendum', () => {
    const dasar = {
        addendum_ke: 1,
        tanggal_addendum: '2026-12-18',
        jenis_addendum: 'lainnya' as const,
        alasan: 'Perubahan volume',
        nilai_kontrak_sebelum: 100,
        nilai_kontrak_sesudah: 100,
        tgl_selesai_sebelum: '2026-12-31',
        tgl_selesai_sesudah: '2026-12-31',
    }

    it('lolos untuk form benar', () => {
        expect(validasiFormAddendum(dasar)).toEqual({})
    })

    it('alasan wajib dan addendum_ke minimal 1', () => {
        const errors = validasiFormAddendum({ ...dasar, alasan: '  ', addendum_ke: 0 })
        expect(errors.alasan).toBeTruthy()
        expect(errors.addendum_ke).toBeTruthy()
    })

    it('jenis biaya wajib mengubah nilai', () => {
        const errors = validasiFormAddendum({ ...dasar, jenis_addendum: 'biaya' })
        expect(errors.nilai_kontrak_sesudah).toBeTruthy()
        expect(validasiFormAddendum({
            ...dasar,
            jenis_addendum: 'teknis_biaya',
            nilai_kontrak_sesudah: 120,
        })).toEqual({})
    })

    it('tanggal selesai sesudah tidak lebih awal, mulai tidak sesudah selesai', () => {
        const errors = validasiFormAddendum({
            ...dasar,
            tgl_selesai_sesudah: '2026-12-01',
            tgl_mulai: '2027-01-10',
        })
        expect(errors.tgl_selesai_sesudah).toBeTruthy()
        expect(errors.tgl_mulai).toBeTruthy()
    })

    it('item CCO wajib bernama dan tidak negatif', () => {
        const errors = validasiFormAddendum({
            ...dasar,
            items: [{ nama_item: '', volume_sesudah: -1 }],
        })
        expect(errors.items).toBeTruthy()
    })
})

describe('aksiAddendum', () => {
    it('workflow kanonik dari status', () => {
        const admin = { isAdmin: true }
        expect(aksiAddendum({ status: 'draft' }, admin)).toMatchObject({
            canSubmit: true, canEdit: true, canProcess: false, canApprove: false, canDelete: true,
        })
        expect(aksiAddendum({ status: 'diajukan' }, admin)).toMatchObject({
            canSubmit: false, canEdit: false, canProcess: true, canApprove: false, canReject: true,
        })
        expect(aksiAddendum({ status: 'diproses' }, admin)).toMatchObject({
            canProcess: false, canApprove: true, canReject: true,
        })
        expect(aksiAddendum({ status: 'disetujui' }, admin)).toMatchObject({
            canSubmit: false, canEdit: false, canApprove: false, canReject: false, canDelete: false,
        })
        // Backend menerima submit dan hapus dari ditolak juga.
        expect(aksiAddendum({ status: 'ditolak' }, admin)).toMatchObject({
            canEdit: true, canSubmit: true, canApprove: false, canDelete: true,
        })
    })

    it('bendera can_* server menang atas aturan status', () => {
        const aksi = aksiAddendum(
            { status: 'draft', can_submit: false, can_approve: true },
            { isAdmin: true },
        )
        expect(aksi.canSubmit).toBe(false)
        expect(aksi.canApprove).toBe(true)
    })

    it('pengawas dapat mengajukan draft tetapi tidak memproses', () => {
        const aksi = aksiAddendum({ status: 'draft' }, { isAdmin: false, isPengawas: true })
        expect(aksi.canSubmit).toBe(true)
        expect(aksiAddendum({ status: 'diajukan' }, { isAdmin: false, isPengawas: true }).canProcess).toBe(false)
    })
})

describe('checklist lampiran', () => {
    it('lengkap berarti berkas terupload (definisi backend), duplikat tampil semua', () => {
        const checklist = buildAttachmentChecklist(
            [
                { id: 1, name: 'cco-1.pdf', url: '/1', type: 'pdf', size: 1, document_type: 'cco' },
                { id: 2, name: 'cco-2.pdf', url: '/2', type: 'pdf', size: 1, document_type: 'cco', nomor: '001/CCO' },
                { id: 3, name: 'nego.pdf', url: '/3', type: 'pdf', size: 1, document_type: 'dokumen_nego_addendum' },
            ],
            { ba_cco_addendum: { nomor: '002/BA', tanggal: '2026-12-18' } },
        )
        const cco = checklist.find((item) => item.type === 'cco')!
        expect(cco.files).toHaveLength(2)
        expect(cco.complete).toBe(true)
        const nego = checklist.find((item) => item.type === 'dokumen_nego_addendum')!
        expect(nego.uploaded).toBe(true)
        // Berkas tanpa nomor tetap lengkap untuk syarat Ajukan backend.
        expect(nego.complete).toBe(true)
        const ba = checklist.find((item) => item.type === 'ba_cco_addendum')!
        expect(ba.nomor).toBe('002/BA')
        // Nomor saja tanpa berkas tidak lengkap.
        expect(ba.complete).toBe(false)
    })
})

describe('toastOverride', () => {
    it('benar saat diaktifkan dan dimatikan', () => {
        expect(toastOverride(true)).toContain('diaktifkan')
        expect(toastOverride(false)).toContain('dimatikan')
    })
})

const contohAddendum = (patch: Partial<KontrakAddendum>): KontrakAddendum => ({
    id: 1,
    kontrak_id: 10,
    addendum_ke: 1,
    nomor_addendum: '001/ADD',
    tanggal_addendum: '2026-12-18',
    jenis_addendum: 'biaya',
    alasan: 'Volume berubah',
    deskripsi_perubahan: null,
    nilai_kontrak_sebelum: 100,
    nilai_kontrak_sesudah: 120,
    tgl_selesai_sebelum: null,
    tgl_selesai_sesudah: null,
    status: 'disetujui',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-18T00:00:00Z',
    ...patch,
})

describe('timeline dan ringkasan', () => {
    it('timeline turunan memuat alasan penolakan', () => {
        const timeline = bangunTimelineAddendum(contohAddendum({
            status: 'ditolak',
            alasan_penolakan: 'Lampiran belum lengkap',
            // Backend mengisi approved_by/approved_at juga untuk penolakan.
            approved_at: '2026-12-10T00:00:00Z',
            approver: { id: 2, name: 'Admin' },
        }))
        const ditolak = timeline.find((item) => item.aksi === 'Ditolak')!
        expect(ditolak.alasan).toBe('Lampiran belum lengkap')
        expect(ditolak.aktor).toBe('Admin')
    })

    it('timeline membaca riwayat server (event, status_dari/ke, aktor, alasan)', () => {
        const timeline = bangunTimelineAddendum(contohAddendum({
            status: 'ditolak',
            riwayat: [
                {
                    id: 8, event: 'created',
                    actor: { id: 3, name: 'Pengawas' },
                    status_dari: null, status_ke: 'draft',
                    alasan_penolakan: null,
                    created_at: '2026-12-01T00:00:00Z',
                },
                {
                    id: 9, event: 'updated',
                    actor: { id: 3, name: 'Pengawas' },
                    status_dari: 'draft', status_ke: 'diajukan',
                    alasan_penolakan: null,
                    created_at: '2026-12-05T00:00:00Z',
                },
                {
                    id: 10, event: 'updated',
                    actor: { id: 2, name: 'Admin' },
                    status_dari: 'diajukan', status_ke: 'ditolak',
                    alasan_penolakan: 'Lampiran kurang',
                    created_at: '2026-12-06T00:00:00Z',
                },
                {
                    id: 11, event: 'updated',
                    actor: { id: 3, name: 'Pengawas' },
                    status_dari: 'ditolak', status_ke: 'ditolak',
                    alasan_penolakan: null,
                    new_values: { lampiran_type: 'cco' },
                    created_at: '2026-12-07T00:00:00Z',
                },
            ],
        }))
        expect(timeline.map((t) => t.aksi)).toEqual([
            'Dibuat', 'Diajukan', 'Ditolak', 'Lampiran diunggah: CCO',
        ])
        expect(timeline[1]).toMatchObject({
            kunci: '9', transisi: 'Draft → Diajukan', aktor: 'Pengawas',
            waktu: '2026-12-05T00:00:00Z', alasan: null,
        })
        expect(timeline[2].alasan).toBe('Lampiran kurang')
    })

    it('ringkasan per status dan tahun', () => {
        const ringkasan = ringkasAddendum([
            contohAddendum({}),
            contohAddendum({ id: 2, status: 'draft', tanggal_addendum: '2027-01-10', nilai_kontrak_sesudah: 50 }),
        ])
        expect(ringkasan.perStatus).toContainEqual({
            status: 'disetujui', label: 'Disetujui', jumlah: 1, totalSesudah: 120,
        })
        expect(ringkasan.perTahun).toContainEqual({ tahun: '2027', jumlah: 1, totalSesudah: 50 })
    })

    it('total item CCO dari volume kali harga', () => {
        const items = [
            { nama_item: 'Pipa', volume_sesudah: 2, harga_sesudah: 30 },
            { nama_item: 'Sambungan', volume_sesudah: 1, harga_sesudah: 10, subtotal_sesudah: 15 },
        ]
        expect(totalItemsAddendum(items, 'sesudah')).toBe(75)
        expect(totalItemsAddendum([], 'sesudah')).toBeNull()
    })

    it('total item CCO menormalisasi angka string dari backend', () => {
        const items = [
            { nama_item: 'Pipa', volume_sesudah: '2', harga_sesudah: '30', subtotal_sesudah: '60' },
            { nama_item: 'Sambungan', volume_sesudah: '1', harga_sesudah: '15' },
        ]
        expect(totalItemsAddendum(items, 'sesudah')).toBe(75)
    })
})

describe('kontrak API backend', () => {
    it('sort kolom dan direction diterjemahkan ke nilai sort backend', () => {
        expect(sortAddendumUntukServer('tanggal_addendum', 'desc')).toBe('tanggal_desc')
        expect(sortAddendumUntukServer('tanggal_addendum', 'asc')).toBe('tanggal_asc')
        expect(sortAddendumUntukServer('nilai_kontrak_sesudah', 'desc')).toBe('nilai_desc')
        expect(sortAddendumUntukServer('nilai_kontrak_sesudah', 'asc')).toBe('nilai_asc')
        expect(sortAddendumUntukServer(undefined, undefined)).toBe('tanggal_desc')
    })

    it('payload nomor lampiran memakai attachment_nomor dan attachment_tanggal', () => {
        expect(payloadNomorLampiran({
            cco: { nomor: '001/CCO', tanggal: '2026-12-18' },
            ba_cco_addendum: { nomor: '002/BA' },
            dokumen_nego_addendum: { nomor: '  ', tanggal: '2026-12-18' },
        })).toEqual({
            attachment_nomor: { cco: '001/CCO', ba_cco_addendum: '002/BA' },
            attachment_tanggal: { cco: '2026-12-18', ba_cco_addendum: null },
        })
        expect(payloadNomorLampiran(null)).toEqual({})
        expect(payloadNomorLampiran(undefined)).toEqual({})
    })

    it('baris export backend dipisah menjadi addendum dan perlu dilengkapi', () => {
        const { addendums, gaps } = petakanBarisExportAddendum([
            {
                id: 5, register_id: null, kontrak_id: 10, pekerjaan: 'Paket A',
                pekerjaans: [{ id: 1, nama_paket: 'Paket A' }], penyedia: 'PT Uji',
                addendum_ke: 1, nomor_addendum: '001/ADD', tanggal_addendum: '2026-12-18',
                jenis_addendum: 'biaya', alasan: 'Volume', nilai_kontrak_sebelum: 100,
                nilai_kontrak_sesudah: 120, tgl_selesai_sebelum: null, tgl_selesai_sesudah: null,
                status: 'disetujui', alasan_penolakan: null, kelengkapan_override: false,
            },
            {
                id: null, register_id: 77, kontrak_id: 11, pekerjaan: 'Paket B',
                pekerjaans: [], penyedia: null,
                addendum_ke: 2, nomor_addendum: '002/ADD', tanggal_addendum: '2026-12-19',
                jenis_addendum: null, alasan: 'Register', nilai_kontrak_sebelum: null,
                nilai_kontrak_sesudah: 200, tgl_selesai_sebelum: null, tgl_selesai_sesudah: null,
                status: 'perlu_dilengkapi', alasan_penolakan: null, kelengkapan_override: false,
            },
        ])
        expect(addendums).toHaveLength(1)
        expect(addendums[0].kontrak?.pekerjaan?.nama_paket).toBe('Paket A')
        expect(gaps).toHaveLength(1)
        expect(gaps[0]).toMatchObject({
            register_id: 77, nomor_register: '002/ADD', nilai: 200, addendum_count: 1,
        })
    })
})

describe('defaultJenisNomorAddendum', () => {
    it('kontrak tender/seleksi berawalan 000.3.3/ menjadi Add-T', () => {
        expect(defaultJenisNomorAddendum({
            spk: '000.3.3/SP/PPK/DISPERKIM-AMS/1/2027',
        })).toBe('Add-T')
        expect(defaultJenisNomorAddendum({
            spk: null,
            sppbj: '000.3.3/SPPBJ/PPK/DISPERKIM-AMS/2/2027',
            spmk: '000.3.3/SPMK/PPK/DISPERKIM-AMS/3/2027',
        })).toBe('Add-T')
    })

    it('kontrak pengadaan langsung dan kontrak lama menjadi Add', () => {
        expect(defaultJenisNomorAddendum({
            spk: '000.3.2/SPK/PPK/DISPERKIM-AMS/4/2027',
        })).toBe('Add')
        expect(defaultJenisNomorAddendum({ spk: '602.4/SPK/PPK/1/2026' })).toBe('Add')
        expect(defaultJenisNomorAddendum({})).toBe('Add')
    })
})

describe('petakanNomorGenerateAddendum', () => {
    it('jumlah generate adalah 1 nomor addendum + 9 nomor lampiran', () => {
        expect(JUMLAH_NOMOR_GENERATE_ADDENDUM).toBe(10)
    })

    it('nomor pertama menjadi nomor addendum, sisanya lampiran sesuai urutan tipe', () => {
        const numbers = Array.from({ length: 10 }, (_, i) => `NOMOR-${i + 1}`)
        const hasil = petakanNomorGenerateAddendum(numbers)
        expect(hasil.nomor_addendum).toBe('NOMOR-1')
        expect(hasil.attachment_nomor).toEqual({
            cco: 'NOMOR-2',
            dokumen_nego_addendum: 'NOMOR-3',
            surat_permohonan_pembahasan: 'NOMOR-4',
            surat_undangan_pembahasan: 'NOMOR-5',
            berita_acara_negosiasi_harga: 'NOMOR-6',
            risalah_rapat_pembahasan: 'NOMOR-7',
            berita_acara_penelitian: 'NOMOR-8',
            ba_cco_addendum: 'NOMOR-9',
            surat_perintah_pelaksanaan: 'NOMOR-10',
        })
    })

    it('nomor kosong dilewati dan hasil kosong tidak mengarang nomor', () => {
        expect(petakanNomorGenerateAddendum([])).toEqual({
            nomor_addendum: null,
            attachment_nomor: {},
        })
        expect(petakanNomorGenerateAddendum(undefined)).toEqual({
            nomor_addendum: null,
            attachment_nomor: {},
        })
        const sebagian = petakanNomorGenerateAddendum(['  ADD-1  ', '', 'NEGO-1'])
        expect(sebagian.nomor_addendum).toBe('ADD-1')
        expect(sebagian.attachment_nomor).toEqual({ dokumen_nego_addendum: 'NEGO-1' })
    })
})
