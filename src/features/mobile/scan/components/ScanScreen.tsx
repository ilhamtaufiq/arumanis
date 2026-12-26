import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
    Home,
    ScanLine,
    Camera,
    Check,
    CloudUpload,
    ChevronDown,
    ChevronUp,
    Download,
    FileDown,
    ImagePlus,
    Loader2,
    RefreshCw,
    RotateCw,
    SwitchCamera,
    Trash2,
    TriangleAlert,
    X,
    Zap,
    ZapOff,
} from 'lucide-react'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { simpanScanKeServer } from '@/features/doc-scan/api'
import { namaBerkasScan } from '@/features/doc-scan/lib/doc-scan-logika'
import { createBerkas } from '@/features/berkas/api'
import { judulDefaultScan, normalkanJudulScan } from '@/features/doc-scan/lib/doc-scan-logika'
import { useOnline } from '../../lib/koneksi'
import { ambilFotoNative, apakahNative, izinKameraNative, kameraNativeTersedia, scanDokumenNative, scanNativeTersedia } from '../../lib/native-shell'
import { GalatScanError, prosesHalamanScan } from '../lib/api-scan'
import {
    deteksiQuad,
    dimensiGambar,
    gerakSudut,
    kompresBerkasScan,
    kompresSumberScan,
    putarJpeg90,
    selisihSidik,
    warpLokal,
} from '../lib/scan-canvas'
import {
    buatPdfJpeg,
    evaluasiJepretOtomatis,
    halamanBerikutUntukProses,
    jedaRetry429,
    LABEL_MODE,
    LABEL_STATUS,
    namaPdfScan,
    STATUS_JEPRET_AWAL,
    sudutInset,
    urutkanSudut,
    type EmpatSudut,
    type ModeScan,
    type StatusHalaman,
    type StatusJepretOtomatis,
} from '../lib/scan-logika'

interface Halaman {
    id: string
    /** Foto jepretan terkompres, disimpan di memori sesi untuk kirim ulang. */
    sumber: Blob
    sumberUrl: string
    hasil: Blob | null
    hasilUrl: string | null
    status: StatusHalaman
    aktif: boolean
    mode: ModeScan
    sumberHasil: 'server' | 'lokal' | null
    totalMs: number | null
    pesanGalat: string | null
    tawarkanLokal: boolean
    /** Sudut dari detektor canvas saat jepret, untuk koreksi manual. */
    sudutAwal: EmpatSudut | null
    /** Corners yang dikirim ulang sesudah koreksi manual. */
    cornersKirim: EmpatSudut | null
    percobaan429: number
    cobaLagiPada?: number
}

let nomorHalaman = 0
function idBaru(): string {
    nomorHalaman += 1
    return `halaman-${Date.now()}-${nomorHalaman}`
}

const MODES: ModeScan[] = ['warna', 'abu', 'hitam-putih']

/**
 * Scan dokumen layar penuh (/m/scan): kamera belakang + garis tepi
 * live, jepret manual/otomatis anti-duplikat, kompres langsung di
 * browser, proses server per halaman di latar belakang (maks 3
 * bersamaan) selagi pengguna lanjut, koreksi 4 sudut, fallback hasil
 * lokal berlabel, Selesai menjadi PDF unduhan lokal, dan Simpan ke
 * server mengunggah PDF gabungan yang sama ke /doc-scan.
 * State halaman hanya sesi ini (memori).
 */
