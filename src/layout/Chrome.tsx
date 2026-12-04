/** Buzlu cam kenar çubuğu, üst çubuk ve mobil alt menü. */
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { ChevronLeft, ChevronRight, Headphones, Heart, House, Library, LogOut, Mic2, Plus, Radio, Search, ShieldCheck, Sparkles, Store, UserRound, Users } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { auth } from '../auth'
import { useLibrary, useMe } from '../hooks/queries'
import { usePlayActions, useContextPlaying } from '../hooks/actions'
import { cn } from '../lib/cn'
import { useJam } from '../player/jamStore'
import { usePlayer } from '../player/store'
import { Avatar, Logo, PlaylistCover } from '../ui/art'
import { EqBars, IconButton, PremiumBadge, ThemeToggle } from '../ui/controls'
import { Menu } from '../ui/overlay'
import { useUi } from '../ui/uiStore'
import type { PlaylistDTO } from '../api/types'

const NAV = [
  { to: '/', label: 'Ana sayfa', icon: House, end: true },
  { to: '/ara', label: 'Keşfet ve Ara', icon: Search },
  { to: '/kutuphane', label: 'Kütüphane', icon: Library },
  { to: '/radyo', label: 'Canlı Radyo', icon: Radio },
  { to: '/jam', label: 'Jam Oturumu', icon: Headphones },
  { to: '/magaza', label: 'Premium', icon: Store },
  { to: '/sanatci-paneli', label: 'Sanatçı Stüdyosu', icon: Mic2 },
]

function SidebarPlaylist({ playlist }: { playlist: PlaylistDTO }) {
  const state = useContextPlaying('playlist', playlist.id)
  return (
    <NavLink
      to={`/liste/${playlist.id}`}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-[12px] px-2.5 py-2 transition-colors duration-150 hover:bg-[var(--am-hover-tint)]',
          isActive && 'bg-[var(--sl-surface-2)]',
        )
      }
    >
      <PlaylistCover playlist={playlist} className="h-11 w-11 shrink-0 rounded-[10px]" />
      <span className="min-w-0 flex-1">
        <span className={cn('block truncate text-[13.5px] font-semibold tracking-[-0.01em]', state && 'text-brand')}>{playlist.name}</span>
        <span className="mt-0.5 block truncate text-[12px] text-mist">{playlist.editorial ? 'Editör listesi' : `Liste · ${playlist.ownerName}`}</span>
      </span>
      {state === 'playing' && <EqBars className="mr-1" />}
    </NavLink>
  )
}

