/** Kart ve raf bileşenleri: yayın, sanatçı, liste, istasyon, tür. */
import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ArtistDTO, Genre, PlaylistDTO, ReleaseDTO, StationDTO } from '../api/types'
import { useContextPlaying, usePlayActions } from '../hooks/actions'
import { cn } from '../lib/cn'
import { fmtYear } from '../lib/format'
import { usePlayer } from '../player/store'
import { Avatar, Cover, PlaylistCover } from './art'
import { IconButton, PlayButton } from './controls'

export const TYPE_LABEL: Record<ReleaseDTO['type'], string> = { album: 'Albüm', ep: 'EP', single: 'Single' }

function CardPlay({ state, onPlay, label }: { state: 'playing' | 'paused' | null; onPlay: () => void; label: string }) {
  const toggle = usePlayer((s) => s.toggle)
  return (
    <div
      className={cn(
        'absolute right-2.5 bottom-2.5 z-10 transition-[opacity,transform] duration-200',
        state ? 'translate-y-0 opacity-100' : 'translate-y-1.5 opacity-0 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100',
      )}
    >
      <PlayButton size="md" playing={state === 'playing'} label={state === 'playing' ? 'Duraklat' : label} onClick={() => (state ? toggle() : onPlay())} />
    </div>
  )
}

const cardBase = 'group relative block shrink-0 rounded-[18px] p-2.5 -m-2.5 transition-colors duration-200 hover:bg-[var(--am-hover-tint)] focus-within:bg-[var(--am-hover-tint)]'

export function ReleaseCard({ release, subtitle, className }: { release: ReleaseDTO; subtitle?: ReactNode; className?: string }) {
  const { playRelease } = usePlayActions()
  const state = useContextPlaying('release', release.id)
  const upcoming = release.status === 'scheduled'
  return (
    <div className={cn(cardBase, className)}>
      <div className="relative overflow-hidden rounded-[14px] shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)]">
        <Cover spec={release.cover} className="w-full rounded-[14px] transition-transform duration-300 ease-out group-hover:scale-[1.02]" />
        {upcoming ? (
          <span className="absolute top-2.5 left-2.5 rounded-full border border-white/15 bg-black/65 px-2.5 py-0.5 text-[11.5px] font-semibold text-white backdrop-blur-md">Yakında</span>
        ) : (
          <CardPlay state={state} onPlay={() => playRelease(release.id)} label={`${release.title} çal`} />
        )}
      </div>
      <Link to={`/yayin/${release.id}`} className="mt-2.5 block truncate text-[14.5px] font-semibold tracking-[-0.01em] after:absolute after:inset-0 after:content-['']">
        {release.title}
      </Link>
      <div className="mt-0.5 truncate text-[13px] text-fog">{subtitle ?? release.artist.name}</div>
    </div>
  )
}

export function ArtistCard({ artist, className }: { artist: ArtistDTO; className?: string }) {
  const { playArtist } = usePlayActions()
  const state = useContextPlaying('artist', artist.id)
  return (
    <div className={cn(cardBase, className)}>
      <div className="relative">
        <Avatar name={artist.name} palette={artist.palette} seed={artist.id} imageUrl={artist.avatarUrl} className="w-full shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)] transition-transform duration-300 ease-out group-hover:scale-[1.02]" />
        <CardPlay state={state} onPlay={() => playArtist(artist.id)} label={`${artist.name} çal`} />
      </div>
      <Link to={`/sanatci/${artist.id}`} className="mt-2.5 block truncate text-[14.5px] font-semibold tracking-[-0.01em] after:absolute after:inset-0 after:content-['']">
        {artist.name}
      </Link>
      <div className="mt-0.5 truncate text-[13px] text-fog">Sanatçı</div>
    </div>
  )
}

export function PlaylistCard({ playlist, className }: { playlist: PlaylistDTO; className?: string }) {
  const { playPlaylist } = usePlayActions()
  const state = useContextPlaying('playlist', playlist.id)
  return (
    <div className={cn(cardBase, className)}>
      <div className="relative overflow-hidden rounded-[14px] shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)]">
        <PlaylistCover playlist={playlist} className="w-full rounded-[14px] transition-transform duration-300 ease-out group-hover:scale-[1.02]" />
        {playlist.trackCount > 0 && <CardPlay state={state} onPlay={() => playPlaylist(playlist.id)} label={`${playlist.name} çal`} />}
      </div>
      <Link to={`/liste/${playlist.id}`} className="mt-2.5 block truncate text-[14.5px] font-semibold tracking-[-0.01em] after:absolute after:inset-0 after:content-['']">
        {playlist.name}
      </Link>
      <div className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-fog">{playlist.editorial ? playlist.description : `${playlist.ownerName} tarafından`}</div>
    </div>
  )
}

