/** Şarkı listesi (.sl-track-row): albüm, liste, sanatçı ve arama sayfalarında ortak. */
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Clock3, Disc3, Ellipsis, Headphones, Heart, Link2, ListEnd, ListPlus, Mic2, Pause, Play, SlidersHorizontal, Trash2, UserRound } from 'lucide-react'
import type { TrackDTO } from '../api/types'
import { useToggleLike } from '../hooks/actions'
import { useLikedSet } from '../hooks/queries'
import { cn } from '../lib/cn'
import { fmtNumber, fmtTime } from '../lib/format'
import { copyLink } from '../lib/share'
import { useJam } from '../player/jamStore'
import { usePlayer, type PlayContext } from '../player/store'
import { Cover } from './art'
import { EqBars, Explicit, IconButton } from './controls'
import { Menu, type MenuItem } from './overlay'
import { toast, useUi } from './uiStore'

export function ArtistLinks({ track, className }: { track: TrackDTO; className?: string }) {
  const all = [...track.artists, ...track.featured]
  return (
    <span className={cn('truncate', className)}>
      {all.map((a, i) => (
        <span key={a.id}>
          {i > 0 && ', '}
          <Link to={`/sanatci/${a.id}`} className="transition-colors hover:text-paper hover:underline" onClick={(e) => e.stopPropagation()}>
            {a.name}
          </Link>
        </span>
      ))}
    </span>
  )
}

export function LikeButton({ track, className, always }: { track: TrackDTO; className?: string; always?: boolean }) {
  const liked = useLikedSet().has(track.id)
  const like = useToggleLike()
  return (
    <IconButton
      label={liked ? 'Beğenilenlerden çıkar' : 'Beğen'}
      size="sm"
      active={liked}
      onClick={(e) => {
        e.stopPropagation()
        like.mutate({ id: track.id, liked: !liked })
      }}
      className={cn(!liked && !always && 'opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100', className)}
    >
      <Heart className="h-[18px] w-[18px]" fill={liked ? 'currentColor' : 'none'} />
    </IconButton>
  )
}

export function trackMenuItems(track: TrackDTO, extra: Array<MenuItem | 'divider'> = []): Array<MenuItem | 'divider'> {
  const openModal = useUi.getState().openModal
  const jamRoom = useJam.getState().room
  return [
    {
      label: 'Sıraya ekle',
      icon: <ListEnd className="h-4 w-4" />,
      disabled: !track.playable,
      onSelect: () => {
        usePlayer.getState().addToQueue([track])
        toast('Sıraya eklendi', { action: { label: 'Sırayı gör', href: '/sira' } })
      },
    },
    ...(jamRoom
      ? [
          {
            label: `Jam sırasına ekle (${jamRoom.code})`,
            icon: <Headphones className="h-4 w-4" />,
            disabled: !track.playable,
            onSelect: () => useJam.getState().addTrackToJam(track),
          },
        ]
      : []),
    { label: 'Çalma listesine ekle', icon: <ListPlus className="h-4 w-4" />, onSelect: () => openModal({ type: 'addToPlaylist', tracks: [track] }) },
    { label: '16 EQ ses ayarları', icon: <SlidersHorizontal className="h-4 w-4" />, onSelect: () => openModal({ type: 'eq' }) },
    ...extra,
    'divider',
    { label: 'Şarkı sayfası', icon: <Mic2 className="h-4 w-4" />, href: `/sarki/${track.id}` },
    { label: 'Sanatçıya git', icon: <UserRound className="h-4 w-4" />, href: `/sanatci/${track.artists[0]?.id}` },
    { label: 'Yayına git', icon: <Disc3 className="h-4 w-4" />, href: `/yayin/${track.release.id}` },
    {
      label: 'Bağlantıyı kopyala',
      icon: <Link2 className="h-4 w-4" />,
      onSelect: () => {
        copyLink(`/sarki/${track.id}`, `${track.title} – ${track.artists.map((a) => a.name).join(', ')}`).then(
          (kind) => toast(kind === 'link' ? 'Bağlantı kopyalandı' : 'Şarkı adı kopyalandı'),
          () => toast('Kopyalanamadı: tarayıcı panoya erişime izin vermedi', { tone: 'error' }),
        )
      },
    },
  ]
}

