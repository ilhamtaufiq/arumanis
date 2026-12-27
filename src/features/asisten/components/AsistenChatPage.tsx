import { useEffect, useId, useMemo, useRef, useState } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
    ArrowUpRight,
    CalendarDays,
    Camera,
    Check,
    Copy,
    Eye,
    FileText,
    History,
    MapPin,
    MessageSquarePlus,
    Package,
    RotateCcw,
    Search,
    Send,
    ShieldCheck,
    Square,
    Trash2,
    TrendingUp,
    TriangleAlert,
    X,
} from 'lucide-react'
import { toast } from 'sonner'
import PageContainer from '@/components/layout/page-container'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { cn } from '@/lib/utils'
import { useAppSettingsStore } from '@/stores/app-settings-store'

type ChatRole = 'user' | 'assistant'
type ChatMessage = {
    role: ChatRole
    content: string
    /** Pesan galat dari sisi klien, bukan jawaban asisten. */
    isError?: boolean
    /** Pertanyaan yang gagal, untuk tombol coba lagi. */
    retryText?: string
}

type ChatResponse = {
    reply?: string
    contextId?: string | null
    message?: string
}

/**
 * Percakapan yang sudah ditinggalkan pada sesi halaman ini.
 * Backend tidak menyediakan API riwayat, jadi daftar ini hanya hidup
 * selama halaman terbuka dan tidak disimpan ke penyimpanan browser.
 */
type SesiPercakapan = {
    id: string
    judul: string
    messages: ChatMessage[]
    contextId: string | null
    diperbarui: number
}

const MAKS_KARAKTER = 4000

function kelompokSaran(tahunAnggaran: string) {
    return [
        {
            label: 'Paket & Kecamatan',
            icon: Package,
            pertanyaan: [
                `Ringkas jumlah paket TA ${tahunAnggaran} per kecamatan.`,
                `Paket apa saja yang belum ada progresnya pada TA ${tahunAnggaran}?`,
            ],
        },
        {
            label: 'Kontrak',
            icon: FileText,
            pertanyaan: [
                'Kontrak yang akan habis masa berlakunya 30 hari ke depan?',
                `Kontrak mana saja yang belum ada addendum pada TA ${tahunAnggaran}?`,
            ],
        },
        {
            label: 'Foto Lapangan',
            icon: Camera,
            pertanyaan: [
                'Berapa foto lapangan yang belum punya koordinat?',
                'Pekerjaan mana yang foto lapangannya paling sedikit?',
            ],
        },
        {
            label: 'Progres',
            icon: TrendingUp,
            pertanyaan: [
                `Ringkas progres fisik dan keuangan TA ${tahunAnggaran}.`,
                'Pekerjaan mana yang progres fisiknya tertinggal dari realisasi keuangannya?',
            ],
        },
    ]
}

const TINDAK_LANJUT = [
    'Ringkas jawaban tadi lebih singkat.',
    'Tampilkan jawaban tadi dalam bentuk tabel.',
    'Sebutkan sumber data jawaban tadi.',
]

function MaskotTetes({ className }: { className?: string }) {
    const gradId = useId().replace(/[^a-zA-Z0-9]/g, '')
    return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ec4899" />
                    <stop offset="100%" stopColor="#8b5cf6" />
                </linearGradient>
            </defs>
            <path
                d="M32 4c7 10.5 18 21.6 18 33a18 18 0 1 1-36 0C14 25.6 25 14.5 32 4Z"
                fill={`url(#${gradId})`}
            />
            <circle cx="25" cy="38" r="2.6" fill="#fff" />
            <circle cx="39" cy="38" r="2.6" fill="#fff" />
            <path
                d="M26 45c2 2.4 4 3.4 6 3.4S36 47.4 38 45"
                fill="none"
                stroke="#fff"
                strokeWidth="2.6"
                strokeLinecap="round"
            />
        </svg>
    )
}

/**
 * Gaya jawaban markdown. Repo tidak memakai plugin typography, jadi
 * kelas prose tidak menghasilkan gaya apa pun; elemen diberi gaya di sini.
 */