export function Sidebar() {
  const { data: me } = useMe()
  const { data: library } = useLibrary()
  const jamRoom = useJam((s) => s.room)
  const openModal = useUi((s) => s.openModal)
  const likedState = useContextPlaying('liked', 'liked')
  const { playLiked } = usePlayActions()

  const createList = () => {
    if (me && !me.canCreatePlaylist) openModal({ type: 'upsell', reason: 'playlist' })
    else openModal({ type: 'createPlaylist' })
  }

  return (
    <aside className="hidden w-[236px] shrink-0 flex-col gap-2.5 md:flex lg:w-[272px]">
      <div className="am-glass-sidebar rounded-[22px] px-4 pt-5 pb-3.5">
        <NavLink to="/" className="mb-4 ml-1.5 inline-flex items-center" aria-label="Ana sayfa">
          <Logo />
        </NavLink>
        <nav aria-label="Ana menü" className="flex flex-col gap-0.5">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex h-[40px] items-center gap-3 rounded-[12px] px-3 text-[13.5px] font-semibold tracking-[-0.01em] transition-colors duration-150',
                  isActive ? 'bg-[var(--sl-surface-2)] text-paper' : 'text-fog hover:bg-[var(--am-hover-tint)] hover:text-paper',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={cn('h-[19px] w-[19px] shrink-0 transition-colors', isActive && 'text-brand')} strokeWidth={isActive ? 2.3 : 1.9} />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  {to === '/jam' && jamRoom && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand/15 px-2 py-0.5 text-[10.5px] font-bold text-brand">
                      <span className="live-dot h-1.5 w-1.5 rounded-full bg-brand" />
                      {jamRoom.participants.length}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
          {me?.isAdmin && (
            <NavLink
              to="/yonetim"
              className={({ isActive }) =>
                cn(
                  'mt-1 flex h-[40px] items-center gap-3 rounded-[12px] border border-brand/20 px-3 text-[13.5px] font-semibold tracking-[-0.01em] transition-colors duration-150',
                  isActive ? 'bg-brand/18 text-brand' : 'bg-brand/8 text-brand/90 hover:bg-brand/15 hover:text-brand',
                )
              }
            >
              <ShieldCheck className="h-[19px] w-[19px] shrink-0" />
              <span className="truncate">Yönetim Paneli</span>
            </NavLink>
          )}
        </nav>
      </div>

      <div className="am-glass-sidebar flex min-h-0 flex-1 flex-col rounded-[22px]">
        <div className="flex items-center justify-between px-4 pt-4 pb-2.5">
          <span className="font-display text-[14.5px] font-medium tracking-[-0.02em] text-paper">Listelerin</span>
          <div className="flex items-center gap-1.5">
            {me && (
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold tabular-nums',
                  me.canCreatePlaylist ? 'bg-[var(--sl-surface-2)] text-fog' : 'bg-gold/15 text-gold',
                )}
                title="Oluşturduğun liste sayısı / plan sınırı"
              >
                {me.playlistCount}/{me.playlistLimit}
              </span>
            )}
            <IconButton label="Yeni çalma listesi" size="sm" onClick={createList}>
              <Plus className="h-4.5 w-4.5" />
            </IconButton>
          </div>
        </div>
        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
          <NavLink
            to="/begenilenler"
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-[12px] px-2.5 py-2 transition-colors duration-150 hover:bg-[var(--am-hover-tint)]',
                isActive && 'bg-[var(--sl-surface-2)]',
              )
            }
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[10px] bg-linear-to-br from-[#22c55e] via-[#16a34a] to-[#0d5c38] shadow-[0_8px_18px_-6px_rgba(34,197,94,0.45)] ring-1 ring-inset ring-white/15">
              <Heart className="h-5 w-5 text-[#03140a]" fill="currentColor" strokeWidth={0} />
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn('block truncate text-[13.5px] font-semibold tracking-[-0.01em]', likedState && 'text-brand')}>Beğenilen Şarkılar</span>
              <span className="mt-0.5 block truncate text-[12px] text-mist">{library ? `${library.likedTrackIds.length} şarkı` : '…'}</span>
            </span>
            {likedState === 'playing' ? (
              <EqBars className="mr-1" />
            ) : (
              <button
                onClick={(e) => {
                  e.preventDefault()
                  playLiked()
                }}
                className="mr-1 hidden rounded-full bg-[var(--sl-surface-2)] px-2.5 py-1 text-[11.5px] font-semibold text-paper group-hover:block hover:bg-brand hover:text-brand-ink"
              >
                Çal
              </button>
            )}
          </NavLink>
          {library?.playlists.map((p) => <SidebarPlaylist key={p.id} playlist={p} />)}
        </div>
      </div>
    </aside>
  )
}

export function UserMenu() {
  const { data: me } = useMe()
  const navigate = useNavigate()
  const qc = useQueryClient()
  if (!me) return <div className="skeleton h-10 w-36 rounded-full" />
  const switchCharacter = async () => {
    usePlayer.getState().reset()
    await auth.clearCharacter()
    qc.clear()
    navigate('/giris/karakter')
  }
  return (
    <Menu
      items={[
        { label: 'Profil', icon: <UserRound className="h-4 w-4" />, href: `/profil/${me.character.id}` },
        { label: 'Sanatçı stüdyosu', icon: <Mic2 className="h-4 w-4" />, href: '/sanatci-paneli' },
        { label: 'Jam oturumu', icon: <Headphones className="h-4 w-4" />, href: '/jam' },
        ...(me.isAdmin ? [{ label: 'Yönetim paneli', icon: <ShieldCheck className="h-4 w-4" />, href: '/yonetim' }] : []),
        { label: me.plan.priceMonthly === 0 ? "Premium'a geç" : 'Aboneliğin', icon: <Store className="h-4 w-4" />, href: '/magaza' },
        'divider',
        { label: 'Tanıtım sayfası', icon: <Sparkles className="h-4 w-4" />, href: '/tanitim' },
        { label: 'Karakter değiştir', icon: <Users className="h-4 w-4" />, onSelect: switchCharacter },
        {
          label: 'Çıkış yap',
          icon: <LogOut className="h-4 w-4" />,
          onSelect: async () => {
            usePlayer.getState().reset()
            await auth.logout()
            qc.clear()
            navigate('/')
          },
        },
      ]}
      trigger={(p) => (
        <button
          {...p}
          className="flex h-10 items-center gap-2 rounded-full border border-line bg-[var(--sl-glass)] py-1 pr-3.5 pl-1 text-[13.5px] font-semibold tracking-[-0.01em] backdrop-blur-xl transition-colors hover:bg-[var(--sl-surface-2)]"
          aria-label="Hesap menüsü"
        >
          <Avatar name={me.character.name} palette={me.character.palette} seed={me.character.id} imageUrl={me.character.avatarUrl} className="h-7.5 w-7.5" />
          <span className="hidden max-w-36 truncate sm:block">{me.character.name}</span>
          {me.isAdmin ? (
            <span className="hidden rounded-full bg-brand/15 px-2 py-0.5 text-[11px] font-bold text-brand lg:inline-flex">Admin</span>
          ) : (
            me.character.isPremium && <PremiumBadge className="hidden lg:inline-flex" />
          )}
        </button>
      )}
    />
  )
}

