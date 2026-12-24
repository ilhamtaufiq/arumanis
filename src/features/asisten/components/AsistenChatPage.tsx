import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Bot, Loader2, Plus, Send } from 'lucide-react'
import { toast } from 'sonner'
import PageContainer from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { getApiErrorMessage } from '@/lib/api-error-message'
import { cn } from '@/lib/utils'

type ChatRole = 'user' | 'assistant'
type ChatMessage = { role: ChatRole; content: string }

type ChatResponse = {
    reply?: string
    contextId?: string | null
    message?: string
}

const CONTOH = [
    'Ringkas jumlah paket TA 2026 per kecamatan.',
    'Kontrak yang akan habis masa berlakunya 30 hari ke depan?',
    'Berapa foto lapangan yang belum punya koordinat?',
]

/** Chat admin dengan Hermes Agent (lewat BFF /bff/chat → A2A). Khusus admin. */
export default function AsistenChatPage() {
    const [messages, setMessages] = useState<ChatMessage[]>([])
    const [input, setInput] = useState('')
    const [loading, setLoading] = useState(false)
    const [contextId, setContextId] = useState<string | null>(null)
    const bottomRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages, loading])

    const kirim = async (teks: string) => {
        const message = teks.trim()
        if (!message || loading) return
        setInput('')
        setMessages((prev) => [...prev, { role: 'user', content: message }])
        setLoading(true)
        try {
            const res = await fetch('/bff/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ message, contextId }),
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
            const msg = getApiErrorMessage(e, 'Asisten tidak dapat dihubungi')
            toast.error(msg)
            setMessages((prev) => [...prev, { role: 'assistant', content: `⚠️ ${msg}` }])
        } finally {
            setLoading(false)
        }
    }

    const mulaiBaru = () => {
        setMessages([])
        setContextId(null)
        setInput('')
    }

    return (
        <PageContainer
            pageTitle="Asisten AI"
            pageDescription="Tanya data arumanis ke Hermes Agent (khusus admin)."
            pageHeaderAction={
                <Button variant="outline" size="sm" onClick={mulaiBaru} disabled={loading}>
                    <Plus className="mr-1 h-4 w-4" /> Percakapan baru
                </Button>
            }
        >
            <div className="flex h-[calc(100vh-13rem)] min-h-[420px] flex-col rounded-lg border">
                <div className="flex-1 space-y-4 overflow-y-auto p-4">
                    {messages.length === 0 && !loading && (
                        <div className="mx-auto max-w-xl space-y-4 py-10 text-center">
                            <Bot className="text-muted-foreground mx-auto h-10 w-10" />
                            <div className="space-y-1">
                                <p className="font-medium">Mulai percakapan</p>
                                <p className="text-muted-foreground text-sm">
                                    Asisten membaca data arumanis secara read-only.
                                </p>
                            </div>
                            <div className="flex flex-wrap justify-center gap-2">
                                {CONTOH.map((c) => (
                                    <Button
                                        key={c}
                                        variant="outline"
                                        size="sm"
                                        className="h-auto whitespace-normal text-left"
                                        onClick={() => void kirim(c)}
                                    >
                                        {c}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    )}

                    {messages.map((m, i) => (
                        <div
                            key={i}
                            className={cn(
                                'flex gap-2',
                                m.role === 'user' ? 'justify-end' : 'justify-start',
                            )}
                        >
                            {m.role === 'assistant' && (
                                <Bot className="text-muted-foreground mt-1 h-5 w-5 shrink-0" />
                            )}
                            <div
                                className={cn(
                                    'max-w-[85%] rounded-lg px-3 py-2 text-sm',
                                    m.role === 'user'
                                        ? 'bg-primary text-primary-foreground whitespace-pre-wrap'
                                        : 'bg-muted prose prose-sm dark:prose-invert max-w-none',
                                )}
                            >
                                {m.role === 'assistant' ? (
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                        {m.content}
                                    </ReactMarkdown>
                                ) : (
                                    m.content
                                )}
                            </div>
                        </div>
                    ))}

                    {loading && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Asisten sedang menjawab…
                        </div>
                    )}
                    <div ref={bottomRef} />
                </div>

                <form
                    className="flex items-end gap-2 border-t p-3"
                    onSubmit={(e) => {
                        e.preventDefault()
                        void kirim(input)
                    }}
                >
                    <Textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault()
                                void kirim(input)
                            }
                        }}
                        placeholder="Tulis pertanyaan… (Enter kirim, Shift+Enter baris baru)"
                        rows={2}
                        maxLength={4000}
                        disabled={loading}
                        className="min-h-[44px] flex-1 resize-none"
                    />
                    <Button type="submit" disabled={loading || !input.trim()}>
                        {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Send className="h-4 w-4" />
                        )}
                        <span className="sr-only">Kirim</span>
                    </Button>
                </form>
            </div>
        </PageContainer>
    )
}
