"use client";

/**
 * PrequelUI Animate — MIT — https://prequeluianimate.terravidhal.me
 *
 * Adaptasi untuk Arumanis Lounge: label Bahasa Indonesia, tanggal relatif
 * id-ID, identitas pemilik berdasarkan id pengguna (bukan nama), tanpa
 * indikator kehadiran (presence) palsu, dan data terkendali dari server
 * (sort/filter/like/reaksi/resolved adalah sumber kebenaran di induk,
 * komponen ini tidak menggandakan status tersebut secara lokal).
 * Composer mendukung mention @rekan dengan autocomplete dari induk.
 */

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Bold,
  CheckCircle2,
  ChevronDown,
  Code,
  Heart,
  Italic,
  Lightbulb,
  Loader2,
  MessageSquare,
  Pencil,
  PartyPopper,
  Plus,
  Send,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const subscribe = () => () => {};

function useHydratedReducedMotion() {
  const reduce = useReducedMotion() ?? false;
  const mounted = React.useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return mounted ? reduce : false;
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Batas mention per tulisan, sama dengan kontrak backend. */
export const MENTION_MAKS = 10;

export type CommentReactionType = "thumbs" | "party" | "insight";

export type CommentReaction = {
  type: CommentReactionType;
  count: number;
};

/** Mention terdaftar pada sebuah node, dari server. */
export type CommentMention = {
  userId: number | string;
  name: string;
};

/** Kandidat autocomplete mention dari induk. */
export type MentionCandidate = {
  id: number | string;
  name: string;
  avatarUrl?: string | null;
  role?: string | null;
};

/** Mention yang dipilih di composer; id disinkronkan ulang saat kirim. */
export type SelectedMention = {
  userId: number | string;
  name: string;
};

export type Comment = {
  id: string;
  author: string;
  /** Id pengguna penulis; dasar penentuan kepemilikan, bukan nama. */
  authorId?: number | string;
  body: string;
  /** ISO date or date-time string. */
  createdAt: string;
  likes?: number;
  likedByMe?: boolean;
  replies?: Comment[];
  /** Small label next to the author, e.g. "Penulis cerita". */
  badge?: string;
  /** Optional role or team shown next to the author name. */
  role?: string;
  /** Optional avatar image; initials are used when omitted. */
  avatarUrl?: string;
  /** Extra reactions (beyond the heart like) already attached to the comment. */
  reactions?: CommentReaction[];
  /** Reaksi yang sudah diberikan pengguna saat ini. */
  myReactions?: CommentReactionType[];
  edited?: boolean;
  /** Node ini ditandai menyelesaikan utas induknya. */
  resolved?: boolean;
  /** Pengguna saat ini boleh menandai/batalkan resolved pada node ini. */
  canResolve?: boolean;
  /** Pengguna saat ini boleh mengubah node ini (milik sendiri). */
  canEdit?: boolean;
  /** Pengguna saat ini boleh menghapus node ini. */
  canDelete?: boolean;
  /** Mention terdaftar; hanya nama ini yang dirender sebagai chip. */
  mentions?: CommentMention[];
  /** Node punya lampiran, sehingga teks boleh kosong saat diedit. */
  hasAttachment?: boolean;
};

export type CommentSort = "newest" | "oldest" | "top";

export type CommentFilter = "all" | "unanswered" | "mine" | "resolved";

export type CommentThreadVariant = "card" | "glass" | "plain";

export type CommentThreadProps = Omit<React.ComponentProps<"div">, "onChange"> & {
  comments: Comment[];
  /** Thread heading. */
  title?: string;
  /** Optional sentence under the heading. */
  description?: string;
  /** Name used for the composer avatar. */
  currentUser?: string;
  /** Id pengguna saat ini; dasar kepemilikan dan mention diri sendiri. */
  currentUserId?: number | string;
  currentUserAvatar?: string | null;
  /**
   * Dipanggil saat posting tingkat atas (parentId null) atau balasan.
   * Kembalikan Promise yang ditolak bila gagal agar draf tidak hilang.
   */
  onPost?: (
    body: string,
    parentId: string | null,
    mentionUserIds: (number | string)[],
  ) => void | Promise<void>;
  /** Called after a like is toggled. */
  onLike?: (comment: Comment, liked: boolean) => void;
  /** Called after an extra reaction is toggled. */
  onReact?: (
    comment: Comment,
    reaction: CommentReactionType,
    active: boolean,
  ) => void;
  /** Called when a comment is marked as resolved or cleared. */
  onToggleResolve?: (comment: Comment) => void;
  /** Called after the current user edits a comment. */
  onEdit?: (
    comment: Comment,
    body: string,
    mentionUserIds: (number | string)[],
  ) => void | Promise<void>;
  /** Called after the current user deletes a comment. */
  onDelete?: (comment: Comment) => void;
  /** Mencari kandidat mention untuk autocomplete composer. */
  onMentionSearch?: (query: string) => Promise<MentionCandidate[]>;
  /** Replaces the default rich text rendering of a comment body. */
  renderBody?: (comment: Comment) => React.ReactNode;
  /** Konten tambahan di bawah teks node, mis. lampiran media cerita. */
  renderExtra?: (comment: Comment) => React.ReactNode;
  /** Konten tambahan composer utama, mis. tombol dan pratinjau lampiran. */
  composerExtra?: React.ReactNode;
  /** Composer utama boleh dikirim tanpa teks (mis. hanya lampiran). */
  composerAllowEmpty?: boolean;
  composerPlaceholder?: string;
  composerSubmitLabel?: string;
  /** Batas karakter composer. @default 500 */
  maxLength?: number;
  /** Label node tingkat atas untuk hitungan dan empty state. */
  topLabel?: string;
  /** Label balasan untuk hitungan. */
  replyLabel?: string;
  /** Id node yang disorot sesaat, mis. dari deep-link notifikasi. */
  highlightId?: string | null;
  /** Visual frame: card, translucent glass or borderless. @default "card" */
  variant?: CommentThreadVariant;
  /** Sort terkendali dari induk (server). Tanpa ini, urut lokal. */
  sort?: CommentSort;
  onSortChange?: (sort: CommentSort) => void;
  /** Filter terkendali dari induk (server). Tanpa ini, filter lokal. */
  filter?: CommentFilter;
  onFilterChange?: (filter: CommentFilter) => void;
  /** Hitungan filter dari induk; lencana hanya tampil bila disediakan. */
  filterCounts?: Partial<Record<CommentFilter, number>>;
  /** Show the filter switcher. @default true */
  showFilter?: boolean;
  /** Show the participant avatar stack in the header. @default true */
  showParticipants?: boolean;
  /** Empty state title. */
  emptyLabel?: string;
  /** Empty state hint. */
  emptyHint?: string;
};

const AVATAR_GRADIENTS = [
  "bg-gradient-to-br from-sky-400 to-indigo-500",
  "bg-gradient-to-br from-violet-400 to-fuchsia-500",
  "bg-gradient-to-br from-amber-400 to-orange-500",
  "bg-gradient-to-br from-emerald-400 to-teal-500",
  "bg-gradient-to-br from-rose-400 to-pink-500",
];

const REACTIONS: {
  type: CommentReactionType;
  label: string;
  Icon: typeof ThumbsUp;
  activeClass: string;
}[] = [
  {
    type: "thumbs",
    label: "Jempol",
    Icon: ThumbsUp,
    activeClass: "border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300",
  },
  {
    type: "party",
    label: "Perayaan",
    Icon: PartyPopper,
    activeClass:
      "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300",
  },
  {
    type: "insight",
    label: "Bermanfaat",
    Icon: Lightbulb,
    activeClass:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  },
];

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function gradientFor(value: string): string {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 9973;
  }
  return (
    AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length] ?? AVATAR_GRADIENTS[0]!
  );
}