export function TopBar({ solid, title }: { solid: boolean; title?: string }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { data: me } = useMe()
  const jamRoom = useJam((s) => s.room)
  const onSearchPage = pathname.startsWith('/ara')

  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-[68px] items-center gap-3 px-4 transition-[background-color,box-shadow,backdrop-filter] duration-200 md:px-7',
        solid ? 'bg-[var(--sl-glass)] shadow-[0_1px_0_var(--am-divider)] backdrop-blur-2xl backdrop-saturate-150' : 'bg-transparent',
      )}
    >
      <div className="md:hidden">
        <NavLink to="/" aria-label="Ana sayfa">
          <Logo size="sm" />
        </NavLink>
      </div>
      <div className="hidden items-center gap-1.5 md:flex">
        <IconButton label="Geri" size="sm" className="border border-line bg-[var(--sl-glass)] backdrop-blur-md" onClick={() => navigate(-1)}>
          <ChevronLeft className="h-4.5 w-4.5" />
        </IconButton>
        <IconButton label="İleri" size="sm" className="border border-line bg-[var(--sl-glass)] backdrop-blur-md" onClick={() => navigate(1)}>
          <ChevronRight className="h-4.5 w-4.5" />
        </IconButton>
      </div>

      {!onSearchPage && (
        <Link
          to="/ara"
          className="hidden h-9 items-center gap-2 rounded-full border border-line bg-[var(--sl-glass)] px-3.5 text-[13px] text-fog backdrop-blur-xl transition-colors hover:border-[var(--am-hover-stroke)] hover:bg-[var(--sl-surface-2)] hover:text-paper md:flex lg:h-10 lg:w-[min(300px,28vw)]"
        >
          <Search className="h-4 w-4 shrink-0 text-mist" />
          <span className="truncate lg:hidden">Ara…</span>
          <span className="hidden truncate lg:inline">Şarkı, sanatçı veya liste ara…</span>
        </Link>
      )}

      <span className={cn('hidden truncate font-display text-[17px] font-medium tracking-[-0.02em] transition-opacity md:block', solid && title ? 'opacity-100' : 'opacity-0')}>
        {title}
      </span>

      <div className="ml-auto flex items-center gap-2">
        {jamRoom && (
          <Link
            to={`/jam/${jamRoom.code}`}
            className="hidden h-9 items-center gap-2 rounded-full border border-brand/35 bg-brand/12 px-3.5 text-[12.5px] font-bold text-brand backdrop-blur-xl transition-colors hover:bg-brand/20 sm:inline-flex"
          >
            <span className="live-dot h-2 w-2 rounded-full bg-brand" />
            {jamRoom.code}
          </Link>
        )}
        <ThemeToggle className="bg-[var(--sl-glass)] backdrop-blur-xl" />
        {me && !me.character.isPremium && !me.isAdmin && (
          <NavLink
            to="/magaza"
            className="sl-cta-glow hidden h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-[13px] font-semibold tracking-[-0.01em] text-brand-ink transition-transform hover:scale-[1.02] hover:bg-brand-hi active:scale-[0.98] sm:inline-flex"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Premium'a geç
          </NavLink>
        )}
        <UserMenu />
      </div>
    </header>
  )
}

export function MobileNav() {
  const { pathname } = useLocation()
  const items = [
    { to: '/', label: 'Ana sayfa', icon: House },
    { to: '/ara', label: 'Ara', icon: Search },
    { to: '/kutuphane', label: 'Kütüphane', icon: Library },
    { to: '/jam', label: 'Jam', icon: Headphones },
    { to: '/radyo', label: 'Radyo', icon: Radio },
  ]
  return (
    <nav aria-label="Alt menü" className="grid grid-cols-5 border-t border-line bg-[var(--sl-glass-strong)] backdrop-blur-2xl backdrop-saturate-150 md:hidden">
      {items.map(({ to, label, icon: Icon }) => {
        const active = to === '/' ? pathname === '/' : pathname.startsWith(to)
        return (
          <NavLink key={to} to={to} className={cn('flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold', active ? 'text-paper' : 'text-mist')}>
            <Icon className={cn('h-[21px] w-[21px]', active && 'text-brand')} strokeWidth={active ? 2.3 : 1.9} />
            {label}
          </NavLink>
        )
      })}
    </nav>
  )
}
