import React, { useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
    Briefcase,
    ChevronRight,
    CornerDownLeft,
    Laptop,
    LayoutGrid,
    Loader2,
    Moon,
    SearchX,
    Sun,
    type LucideIcon,
} from 'lucide-react'
import { useSearchOptional } from '@/context/search-context'
import { useTheme } from '@/context/theme-provider'
import {
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command'
import { sidebarData } from './layout/data/sidebar-data'
import type { NavGroup } from './layout/type'
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api-client'
import { useDebounce } from '@/hooks/use-debounce'
import { useAuthStore } from '@/stores/auth-stores'
import { useMenuPermissionStore } from '@/stores/menu-permission-store'
import { canViewAdvancedMvpFeatures } from '@/lib/mvp-access'
import { filterSidebarNavGroups } from '@/lib/sidebar-nav'
import { cn } from '@/lib/utils'
import {
    saringMenuAltA,
    saringMenuDenganQuery,
    saringPaketPekerjaan,
    type HasilPencarian,
} from './command-menu-filter'

const noop = () => undefined

type EntriMenu = {
    kunci: string
    judul: string
    /** Jejak induk, mis. nama grup menu atau menu induk sub-menu. */
    jejak?: string
    url: string
    ikon?: LucideIcon
}

/** Ratakan isi satu grup menu menjadi entri yang bisa dipilih. */
function entriDariGrup(group: NavGroup, jejakGrup: boolean): EntriMenu[] {
    return group.items.flatMap((item) => {
        if (item.url) {
            return [
                {
                    kunci: `menu:${group.title}:${item.title}:${item.url}`,
                    judul: item.title,
                    jejak: jejakGrup ? group.title : undefined,
                    url: item.url,
                    ikon: item.icon,
                },
            ]
        }
        return (item.items ?? []).map((sub) => ({
            kunci: `menu:${group.title}:${item.title}:${sub.title}:${sub.url}`,
            judul: sub.title,
            jejak: jejakGrup ? `${group.title} › ${item.title}` : item.title,
            url: sub.url,
            ikon: sub.icon ?? item.icon,
        }))
    })
}

function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
    return (
        <kbd
            className={cn(
                'border-border bg-muted/70 text-muted-foreground inline-flex h-5 min-w-5 items-center justify-center rounded border px-1 font-sans text-[10px] font-medium',
                className,
            )}
        >
            {children}
        </kbd>
    )
}

const KELAS_ITEM =
    'group/item mx-1 items-center gap-3 rounded-xl px-2.5 py-2.5 data-[selected=true]:bg-[#fdf0f6] data-[selected=true]:text-foreground dark:data-[selected=true]:bg-[#2b2140]'
const KELAS_TILE_MENU =
    'bg-muted/70 text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors group-data-[selected=true]/item:bg-white group-data-[selected=true]/item:text-[#b8326e] group-data-[selected=true]/item:shadow-sm dark:group-data-[selected=true]/item:bg-white/10 dark:group-data-[selected=true]/item:text-[#ffb7d5] dark:group-data-[selected=true]/item:shadow-none'
const KELAS_TILE_PAKET =
    'flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#fdf0f6] text-[#b8326e] transition-colors group-data-[selected=true]/item:bg-[#ff8fbe] group-data-[selected=true]/item:text-[#4a1030] dark:bg-[#2b2140] dark:text-[#ffb7d5] dark:group-data-[selected=true]/item:bg-[#674bb5] dark:group-data-[selected=true]/item:text-white'
const KELAS_ENTER =
    'text-muted-foreground ml-auto flex shrink-0 items-center gap-1 text-[11px] opacity-0 transition-opacity group-data-[selected=true]/item:opacity-100'

/**
 * Pencarian Alt+A: hanya menu dan paket pekerjaan.
 *
 * Kategori lain dari GET /search (dokumentasi, output, desa, penerima,
 * progress, kontrak, penyedia, kegiatan) sengaja tidak ditampilkan di sini;
 * pencarian lengkap tetap ada di halaman /search.
 */