function Avatar({
  name,
  src,
  size = "size-8",
}: {
  name: string;
  src?: string | null;
  size?: string;
}) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold text-white ring-1 ring-black/5 dark:ring-white/10",
        size,
        gradientFor(name),
      )}
      aria-hidden="true"
    >
      {src ? (
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        <span className="text-[10px]">{initials(name)}</span>
      )}
    </span>
  );
}

// ─── Mention: fungsi murni ────────────────────────────────────────────────────

/**
 * Deteksi query mention yang sedang diketik sebelum kursor: `@` di awal teks
 * atau sesudah spasi, diikuti karakter tanpa spasi. Null bila tidak ada.
 */
export function detectMentionQuery(
  text: string,
  caret: number,
): { start: number; end: number; query: string } | null {
  const sebelum = text.slice(0, caret);
  const cocok = sebelum.match(/(?:^|\s)@([^\s@]{0,40})$/);
  if (!cocok) return null;
  const query = cocok[1] ?? "";
  return { start: caret - query.length - 1, end: caret, query };
}

/** Sisipkan `@Nama ` menggantikan query mention pada rentang start..end. */
export function insertMention(
  text: string,
  start: number,
  end: number,
  name: string,
): { text: string; caret: number } {
  const sisipan = `@${name} `;
  return {
    text: `${text.slice(0, start)}${sisipan}${text.slice(end)}`,
    caret: start + sisipan.length,
  };
}

/**
 * Id mention yang masih sah saat kirim: hanya yang teks `@Nama`-nya masih
 * utuh di body. Menghapus/mengubah teks mention membatalkan id-nya.
 * Hasil didedupe dan dibatasi MENTION_MAKS.
 */