export function StationCard({ station, className }: { station: StationDTO; className?: string }) {
  const { playStation } = usePlayActions()
  const state = useContextPlaying('station', station.id)
  return (
    <div className={cn(cardBase, className)}>
      <div className="relative overflow-hidden rounded-[14px] shadow-[0_14px_34px_-14px_rgba(0,0,0,0.55)]">
        <Cover spec={{ pattern: 'dial', palette: station.palette, seed: station.id, text: station.frequency, imageUrl: station.coverUrl }} className="w-full rounded-[14px] transition-transform duration-300 ease-out group-hover:scale-[1.02]" />
        <CardPlay state={state} onPlay={() => playStation(station)} label={`${station.name} dinle`} />
      </div>
      <Link to="/radyo" className="mt-2.5 block truncate text-[14.5px] font-semibold tracking-[-0.01em] after:absolute after:inset-0 after:content-['']">
        {station.name}
      </Link>
      <div className="mt-0.5 truncate text-[13px] text-fog">{station.tagline}</div>
    </div>
  )
}

export function GenreTile({ genre, className }: { genre: Genre; className?: string }) {
  const [a, b, c] = genre.palette
  return (
    <Link
      to={`/tur/${genre.id}`}
      className={cn(
        'group relative isolate block aspect-[16/10] overflow-hidden rounded-[18px] p-4 ring-1 ring-inset ring-white/10 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-14px_rgba(0,0,0,0.5)]',
        className,
      )}
      style={{ backgroundColor: c }}
    >
      <span className="absolute -right-6 -bottom-10 -z-10 h-32 w-32 rounded-full blur-[2px] transition-transform duration-300 group-hover:scale-110" style={{ backgroundColor: a }} />
      <span className="absolute right-12 -bottom-6 -z-10 h-16 w-16 rounded-full opacity-90" style={{ backgroundColor: b }} />
      <span className="block max-w-full font-display text-[15.5px] leading-[1.15] font-medium tracking-[-0.025em] wrap-break-word text-white sm:text-[18px]">{genre.name}</span>
      <div className="grain" />
    </Link>
  )
}

/** Başlıklı, yatay kaydırılan raf. `title` verilmezse yalnızca kaydırıcı çizilir. */
export function Shelf({ title, href, children, subtitle }: { title?: string; href?: string; subtitle?: string; children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null)
  const scroll = (dir: 1 | -1) => scroller.current?.scrollBy({ left: dir * scroller.current.clientWidth * 0.8, behavior: 'smooth' })
  return (
    <section className={cn('group/shelf', title && 'mt-11 first:mt-6')}>
      {title && (
        <div className="mb-3.5 flex items-end justify-between gap-4 px-5 md:px-8">
          <div className="min-w-0">
            <h2 className="font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">{title}</h2>
            {subtitle && <p className="mt-1 text-[13.5px] text-fog">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <IconButton label="Geri kaydır" size="sm" className="hidden border border-line bg-[var(--sl-surface-1)] md:inline-grid" onClick={() => scroll(-1)}>
              <ChevronLeft className="h-4.5 w-4.5" />
            </IconButton>
            <IconButton label="İleri kaydır" size="sm" className="hidden border border-line bg-[var(--sl-surface-1)] md:inline-grid" onClick={() => scroll(1)}>
              <ChevronRight className="h-4.5 w-4.5" />
            </IconButton>
            {href && (
              <Link to={href} className="ml-2 text-[13.5px] font-semibold text-fog transition-colors hover:text-paper">
                Tümü
              </Link>
            )}
          </div>
        </div>
      )}
      <div ref={scroller} className="no-scrollbar flex snap-x gap-5 overflow-x-auto scroll-px-5 px-5 pt-2 pb-3 md:scroll-px-8 md:px-8 [&>*]:w-[152px] [&>*]:snap-start sm:[&>*]:w-[172px]">
        {children}
      </div>
    </section>
  )
}

/** Yayın kartı alt yazısı: yıl ve tür. */
export function releaseSubtitle(r: ReleaseDTO) {
  return `${fmtYear(r.releaseDate)}, ${TYPE_LABEL[r.type]}`
}