export function TrackMenu({ track, extra, className }: { track: TrackDTO; extra?: Array<MenuItem | 'divider'>; className?: string }) {
  return (
    <Menu
      items={trackMenuItems(track, extra)}
      trigger={(p) => (
        <IconButton label={`${track.title} için seçenekler`} size="sm" className={className} {...p}>
          <Ellipsis className="h-5 w-5" />
        </IconButton>
      )}
    />
  )
}

interface TrackListProps {
  tracks: TrackDTO[]
  context: PlayContext
  showCover?: boolean
  showRelease?: boolean
  showPlays?: boolean
  showHeader?: boolean
  /** Sahibi olunan listede "listeden çıkar" seçeneği. */
  onRemove?: (index: number) => void
  onMove?: (from: number, to: number) => void
  empty?: ReactNode
}

export function TrackList({ tracks, context, showCover, showRelease, showPlays, showHeader = true, onRemove, onMove }: TrackListProps) {
  const currentId = usePlayer((s) => (s.mode === 'track' ? s.current?.id : null))
  const isPlaying = usePlayer((s) => s.isPlaying)
  const toggle = usePlayer((s) => s.toggle)
  const playContext = usePlayer((s) => s.playContext)

  const cols = cn(
    'grid items-center gap-3.5 px-3.5',
    'grid-cols-[28px_minmax(0,1fr)_88px_36px]',
    showRelease && showPlays
      ? 'md:grid-cols-[28px_minmax(0,5fr)_minmax(0,3fr)_88px_36px] lg:grid-cols-[28px_minmax(0,5fr)_minmax(0,3fr)_92px_88px_36px]'
      : showRelease
        ? 'md:grid-cols-[28px_minmax(0,5fr)_minmax(0,3fr)_88px_36px]'
        : showPlays
          ? 'lg:grid-cols-[28px_minmax(0,1fr)_92px_88px_36px]'
          : '',
  )

  return (
    <div role="table" aria-label={`${context.name} şarkıları`} className="space-y-0.5 text-[14.5px]">
      {showHeader && (
        <div role="row" className={cn(cols, 'mb-2 h-9 border-b border-line text-[12.5px] font-semibold text-mist')}>
          <span role="columnheader" className="text-right">
            #
          </span>
          <span role="columnheader">Başlık</span>
          {showRelease && (
            <span role="columnheader" className="hidden md:block">
              Yayın
            </span>
          )}
          {showPlays && (
            <span role="columnheader" className="hidden text-right lg:block">
              Dinlenme
            </span>
          )}
          <span role="columnheader" className="flex justify-end pr-2">
            <Clock3 className="h-4 w-4" aria-label="Süre" />
          </span>
          <span />
        </div>
      )}
      {tracks.map((t, i) => {
        const isCurrent = currentId === t.id
        const extra: Array<MenuItem | 'divider'> = []
        if (onMove && i > 0) extra.push({ label: 'Yukarı taşı', onSelect: () => onMove(i, i - 1) })
        if (onMove && i < tracks.length - 1) extra.push({ label: 'Aşağı taşı', onSelect: () => onMove(i, i + 1) })
        if (onRemove) extra.push({ label: 'Bu listeden çıkar', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => onRemove(i) })
        const play = () => {
          if (!t.playable) {
            toast('Bu şarkı henüz yayında değil')
            return
          }
          if (isCurrent) toggle()
          else playContext(context, tracks, i)
        }
        return (
          <div
            key={`${t.id}-${i}`}
            role="row"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('a,button')) return
              play()
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.target === e.currentTarget) play()
            }}
            tabIndex={0}
            className={cn(
              cols,
              'group/row min-h-[58px] cursor-pointer rounded-[14px] py-1.5 outline-none transition-colors duration-150 hover:bg-[var(--am-hover-tint)] focus-visible:bg-[var(--am-hover-tint)]',
              isCurrent && 'bg-[var(--sl-surface-1)]',
              !t.playable && 'opacity-50',
            )}
          >
            <span role="cell" className="relative flex justify-end text-[13.5px] font-medium text-mist tabular-nums">
              {isCurrent && isPlaying ? (
                <EqBars className="group-hover/row:hidden" />
              ) : (
                <span className={cn('group-hover/row:invisible', isCurrent && 'font-semibold text-brand')}>{i + 1}</span>
              )}
              <button
                aria-label={isCurrent && isPlaying ? 'Duraklat' : `${t.title} çal`}
                onClick={(e) => {
                  e.stopPropagation()
                  play()
                }}
                className="absolute inset-y-0 right-0 hidden items-center text-paper group-hover/row:flex"
              >
                {isCurrent && isPlaying ? <Pause className="h-4 w-4" fill="currentColor" strokeWidth={0} /> : <Play className="h-4 w-4" fill="currentColor" strokeWidth={0} />}
              </button>
            </span>
            <span role="cell" className="flex min-w-0 items-center gap-3.5">
              {showCover && <Cover spec={t.release.cover} className="h-11 w-11 shrink-0 rounded-[10px]" />}
              <span className="min-w-0">
                <Link to={`/sarki/${t.id}`} className={cn('block truncate font-semibold tracking-[-0.01em] hover:underline', isCurrent ? 'text-brand' : 'text-paper')}>
                  {t.title}
                </Link>
                <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[13px] text-fog">
                  {t.explicit && <Explicit />}
                  <ArtistLinks track={t} />
                </span>
              </span>
            </span>
            {showRelease && (
              <span role="cell" className="hidden min-w-0 truncate text-[13.5px] text-fog md:block">
                <Link to={`/yayin/${t.release.id}`} className="transition-colors hover:text-paper hover:underline">
                  {t.release.title}
                </Link>
              </span>
            )}
            {showPlays && (
              <span role="cell" className="hidden text-right text-[13.5px] text-fog tabular-nums lg:block">
                {fmtNumber(t.plays)}
              </span>
            )}
            <span role="cell" className="flex items-center justify-end gap-0.5">
              <LikeButton track={t} />
              <span className="w-11 text-right text-[13.5px] text-fog tabular-nums">{fmtTime(t.durationSec)}</span>
            </span>
            <span role="cell" className="flex justify-end">
              <TrackMenu track={t} extra={extra} className="opacity-100 md:opacity-0 md:group-hover/row:opacity-100 md:focus-visible:opacity-100 aria-expanded:opacity-100" />
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** Sıradaki şarkıyı göstermek için küçük satır (sıra sayfası). */
export function MiniTrackRow({ track, active, onPlay, trailing }: { track: TrackDTO; active?: boolean; onPlay?: () => void; trailing?: ReactNode }) {
  return (
    <div className={cn('group/row flex min-h-[58px] items-center gap-3.5 rounded-[14px] px-3.5 py-1.5 transition-colors hover:bg-[var(--am-hover-tint)]', active && 'bg-[var(--sl-surface-1)]')}>
      <button onClick={onPlay} className="relative shrink-0 overflow-hidden rounded-[10px]" aria-label={`${track.title} çal`}>
        <Cover spec={track.release.cover} className="h-11 w-11 rounded-[10px]" />
        <span className="absolute inset-0 hidden place-items-center bg-black/55 text-white group-hover/row:grid">
          <Play className="h-4 w-4" fill="currentColor" strokeWidth={0} />
        </span>
      </button>
      <span className="min-w-0 flex-1">
        <Link to={`/sarki/${track.id}`} className={cn('block truncate text-[14.5px] font-semibold tracking-[-0.01em] hover:underline', active ? 'text-brand' : 'text-paper')}>
          {track.title}
        </Link>
        <span className="mt-0.5 block truncate text-[13px] text-fog">
          <ArtistLinks track={track} />
        </span>
      </span>
      <span className="text-[13.5px] text-fog tabular-nums">{fmtTime(track.durationSec)}</span>
      {trailing}
    </div>
  )
}