export function ScanScreen() {
    const navigate = useNavigate()
    // Dari detail pekerjaan mobile: ?pekerjaan_id=.. membuat hasil
    // simpan sekaligus jadi berkas pekerjaan itu, lalu kembali ke sana.
    const [pekerjaanId] = useState<number | null>(() => {
        const nilai = Number(new URLSearchParams(window.location.search).get('pekerjaan_id'))
        return Number.isInteger(nilai) && nilai > 0 ? nilai : null
    })
    const online = useOnline()
    const [halaman, setHalaman] = useState<Halaman[]>([])
    const [mode, setMode] = useState<ModeScan>('warna')
    const [otomatis, setOtomatis] = useState(true)
    const [terkunci, setTerkunci] = useState(false)
    const [terdeteksi, setTerdeteksi] = useState(false)
    const [quadLive, setQuadLive] = useState<EmpatSudut | null>(null)
    const [kameraGalat, setKameraGalat] = useState<string | null>(null)
    // APK lama bisa tidak memuat plugin Camera; tombolnya hanya tampil bila ada.
    const [kameraAplikasiTersedia] = useState(() => kameraNativeTersedia())
    const [scanNativeAda] = useState(() => scanNativeTersedia())
    const [senter, setSenter] = useState(false)
    const [senterTersedia, setSenterTersedia] = useState(false)
    const [menghadapBelakang, setMenghadapBelakang] = useState(true)
    const [tampilHalaman, setTampilHalaman] = useState(false)
    const [pratinjauId, setPratinjauId] = useState<string | null>(null)
    const [sudutId, setSudutId] = useState<string | null>(null)
    const [sudahUnduhPdf, setSudahUnduhPdf] = useState(false)
    const [membuatPdf, setMembuatPdf] = useState(false)
    const [dialogSimpan, setDialogSimpan] = useState(false)
    const [judulSimpan, setJudulSimpan] = useState(() => judulDefaultScan(new Date()))
    const [statusSimpan, setStatusSimpan] = useState<'idle' | 'menyimpan' | 'tersimpan' | 'gagal'>('idle')
    const [pesanSimpan, setPesanSimpan] = useState<string | null>(null)
    /** Sidik halaman siap saat terakhir tersimpan; berubah = versi baru belum tersimpan. */
    const [sidikTersimpan, setSidikTersimpan] = useState<string | null>(null)
    const [dimensiVideo, setDimensiVideo] = useState<{ lebar: number; tinggi: number } | null>(null)
    const [pesan, setPesan] = useState<string | null>(null)
    /** 0..1 kestabilan quad menuju jepret otomatis, untuk busur biru tombol jepret. */
    const [progresStabil, setProgresStabil] = useState(0)
    const [menangkap, setMenangkap] = useState(false)

    const videoRef = useRef<HTMLVideoElement | null>(null)
    const streamRef = useRef<MediaStream | null>(null)
    const canvasDeteksiRef = useRef<HTMLCanvasElement | null>(null)
    const halamanRef = useRef<Halaman[]>([])
    halamanRef.current = halaman
    const modeRef = useRef(mode)
    modeRef.current = mode
    const otomatisRef = useRef(otomatis)
    otomatisRef.current = otomatis
    const statusJepretRef = useRef<StatusJepretOtomatis>(STATUS_JEPRET_AWAL)
    const quadRef = useRef<EmpatSudut | null>(null)
    /** Sasaran garis sudut dari detektor; tampilan mengejarnya halus per frame. */
    const quadSasaranRef = useRef<EmpatSudut | null>(null)
    const quadTampilRef = useRef<EmpatSudut | null>(null)
    const stabilSejakRef = useRef<number | null>(null)
    const sidikJepretRef = useRef<Uint8Array | null>(null)
    const sidikTerakhirRef = useRef<Uint8Array | null>(null)
    const fotoUlangIdRef = useRef<string | null>(null)
    const jepretSibukRef = useRef(false)
    /** Penjaga anti-simpan-ganda saat unggahan berjalan. */
    const menyimpanRef = useRef(false)
    const inputBerkasRef = useRef<HTMLInputElement | null>(null)

    const ubahHalaman = useCallback((id: string, ubah: Partial<Halaman>) => {
        setHalaman((daftar) => daftar.map((h) => (h.id === id ? { ...h, ...ubah } : h)))
    }, [])

    /* ---------- antrean proses server ---------- */

    const jalankanAntrean = useCallback(() => {
        const ids = halamanBerikutUntukProses(halamanRef.current, Date.now())
        for (const id of ids) {
            void prosesSatu(id)
        }
        // prosesSatu stabil lewat ref di bawah
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const prosesSatu = useCallback(
        async (id: string) => {
            const awal = halamanRef.current.find((h) => h.id === id)
            if (!awal || awal.aktif) return
            ubahHalaman(id, { aktif: true, status: 'memproses' })
            try {
                const hasil = await prosesHalamanScan(
                    awal.sumber,
                    awal.mode,
                    awal.cornersKirim ?? undefined,
                )
                const lama = halamanRef.current.find((h) => h.id === id)
                if (lama?.hasilUrl) URL.revokeObjectURL(lama.hasilUrl)
                ubahHalaman(id, {
                    aktif: false,
                    status: 'selesai',
                    hasil: hasil.jpeg,
                    hasilUrl: URL.createObjectURL(hasil.jpeg),
                    sumberHasil: 'server',
                    totalMs: hasil.totalMs,
                    pesanGalat: null,
                    tawarkanLokal: false,
                    percobaan429: 0,
                    sudutAwal: hasil.sudut ?? awal.sudutAwal,
                })
                setSudahUnduhPdf(false)
            } catch (e) {
                const galat = e instanceof GalatScanError ? e : null
                const jenis = galat?.galat.jenis
                if (jenis === 'rate-limit') {
                    const percobaan = awal.percobaan429 + 1
                    const jeda = jedaRetry429(percobaan)
                    if (jeda !== null) {
                        ubahHalaman(id, {
                            aktif: false,
                            status: 'mengunggah',
                            percobaan429: percobaan,
                            cobaLagiPada: Date.now() + jeda,
                            pesanGalat: galat?.galat.pesan ?? null,
                        })
                        window.setTimeout(() => jalankanAntrean(), jeda + 50)
                        return
                    }
                }
                if (jenis === 'dokumen-tidak-terdeteksi' && awal.sudutAwal) {
                    // Detektor live sudah menemukan kertasnya; pakai
                    // sudut itu untuk warp lokal, jangan minta koreksi.
                    try {
                        const blob = await warpLokal(awal.sumber, awal.sudutAwal, awal.mode)
                        ubahHalaman(id, {
                            aktif: false,
                            status: 'selesai',
                            hasil: blob,
                            hasilUrl: URL.createObjectURL(blob),
                            sumberHasil: 'lokal',
                            totalMs: null,
                            pesanGalat: null,
                            tawarkanLokal: false,
                            percobaan429: 0,
                        })
                        setSudahUnduhPdf(false)
                        return
                    } catch {
                        // jatuh ke perlu-sudut di bawah
                    }
                }
                ubahHalaman(id, {
                    aktif: false,
                    status: jenis === 'dokumen-tidak-terdeteksi' ? 'perlu-sudut' : 'gagal',
                    pesanGalat: galat?.galat.pesan ?? 'Halaman gagal diproses. Coba lagi.',
                    tawarkanLokal: galat?.galat.tawarkanLokal ?? true,
                    percobaan429: 0,
                })
            } finally {
                // Beri ruang halaman berikutnya dalam antrean.
                window.setTimeout(() => jalankanAntrean(), 0)
            }
        },
        [jalankanAntrean, ubahHalaman],
    )
    const prosesSatuRef = useRef(prosesSatu)
    prosesSatuRef.current = prosesSatu

    const antrekan = useCallback(
        (id: string, ubah: Partial<Halaman> = {}) => {
            ubahHalaman(id, {
                status: 'mengunggah',
                pesanGalat: null,
                cobaLagiPada: undefined,
                ...ubah,
            })
            window.setTimeout(() => {
                const ids = halamanBerikutUntukProses(halamanRef.current, Date.now())
                for (const berikutnya of ids) void prosesSatuRef.current(berikutnya)
            }, 0)
        },
        [ubahHalaman],
    )

    /* ---------- tambah halaman ---------- */

    const tambahHalaman = useCallback(
        (sumber: Blob, sudutAwal: EmpatSudut | null) => {
            const gantiId = fotoUlangIdRef.current
            fotoUlangIdRef.current = null
            if (gantiId && halamanRef.current.some((h) => h.id === gantiId)) {
                const lama = halamanRef.current.find((h) => h.id === gantiId)
                if (lama) {
                    URL.revokeObjectURL(lama.sumberUrl)
                    if (lama.hasilUrl) URL.revokeObjectURL(lama.hasilUrl)
                }
                ubahHalaman(gantiId, {
                    sumber,
                    sumberUrl: URL.createObjectURL(sumber),
                    hasil: null,
                    hasilUrl: null,
                    mode: modeRef.current,
                    sumberHasil: null,
                    totalMs: null,
                    sudutAwal,
                    cornersKirim: null,
                    percobaan429: 0,
                })
                antrekan(gantiId)
                return gantiId
            }
            const halamanBaru: Halaman = {
                id: idBaru(),
                sumber,
                sumberUrl: URL.createObjectURL(sumber),
                hasil: null,
                hasilUrl: null,
                status: 'mengunggah',
                aktif: false,
                mode: modeRef.current,
                sumberHasil: null,
                totalMs: null,
                pesanGalat: null,
                tawarkanLokal: false,
                sudutAwal,
                cornersKirim: null,
                percobaan429: 0,
            }
            setHalaman((daftar) => [...daftar, halamanBaru])
            setSudahUnduhPdf(false)
            window.setTimeout(() => {
                const ids = halamanBerikutUntukProses(halamanRef.current, Date.now())
                for (const berikutnya of ids) void prosesSatuRef.current(berikutnya)
            }, 0)
            return halamanBaru.id
        },
        [antrekan, ubahHalaman],
    )

    const jepret = useCallback(async () => {
        const video = videoRef.current
        if (!video || video.videoWidth === 0 || jepretSibukRef.current) return
        jepretSibukRef.current = true
        setMenangkap(true)
        window.setTimeout(() => setMenangkap(false), 900)
        try {
            const sudut = quadRef.current
            const blob = await kompresSumberScan(video, video.videoWidth, video.videoHeight)
            sidikJepretRef.current = sidikTerakhirRef.current
            statusJepretRef.current = { terkunci: true, hilangSejak: null }
            setTerkunci(true)
            tambahHalaman(blob, sudut)
            // Ala Adobe Scan: tetap di kamera, badge thumbnail naik;
            // ketuk thumbnail untuk hasil/edit, jepret lagi untuk
            // halaman berikutnya.
        } catch {
            setPesan('Jepretan gagal diolah. Coba lagi.')
        } finally {
            jepretSibukRef.current = false
        }
    }, [tambahHalaman])
    const jepretRef = useRef(jepret)
    jepretRef.current = jepret

    /* ---------- kamera + detektor live ---------- */

    useEffect(() => {
        // Scanner native ML Kit yang memegang kamera; kamera web tidak
        // dinyalakan sama sekali agar tidak rebutan dan tidak muncul
        // overlay play di belakang scanner.
        if (scanNativeAda) return
        let berhenti = false
        let wakeLock: { release: () => Promise<void> } | null = null
        const mulai = async () => {
            if (!navigator.mediaDevices?.getUserMedia) {
                setKameraGalat('Kamera langsung tidak tersedia di browser ini. Ambil foto lewat tombol pilih foto.')
                return
            }
            try {
                // Di shell Android, izin runtime kamera harus diberikan
                // dulu lewat plugin; getUserMedia WebView gagal tanpanya.
                const izinDiberikan = await izinKameraNative()
                if (!izinDiberikan) {
                    throw new Error('Izin kamera ditolak')
                }
                let stream: MediaStream
                try {
                    stream = await navigator.mediaDevices.getUserMedia({
                        video: {
                            facingMode: menghadapBelakang ? { ideal: 'environment' } : { ideal: 'user' },
                            width: { ideal: 2560 },
                            height: { ideal: 1440 },
                        },
                        audio: false,
                    })
                } catch {
                    // Sebagian WebView menolak constraint resolusi tinggi;
                    // coba sekali lagi dengan constraint paling longgar.
                    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
                }
                if (berhenti) {
                    stream.getTracks().forEach((t) => t.stop())
                    return
                }
                streamRef.current = stream
                setKameraGalat(null)
                setSenter(false)
                const track = stream.getVideoTracks()[0]
                const kemampuan = (track?.getCapabilities?.() ?? {}) as { torch?: boolean }
                setSenterTersedia(Boolean(kemampuan.torch))
                if (videoRef.current) {
                    videoRef.current.srcObject = stream
                    await videoRef.current.play().catch(() => undefined)
                }
            } catch (galat) {
                if (!berhenti) {
                    const namaGalat = galat instanceof Error ? galat.name : ''
                    const rincian = namaGalat && namaGalat !== 'Error' ? ` (${namaGalat})` : ''
                    setKameraGalat(
                        apakahNative()
                            ? `Kamera langsung tidak bisa dibuka di aplikasi ini${rincian}. Izinkan akses kamera untuk aplikasi arumanis di pengaturan HP, atau ambil foto dokumen lewat tombol Ambil foto — hasilnya tetap diproses server.`
                            : `Kamera tidak bisa dibuka atau izin ditolak${rincian}. Izinkan akses kamera, atau ambil foto lewat tombol Ambil foto.`,
                    )
                }
            }
        }
        void mulai()
        const nav = navigator as Navigator & {
            wakeLock?: { request: (jenis: string) => Promise<{ release: () => Promise<void> }> }
        }
        nav.wakeLock
            ?.request('screen')
            .then((kunci) => {
                wakeLock = kunci
            })
            .catch(() => undefined)
        return () => {
            berhenti = true
            streamRef.current?.getTracks().forEach((t) => t.stop())
            streamRef.current = null
            void wakeLock?.release().catch(() => undefined)
        }
    }, [menghadapBelakang, scanNativeAda])

    useEffect(() => {
        if (scanNativeAda) return
        if (!canvasDeteksiRef.current) canvasDeteksiRef.current = document.createElement('canvas')
        const timer = window.setInterval(() => {
            const video = videoRef.current
            if (!video || video.videoWidth === 0 || tampilHalaman) return
            const hasil = deteksiQuad(
                video,
                video.videoWidth,
                video.videoHeight,
                canvasDeteksiRef.current as HTMLCanvasElement,
            )
            if (!hasil) return
            sidikTerakhirRef.current = hasil.sidik
            const sekarang = Date.now()
            const quad = hasil.sudut
            if (quad && gerakSudut(quadRef.current, quad) < 0.012) {
                if (stabilSejakRef.current === null) stabilSejakRef.current = sekarang
            } else {
                stabilSejakRef.current = quad ? sekarang : null
            }
            quadRef.current = quad
            quadSasaranRef.current = quad
            if (!quad) {
                quadTampilRef.current = null
                setQuadLive(null)
            }
            setTerdeteksi(Boolean(quad))
            setProgresStabil(
                otomatisRef.current && quad && !statusJepretRef.current.terkunci && stabilSejakRef.current
                    ? Math.min(1, (sekarang - stabilSejakRef.current) / 600)
                    : 0,
            )
            if (otomatisRef.current) {
                const evaluasi = evaluasiJepretOtomatis(statusJepretRef.current, {
                    sekarang,
                    adaQuad: Boolean(quad),
                    stabilMs: stabilSejakRef.current ? sekarang - stabilSejakRef.current : 0,
                    berubahSignifikan: selisihSidik(sidikJepretRef.current, hasil.sidik) > 18,
                })
                statusJepretRef.current = evaluasi.status
                setTerkunci(evaluasi.status.terkunci)
                if (evaluasi.jepret) void jepretRef.current()
            }
        }, 90)
        return () => window.clearInterval(timer)
    }, [tampilHalaman, scanNativeAda])

    // Garis sudut mengejar sasaran detektor per frame (lerp), jadi
    // menempel ke kertas dengan halus seperti Adobe Scan, tidak
    // melompat mengikuti irama deteksi.
    useEffect(() => {
        let raf = 0
        const langkah = () => {
            const sasaran = quadSasaranRef.current
            const tampil = quadTampilRef.current
            if (sasaran) {
                const berikut = tampil
                    ? sasaran.map((t, i) => ({
                          x: tampil[i].x + (t.x - tampil[i].x) * 0.35,
                          y: tampil[i].y + (t.y - tampil[i].y) * 0.35,
                      }))
                    : sasaran
                quadTampilRef.current = berikut
                setQuadLive(berikut)
            }
            raf = window.requestAnimationFrame(langkah)
        }
        raf = window.requestAnimationFrame(langkah)
        return () => window.cancelAnimationFrame(raf)
    }, [])

    // Elemen video lepas saat daftar halaman tampil; pasang lagi stream
    // yang sama saat kembali ke kamera (tambah halaman / foto ulang),
    // kalau tidak kamera tampil hitam padahal stream masih hidup.
    useEffect(() => {
        if (tampilHalaman) return
        const video = videoRef.current
        const stream = streamRef.current
        if (video && stream && video.srcObject !== stream) {
            video.srcObject = stream
            void video.play().catch(() => undefined)
        }
        // Halaman baru boleh dijepret otomatis lagi.
        statusJepretRef.current = STATUS_JEPRET_AWAL
        sidikJepretRef.current = null
        stabilSejakRef.current = null
        setTerkunci(false)
    }, [tampilHalaman])

    const alihkanSenter = async () => {
        const track = streamRef.current?.getVideoTracks()[0]
        if (!track) return
        try {
            await track.applyConstraints({
                advanced: [{ torch: !senter } as MediaTrackConstraintSet],
            })
            setSenter(!senter)
        } catch {
            setSenterTersedia(false)
        }
    }

    /* ---------- berkas / kamera native ---------- */

    const terimaBerkas = async (daftar: FileList | null) => {
        if (!daftar) return
        for (const file of Array.from(daftar)) {
            if (!file.type.startsWith('image/')) continue
            try {
                const blob = await kompresBerkasScan(file)
                tambahHalaman(blob, null)
            } catch {
                setPesan('Salah satu foto tidak bisa dibaca.')
            }
        }
    }

    /** Halaman dari scanner native sudah lurus: langsung selesai. */
    const tambahHalamanSelesai = (blob: Blob) => {
        const halamanBaru: Halaman = {
            id: idBaru(),
            sumber: blob,
            sumberUrl: URL.createObjectURL(blob),
            hasil: blob,
            hasilUrl: URL.createObjectURL(blob),
            status: 'selesai',
            aktif: false,
            mode: modeRef.current,
            sumberHasil: 'lokal',
            totalMs: null,
            pesanGalat: null,
            tawarkanLokal: false,
            sudutAwal: null,
            cornersKirim: null,
            percobaan429: 0,
        }
        setHalaman((daftar) => [...daftar, halamanBaru])
        setSudahUnduhPdf(false)
        return halamanBaru.id
    }

    const scanNative = async () => {
        try {
            const blobs = await scanDokumenNative()
            if (blobs.length === 0) return
            let idTerakhir = ''
            for (const blob of blobs) idTerakhir = tambahHalamanSelesai(blob)
            setTampilHalaman(true)
            setPratinjauId(idTerakhir)
        } catch {
            setPesan('Scanner native gagal dibuka. Pakai kamera di layar ini.')
        }
    }
    const scanNativeRef = useRef(scanNative)
    scanNativeRef.current = scanNative

    // Di APK dengan plugin ML Kit, masuk layar scan langsung membuka
    // scanner native; kamera web di belakangnya jadi cadangan.
    useEffect(() => {
        if (scanNativeAda) void scanNativeRef.current()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const jepretNative = async () => {
        try {
            const file = await ambilFotoNative()
            if (!file) return
            const blob = await kompresBerkasScan(file)
            tambahHalaman(blob, null)
        } catch (e) {
            // ambilFotoNative sudah berbahasa Indonesia; galat lain
            // (mis. kompres) jangan ditampilkan mentah ke pengguna.
            const pesan = e instanceof Error ? e.message : ''
            setPesan(
                /^(Izin kamera|Kamera aplikasi|Kamera tidak bisa|Foto dari kamera)/.test(pesan)
                    ? pesan
                    : 'Kamera tidak bisa dibuka. Ambil foto lewat tombol Ambil foto.',
            )
        }
    }

    /* ---------- kelola halaman ---------- */

    const hapusHalaman = (id: string) => {
        const target = halamanRef.current.find((h) => h.id === id)
        if (target) {
            URL.revokeObjectURL(target.sumberUrl)
            if (target.hasilUrl) URL.revokeObjectURL(target.hasilUrl)
        }
        setHalaman((daftar) => daftar.filter((h) => h.id !== id))
        if (pratinjauId === id) setPratinjauId(null)
    }

    const pindahHalaman = (id: string, arah: -1 | 1) => {
        setHalaman((daftar) => {
            const indeks = daftar.findIndex((h) => h.id === id)
            const tujuan = indeks + arah
            if (indeks < 0 || tujuan < 0 || tujuan >= daftar.length) return daftar
            const salinan = [...daftar]
            ;[salinan[indeks], salinan[tujuan]] = [salinan[tujuan], salinan[indeks]]
            return salinan
        })
    }

    const putarHalaman = async (h: Halaman) => {
        try {
            const sumberBaru = await putarJpeg90(h.sumber)
            const hasilBaru = h.hasil ? await putarJpeg90(h.hasil) : null
            URL.revokeObjectURL(h.sumberUrl)
            if (h.hasilUrl) URL.revokeObjectURL(h.hasilUrl)
            ubahHalaman(h.id, {
                sumber: sumberBaru,
                sumberUrl: URL.createObjectURL(sumberBaru),
                hasil: hasilBaru,
                hasilUrl: hasilBaru ? URL.createObjectURL(hasilBaru) : null,
                sudutAwal: null,
                cornersKirim: null,
            })
            setSudahUnduhPdf(false)
        } catch {
            setPesan('Halaman gagal diputar.')
        }
    }

    const gantiModeHalaman = (h: Halaman, modeBaru: ModeScan) => {
        if (modeBaru === h.mode && h.status === 'selesai') return
        antrekan(h.id, { mode: modeBaru, percobaan429: 0 })
    }

    const pakaiHasilLokal = async (h: Halaman, sudut?: EmpatSudut) => {
        try {
            const blob = await warpLokal(h.sumber, sudut ?? h.sudutAwal ?? sudutInset(), h.mode)
            if (h.hasilUrl) URL.revokeObjectURL(h.hasilUrl)
            ubahHalaman(h.id, {
                status: 'selesai',
                hasil: blob,
                hasilUrl: URL.createObjectURL(blob),
                sumberHasil: 'lokal',
                totalMs: null,
                pesanGalat: null,
                tawarkanLokal: false,
            })
            setSudahUnduhPdf(false)
            setSudutId(null)
        } catch {
            setPesan('Hasil lokal gagal dibuat. Coba atur sudut lagi.')
        }
    }

    const unduhJpg = (h: Halaman, nomor: number) => {
        if (!h.hasilUrl) return
        const a = document.createElement('a')
        a.href = h.hasilUrl
        a.download = `scan-arumanis-halaman-${nomor}.jpg`
        a.click()
    }

    /* ---------- selesai PDF / simpan ke server ---------- */

    const halamanSiap = halaman.filter((h) => h.status === 'selesai' && h.hasil)
    const sidikSiap = halamanSiap.map((h) => `${h.id}:${h.hasil?.size ?? 0}`).join('|')
    const tersimpanAktual = statusSimpan === 'tersimpan' && sidikTersimpan === sidikSiap && sidikSiap !== ''

    /**
     * PDF gabungan dari halaman selesai — berkas yang sama persis untuk
     * unduhan lokal (Selesai) dan unggahan Simpan ke server.
     */
    const buatPdfGabungan = async (): Promise<{ pdf: Blob; jumlahHalaman: number; sidik: string } | null> => {
        if (halamanSiap.length === 0) {
            setPesan('Belum ada halaman selesai untuk dijadikan PDF.')
            return null
        }
        const halamanPdf = []
        for (const h of halamanSiap) {
            const hasil = h.hasil as Blob
            const dimensi = await dimensiGambar(hasil)
            halamanPdf.push({
                jpeg: new Uint8Array(await hasil.arrayBuffer()),
                lebarPx: dimensi.lebar,
                tinggiPx: dimensi.tinggi,
            })
        }
        const pdf = buatPdfJpeg(halamanPdf)
        return {
            pdf: new Blob([pdf.buffer as ArrayBuffer], { type: 'application/pdf' }),
            jumlahHalaman: halamanSiap.length,
            sidik: sidikSiap,
        }
    }

    const selesaiPdf = async () => {
        const belum = halaman.length - halamanSiap.length
        if (halamanSiap.length === 0) {
            setPesan('Belum ada halaman selesai untuk dijadikan PDF.')
            return
        }
        if (belum > 0) {
            const lanjut = window.confirm(
                `${belum} halaman belum selesai atau gagal dan tidak ikut PDF. Lanjut membuat PDF dari ${halamanSiap.length} halaman selesai?`,
            )
            if (!lanjut) return
        }
        setMembuatPdf(true)
        try {
            const gabungan = await buatPdfGabungan()
            if (!gabungan) return
            const url = URL.createObjectURL(gabungan.pdf)
            const a = document.createElement('a')
            a.href = url
            a.download = namaPdfScan(new Date())
            a.click()
            window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
            setSudahUnduhPdf(true)
            setPesan(
                tersimpanAktual
                    ? 'PDF terunduh dan sudah tersimpan di server.'
                    : 'PDF terunduh. Halaman scan hanya tersimpan di sesi ini, atau simpan ke server.',
            )
        } catch {
            setPesan('PDF gagal dibuat. Coba lagi.')
        } finally {
            setMembuatPdf(false)
        }
    }

    const bukaDialogSimpan = () => {
        if (menyimpanRef.current) return
        if (halamanSiap.length === 0) {
            setPesan('Belum ada halaman selesai untuk disimpan ke server.')
            return
        }
        setJudulSimpan((lama) => lama || judulDefaultScan(new Date()))
        setPesanSimpan(null)
        if (statusSimpan !== 'tersimpan') setStatusSimpan('idle')
        setDialogSimpan(true)
    }

    const simpanKeServer = async () => {
        // Anti-simpan-ganda: tekanan berulang saat proses berjalan diabaikan.
        if (menyimpanRef.current) return
        menyimpanRef.current = true
        setStatusSimpan('menyimpan')
        setPesanSimpan(null)
        try {
            const gabungan = await buatPdfGabungan()
            if (!gabungan) {
                setStatusSimpan('gagal')
                setPesanSimpan('Belum ada halaman selesai untuk disimpan ke server.')
                return
            }
            const judul = normalkanJudulScan(judulSimpan, new Date())
            // Konteks pekerjaan: simpan hanya sebagai berkas pekerjaan,
            // tidak dobel di Hasil Scan.
            const tersimpan = pekerjaanId
                ? { judul }
                : await simpanScanKeServer(gabungan.pdf, judul, gabungan.jumlahHalaman)
            if (pekerjaanId) {
                const form = new FormData()
                form.append('pekerjaan_id', String(pekerjaanId))
                form.append('jenis_dokumen', judul)
                form.append('file', gabungan.pdf, namaBerkasScan(judul))
                await createBerkas(form)
            }
            setJudulSimpan(tersimpan.judul || judul)
            setSidikTersimpan(gabungan.sidik)
            setStatusSimpan('tersimpan')
            setDialogSimpan(false)
            if (pekerjaanId) {
                void navigate({ to: '/m/proyek/$id' as never, params: { id: String(pekerjaanId) } as never })
                return
            }
            setPesan(`Tersimpan ke server sebagai “${tersimpan.judul || judul}”.`)
        } catch (e) {
            setStatusSimpan('gagal')
            setPesanSimpan(getApiErrorMessage(e, 'Gagal menyimpan ke server. Coba lagi.'))
        } finally {
            menyimpanRef.current = false
        }
    }

    /* ---------- keluar ---------- */

    useEffect(() => {
        if (halaman.length === 0 || sudahUnduhPdf || tersimpanAktual) return
        const sebelumKeluar = (e: BeforeUnloadEvent) => {
            e.preventDefault()
        }
        window.addEventListener('beforeunload', sebelumKeluar)
        return () => window.removeEventListener('beforeunload', sebelumKeluar)
    }, [halaman.length, sudahUnduhPdf, tersimpanAktual])

    const keluar = () => {
        if (halaman.length > 0 && !sudahUnduhPdf && !tersimpanAktual) {
            const lanjut = window.confirm(
                'Halaman scan belum diunduh sebagai PDF atau disimpan ke server dan hanya ada di sesi ini. Keluar sekarang?',
            )
            if (!lanjut) return
        }
        if (pekerjaanId) {
            void navigate({ to: '/m/proyek/$id' as never, params: { id: String(pekerjaanId) } as never })
        } else {
            void navigate({ to: '/m' as never })
        }
    }

    const jumlahSelesai = halaman.filter((h) => h.status === 'selesai').length
    const pratinjau = halaman.find((h) => h.id === pratinjauId) ?? null
    const halamanSudut = halaman.find((h) => h.id === sudutId) ?? null

    return (
        <div className="fixed inset-0 z-50 flex flex-col bg-black text-white" style={{ overscrollBehavior: 'none' }}>
            {pesan ? (
                <div
                    className="absolute inset-x-3 z-20 flex items-start gap-2 rounded-xl bg-black/70 px-3 py-2 text-sm"
                    style={{ top: 'calc(4rem + env(safe-area-inset-top))' }}
                >
                    <p className="flex-1">{pesan}</p>
                    <button type="button" onClick={() => setPesan(null)} aria-label="Tutup pesan" className="grid h-7 w-7 place-items-center">
                        <X className="h-4 w-4" aria-hidden />
                    </button>
                </div>
            ) : null}

            {tampilHalaman ? (
                <DaftarHalaman
                    halaman={halaman}
                    onTutup={() => setTampilHalaman(false)}
                    onPratinjau={setPratinjauId}
                    onPindah={pindahHalaman}
                    onHapus={hapusHalaman}
                    onPutar={(h) => void putarHalaman(h)}
                    onUnduh={unduhJpg}
                    onCobaLagi={(h) => antrekan(h.id, { percobaan429: 0, cornersKirim: h.cornersKirim })}
                    onSudut={setSudutId}
                    onLokal={(h) => void pakaiHasilLokal(h)}
                    onMode={gantiModeHalaman}
                    onFotoUlang={(h) => {
                        fotoUlangIdRef.current = h.id
                        setTampilHalaman(false)
                        setPesan('Jepret ulang untuk mengganti halaman ini.')
                    }}
                />
            ) : (
                <>
                    {/* Kamera */}
                    <div className="absolute inset-0 overflow-hidden bg-black">
                        {!scanNativeAda ? (
                        <video
                            ref={videoRef}
                            playsInline
                            muted
                            onLoadedMetadata={(e) =>
                                setDimensiVideo({ lebar: e.currentTarget.videoWidth, tinggi: e.currentTarget.videoHeight })
                            }
                            className="absolute inset-0 h-full w-full object-cover"
                        />
                        ) : null}
                        {quadLive && dimensiVideo ? (
                            <svg
                                className="pointer-events-none absolute inset-0 h-full w-full"
                                viewBox={`0 0 ${dimensiVideo.lebar} ${dimensiVideo.tinggi}`}
                                preserveAspectRatio="xMidYMid slice"
                                aria-hidden
                            >
                                <polygon
                                    points={quadLive
                                        .map((t) => `${t.x * dimensiVideo.lebar},${t.y * dimensiVideo.tinggi}`)
                                        .join(' ')}
                                    fill="rgba(26,115,232,0.12)"
                                    stroke="#1a73e8"
                                    strokeWidth={Math.max(3, dimensiVideo.lebar / 240)}
                                    strokeLinejoin="round"
                                />
                                {quadLive.map((t, i) => (
                                    <circle
                                        key={i}
                                        cx={t.x * dimensiVideo.lebar}
                                        cy={t.y * dimensiVideo.tinggi}
                                        r={Math.max(16, dimensiVideo.lebar / 34)}
                                        fill="#1a73e8"
                                        stroke="#ffffff"
                                        strokeWidth={Math.max(3, dimensiVideo.lebar / 320)}
                                    />
                                ))}
                            </svg>
                        ) : !kameraGalat && !scanNativeAda ? (
                            <div className="pointer-events-none absolute inset-[12%_10%]" aria-hidden>
                                <span className="absolute left-0 top-0 h-10 w-10 rounded-tl-lg border-l-4 border-t-4 border-white/50" />
                                <span className="absolute right-0 top-0 h-10 w-10 rounded-tr-lg border-r-4 border-t-4 border-white/50" />
                                <span className="absolute bottom-0 left-0 h-10 w-10 rounded-bl-lg border-b-4 border-l-4 border-white/50" />
                                <span className="absolute bottom-0 right-0 h-10 w-10 rounded-br-lg border-b-4 border-r-4 border-white/50" />
                            </div>
                        ) : null}
                        {!kameraGalat && !scanNativeAda ? (
                            <p
                                className="absolute left-1/2 top-1/2 max-w-[92%] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-black/60 px-5 py-2.5 text-sm text-white"
                                role="status"
                            >
                                {menangkap
                                    ? 'Mengcapture… pegang dengan mantap'
                                    : terkunci && otomatis
                                      ? 'Menunggu halaman berikutnya…'
                                      : terdeteksi
                                        ? otomatis
                                            ? 'Pegang dengan mantap'
                                            : 'Dokumen terdeteksi'
                                        : 'Mencari dokumen…'}
                            </p>
                        ) : null}
                        {/* Overlay atas melayang: tanpa header, video full-bleed */}
                        <div
                            className="absolute inset-x-0 top-0 z-10 flex items-start justify-between bg-gradient-to-b from-black/60 to-transparent px-3 pb-8"
                            style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top))' }}
                        >
                            <button
                                type="button"
                                onClick={keluar}
                                aria-label="Kembali ke Beranda"
                                className="grid h-11 w-11 place-items-center rounded-full bg-black/45 text-white active:bg-black/65"
                            >
                                <Home className="h-6 w-6" aria-hidden />
                            </button>
                            <p className="mt-2 rounded-full bg-black/45 px-3 py-1 text-[11px] text-white/85" role="status">
                                {halaman.length === 0
                                    ? 'arumanis · Dokumen'
                                    : `${jumlahSelesai} dari ${halaman.length} halaman selesai`}
                                {!online ? ' · offline' : ''}
                            </p>
                            <button
                                type="button"
                                onClick={() => setMenghadapBelakang((v) => !v)}
                                aria-label="Ganti kamera"
                                className="grid h-11 w-11 place-items-center rounded-full bg-black/45 text-white active:bg-black/65"
                            >
                                <SwitchCamera className="h-6 w-6" aria-hidden />
                            </button>
                        </div>
                        {kameraGalat ? (
                            <div className="absolute inset-x-6 top-[22%] rounded-2xl bg-black/75 p-3.5 text-center">
                                <TriangleAlert className="mx-auto h-5 w-5 text-amber-300" aria-hidden />
                                <p className="mt-1.5 text-sm">{kameraGalat}</p>
                                <div className="mt-3 flex flex-col gap-2">
                                    <button
                                        type="button"
                                        onClick={() => inputBerkasRef.current?.click()}
                                        className="min-h-12 w-full rounded-full bg-white px-4 text-sm font-bold text-black"
                                    >
                                        Ambil foto
                                    </button>
                                    {kameraAplikasiTersedia ? (
                                        <button
                                            type="button"
                                            onClick={() => void jepretNative()}
                                            className="min-h-11 w-full rounded-full bg-white/20 px-4 text-sm font-bold"
                                        >
                                            Kamera aplikasi
                                        </button>
                                    ) : null}
                                </div>
                            </div>
                        ) : null}

                        {/* Overlay bawah: strip mode + kontrol di atas video */}
                        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/55 to-transparent pt-10">
                    {scanNativeAda ? (
                        <div className="px-6 pb-2 pt-16 text-center">
                            <p className="text-sm text-white/80">
                                {halaman.length === 0
                                    ? 'Scanner dokumen Google siap. Ketuk tombol di bawah untuk mulai.'
                                    : `${halaman.length} halaman terkumpul. Scan lagi atau lihat hasilnya.`}
                            </p>
                            <button
                                type="button"
                                onClick={() => void scanNative()}
                                className="mx-auto mt-4 flex min-h-14 items-center gap-2 rounded-full bg-[#1a73e8] px-7 text-base font-bold text-white"
                            >
                                <ScanLine className="h-5 w-5" aria-hidden /> Scan dokumen
                            </button>
                            {halaman.length > 0 ? (
                                <button
                                    type="button"
                                    onClick={() => setTampilHalaman(true)}
                                    className="mx-auto mt-3 flex min-h-11 items-center rounded-full bg-white/15 px-5 text-sm font-semibold text-white"
                                >
                                    Lihat {halaman.length} halaman
                                </button>
                            ) : null}
                        </div>
                    ) : null}
                    {!scanNativeAda ? <>
                    {/* Strip mode hasil: yang aktif biru, bisa digeser/diketuk */}
                    <div
                        className="flex items-center justify-center gap-7 overflow-x-auto px-4 py-3"
                        role="group"
                        aria-label="Mode hasil scan"
                    >
                        {MODES.map((m) => (
                            <button
                                key={m}
                                type="button"
                                onClick={() => setMode(m)}
                                aria-pressed={mode === m}
                                aria-label={`Mode ${LABEL_MODE[m]}`}
                                className={`min-h-11 shrink-0 whitespace-nowrap px-1 text-[15px] ${
                                    mode === m ? 'font-semibold text-[#4da3ff]' : 'text-white'
                                }`}
                            >
                                {m === 'warna' ? 'Dokumen' : LABEL_MODE[m]}
                            </button>
                        ))}
                    </div>

                    {/* Baris kontrol bawah hitam ala referensi */}
                    <div
                        className="px-4 pt-1"
                        style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
                    >
                        <div className="flex items-center justify-between">
                            <button
                                type="button"
                                onClick={() => inputBerkasRef.current?.click()}
                                aria-label="Ambil banyak foto sekaligus dari galeri atau kamera"
                                className="grid h-12 w-12 place-items-center rounded-full text-white active:bg-white/15"
                            >
                                <ImagePlus className="h-7 w-7" aria-hidden />
                            </button>
                            <button
                                type="button"
                                onClick={() => setOtomatis((v) => !v)}
                                aria-pressed={otomatis}
                                aria-label={otomatis ? 'Matikan jepret otomatis' : 'Nyalakan jepret otomatis'}
                                className={`grid h-12 w-12 place-items-center rounded-full active:bg-white/15 ${otomatis ? 'text-[#4da3ff]' : 'text-white/50'}`}
                            >
                                <ScanLine className="h-7 w-7" aria-hidden />
                            </button>
                            <button
                                type="button"
                                onClick={() => void jepret()}
                                disabled={Boolean(kameraGalat)}
                                aria-label="Jepret halaman"
                                className="relative grid h-[76px] w-[76px] shrink-0 place-items-center rounded-full disabled:opacity-40"
                            >
                                <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 76 76" aria-hidden>
                                    <circle cx="38" cy="38" r="34" fill="none" stroke="#ffffff" strokeWidth="4" />
                                    {otomatis && progresStabil > 0 ? (
                                        <circle
                                            cx="38"
                                            cy="38"
                                            r="34"
                                            fill="none"
                                            stroke="#1a73e8"
                                            strokeWidth="5"
                                            strokeLinecap="round"
                                            strokeDasharray={2 * Math.PI * 34}
                                            strokeDashoffset={2 * Math.PI * 34 * (1 - progresStabil)}
                                        />
                                    ) : null}
                                </svg>
                                <span className="h-[58px] w-[58px] rounded-full bg-white/25 active:bg-white" aria-hidden />
                            </button>
                            <button
                                type="button"
                                onClick={() => void alihkanSenter()}
                                disabled={!senterTersedia}
                                aria-label={senter ? 'Matikan senter' : 'Nyalakan senter'}
                                aria-pressed={senter}
                                className={`grid h-12 w-12 place-items-center rounded-full active:bg-white/15 disabled:opacity-35 ${senter ? 'text-amber-300' : 'text-white'}`}
                            >
                                {senter ? <Zap className="h-7 w-7" aria-hidden /> : <ZapOff className="h-7 w-7" aria-hidden />}
                            </button>
                            <button
                                type="button"
                                onClick={() => { setTampilHalaman(true); if (halaman.length > 0) setPratinjauId(halaman[halaman.length - 1].id) }}
                                aria-label={`Lihat ${halaman.length} halaman yang sudah dijepret`}
                                className="relative h-14 w-11 shrink-0 overflow-hidden rounded-md bg-white/20 active:bg-white/30"
                            >
                                {halaman.length > 0 ? (
                                    <img
                                        src={halaman[halaman.length - 1].hasilUrl ?? halaman[halaman.length - 1].sumberUrl}
                                        alt=""
                                        className="h-full w-full object-cover"
                                    />
                                ) : null}
                                {halaman.length > 0 ? (
                                    <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#1a73e8] px-1 text-[11px] font-bold text-white">
                                        {halaman.length}
                                    </span>
                                ) : null}
                                {halaman.some((h) => h.status === 'mengunggah' || h.status === 'memproses') ? (
                                    <span className="absolute inset-0 grid place-items-center bg-black/45">
                                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                                    </span>
                                ) : null}
                            </button>
                        </div>
                        {kameraAplikasiTersedia ? (
                            <button
                                type="button"
                                onClick={() => void jepretNative()}
                                className="mx-auto mt-1 flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-white/85 active:bg-white/15"
                            >
                                <Camera className="h-4 w-4" aria-hidden /> Kamera aplikasi
                            </button>
                        ) : null}
                    </div>
                    </> : null}
                        </div>
                    </div>
                </>
            )}

            <input
                ref={inputBerkasRef}
                type="file"
                accept="image/*"
                capture="environment"
                multiple
                className="hidden"
                aria-label="Pilih foto dokumen"
                onChange={(e) => {
                    void terimaBerkas(e.target.files)
                    e.target.value = ''
                }}
            />

            {dialogSimpan ? (
                <div
                    className="absolute inset-0 z-30 flex items-end justify-center bg-black/70 p-3 sm:items-center"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Simpan hasil scan ke server"
                >
                    <div className="w-full max-w-md rounded-2xl bg-neutral-900 p-4">
                        <h2 className="text-base font-bold">Simpan ke server</h2>
                        <p className="mt-1 text-sm text-white/70">
                            PDF gabungan {halamanSiap.length} halaman selesai
                            {halaman.length > halamanSiap.length
                                ? ` (${halaman.length - halamanSiap.length} halaman belum selesai tidak ikut)`
                                : ''}{' '}
                            disimpan ke akun Anda dan bisa dibuka lagi di /doc-scan.
                        </p>
                        <label className="mt-4 block text-sm font-semibold" htmlFor="judul-simpan-scan">
                            Judul
                        </label>
                        <input
                            id="judul-simpan-scan"
                            type="text"
                            value={judulSimpan}
                            onChange={(e) => setJudulSimpan(e.target.value)}
                            disabled={statusSimpan === 'menyimpan'}
                            className="mt-1.5 min-h-11 w-full rounded-xl border border-white/25 bg-black/40 px-3 text-sm text-white outline-none focus:border-emerald-300 disabled:opacity-50"
                        />
                        {statusSimpan === 'gagal' && pesanSimpan ? (
                            <p className="mt-3 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200" role="alert">
                                {pesanSimpan}
                            </p>
                        ) : null}
                        <div className="mt-4 flex gap-2">
                            <button
                                type="button"
                                onClick={() => setDialogSimpan(false)}
                                disabled={statusSimpan === 'menyimpan'}
                                className="min-h-11 flex-1 rounded-full bg-white/15 px-4 text-sm font-semibold disabled:opacity-40"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={() => void simpanKeServer()}
                                disabled={statusSimpan === 'menyimpan'}
                                className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-400 px-4 text-sm font-bold text-black disabled:opacity-60"
                            >
                                {statusSimpan === 'menyimpan' ? (
                                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                                ) : (
                                    <CloudUpload className="h-4 w-4" aria-hidden />
                                )}
                                {statusSimpan === 'menyimpan'
                                    ? 'Menyimpan…'
                                    : statusSimpan === 'gagal'
                                      ? 'Coba lagi'
                                      : 'Simpan'}
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}

            {pratinjau ? (
                <PratinjauHalaman
                    halaman={pratinjau}
                    nomor={halaman.findIndex((h) => h.id === pratinjau.id) + 1}
                    onTutup={() => setPratinjauId(null)}
                    onPutar={() => void putarHalaman(pratinjau)}
                    onUnduh={() => unduhJpg(pratinjau, halaman.findIndex((h) => h.id === pratinjau.id) + 1)}
                    onMode={(m) => gantiModeHalaman(pratinjau, m)}
                    onSudut={() => setSudutId(pratinjau.id)}
                    onLokal={() => void pakaiHasilLokal(pratinjau)}
                    onCobaLagi={() => antrekan(pratinjau.id, { percobaan429: 0 })}
                    onScanLain={() => {
                        setPratinjauId(null)
                        setTampilHalaman(false)
                        if (scanNativeAda) void scanNative()
                    }}
                    onSimpan={() => {
                        setPratinjauId(null)
                        setTampilHalaman(false)
                        bukaDialogSimpan()
                    }}
                    total={halaman.length}
                    judul={judulSimpan}
                    onJudul={setJudulSimpan}
                    onHapus={() => hapusHalaman(pratinjau.id)}
                    onUrutkan={() => setPratinjauId(null)}
                />
            ) : null}

            {halamanSudut ? (
                <KoreksiSudut
                    halaman={halamanSudut}
                    onTutup={() => setSudutId(null)}
                    onPakaiSudut={(sudut) => {
                        setSudutId(null)
                        antrekan(halamanSudut.id, { cornersKirim: sudut, percobaan429: 0 })
                    }}
                    onPakaiLokal={(sudut) => void pakaiHasilLokal(halamanSudut, sudut)}
                />
            ) : null}
        </div>
    )
}

function keteranganHalaman(h: Halaman): string {
    if (h.status === 'selesai') {
        if (h.sumberHasil === 'lokal') return 'Selesai · hasil lokal'
        return h.totalMs !== null
            ? `Selesai · server ${(h.totalMs / 1000).toFixed(1).replace('.', ',')} dtk`
            : 'Selesai · server'
    }
    return LABEL_STATUS[h.status]
}

function DaftarHalaman(props: {
    halaman: Halaman[]
    onTutup: () => void
    onPratinjau: (id: string) => void
    onPindah: (id: string, arah: -1 | 1) => void
    onHapus: (id: string) => void
    onPutar: (h: Halaman) => void
    onUnduh: (h: Halaman, nomor: number) => void
    onCobaLagi: (h: Halaman) => void
    onSudut: (id: string) => void
    onLokal: (h: Halaman) => void
    onMode: (h: Halaman, m: ModeScan) => void
    onFotoUlang: (h: Halaman) => void
}) {
    return (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6" style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}>
            <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-bold">Halaman ({props.halaman.length})</h2>
                <button type="button" onClick={props.onTutup} className="min-h-11 rounded-full bg-white px-4 text-sm font-bold text-black">
                    + Tambah halaman
                </button>
            </div>
            {props.halaman.length === 0 ? (
                <p className="rounded-2xl bg-white/10 p-4 text-sm text-white/80">Belum ada halaman. Jepret kertas pertama dari kamera.</p>
            ) : (
                <ul className="flex flex-col gap-3">
                    {props.halaman.map((h, i) => (
                        <li key={h.id} className="rounded-2xl bg-white/10 p-3">
                            <div className="flex gap-3">
                                <button type="button" onClick={() => props.onPratinjau(h.id)} className="shrink-0" aria-label={`Pratinjau halaman ${i + 1}`}>
                                    <img src={h.hasilUrl ?? h.sumberUrl} alt="" className="h-28 w-20 rounded-lg bg-white object-cover" />
                                </button>
                                <div className="min-w-0 flex-1">
                                    <p className="font-bold">Halaman {i + 1}</p>
                                    <p className="text-sm text-white/80" role="status">
                                        {h.aktif || h.status === 'mengunggah' || h.status === 'memproses' ? (
                                            <Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" aria-hidden />
                                        ) : null}
                                        {keteranganHalaman(h)} · {LABEL_MODE[h.mode]}
                                    </p>
                                    {h.pesanGalat ? <p className="mt-1 text-sm text-red-300">{h.pesanGalat}</p> : null}
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                        {MODES.map((m) => (
                                            <button
                                                key={m}
                                                type="button"
                                                onClick={() => props.onMode(h, m)}
                                                aria-pressed={h.mode === m}
                                                className={`min-h-9 rounded-full px-2.5 text-xs font-semibold ${h.mode === m ? 'bg-white text-black' : 'bg-white/15'}`}
                                            >
                                                {LABEL_MODE[m]}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                <TombolKecil label="Naik" onClick={() => props.onPindah(h.id, -1)} disabled={i === 0}>
                                    <ChevronUp className="h-4 w-4" aria-hidden />
                                </TombolKecil>
                                <TombolKecil label="Turun" onClick={() => props.onPindah(h.id, 1)} disabled={i === props.halaman.length - 1}>
                                    <ChevronDown className="h-4 w-4" aria-hidden />
                                </TombolKecil>
                                <TombolKecil label="Putar 90°" onClick={() => props.onPutar(h)}>
                                    <RotateCw className="h-4 w-4" aria-hidden />
                                </TombolKecil>
                                <TombolKecil label="Foto ulang" onClick={() => props.onFotoUlang(h)}>
                                    <Camera className="h-4 w-4" aria-hidden />
                                </TombolKecil>
                                {h.hasil ? (
                                    <TombolKecil label="Unduh JPG" onClick={() => props.onUnduh(h, i + 1)}>
                                        <Download className="h-4 w-4" aria-hidden />
                                    </TombolKecil>
                                ) : null}
                                {h.status === 'perlu-sudut' || h.status === 'gagal' ? (
                                    <>
                                        <TombolKecil label="Atur sudut" onClick={() => props.onSudut(h.id)}>
                                            <Check className="h-4 w-4" aria-hidden />
                                        </TombolKecil>
                                        <TombolKecil label="Coba server lagi" onClick={() => props.onCobaLagi(h)}>
                                            <RefreshCw className="h-4 w-4" aria-hidden />
                                        </TombolKecil>
                                        {h.tawarkanLokal ? (
                                            <TombolKecil label="Pakai hasil lokal" onClick={() => props.onLokal(h)}>
                                                <Check className="h-4 w-4" aria-hidden />
                                            </TombolKecil>
                                        ) : null}
                                    </>
                                ) : null}
                                {h.status === 'selesai' && h.sumberHasil === 'lokal' ? (
                                    <TombolKecil label="Coba server lagi" onClick={() => props.onCobaLagi(h)}>
                                        <RefreshCw className="h-4 w-4" aria-hidden />
                                    </TombolKecil>
                                ) : null}
                                <TombolKecil label="Hapus" onClick={() => props.onHapus(h.id)}>
                                    <Trash2 className="h-4 w-4" aria-hidden />
                                </TombolKecil>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

function TombolKecil(props: {
    label: string
    onClick: () => void
    disabled?: boolean
    children: React.ReactNode
}) {
    return (
        <button
            type="button"
            onClick={props.onClick}
            disabled={props.disabled}
            className="flex min-h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/15 px-3 text-xs font-semibold active:bg-white/25 disabled:opacity-35"
        >
            {props.children}
            {props.label}
        </button>
    )
}

function PratinjauHalaman(props: {
    halaman: Halaman
    nomor: number
    onTutup: () => void
    onPutar: () => void
    onUnduh: () => void
    onMode: (m: ModeScan) => void
    onSudut: () => void
    onLokal: () => void
    onCobaLagi: () => void
    onScanLain: () => void
    onSimpan: () => void
    total: number
    judul: string
    onJudul: (j: string) => void
    onHapus: () => void
    onUrutkan: () => void
}) {
    const h = props.halaman
    return (
        <div className="absolute inset-0 z-10 flex flex-col bg-black/95" role="dialog" aria-label={`Pratinjau halaman ${props.nomor}`}>
            <div className="flex items-center gap-2 px-3 py-3" style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}>
                <button type="button" onClick={props.onTutup} aria-label="Tutup pratinjau" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15">
                    <X className="h-5 w-5" aria-hidden />
                </button>
                <div className="min-w-0 flex-1">
                    <input
                        value={props.judul}
                        onChange={(e) => props.onJudul(e.target.value)}
                        placeholder="Judul dokumen"
                        aria-label="Judul dokumen"
                        className="w-full bg-transparent font-bold text-white outline-none placeholder:text-white/50"
                    />
                    <p className="text-xs text-white/70">{keteranganHalaman(h)} · {LABEL_MODE[h.mode]}</p>
                </div>
                <button
                    type="button"
                    onClick={props.onSimpan}
                    disabled={h.status !== 'selesai'}
                    className="min-h-11 shrink-0 rounded-full px-3 text-sm font-bold text-[#4da3ff] disabled:opacity-40"
                >
                    {h.status === 'selesai' ? 'Simpan PDF' : 'Memproses…'}
                </button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto px-3">
                <img src={h.hasilUrl ?? h.sumberUrl} alt={`Hasil scan halaman ${props.nomor}`} className="mx-auto max-h-full rounded-lg bg-white object-contain" />
                {h.pesanGalat ? <p className="mt-2 text-center text-sm text-red-300">{h.pesanGalat}</p> : null}
            </div>
            <p className="mx-auto mt-2 w-fit rounded-full bg-white/15 px-3 py-1 text-xs font-semibold" role="status">
                Halaman {props.nomor} dari {props.total}
            </p>
            <div className="flex gap-1.5 overflow-x-auto px-3 py-3" style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}>
                <TombolKecil label="Scan lain" onClick={props.onScanLain}>
                    <Camera className="h-4 w-4" aria-hidden />
                </TombolKecil>
                <TombolKecil label="Urutkan" onClick={props.onUrutkan}>
                    <ChevronUp className="h-4 w-4" aria-hidden />
                </TombolKecil>
                <TombolKecil label="Crop" onClick={props.onSudut}>
                    <Check className="h-4 w-4" aria-hidden />
                </TombolKecil>
                {MODES.map((m) => (
                    <TombolKecil key={m} label={LABEL_MODE[m]} onClick={() => props.onMode(m)}>
                        {h.mode === m ? <Check className="h-4 w-4" aria-hidden /> : null}
                    </TombolKecil>
                ))}
                <TombolKecil label="Putar 90°" onClick={props.onPutar}>
                    <RotateCw className="h-4 w-4" aria-hidden />
                </TombolKecil>
                {h.hasil ? (
                    <TombolKecil label="Unduh JPG" onClick={props.onUnduh}>
                        <Download className="h-4 w-4" aria-hidden />
                    </TombolKecil>
                ) : null}
                {h.status === 'perlu-sudut' || h.status === 'gagal' ? (
                    <>
                        <TombolKecil label="Atur sudut" onClick={props.onSudut}>
                            <Check className="h-4 w-4" aria-hidden />
                        </TombolKecil>
                        <TombolKecil label="Coba server lagi" onClick={props.onCobaLagi}>
                            <RefreshCw className="h-4 w-4" aria-hidden />
                        </TombolKecil>
                        {h.tawarkanLokal ? (
                            <TombolKecil label="Pakai hasil lokal" onClick={props.onLokal}>
                                <Check className="h-4 w-4" aria-hidden />
                            </TombolKecil>
                        ) : null}
                    </>
                ) : null}
                {h.status === 'selesai' && h.sumberHasil === 'lokal' ? (
                    <TombolKecil label="Coba server lagi" onClick={props.onCobaLagi}>
                        <RefreshCw className="h-4 w-4" aria-hidden />
                    </TombolKecil>
                ) : null}
                <TombolKecil label="Hapus" onClick={props.onHapus}>
                    <Trash2 className="h-4 w-4" aria-hidden />
                </TombolKecil>
            </div>
        </div>
    )
}

/** Koreksi 4 sudut seret di atas foto jepretan. */
function KoreksiSudut(props: {
    halaman: Halaman
    onTutup: () => void
    onPakaiSudut: (sudut: EmpatSudut) => void
    onPakaiLokal: (sudut: EmpatSudut) => void
}) {
    const [sudut, setSudut] = useState<EmpatSudut>(
        () => props.halaman.sudutAwal ?? props.halaman.cornersKirim ?? sudutInset(),
    )
    const wadahRef = useRef<HTMLDivElement | null>(null)
    const seretRef = useRef<number | null>(null)

    const posisiDariPointer = (e: React.PointerEvent) => {
        const rect = wadahRef.current?.getBoundingClientRect()
        if (!rect) return null
        return {
            x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
            y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
        }
    }

    return (
        <div className="absolute inset-0 z-20 flex flex-col bg-black/95" role="dialog" aria-label="Atur empat sudut kertas">
            <div className="px-3 py-3" style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}>
                <p className="font-bold">Atur empat sudut kertas</p>
                <p className="text-xs text-white/70">Seret titik ke sudut kertas, lalu pakai sudut ini.</p>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center px-3">
                <div
                    ref={wadahRef}
                    className="relative max-h-full touch-none select-none"
                    onPointerMove={(e) => {
                        if (seretRef.current === null) return
                        const pos = posisiDariPointer(e)
                        if (!pos) return
                        const indeks = seretRef.current
                        setSudut((lama) => {
                            const salinan = [...lama] as EmpatSudut
                            salinan[indeks] = pos
                            return salinan
                        })
                    }}
                    onPointerUp={() => {
                        seretRef.current = null
                    }}
                    onPointerCancel={() => {
                        seretRef.current = null
                    }}
                >
                    <img src={props.halaman.sumberUrl} alt="Foto jepretan untuk koreksi sudut" className="max-h-[62dvh] w-auto rounded-lg" draggable={false} />
                    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                        <polygon
                            points={sudut.map((t) => `${t.x * 100},${t.y * 100}`).join(' ')}
                            fill="rgba(52,211,153,0.18)"
                            stroke="#34d399"
                            strokeWidth={0.7}
                            strokeLinejoin="round"
                        />
                    </svg>
                    {sudut.map((t, i) => (
                        <button
                            key={i}
                            type="button"
                            aria-label={`Sudut ${i + 1}`}
                            className="absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center rounded-full"
                            style={{ left: `${t.x * 100}%`, top: `${t.y * 100}%` }}
                            onPointerDown={(e) => {
                                seretRef.current = i
                                e.currentTarget.setPointerCapture(e.pointerId)
                            }}
                        >
                            <span className="h-6 w-6 rounded-full border-[3px] border-emerald-300 bg-black/50" aria-hidden />
                        </button>
                    ))}
                </div>
            </div>
            <div
                className="flex flex-wrap justify-center gap-2 px-3 py-3"
                style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
            >
                <button type="button" onClick={props.onTutup} className="min-h-12 rounded-full bg-white/15 px-4 text-sm font-semibold">
                    Batal
                </button>
                <button
                    type="button"
                    onClick={() => props.onPakaiLokal(urutkanSudut(sudut))}
                    className="min-h-12 rounded-full bg-white/15 px-4 text-sm font-semibold"
                >
                    Pakai hasil lokal
                </button>
                <button
                    type="button"
                    onClick={() => props.onPakaiSudut(urutkanSudut(sudut))}
                    className="min-h-12 rounded-full bg-emerald-400 px-5 text-sm font-bold text-black"
                >
                    Pakai sudut ini
                </button>
            </div>
        </div>
    )
}