const komponenMarkdown: Components = {
    p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
    ul: ({ children }) => <ul className="my-2 list-disc space-y-1 pl-5">{children}</ul>,
    ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 pl-5">{children}</ol>,
    h1: ({ children }) => <h3 className="mt-3 mb-2 text-base font-semibold">{children}</h3>,
    h2: ({ children }) => <h3 className="mt-3 mb-2 text-base font-semibold">{children}</h3>,
    h3: ({ children }) => <h4 className="mt-3 mb-1.5 font-semibold">{children}</h4>,
    a: ({ children, href }) => (
        <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-pink-700 underline underline-offset-2 dark:text-pink-300"
        >
            {children}
        </a>
    ),
    code: ({ children, className }) =>
        className ? (
            <code className={className}>{children}</code>
        ) : (
            <code className="bg-muted rounded px-1 py-0.5 font-mono text-[0.85em]">{children}</code>
        ),
    pre: ({ children }) => (
        <pre className="bg-muted my-2 overflow-x-auto rounded-lg p-3 font-mono text-xs">
            {children}
        </pre>
    ),
    blockquote: ({ children }) => (
        <blockquote className="border-pink-300 text-muted-foreground my-2 border-l-2 pl-3 dark:border-pink-800">
            {children}
        </blockquote>
    ),
    table: ({ children }) => (
        <div className="my-2 overflow-x-auto rounded-lg border">
            <table className="w-full border-collapse text-left text-[0.92em]">{children}</table>
        </div>
    ),
    th: ({ children }) => (
        <th className="bg-muted/70 border-b px-3 py-2 font-semibold whitespace-nowrap">
            {children}
        </th>
    ),
    td: ({ children }) => <td className="border-b px-3 py-2 align-top">{children}</td>,
}

function judulDari(messages: ChatMessage[]): string {
    const pertama = messages.find((m) => m.role === 'user')?.content.trim() ?? 'Percakapan'
    return pertama.length > 72 ? `${pertama.slice(0, 72)}…` : pertama
}