export function syncMentionIds(
  body: string,
  selected: SelectedMention[],
): (number | string)[] {
  const ids: (number | string)[] = [];
  for (const mention of selected) {
    if (ids.length >= MENTION_MAKS) break;
    if (ids.includes(mention.userId)) continue;
    if (body.includes(`@${mention.name}`)) ids.push(mention.userId);
  }
  return ids;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Render teks ringan: **tebal**, *miring*, `kode`, tautan, dan chip mention.
 * Chip hanya untuk nama yang terdaftar di `mentions`; teks `@` lama tanpa
 * data mention tetap teks biasa.
 */
export function renderRichText(
  text: string,
  mentions: CommentMention[] = [],
): React.ReactNode {
  const namaMention = [...new Set(mentions.map((m) => m.name).filter(Boolean))]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);
  const polaMention =
    namaMention.length > 0
      ? `|@(?:${namaMention.join("|")})(?![\\p{L}\\p{N}_])`
      : "";
  const pattern = new RegExp(
    `(\\*\\*[^*]+\\*\\*|\\*[^*]+\\*|\`[^\`]+\`|https?:\\/\\/[^\\s]+${polaMention})`,
    "gu",
  );
  const terdaftar = new Set(mentions.map((m) => `@${m.name}`));
  return text.split(pattern).map((part, index) => {
    if (!part) return null;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noreferrer"
          className="font-medium underline decoration-border underline-offset-2 hover:text-foreground"
        >
          {part}
        </a>
      );
    }
    if (terdaftar.has(part)) {
      return (
        <span
          key={index}
          data-mention={part.slice(1)}
          className="rounded bg-primary/10 px-1 font-medium text-primary"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

// ─── Tanggal id-ID ────────────────────────────────────────────────────────────

/** Waktu relatif ringkas: "baru saja", "5 mnt", "3 jam", "2 hari", tanggal. */
export function formatRelativeId(
  iso: string,
  sekarang: Date = new Date(),
): string {
  const tanggal = new Date(iso);
  if (Number.isNaN(tanggal.getTime())) return "";
  const selisihDetik = Math.floor(
    (sekarang.getTime() - tanggal.getTime()) / 1000,
  );
  if (selisihDetik < 60) return "baru saja";
  const menit = Math.floor(selisihDetik / 60);
  if (menit < 60) return `${menit} mnt`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam`;
  const hari = Math.floor(jam / 24);
  if (hari < 7) return `${hari} hari`;
  return tanggal.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year:
      tanggal.getFullYear() === sekarang.getFullYear() ? undefined : "numeric",
  });
}

/** Tanggal-waktu lengkap id-ID untuk tooltip. */
export function formatFullId(iso: string): string {
  const tanggal = new Date(iso);
  if (Number.isNaN(tanggal.getTime())) return "";
  return tanggal.toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function countAll(comments: Comment[]): number {
  return comments.reduce(
    (total, comment) => total + 1 + countAll(comment.replies ?? []),
    0,
  );
}

function score(comment: Comment): number {
  return (comment.likes ?? 0) + countAll(comment.replies ?? []);
}

function collectAuthors(list: Comment[], seen = new Map<string, Comment>()) {
  for (const comment of list) {
    const kunci = String(comment.authorId ?? comment.author);
    if (!seen.has(kunci)) seen.set(kunci, comment);
    collectAuthors(comment.replies ?? [], seen);
  }
  return [...seen.values()];
}

// ─── Composer ─────────────────────────────────────────────────────────────────

function CommentComposer({
  author,
  authorAvatar,
  value,
  onChange,
  mentions,
  onMentionsChange,
  onMentionSearch,
  onSubmit,
  onCancel,
  placeholder,
  submitLabel,
  autoFocus = false,
  compact = false,
  maxLength = 500,
  allowEmpty = false,
  extra,
}: {
  author: string;
  authorAvatar?: string | null;
  value: string;
  onChange: (value: string) => void;
  mentions: SelectedMention[];
  onMentionsChange: (mentions: SelectedMention[]) => void;
  onMentionSearch?: (query: string) => Promise<MentionCandidate[]>;
  onSubmit: () => void | Promise<void>;
  onCancel?: () => void;
  placeholder: string;
  submitLabel: string;
  autoFocus?: boolean;
  compact?: boolean;
  maxLength?: number;
  allowEmpty?: boolean;
  extra?: React.ReactNode;
}) {
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const [pending, setPending] = React.useState(false);
  const [queryMention, setQueryMention] = React.useState<{
    start: number;
    end: number;
    query: string;
  } | null>(null);
  const [kandidat, setKandidat] = React.useState<MentionCandidate[]>([]);
  const [memuatKandidat, setMemuatKandidat] = React.useState(false);
  const [indeksAktif, setIndeksAktif] = React.useState(0);
  const tutupTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    if (autoFocus) textareaRef.current?.focus();
  }, [autoFocus]);

  // Autocomplete mention: debounce ke induk, hasil lama diabaikan.
  const queryTeks = queryMention?.query;
  React.useEffect(() => {
    if (queryTeks === undefined || !onMentionSearch) return;
    let batal = false;
    setMemuatKandidat(true);
    const timer = setTimeout(() => {
      onMentionSearch(queryTeks)
        .then((hasil) => {
          if (batal) return;
          setKandidat(hasil.slice(0, 8));
          setIndeksAktif(0);
        })
        .catch(() => {
          if (!batal) setKandidat([]);
        })
        .finally(() => {
          if (!batal) setMemuatKandidat(false);
        });
    }, 250);
    return () => {
      batal = true;
      clearTimeout(timer);
    };
  }, [queryTeks, onMentionSearch]);

  const dropdownTerbuka = queryMention !== null && Boolean(onMentionSearch);
  const kosong = value.trim().length === 0 && !allowEmpty;

  const submit = async () => {
    if (kosong || pending) return;
    setPending(true);
    try {
      await onSubmit();
      setQueryMention(null);
    } catch {
      // Induk menampilkan pesan error; draf dipertahankan.
    } finally {
      setPending(false);
    }
  };

  const pilihKandidat = (kandidatTerpilih: MentionCandidate) => {
    if (!queryMention) return;
    const hasil = insertMention(
      value,
      queryMention.start,
      queryMention.end,
      kandidatTerpilih.name,
    );
    onChange(hasil.text.slice(0, maxLength));
    if (
      !mentions.some((m) => m.userId === kandidatTerpilih.id) &&
      mentions.length < MENTION_MAKS
    ) {
      onMentionsChange([
        ...mentions,
        { userId: kandidatTerpilih.id, name: kandidatTerpilih.name },
      ]);
    }
    setQueryMention(null);
    setKandidat([]);
    requestAnimationFrame(() => {
      const field = textareaRef.current;
      field?.focus();
      field?.setSelectionRange(hasil.caret, hasil.caret);
    });
  };

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    const teks = event.target.value;
    onChange(teks);
    if (onMentionSearch) {
      setQueryMention(
        detectMentionQuery(teks, event.target.selectionStart ?? teks.length),
      );
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void submit();
      return;
    }
    if (dropdownTerbuka) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (kandidat.length > 0) {
          const arah = event.key === "ArrowDown" ? 1 : -1;
          setIndeksAktif(
            (indeks) =>
              (indeks + arah + kandidat.length) % kandidat.length,
          );
        }
        return;
      }
      if (
        (event.key === "Enter" || event.key === "Tab") &&
        kandidat[indeksAktif]
      ) {
        event.preventDefault();
        pilihKandidat(kandidat[indeksAktif]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setQueryMention(null);
        return;
      }
    }
    if (event.key === "Escape" && onCancel) {
      event.preventDefault();
      onCancel();
    }
  };

  const applyFormat = (marker: string) => {
    const field = textareaRef.current;
    const start = field?.selectionStart ?? value.length;
    const end = field?.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || "teks";
    const next = `${value.slice(0, start)}${marker}${selected}${marker}${value.slice(end)}`;
    onChange(next.slice(0, maxLength));
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(
        start + marker.length,
        start + marker.length + selected.length,
      );
    });
  };

  return (
    <div className="flex gap-2.5">
      <Avatar name={author} src={authorAvatar} size="size-8" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="relative">
          <label className="flex flex-col">
            <span className="sr-only">{placeholder}</span>
            <textarea
              ref={textareaRef}
              value={value}
              maxLength={maxLength}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onBlur={() => {
                tutupTimer.current = setTimeout(
                  () => setQueryMention(null),
                  150,
                );
              }}
              onFocus={() => {
                if (tutupTimer.current) clearTimeout(tutupTimer.current);
              }}
              placeholder={placeholder}
              rows={compact ? 2 : 3}
              aria-autocomplete={onMentionSearch ? "list" : undefined}
              aria-expanded={dropdownTerbuka || undefined}
              className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm leading-5 outline-none transition-colors placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30"
            />
          </label>
          {dropdownTerbuka ? (
            <div
              role="listbox"
              aria-label="Pilih rekan untuk disebut"
              className="absolute inset-x-0 top-full z-30 mt-1 max-w-full overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg sm:max-w-xs"
            >
              {memuatKandidat && kandidat.length === 0 ? (
                <p className="flex min-h-11 items-center gap-2 px-3 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Mencari rekan…
                </p>
              ) : kandidat.length === 0 ? (
                <p className="flex min-h-11 items-center px-3 text-sm text-muted-foreground">
                  Tidak ada rekan yang cocok
                </p>
              ) : (
                kandidat.map((orang, indeks) => (
                  <button
                    key={String(orang.id)}
                    type="button"
                    role="option"
                    aria-selected={indeks === indeksAktif}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setIndeksAktif(indeks)}
                    onClick={() => pilihKandidat(orang)}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-2.5 px-3 py-2 text-left transition-colors",
                      indeks === indeksAktif
                        ? "bg-muted"
                        : "hover:bg-muted/60",
                    )}
                  >
                    <Avatar
                      name={orang.name}
                      src={orang.avatarUrl}
                      size="size-8"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {orang.name}
                      </span>
                      {orang.role ? (
                        <span className="block truncate text-xs text-muted-foreground">
                          {orang.role}
                        </span>
                      ) : null}
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : null}
        </div>
        {extra}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-0.5">
            {(
              [
                { marker: "**", label: "Tebal", Icon: Bold },
                { marker: "*", label: "Miring", Icon: Italic },
                { marker: "`", label: "Kode", Icon: Code },
              ] as const
            ).map(({ marker, label, Icon }) => (
              <button
                key={label}
                type="button"
                onClick={() => applyFormat(marker)}
                aria-label={label}
                title={label}
                className="grid size-11 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-7"
              >
                <Icon className="size-3.5" aria-hidden="true" />
              </button>
            ))}
            <span className="ml-1 hidden text-[10px] text-muted-foreground md:inline">
              Ctrl/⌘ + Enter untuk kirim
              {onMentionSearch ? " · @ untuk menyebut rekan" : ""}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] tabular-nums text-muted-foreground">
              {value.length}/{maxLength}
            </span>
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                disabled={pending}
                className="inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:min-h-8"
              >
                <X className="size-3" aria-hidden="true" />
                Batal
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void submit()}
              disabled={kosong || pending}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-sm transition-opacity hover:opacity-90 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:min-h-8"
            >
              {pending ? (
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-3" aria-hidden="true" />
              )}
              {submitLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Node ─────────────────────────────────────────────────────────────────────

type SharedThreadState = {
  reactionMenu: string | null;
  collapsed: Set<string>;
  replyingTo: string | null;
  replyDraft: string;
  replyMentions: SelectedMention[];
  editingId: string | null;
  editDraft: string;
  editMentions: SelectedMention[];
  highlightId?: string | null;
  reduce: boolean;
  currentUser: string;
  currentUserAvatar?: string | null;
  maxLength: number;
  onMentionSearch?: (query: string) => Promise<MentionCandidate[]>;
  renderBody?: (comment: Comment) => React.ReactNode;
  renderExtra?: (comment: Comment) => React.ReactNode;
  onToggleLike: (comment: Comment) => void;
  onToggleReaction: (comment: Comment, reaction: CommentReactionType) => void;
  onOpenReactionMenu: (id: string | null) => void;
  onToggleCollapse: (id: string) => void;
  onStartReply: (comment: Comment) => void;
  onCancelReply: () => void;
  onReplyDraft: (value: string) => void;
  onReplyMentions: (mentions: SelectedMention[]) => void;
  onSubmitReply: (parent: Comment) => Promise<void>;
  onToggleResolve: (comment: Comment) => void;
  onStartEdit: (comment: Comment) => void;
  onEditDraft: (value: string) => void;
  onEditMentions: (mentions: SelectedMention[]) => void;
  onSubmitEdit: (comment: Comment) => Promise<void>;
  onCancelEdit: () => void;
  onDelete: (comment: Comment) => void;
};

const tombolAksi =
  "inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8 sm:px-1.5";

function CommentNode({
  comment,
  shared,
  depth = 0,
}: {
  comment: Comment;
  shared: SharedThreadState;
  depth?: number;
}) {
  const replies = comment.replies ?? [];
  const isCollapsed = shared.collapsed.has(comment.id);
  const isLiked = Boolean(comment.likedByMe);
  const likeCount = comment.likes ?? 0;
  const replying = shared.replyingTo === comment.id;
  const editing = shared.editingId === comment.id;
  const isResolved = Boolean(comment.resolved);
  const menuOpen = shared.reactionMenu === comment.id;
  const highlighted = shared.highlightId === comment.id;

  const reactions = REACTIONS.map((reaction) => ({
    ...reaction,
    active: (comment.myReactions ?? []).includes(reaction.type),
    count:
      comment.reactions?.find((entry) => entry.type === reaction.type)
        ?.count ?? 0,
  }));

  return (
    <motion.li
      layout={shared.reduce ? false : true}
      initial={shared.reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={
        shared.reduce
          ? { opacity: 0 }
          : { opacity: 0, y: -6, transition: { duration: 0.16 } }
      }
      transition={{ duration: shared.reduce ? 0 : 0.28, ease: EASE }}
      className={cn("flex flex-col gap-2", menuOpen && "relative z-20")}
      data-comment-id={comment.id}
      data-resolved={isResolved ? "true" : "false"}
    >
      <div
        className={cn(
          "flex gap-3 rounded-2xl transition-shadow",
          isResolved &&
            "border border-emerald-500/30 bg-emerald-500/[0.05] p-3 shadow-[0_1px_2px_rgba(16,185,129,0.06)] dark:bg-emerald-500/[0.08]",
          highlighted &&
            "bg-primary/[0.06] p-3 ring-2 ring-primary/50",
        )}
      >
        <Avatar name={comment.author} src={comment.avatarUrl} size="size-8" />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="text-sm font-semibold">{comment.author}</span>
            {comment.badge ? (
              <span className="rounded-full bg-primary/10 px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-primary">
                {comment.badge}
              </span>
            ) : null}
            {comment.role ? (
              <span className="text-xs text-muted-foreground">
                {comment.role}
              </span>
            ) : null}
            <time
              dateTime={comment.createdAt}
              title={formatFullId(comment.createdAt)}
              className="text-xs text-muted-foreground"
            >
              {formatRelativeId(comment.createdAt)}
            </time>
            {comment.edited ? (
              <span className="text-[10px] italic text-muted-foreground">
                diedit
              </span>
            ) : null}
            {isResolved ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-px text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-2.5" aria-hidden="true" />
                Terselesaikan
              </span>
            ) : null}
          </div>

          {editing ? (
            <div className="mt-2">
              <CommentComposer
                author={shared.currentUser}
                authorAvatar={shared.currentUserAvatar}
                value={shared.editDraft}
                onChange={shared.onEditDraft}
                mentions={shared.editMentions}
                onMentionsChange={shared.onEditMentions}
                onMentionSearch={shared.onMentionSearch}
                onSubmit={() => shared.onSubmitEdit(comment)}
                onCancel={shared.onCancelEdit}
                placeholder="Ubah teks…"
                submitLabel="Simpan"
                autoFocus
                compact
                maxLength={shared.maxLength}
                allowEmpty={Boolean(comment.hasAttachment)}
              />
            </div>
          ) : comment.body ? (
            <p className="mt-1 whitespace-pre-line break-words text-sm leading-6 text-foreground/90">
              {shared.renderBody
                ? shared.renderBody(comment)
                : renderRichText(comment.body, comment.mentions ?? [])}
            </p>
          ) : null}

          {!editing && shared.renderExtra ? shared.renderExtra(comment) : null}

          <div className="mt-1 flex flex-wrap items-center gap-0.5">
            <button
              type="button"
              onClick={() => shared.onToggleLike(comment)}
              aria-pressed={isLiked}
              aria-label={
                isLiked
                  ? `Batalkan suka pada tulisan ${comment.author}`
                  : `Sukai tulisan ${comment.author}`
              }
              className={cn(
                tombolAksi,
                "rounded-full border px-2",
                isLiked
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <motion.span
                key={isLiked ? "on" : "off"}
                initial={shared.reduce ? false : { scale: isLiked ? 0.6 : 1 }}
                animate={{ scale: 1 }}
                transition={
                  shared.reduce
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 520, damping: 18 }
                }
              >
                <Heart
                  className="size-3.5"
                  fill={isLiked ? "currentColor" : "none"}
                  aria-hidden="true"
                />
              </motion.span>
              {likeCount > 0 ? (
                <span className="tabular-nums">{likeCount}</span>
              ) : (
                <span>Suka</span>
              )}
            </button>

            {reactions.map((reaction) =>
              reaction.count > 0 || reaction.active ? (
                <button
                  key={reaction.type}
                  type="button"
                  onClick={() =>
                    shared.onToggleReaction(comment, reaction.type)
                  }
                  aria-pressed={reaction.active}
                  aria-label={`Reaksi ${reaction.label} pada tulisan ${comment.author}`}
                  className={cn(
                    tombolAksi,
                    "rounded-full border px-2",
                    reaction.active
                      ? reaction.activeClass
                      : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <reaction.Icon className="size-3.5" aria-hidden="true" />
                  <span className="tabular-nums">{reaction.count}</span>
                </button>
              ) : null,
            )}

            <div className="relative flex items-center">
              <button
                type="button"
                onClick={() =>
                  shared.onOpenReactionMenu(menuOpen ? null : comment.id)
                }
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`Tambah reaksi pada tulisan ${comment.author}`}
                className="grid size-11 place-items-center rounded-full border border-dashed border-border text-muted-foreground transition-colors hover:border-solid hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-7"
              >
                <Plus className="size-3.5" aria-hidden="true" />
              </button>
              <AnimatePresence>
                {menuOpen ? (
                  <motion.div
                    key="reaction-menu"
                    role="menu"
                    aria-label={`Beri reaksi pada tulisan ${comment.author}`}
                    initial={shared.reduce ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shared.reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
                    transition={{ duration: shared.reduce ? 0 : 0.16 }}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        event.stopPropagation();
                        shared.onOpenReactionMenu(null);
                      }
                    }}
                    className="absolute left-0 top-full z-30 mt-1 flex items-center gap-0.5 rounded-full border border-border bg-popover p-1 text-popover-foreground shadow-lg"
                  >
                    {REACTIONS.map((reaction) => {
                      const active = (comment.myReactions ?? []).includes(
                        reaction.type,
                      );
                      return (
                        <button
                          key={reaction.type}
                          type="button"
                          role="menuitemcheckbox"
                          aria-checked={active}
                          aria-label={reaction.label}
                          title={reaction.label}
                          onClick={() => {
                            shared.onToggleReaction(comment, reaction.type);
                            shared.onOpenReactionMenu(null);
                          }}
                          className={cn(
                            "grid size-11 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-8",
                            active
                              ? reaction.activeClass
                              : "text-muted-foreground hover:bg-muted hover:text-foreground",
                          )}
                        >
                          <reaction.Icon className="size-4" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() =>
                replying
                  ? shared.onCancelReply()
                  : shared.onStartReply(comment)
              }
              aria-expanded={replying}
              className={cn(
                tombolAksi,
                "text-muted-foreground hover:text-foreground",
              )}
            >
              <MessageSquare className="size-3.5" aria-hidden="true" />
              Balas
            </button>

            {comment.canResolve ? (
              <button
                type="button"
                onClick={() => shared.onToggleResolve(comment)}
                aria-pressed={isResolved}
                title={
                  isResolved
                    ? "Batalkan tanda terselesaikan"
                    : "Tandai sebagai penyelesai"
                }
                className={cn(
                  tombolAksi,
                  isResolved
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                {isResolved ? "Terselesaikan" : "Selesaikan"}
              </button>
            ) : null}

            {comment.canEdit ? (
              <button
                type="button"
                onClick={() => shared.onStartEdit(comment)}
                aria-label={`Edit tulisan ${comment.author}`}
                className={cn(
                  tombolAksi,
                  "text-muted-foreground hover:text-foreground",
                )}
              >
                <Pencil className="size-3.5" aria-hidden="true" />
                Edit
              </button>
            ) : null}

            {comment.canDelete ? (
              <button
                type="button"
                onClick={() => shared.onDelete(comment)}
                aria-label={`Hapus tulisan ${comment.author}`}
                className={cn(
                  tombolAksi,
                  "text-muted-foreground hover:text-destructive",
                )}
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                Hapus
              </button>
            ) : null}

            {replies.length > 0 ? (
              <button
                type="button"
                onClick={() => shared.onToggleCollapse(comment.id)}
                aria-expanded={!isCollapsed}
                className={cn(
                  tombolAksi,
                  "text-muted-foreground hover:text-foreground",
                )}
              >
                <motion.span
                  animate={{ rotate: isCollapsed ? -90 : 0 }}
                  transition={
                    shared.reduce
                      ? { duration: 0 }
                      : { duration: 0.18, ease: EASE }
                  }
                >
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                </motion.span>
                {isCollapsed
                  ? `Tampilkan ${replies.length} balasan`
                  : `Sembunyikan ${replies.length} balasan`}
              </button>
            ) : null}
          </div>

          <AnimatePresence initial={false}>
            {replying ? (
              <motion.div
                key="reply-composer"
                // Tanpa animasi tinggi/overflow-hidden agar dropdown mention
                // tidak terpotong wadah composer balasan.
                initial={shared.reduce ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shared.reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: shared.reduce ? 0 : 0.24, ease: EASE }}
              >
                <div className="pt-2">
                  <CommentComposer
                    author={shared.currentUser}
                    authorAvatar={shared.currentUserAvatar}
                    value={shared.replyDraft}
                    onChange={shared.onReplyDraft}
                    mentions={shared.replyMentions}
                    onMentionsChange={shared.onReplyMentions}
                    onMentionSearch={shared.onMentionSearch}
                    onSubmit={() => shared.onSubmitReply(comment)}
                    onCancel={shared.onCancelReply}
                    placeholder={`Balas ${comment.author}…`}
                    submitLabel="Balas"
                    autoFocus
                    compact
                    maxLength={shared.maxLength}
                  />
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      {replies.length > 0 && !isCollapsed ? (
        <div
          className={cn(
            "border-l border-border/70",
            depth === 0
              ? "ml-3 pl-3 sm:ml-11 sm:pl-4"
              : depth === 1
                ? "ml-3 pl-3 sm:ml-8 sm:pl-4"
                : "ml-2 pl-2 sm:ml-5 sm:pl-3",
          )}
        >
          <ul className="flex flex-col gap-3 pt-1">
            <AnimatePresence initial={false}>
              {replies.map((reply) => (
                <CommentNode
                  key={reply.id}
                  comment={reply}
                  shared={shared}
                  depth={depth + 1}
                />
              ))}
            </AnimatePresence>
          </ul>
        </div>
      ) : null}
    </motion.li>
  );
}

const SORTS: { id: CommentSort; label: string }[] = [
  { id: "newest", label: "Terbaru" },
  { id: "oldest", label: "Terlama" },
  { id: "top", label: "Teratas" },
];

const FILTERS: { id: CommentFilter; label: string }[] = [
  { id: "all", label: "Semua" },
  { id: "unanswered", label: "Belum dibalas" },
  { id: "mine", label: "Milik saya" },
  { id: "resolved", label: "Terselesaikan" },
];

/**
 * Panel diskusi lengkap: composer dengan mention, balasan bersarang yang
 * bisa dilipat, like hati plus reaksi tambahan, pengalih urutan/filter
 * ramah keyboard, jawaban terselesaikan yang disorot, tumpukan peserta,
 * edit inline, dan hapus (urungkan ditangani induk lewat restore server).
 * Teks mendukung **tebal**, *miring*, `kode`, tautan, dan chip mention
 * terdaftar. Composer mendukung Ctrl/⌘ + Enter dan Escape.
 *
 * @requires react, motion/react, lucide-react
 */
export function CommentThread({
  comments,
  title = "Diskusi",
  description,
  currentUser = "Anda",
  currentUserId,
  currentUserAvatar,
  onPost,
  onLike,
  onReact,
  onToggleResolve,
  onEdit,
  onDelete,
  onMentionSearch,
  renderBody,
  renderExtra,
  composerExtra,
  composerAllowEmpty = false,
  composerPlaceholder = "Tulis komentar…",
  composerSubmitLabel = "Kirim",
  maxLength = 500,
  topLabel = "komentar",
  replyLabel = "balasan",
  highlightId,
  variant = "card",
  sort: sortProp,
  onSortChange,
  filter: filterProp,
  onFilterChange,
  filterCounts,
  showFilter = true,
  showParticipants = true,
  emptyLabel,
  emptyHint,
  className,
  ...props
}: CommentThreadProps) {
  const reduce = useHydratedReducedMotion();
  const [draft, setDraft] = React.useState("");
  const [draftMentions, setDraftMentions] = React.useState<SelectedMention[]>(
    [],
  );
  const [replyDraft, setReplyDraft] = React.useState("");
  const [replyMentions, setReplyMentions] = React.useState<SelectedMention[]>(
    [],
  );
  const [replyingTo, setReplyingTo] = React.useState<string | null>(null);
  const [editDraft, setEditDraft] = React.useState("");
  const [editMentions, setEditMentions] = React.useState<SelectedMention[]>(
    [],
  );
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [reactionMenu, setReactionMenu] = React.useState<string | null>(null);
  const [collapsed, setCollapsed] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [sortInternal, setSortInternal] = React.useState<CommentSort>("newest");
  const [filterInternal, setFilterInternal] =
    React.useState<CommentFilter>("all");
  const [announcement, setAnnouncement] = React.useState("");
  const sortRefs = React.useRef(new Map<string, HTMLButtonElement>());
  const filterRefs = React.useRef(new Map<string, HTMLButtonElement>());

  const sort = sortProp ?? sortInternal;
  const filter = filterProp ?? filterInternal;
  // Terkendali dari induk berarti urut/filter sudah dikerjakan server.
  const serverDriven = sortProp !== undefined || filterProp !== undefined;

  const setSort = (next: CommentSort) => {
    if (sortProp === undefined) setSortInternal(next);
    onSortChange?.(next);
  };
  const setFilter = (next: CommentFilter) => {
    if (filterProp === undefined) setFilterInternal(next);
    onFilterChange?.(next);
  };

  const visible = React.useMemo(() => {
    if (serverDriven) return comments;
    const milikSaya = (comment: Comment) =>
      currentUserId !== undefined
        ? String(comment.authorId) === String(currentUserId)
        : comment.author === currentUser;
    const list = comments.filter((comment) => {
      if (filter === "unanswered") return (comment.replies?.length ?? 0) === 0;
      if (filter === "mine") return milikSaya(comment);
      if (filter === "resolved")
        return Boolean(
          comment.resolved ||
            comment.replies?.some((reply) => reply.resolved),
        );
      return true;
    });
    const time = (comment: Comment) => new Date(comment.createdAt).getTime();
    if (sort === "top") {
      list.sort(
        (left, right) => score(right) - score(left) || time(right) - time(left),
      );
    } else if (sort === "newest") {
      list.sort((left, right) => time(right) - time(left));
    } else {
      list.sort((left, right) => time(left) - time(right));
    }
    return list;
  }, [comments, serverDriven, sort, filter, currentUser, currentUserId]);

  const total = countAll(comments);
  const participants = React.useMemo(
    () => collectAuthors(comments),
    [comments],
  );

  React.useEffect(() => {
    if (!reactionMenu) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setReactionMenu(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [reactionMenu]);

  const toggleCollapse = (id: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const startReply = (comment: Comment) => {
    setReplyingTo(comment.id);
    // Balasan diawali mention penulis node yang dibalas; bisa dihapus.
    if (
      comment.authorId !== undefined &&
      String(comment.authorId) !== String(currentUserId)
    ) {
      setReplyDraft(`@${comment.author} `);
      setReplyMentions([{ userId: comment.authorId, name: comment.author }]);
    } else {
      setReplyDraft("");
      setReplyMentions([]);
    }
    setEditingId(null);
    setCollapsed((current) => {
      if (!current.has(comment.id)) return current;
      const next = new Set(current);
      next.delete(comment.id);
      return next;
    });
  };

  const postTopLevel = async () => {
    const body = draft.trim();
    if (body.length === 0 && !composerAllowEmpty) return;
    await onPost?.(body, null, syncMentionIds(body, draftMentions));
    setDraft("");
    setDraftMentions([]);
    if (filter !== "all") setFilter("all");
    setAnnouncement(`${topLabel} terkirim.`);
  };

  const submitReply = async (parent: Comment) => {
    const body = replyDraft.trim();
    if (body.length === 0) return;
    await onPost?.(body, parent.id, syncMentionIds(body, replyMentions));
    setReplyDraft("");
    setReplyMentions([]);
    setReplyingTo(null);
    setAnnouncement("Balasan terkirim.");
  };

  const startEdit = (comment: Comment) => {
    setEditingId(comment.id);
    setEditDraft(comment.body);
    setEditMentions(
      (comment.mentions ?? []).map((m) => ({
        userId: m.userId,
        name: m.name,
      })),
    );
    setReplyingTo(null);
  };

  const submitEdit = async (comment: Comment) => {
    const body = editDraft.trim();
    if (body.length === 0 && !comment.hasAttachment) return;
    await onEdit?.(comment, body, syncMentionIds(body, editMentions));
    setEditingId(null);
    setEditDraft("");
    setEditMentions([]);
    setAnnouncement("Perubahan tersimpan.");
  };

  const handleSortKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    id: CommentSort,
  ) => {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "ArrowUp" &&
      event.key !== "ArrowDown"
    ) {
      return;
    }
    event.preventDefault();
    const index = SORTS.findIndex((entry) => entry.id === id);
    const offset =
      event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
    const next = SORTS[(index + offset + SORTS.length) % SORTS.length];
    if (next) {
      setSort(next.id);
      sortRefs.current.get(next.id)?.focus();
    }
  };

  const handleFilterKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    id: CommentFilter,
  ) => {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "ArrowUp" &&
      event.key !== "ArrowDown"
    ) {
      return;
    }
    event.preventDefault();
    const index = FILTERS.findIndex((entry) => entry.id === id);
    const offset =
      event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
    const next = FILTERS[(index + offset + FILTERS.length) % FILTERS.length];
    if (next) {
      setFilter(next.id);
      filterRefs.current.get(next.id)?.focus();
    }
  };

  const shared: SharedThreadState = {
    reactionMenu,
    collapsed,
    replyingTo,
    replyDraft,
    replyMentions,
    editingId,
    editDraft,
    editMentions,
    highlightId,
    reduce,
    currentUser,
    currentUserAvatar,
    maxLength,
    onMentionSearch,
    renderBody,
    renderExtra,
    onToggleLike: (comment) => onLike?.(comment, !comment.likedByMe),
    onToggleReaction: (comment, reaction) => {
      const active = !(comment.myReactions ?? []).includes(reaction);
      onReact?.(comment, reaction, active);
      setAnnouncement(active ? "Reaksi ditambahkan." : "Reaksi dihapus.");
    },
    onOpenReactionMenu: setReactionMenu,
    onToggleCollapse: toggleCollapse,
    onStartReply: startReply,
    onCancelReply: () => {
      setReplyingTo(null);
      setReplyDraft("");
      setReplyMentions([]);
    },
    onReplyDraft: setReplyDraft,
    onReplyMentions: setReplyMentions,
    onSubmitReply: submitReply,
    onToggleResolve: (comment) => {
      onToggleResolve?.(comment);
      setAnnouncement(
        comment.resolved
          ? "Tanda terselesaikan dibatalkan."
          : "Ditandai terselesaikan.",
      );
    },
    onStartEdit: startEdit,
    onEditDraft: setEditDraft,
    onEditMentions: setEditMentions,
    onSubmitEdit: submitEdit,
    onCancelEdit: () => {
      setEditingId(null);
      setEditDraft("");
      setEditMentions([]);
    },
    onDelete: (comment) => {
      onDelete?.(comment);
      setAnnouncement("Tulisan dihapus. Urungkan tersedia.");
    },
  };

  const frame =
    variant === "plain"
      ? "text-foreground"
      : variant === "glass"
        ? "rounded-2xl border border-border/60 bg-card/60 p-4 text-card-foreground shadow-sm backdrop-blur sm:p-6"
        : "rounded-2xl border bg-card p-4 text-card-foreground shadow-sm sm:p-6";

  const emptyCopy: Record<CommentFilter, { label: string; hint: string }> = {
    all: {
      label: `Belum ada ${topLabel}`,
      hint: "Mulai obrolan dengan tulisan pertama.",
    },
    unanswered: {
      label: `Semua ${topLabel} sudah dibalas`,
      hint: "Kembali ke Semua untuk membaca utas lengkapnya.",
    },
    mine: {
      label: `Belum ada ${topLabel} dari Anda`,
      hint: "Bagikan sesuatu untuk ikut dalam obrolan.",
    },
    resolved: {
      label: `Belum ada ${topLabel} terselesaikan`,
      hint: "Tandai balasan yang menyelesaikan pembahasan.",
    },
  };
  const empty = emptyCopy[filter];

  return (
    <div
      data-slot="comment-thread"
      data-variant={variant}
      data-sort={sort}
      data-filter={filter}
      className={cn("flex w-full flex-col gap-4", frame, className)}
      {...props}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {showParticipants && participants.length > 0 ? (
            <div className="flex shrink-0 items-center -space-x-2">
              {participants.slice(0, 3).map((participant) => (
                <span
                  key={String(participant.authorId ?? participant.author)}
                  className="rounded-full ring-2 ring-background"
                >
                  <Avatar
                    name={participant.author}
                    src={participant.avatarUrl}
                    size="size-7"
                  />
                </span>
              ))}
              {participants.length > 3 ? (
                <span className="grid size-7 place-items-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground ring-2 ring-background">
                  +{participants.length - 3}
                </span>
              ) : null}
            </div>
          ) : null}
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="text-lg font-semibold tracking-[-0.01em]">
              {title}
            </h3>
            {description ? (
              <p className="text-sm leading-5 text-muted-foreground">
                {description}
              </p>
            ) : null}
            <p className="text-xs text-muted-foreground">
              {comments.length} {topLabel} · {total - comments.length}{" "}
              {replyLabel} · {participants.length} peserta
            </p>
          </div>
        </div>
        <div
          role="radiogroup"
          aria-label="Urutkan utas"
          className="inline-flex shrink-0 self-start rounded-lg bg-muted p-0.5"
        >
          {SORTS.map((option) => {
            const selected = sort === option.id;
            return (
              <button
                key={option.id}
                ref={(element) => {
                  if (element) sortRefs.current.set(option.id, element);
                  else sortRefs.current.delete(option.id);
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setSort(option.id)}
                onKeyDown={(event) => handleSortKeyDown(event, option.id)}
                className={cn(
                  "relative min-h-11 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-muted sm:min-h-8",
                  selected
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {selected ? (
                  <motion.span
                    layoutId="comment-sort-pill"
                    className="absolute inset-0 rounded-md bg-background shadow-sm"
                    transition={
                      reduce
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 34 }
                    }
                  />
                ) : null}
                <span className="relative z-10">{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {showFilter ? (
        <div
          role="radiogroup"
          aria-label="Saring utas"
          className="flex flex-wrap items-center gap-1"
        >
          {FILTERS.map((option) => {
            const selected = filter === option.id;
            const count = filterCounts?.[option.id];
            return (
              <button
                key={option.id}
                ref={(element) => {
                  if (element) filterRefs.current.set(option.id, element);
                  else filterRefs.current.delete(option.id);
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                aria-label={
                  count !== undefined
                    ? `${option.label}, ${count}`
                    : option.label
                }
                onClick={() => setFilter(option.id)}
                onKeyDown={(event) => handleFilterKeyDown(event, option.id)}
                className={cn(
                  "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8 sm:px-2.5 sm:py-1",
                  selected
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
                {count !== undefined ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[10px] tabular-nums",
                      selected
                        ? "bg-primary/15 text-primary"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="rounded-xl border border-border bg-background p-3">
        <CommentComposer
          author={currentUser}
          authorAvatar={currentUserAvatar}
          value={draft}
          onChange={setDraft}
          mentions={draftMentions}
          onMentionsChange={setDraftMentions}
          onMentionSearch={onMentionSearch}
          onSubmit={postTopLevel}
          placeholder={composerPlaceholder}
          submitLabel={composerSubmitLabel}
          maxLength={maxLength}
          allowEmpty={composerAllowEmpty}
          extra={composerExtra}
        />
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-10 text-center">
          <MessageSquare
            className="size-5 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-sm font-medium">{emptyLabel ?? empty.label}</p>
          <p className="text-xs text-muted-foreground">
            {emptyHint ?? empty.hint}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          <AnimatePresence initial={false}>
            {visible.map((comment) => (
              <CommentNode key={comment.id} comment={comment} shared={shared} />
            ))}
          </AnimatePresence>
        </ul>
      )}

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

export default CommentThread;