export function CommandMenu() {
    const navigate = useNavigate()
    const { theme, setTheme } = useTheme()
    const searchContext = useSearchOptional()
    const open = searchContext?.open ?? false
    const setOpen = searchContext?.setOpen ?? noop
    const [searchQuery, setSearchQuery] = React.useState('')
    const [terpilih, setTerpilih] = React.useState('')
    const debouncedQuery = useDebounce(searchQuery, 300)
    const roles = useAuthStore((state) => state.auth.user?.roles)
    const canAccessMenu = useMenuPermissionStore((state) => state.canAccessMenu)
    // canAccessMenu adalah fungsi yang referensinya tetap saat izin dimuat. Karena itu dependensi memo
    // harus ikut isLoaded dan allowedMenus, supaya menu tidak tertinggal kosong dari izin awal.
    const izinSudahDimuat = useMenuPermissionStore((state) => state.isLoaded)
    const izinMenu = useMenuPermissionStore((state) => state.allowedMenus)
    const showAdvancedFeatures = canViewAdvancedMvpFeatures(roles)

    const query = searchQuery.trim()
    const adaQuery = query.length > 0

    const { data: searchResults, isFetching } = useQuery({
        queryKey: ['global-search', debouncedQuery],
        queryFn: async () => {
            if (!debouncedQuery) return []
            const res = await api.get<{ success: boolean; data: HasilPencarian[] }>(
                `/search?q=${encodeURIComponent(debouncedQuery)}`,
            )
            return res.data || []
        },
        enabled: Boolean(searchContext) && open && debouncedQuery.length > 0,
    })

    const runCommand = React.useCallback(
        (command: () => unknown) => {
            setOpen(false)
            command()
            setSearchQuery('')
        },
        [setOpen],
    )

    // Hanya paket pekerjaan; kategori lain tidak masuk Alt+A.
    const paketPekerjaan = useMemo(
        () => (adaQuery ? saringPaketPekerjaan(searchResults) : []),
        [adaQuery, searchResults],
    )
    const sedangMencariPaket = adaQuery && (debouncedQuery !== query || isFetching)

    const commandNavGroups = useMemo(
        () =>
            izinSudahDimuat
                ? saringMenuAltA(
                      filterSidebarNavGroups(sidebarData.navGroups, {
                          canAccessMenu,
                          showAdvancedFeatures,
                      }),
                  )
                : [],
        // izinMenu ikut dependensi supaya menu dimuat ulang saat izin berubah.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [canAccessMenu, showAdvancedFeatures, izinSudahDimuat, izinMenu],
    )

    const filteredNavGroups = useMemo(
        () => saringMenuDenganQuery(commandNavGroups, searchQuery),
        [commandNavGroups, searchQuery],
    )
    const entriMenuHasilQuery = useMemo(
        () => filteredNavGroups.flatMap((group) => entriDariGrup(group, true)),
        [filteredNavGroups],
    )

    // Pilihan keyboard selalu mulai dari item teratas yang terlihat. Tanpa ini,
    // saat hasil paket pekerjaan datang belakangan (sesudah debounce), pilihan
    // tertinggal di menu dan Enter membuka menu, bukan paket teratas.
    const nilaiPertama = adaQuery
        ? paketPekerjaan.length > 0
            ? `pekerjaan:${paketPekerjaan[0].id}:${paketPekerjaan[0].url ?? ''}`
            : (entriMenuHasilQuery[0]?.kunci ?? '')
        : filteredNavGroups.length > 0
          ? (entriDariGrup(filteredNavGroups[0], false)[0]?.kunci ?? '')
          : ''
    React.useEffect(() => {
        setTerpilih(nilaiPertama)
    }, [nilaiPertama])

    if (!searchContext) {
        return null
    }

    const renderEntriMenu = (entri: EntriMenu) => {
        const Ikon = entri.ikon ?? LayoutGrid
        return (
            <CommandItem
                key={entri.kunci}
                value={entri.kunci}
                className={KELAS_ITEM}
                onSelect={() => runCommand(() => navigate({ to: entri.url }))}
            >
                <span className={KELAS_TILE_MENU}>
                    <Ikon className='size-4 text-current' />
                </span>
                <span className='flex min-w-0 flex-col'>
                    <span className='truncate text-sm font-medium'>{entri.judul}</span>
                    {entri.jejak && (
                        <span className='text-muted-foreground flex items-center gap-0.5 truncate text-xs'>
                            {entri.jejak.split(' › ').map((bagian, i, semua) => (
                                <React.Fragment key={`${bagian}-${i}`}>
                                    <span className='truncate'>{bagian}</span>
                                    {i < semua.length - 1 && (
                                        <ChevronRight className='size-3 shrink-0' />
                                    )}
                                </React.Fragment>
                            ))}
                        </span>
                    )}
                </span>
                <span className={KELAS_ENTER}>
                    <CornerDownLeft className='size-3.5 text-current' />
                </span>
            </CommandItem>
        )
    }

    const pilihanTema = [
        { nilai: 'light' as const, label: 'Terang', Ikon: Sun },
        { nilai: 'dark' as const, label: 'Gelap', Ikon: Moon },
        { nilai: 'system' as const, label: 'Sistem', Ikon: Laptop },
    ]

    return (
        <CommandDialog
            modal
            open={open}
            onOpenChange={setOpen}
            // Penyaringan dilakukan sendiri: menu disaring dari kata kunci,
            // paket pekerjaan disaring server. Judul paket tidak selalu
            // mengandung kata kunci (mis. cari nama desa/penyedia), jadi
            // penyaringan internal cmdk harus mati agar hasil tidak hilang.
            shouldFilter={false}
            value={terpilih}
            onValueChange={setTerpilih}
            title='Cari menu atau paket pekerjaan'
            description='Ketik untuk mencari menu atau paket pekerjaan di arumanis.'
            className={cn(
                'top-[10%] translate-y-0 gap-0 rounded-2xl border p-0 shadow-2xl sm:max-w-2xl sm:p-0',
                '[&_[data-slot=command-input-wrapper]]:h-14 [&_[data-slot=command-input-wrapper]]:gap-3 [&_[data-slot=command-input-wrapper]]:pr-12 [&_[data-slot=command-input-wrapper]]:pl-4',
                '[&_[data-slot=command-input-wrapper]>svg]:size-5 [&_[data-slot=command-input-wrapper]>svg]:text-[#b8326e] [&_[data-slot=command-input-wrapper]>svg]:opacity-100 dark:[&_[data-slot=command-input-wrapper]>svg]:text-[#ffb7d5]',
                '[&_[data-slot=dialog-close]]:top-3 [&_[data-slot=dialog-close]]:right-3 [&_[data-slot=dialog-close]]:size-8 [&_[data-slot=dialog-close]]:rounded-lg',
            )}
        >
            <CommandInput
                placeholder='Cari menu atau paket pekerjaan…'
                value={searchQuery}
                onValueChange={setSearchQuery}
                className='h-14 text-base'
                trailing={
                    <span className='flex shrink-0 items-center gap-1.5'>
                        {sedangMencariPaket && (
                            <Loader2 className='text-muted-foreground size-4 animate-spin' />
                        )}
                        <span className='hidden items-center gap-1 sm:flex'>
                            <Kbd>Alt</Kbd>
                            <Kbd>A</Kbd>
                        </span>
                    </span>
                }
            />
            {/* Satu area scroll saja: CommandList. Jangan bungkus ScrollArea lagi,
                heading grup akan terpotong seperti sebelumnya. */}
            <CommandList className='max-h-[min(60dvh,26rem)] scroll-py-2 py-1'>
                <CommandEmpty className='px-6 py-10'>
                    {sedangMencariPaket ? (
                        <span className='text-muted-foreground flex items-center justify-center gap-2 text-sm'>
                            <Loader2 className='size-4 animate-spin' />
                            Mencari paket pekerjaan…
                        </span>
                    ) : (
                        <span className='flex flex-col items-center gap-2 text-center'>
                            <SearchX className='text-muted-foreground size-6' />
                            <span className='text-sm font-medium'>
                                {adaQuery
                                    ? `Tidak ada menu atau paket pekerjaan untuk “${query}”.`
                                    : 'Tidak ada menu yang bisa ditampilkan.'}
                            </span>
                            {adaQuery && (
                                <span className='text-muted-foreground text-xs'>
                                    Coba kata kunci lain, mis. nama paket, desa, atau penyedia.
                                </span>
                            )}
                        </span>
                    )}
                </CommandEmpty>

                {adaQuery && paketPekerjaan.length > 0 && (
                    <CommandGroup heading='Paket Pekerjaan'>
                        {paketPekerjaan.map((item) => (
                            <CommandItem
                                key={`pekerjaan-${item.id}`}
                                value={`pekerjaan:${item.id}:${item.url ?? ''}`}
                                className={KELAS_ITEM}
                                onSelect={() => {
                                    if (item.url) {
                                        runCommand(() => navigate({ to: item.url }))
                                    }
                                }}
                            >
                                <span className={KELAS_TILE_PAKET}>
                                    <Briefcase className='size-4 text-current' />
                                </span>
                                <span className='flex min-w-0 flex-col gap-0.5'>
                                    <span className='line-clamp-2 text-sm leading-snug font-medium'>
                                        {item.title}
                                    </span>
                                    {item.subtitle && (
                                        <span className='text-muted-foreground truncate text-xs'>
                                            {item.subtitle}
                                        </span>
                                    )}
                                </span>
                                <span className={KELAS_ENTER}>
                                    Buka
                                    <CornerDownLeft className='size-3.5 text-current' />
                                </span>
                            </CommandItem>
                        ))}
                    </CommandGroup>
                )}

                {adaQuery && sedangMencariPaket && paketPekerjaan.length === 0 && entriMenuHasilQuery.length > 0 && (
                    <div
                        aria-hidden
                        className='text-muted-foreground flex items-center gap-2 px-5 py-3 text-xs'
                    >
                        <Loader2 className='size-3.5 animate-spin' />
                        Mencari paket pekerjaan…
                    </div>
                )}

                {adaQuery
                    ? entriMenuHasilQuery.length > 0 && (
                          <CommandGroup heading='Menu'>
                              {entriMenuHasilQuery.map(renderEntriMenu)}
                          </CommandGroup>
                      )
                    : filteredNavGroups.map((group) => (
                          <CommandGroup key={group.title} heading={group.title}>
                              {entriDariGrup(group, false).map(renderEntriMenu)}
                          </CommandGroup>
                      ))}
            </CommandList>

            <div className='border-border/70 bg-muted/40 flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-4 py-2.5'>
                <span className='text-muted-foreground hidden items-center gap-3 text-[11px] sm:flex'>
                    <span className='flex items-center gap-1'>
                        <Kbd>↑</Kbd>
                        <Kbd>↓</Kbd> navigasi
                    </span>
                    <span className='flex items-center gap-1'>
                        <Kbd>Enter</Kbd> buka
                    </span>
                    <span className='flex items-center gap-1'>
                        <Kbd>Esc</Kbd> tutup
                    </span>
                </span>
                <span className='ml-auto flex items-center gap-1' aria-label='Tema tampilan'>
                    <span className='text-muted-foreground mr-1 text-[11px]'>Tema</span>
                    {pilihanTema.map(({ nilai, label, Ikon }) => (
                        <button
                            key={nilai}
                            type='button'
                            onClick={() => runCommand(() => setTheme(nilai))}
                            aria-pressed={theme === nilai}
                            className={cn(
                                'flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition-colors',
                                theme === nilai
                                    ? 'bg-[#fdf0f6] text-[#b8326e] dark:bg-[#2b2140] dark:text-[#ffb7d5]'
                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                            )}
                        >
                            <Ikon className='size-3.5' />
                            {label}
                        </button>
                    ))}
                </span>
            </div>
        </CommandDialog>
    )
}