/** Chat admin dengan Hermes Agent (lewat BFF /bff/chat → A2A). Khusus admin. */
export default function AsistenChatPage() {
    const tahunAnggaran = useAppSettingsStore((s) => s.tahunAnggaran)
    const [messages, setMessages] = useState<ChatMessage[]>([])
    const [input, setInput] = useState('')
    const [loading, setLoading] = useState(false)
    const [contextId, setContextId] = useState<string | null>(null)
    const [riwayat, setRiwayat] = useState<SesiPercakapan[]>([])
    const [riwayatTerbuka, setRiwayatTerbuka] = useState(false)
    const [cariRiwayat, setCariRiwayat] = useState('')
    const [tersalin, setTersalin] = useState<number | null>(null)
    const bottomRef = useRef<HTMLDivElement>(null)
    const textareaRef = useRef<HTMLTextAreaElement>(null)
    const abortRef = useRef<AbortController | null>(null)

    const saran = useMemo(() => kelompokSaran(tahunAnggaran), [tahunAnggaran])
    const riwayatTersaring = useMemo(() => {
        const q = cariRiwayat.trim().toLowerCase()
        if (!q) return riwayat
        return riwayat.filter((s) => s.judul.toLowerCase().includes(q))
    }, [riwayat, cariRiwayat])

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }, [messages, loading])

    // Textarea tumbuh mengikuti isi, dibatasi agar panel chat tetap terbaca.
    useEffect(() => {
        const el = textareaRef.current
        if (!el) return
        el.style.height = 'auto'
        el.style.height = `${Math.min(el.scrollHeight, 160)}px`
    }, [input])

    const arsipkan = (msgs: ChatMessage[], ctx: string | null) => {
        if (msgs.length === 0) return
        setRiwayat((prev) => [
            {
                id: crypto.randomUUID(),
                judul: judulDari(msgs),
                messages: msgs,
                contextId: ctx,
                diperbarui: Date.now(),
            },
            ...prev,
        ])
    }

    const kirim = async (teks: string, opsi?: { tanpaBubbleUser?: boolean }) => {
        const message = teks.trim()
        if (!message || loading) return
        setInput('')
        if (!opsi?.tanpaBubbleUser) {
            setMessages((prev) => [...prev, { role: 'user', content: message }])
        }
        setLoading(true)
        const controller = new AbortController()
        abortRef.current = controller
        try {
            const res = await fetch('/bff/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ message, contextId }),
                signal: controller.signal,
            })
            const data = (await res.json().catch(() => ({}))) as ChatResponse
            if (!res.ok) {
                throw new Error(data.message || `HTTP ${res.status}`)
            }
            if (data.contextId) setContextId(data.contextId)
            setMessages((prev) => [
                ...prev,
                { role: 'assistant', content: data.reply?.trim() || '(tidak ada balasan)' },
            ])
        } catch (e) {
            if (e instanceof DOMException && e.name === 'AbortError') {
                setMessages((prev) => [
                    ...prev,
                    {
                        role: 'assistant',
                        content: 'Permintaan dihentikan sebelum asisten menjawab.',
                        isError: true,
                        retryText: message,
                    },
                ])
            } else {
                const msg = getApiErrorMessage(e, 'Asisten tidak dapat dihubungi')
                toast.error(msg)
                setMessages((prev) => [
                    ...prev,
                    { role: 'assistant', content: msg, isError: true, retryText: message },
                ])
            }
        } finally {
            abortRef.current = null
            setLoading(false)
            textareaRef.current?.focus()
        }
    }

    const berhenti = () => abortRef.current?.abort()

    const cobaLagi = (indeks: number, teks: string) => {
        setMessages((prev) => prev.filter((_, i) => i !== indeks))
        void kirim(teks, { tanpaBubbleUser: true })
    }

    const mulaiBaru = () => {
        if (loading) return
        arsipkan(messages, contextId)
        setMessages([])
        setContextId(null)
        setInput('')
        textareaRef.current?.focus()
    }

    const bukaRiwayat = (sesi: SesiPercakapan) => {
        if (loading) return
        arsipkan(messages, contextId)
        setRiwayat((prev) => prev.filter((s) => s.id !== sesi.id))
        setMessages(sesi.messages)
        setContextId(sesi.contextId)
        setInput('')
        setRiwayatTerbuka(false)
    }

    const salin = async (indeks: number, teks: string) => {
        try {
            await navigator.clipboard.writeText(teks)
            setTersalin(indeks)
            window.setTimeout(() => setTersalin((v) => (v === indeks ? null : v)), 2000)
        } catch {
            toast.error('Jawaban tidak dapat disalin dari browser ini.')
        }
    }

    const panelRiwayat = (
        <div className="flex h-full min-h-0 flex-col">
            <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
                <p className="text-sm font-semibold">Riwayat sesi ini</p>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 lg:hidden"
                    aria-label="Tutup riwayat"
                    onClick={() => setRiwayatTerbuka(false)}
                >
                    <X className="h-4 w-4" />
                </Button>
            </div>
            <div className="border-b p-3">
                <div className="relative">
                    <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2" />
                    <Input
                        value={cariRiwayat}
                        onChange={(e) => setCariRiwayat(e.target.value)}
                        placeholder="Cari percakapan…"
                        aria-label="Cari riwayat percakapan"
                        className="pl-8"
                    />
                </div>
            </div>
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
                {riwayatTersaring.length === 0 ? (
                    <p className="text-muted-foreground px-2 py-6 text-center text-sm">
                        {riwayat.length === 0
                            ? 'Belum ada percakapan lain pada sesi ini.'
                            : 'Tidak ada percakapan yang cocok.'}
                    </p>
                ) : (
                    riwayatTersaring.map((sesi) => (
                        <div
                            key={sesi.id}
                            className="hover:bg-accent group flex items-start gap-1 rounded-lg px-2 py-2"
                        >
                            <button
                                type="button"
                                disabled={loading}
                                onClick={() => bukaRiwayat(sesi)}
                                className="focus-visible:ring-ring min-w-0 flex-1 rounded text-left focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
                            >
                                <span className="line-clamp-2 text-sm font-medium">
                                    {sesi.judul}
                                </span>
                                <span className="text-muted-foreground mt-0.5 block text-xs">
                                    {sesi.messages.filter((m) => m.role === 'user').length}{' '}
                                    pertanyaan ·{' '}
                                    {new Date(sesi.diperbarui).toLocaleTimeString('id-ID', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                    })}
                                </span>
                            </button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                                aria-label={`Hapus riwayat: ${sesi.judul}`}
                                onClick={() =>
                                    setRiwayat((prev) => prev.filter((s) => s.id !== sesi.id))
                                }
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    ))
                )}
            </div>
            <p className="text-muted-foreground border-t px-4 py-3 text-xs">
                Riwayat hanya selama halaman ini terbuka dan tidak disimpan di browser.
            </p>
        </div>
    )

    return (
        <PageContainer
            pageTitle="Asisten AI"
            pageDescription="Tanya data arumanis ke Hermes Agent (khusus admin)."
            pageHeaderAction={
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-expanded={riwayatTerbuka}
                        onClick={() => setRiwayatTerbuka((v) => !v)}
                    >
                        <History className="mr-1 h-4 w-4" /> Riwayat
                        {riwayat.length > 0 && (
                            <Badge variant="secondary" className="ml-1.5">
                                {riwayat.length}
                            </Badge>
                        )}
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        onClick={mulaiBaru}
                        disabled={loading || messages.length === 0}
                        className="bg-gradient-to-r from-pink-600 to-violet-600 text-white hover:from-pink-500 hover:to-violet-500"
                    >
                        <MessageSquarePlus className="mr-1 h-4 w-4" /> Percakapan baru
                    </Button>
                </div>
            }
        >
            <div
                className={cn(
                    'grid h-[calc(100dvh-13.5rem)] min-h-[480px] gap-4',
                    riwayatTerbuka && 'lg:grid-cols-[minmax(0,1fr)_300px]',
                )}
            >
                <section
                    aria-label="Percakapan dengan asisten"
                    className="bg-card flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border shadow-sm"
                >
                    <div className="flex flex-wrap items-center gap-2 border-b bg-gradient-to-r from-pink-50 via-fuchsia-50 to-violet-50 px-4 py-3 dark:from-pink-950/40 dark:via-fuchsia-950/30 dark:to-violet-950/40">
                        <MaskotTetes className="h-7 w-7 shrink-0" />
                        <div className="min-w-40 flex-1">
                            <p className="truncate text-sm font-semibold">Hermes Agent</p>
                            <p className="text-muted-foreground truncate text-xs">
                                Membaca data arumanis, tidak mengubah data.
                            </p>
                        </div>
                        <Badge
                            variant="outline"
                            className="border-pink-300 bg-white/70 text-pink-700 dark:border-pink-800 dark:bg-pink-950/50 dark:text-pink-300"
                        >
                            <Eye /> Read-only
                        </Badge>
                        <Badge
                            variant="outline"
                            className="border-violet-300 bg-white/70 text-violet-700 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-300"
                        >
                            <ShieldCheck /> Khusus admin
                        </Badge>
                        <Badge variant="outline" className="bg-white/70 dark:bg-white/5">
                            <CalendarDays /> TA {tahunAnggaran}
                        </Badge>
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                        {messages.length === 0 && !loading ? (
                            <div className="mx-auto max-w-3xl py-4 sm:py-8">
                                <div className="text-center">
                                    <MaskotTetes className="mx-auto h-16 w-16" />
                                    <h2 className="mt-4 text-xl font-semibold">
                                        Mau tanya data apa hari ini?
                                    </h2>
                                    <p className="text-muted-foreground mx-auto mt-1 max-w-xl text-sm">
                                        Asisten membaca data arumanis secara read-only. Pilih
                                        saran di bawah atau tulis pertanyaan sendiri.
                                    </p>
                                </div>
                                <div className="mt-8 grid gap-4 sm:grid-cols-2">
                                    {saran.map((kelompok) => (
                                        <div key={kelompok.label}>
                                            <p className="text-muted-foreground mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
                                                <kelompok.icon className="h-3.5 w-3.5 text-pink-600 dark:text-pink-400" />
                                                {kelompok.label}
                                            </p>
                                            <div className="space-y-2">
                                                {kelompok.pertanyaan.map((p) => (
                                                    <button
                                                        key={p}
                                                        type="button"
                                                        onClick={() => void kirim(p)}
                                                        className="group hover:border-pink-300 hover:bg-pink-50 focus-visible:ring-ring dark:hover:border-pink-800 dark:hover:bg-pink-950/30 flex w-full items-start justify-between gap-2 rounded-xl border px-3.5 py-3 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
                                                    >
                                                        <span>{p}</span>
                                                        <ArrowUpRight className="text-muted-foreground mt-0.5 h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <p className="text-muted-foreground mt-8 flex items-center justify-center gap-1.5 text-center text-xs">
                                    <MapPin className="h-3.5 w-3.5" />
                                    Jawaban mengikuti data yang terbaca asisten saat pertanyaan
                                    dikirim.
                                </p>
                            </div>
                        ) : (
                            <div className="mx-auto max-w-3xl space-y-5">
                                {messages.map((m, i) =>
                                    m.role === 'user' ? (
                                        <div key={i} className="flex justify-end">
                                            <div className="max-w-[88%] rounded-2xl rounded-br-md bg-gradient-to-br from-pink-600 to-violet-600 px-4 py-2.5 text-sm whitespace-pre-wrap text-white shadow-sm sm:max-w-[75%]">
                                                {m.content}
                                            </div>
                                        </div>
                                    ) : (
                                        <div key={i} className="flex gap-2.5">
                                            <div className="mt-0.5 shrink-0">
                                                {m.isError ? (
                                                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
                                                        <TriangleAlert className="h-4 w-4" />
                                                    </span>
                                                ) : (
                                                    <MaskotTetes className="h-8 w-8" />
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div
                                                    className={cn(
                                                        'rounded-2xl rounded-tl-md border px-4 py-3 text-sm',
                                                        m.isError
                                                            ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200'
                                                            : 'bg-background',
                                                    )}
                                                >
                                                    {m.isError ? (
                                                        <p>{m.content}</p>
                                                    ) : (
                                                        <div className="break-words">
                                                            <ReactMarkdown
                                                                remarkPlugins={[remarkGfm]}
                                                                components={komponenMarkdown}
                                                            >
                                                                {m.content}
                                                            </ReactMarkdown>
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="mt-1.5 flex flex-wrap gap-1">
                                                    {m.isError && m.retryText ? (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            className="h-7 px-2 text-xs"
                                                            disabled={loading}
                                                            onClick={() =>
                                                                cobaLagi(i, m.retryText!)
                                                            }
                                                        >
                                                            <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                                            Coba lagi
                                                        </Button>
                                                    ) : (
                                                        <>
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-7 px-2 text-xs"
                                                                onClick={() =>
                                                                    void salin(i, m.content)
                                                                }
                                                            >
                                                                {tersalin === i ? (
                                                                    <Check className="mr-1 h-3.5 w-3.5" />
                                                                ) : (
                                                                    <Copy className="mr-1 h-3.5 w-3.5" />
                                                                )}
                                                                {tersalin === i
                                                                    ? 'Tersalin'
                                                                    : 'Salin jawaban'}
                                                            </Button>
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-7 px-2 text-xs"
                                                                onClick={() =>
                                                                    textareaRef.current?.focus()
                                                                }
                                                            >
                                                                Tanya lanjutan
                                                            </Button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ),
                                )}

                                {loading && (
                                    <div
                                        className="flex items-center gap-2.5"
                                        role="status"
                                        aria-live="polite"
                                    >
                                        <MaskotTetes className="h-8 w-8 animate-pulse" />
                                        <div className="bg-background flex items-center gap-2 rounded-2xl rounded-tl-md border px-4 py-3 text-sm">
                                            <span className="flex gap-1" aria-hidden="true">
                                                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-pink-500 [animation-delay:-0.2s]" />
                                                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-fuchsia-500 [animation-delay:-0.1s]" />
                                                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-500" />
                                            </span>
                                            <span className="text-muted-foreground">
                                                Asisten sedang membaca data…
                                            </span>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="h-7 px-2 text-xs"
                                                onClick={berhenti}
                                            >
                                                <Square className="mr-1 h-3 w-3" /> Berhenti
                                            </Button>
                                        </div>
                                    </div>
                                )}
                                <div ref={bottomRef} />
                            </div>
                        )}
                    </div>

                    <div className="border-t px-4 py-3 sm:px-6">
                        <div className="mx-auto max-w-3xl">
                            {messages.length > 0 && !loading && (
                                <div className="mb-2.5 flex flex-wrap gap-1.5">
                                    {TINDAK_LANJUT.map((t) => (
                                        <button
                                            key={t}
                                            type="button"
                                            onClick={() => void kirim(t)}
                                            className="hover:border-violet-300 hover:bg-violet-50 focus-visible:ring-ring dark:hover:border-violet-800 dark:hover:bg-violet-950/30 rounded-full border px-3 py-1 text-xs transition-colors focus-visible:ring-2 focus-visible:outline-none"
                                        >
                                            {t}
                                        </button>
                                    ))}
                                </div>
                            )}
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault()
                                    void kirim(input)
                                }}
                                className="focus-within:border-pink-400 focus-within:ring-pink-500/20 dark:focus-within:border-pink-700 flex items-end gap-2 rounded-2xl border p-2 transition-shadow focus-within:ring-4"
                            >
                                <Textarea
                                    ref={textareaRef}
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault()
                                            void kirim(input)
                                        }
                                    }}
                                    placeholder="Tulis pertanyaan…"
                                    aria-label="Tulis pertanyaan untuk asisten"
                                    rows={1}
                                    maxLength={MAKS_KARAKTER}
                                    disabled={loading}
                                    className="max-h-40 min-h-[40px] flex-1 resize-none border-0 shadow-none focus-visible:ring-0"
                                />
                                <Button
                                    type="submit"
                                    size="icon"
                                    disabled={loading || !input.trim()}
                                    aria-label="Kirim pertanyaan"
                                    className="h-10 w-10 shrink-0 rounded-xl bg-gradient-to-br from-pink-600 to-violet-600 text-white hover:from-pink-500 hover:to-violet-500 disabled:opacity-40"
                                >
                                    <Send className="h-4 w-4" />
                                </Button>
                            </form>
                            <div className="text-muted-foreground mt-1.5 flex items-center justify-between gap-2 text-xs">
                                <span>Enter kirim · Shift+Enter baris baru</span>
                                <span aria-live="polite">
                                    {input.length}/{MAKS_KARAKTER}
                                </span>
                            </div>
                        </div>
                    </div>
                </section>

                {riwayatTerbuka && (
                    <>
                        {/* Latar drawer, hanya di layar sempit */}
                        <button
                            type="button"
                            aria-label="Tutup riwayat"
                            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
                            onClick={() => setRiwayatTerbuka(false)}
                        />
                        {/* Drawer di layar sempit, panel samping di desktop */}
                        <aside
                            aria-label="Riwayat percakapan sesi ini"
                            className="bg-card fixed inset-y-0 right-0 z-50 w-[85vw] max-w-sm shadow-xl lg:static lg:z-auto lg:w-auto lg:max-w-none lg:min-h-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:shadow-sm"
                        >
                            {panelRiwayat}
                        </aside>
                    </>
                )}
            </div>
        </PageContainer>
    )
}
