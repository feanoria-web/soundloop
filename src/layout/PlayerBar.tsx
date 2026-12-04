/** Soundloop yüzen cam kapsül oynatıcı (.sl-player-dock / .am-glass-player) ve mobil mini oynatıcı. */
import { Link } from 'react-router'
import { ListMusic, Maximize2, MicVocal, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, SlidersHorizontal, Volume1, Volume2, VolumeX } from 'lucide-react'
import type { TrackDTO } from '../api/types'
import { cn } from '../lib/cn'
import { fmtTime } from '../lib/format'
import { usePlayer } from '../player/store'
import { Cover } from '../ui/art'
import { IconButton, Slider } from '../ui/controls'
import { ArtistLinks, LikeButton } from '../ui/TrackList'
import { useUi } from '../ui/uiStore'

function NowArt({ className }: { className?: string }) {
  const mode = usePlayer((s) => s.mode)
  const current = usePlayer((s) => s.current)
  const station = usePlayer((s) => s.station)
  const ad = usePlayer((s) => s.ad)
  if (mode === 'ad' && ad) return <Cover spec={{ pattern: 'type', palette: ad.palette, seed: ad.id, text: 'Reklam' }} className={className} />
  if (mode === 'radio' && station) return <Cover spec={{ pattern: 'dial', palette: station.palette, seed: station.id, text: station.frequency, imageUrl: station.coverUrl }} className={className} />
  if (current) return <Cover spec={current.release.cover} className={className} />
  return <div className={cn('aspect-square rounded-[14px] bg-[var(--sl-surface-2)] ring-1 ring-inset ring-line', className)} />
}

/** `plain`: bağlantısız (mobil mini oynatıcı; dokununca tam ekran açılsın diye). */
export function NowInfo({ large, plain }: { large?: boolean; plain?: boolean }) {
  const mode = usePlayer((s) => s.mode)
  const current = usePlayer((s) => s.current)
  const station = usePlayer((s) => s.station)
  const ad = usePlayer((s) => s.ad)
  const titleCls = large ? 'font-display text-[26px] leading-[1.08] font-medium tracking-[-0.025em] text-white md:text-[34px]' : 'text-[14px] font-semibold tracking-[-0.01em]'
  const subCls = large ? 'mt-2 text-[15px] text-white/70' : 'text-[12.5px] text-fog'
  if (mode === 'ad' && ad)
    return (
      <div className="min-w-0">
        <div className={cn('truncate', titleCls)}>{ad.sponsor}</div>
        <div className={cn('truncate', subCls)}>
          Reklam ·{' '}
          <Link to="/magaza" className="font-semibold text-gold hover:underline">
            Premium ile reklamsız dinle
          </Link>
        </div>
      </div>
    )
  if (!current)
    return (
      <div className="min-w-0">
        <div className={cn('truncate text-fog', titleCls)}>{station ? station.name : 'Bir şey çal'}</div>
        <div className={cn('truncate', subCls)}>{station ? 'Bağlanıyor…' : 'Albüm, liste veya radyo seç.'}</div>
      </div>
    )
  if (plain)
    return (
      <div className="min-w-0">
        <div className={cn('truncate', titleCls)}>{current.title}</div>
        <div className={cn('flex min-w-0 items-center gap-1.5 truncate', subCls)}>
          {mode === 'radio' && station && <span className="live-dot h-1.5 w-1.5 shrink-0 rounded-full bg-live" />}
          <span className="truncate">
            {mode === 'radio' && station ? `${station.name} · ` : ''}
            {[...current.artists, ...current.featured].map((a) => a.name).join(', ')}
          </span>
        </div>
      </div>
    )
  return (
    <div className="min-w-0 flex-1">
      <Link to={`/sarki/${current.id}`} className={cn('block truncate hover:underline', titleCls)}>
        {current.title}
      </Link>
      <div className={cn('mt-0.5 flex min-w-0 items-center gap-1.5', subCls)}>
        {mode === 'radio' && station && (
          <>
            <span className="live-dot h-1.5 w-1.5 shrink-0 rounded-full bg-live" />
            <Link to="/radyo" className="shrink-0 font-semibold text-paper hover:underline">
              {station.name}
            </Link>
            <span className="shrink-0 opacity-60">·</span>
          </>
        )}
        <ArtistLinks track={current} />
      </div>
    </div>
  )
}

function Transport({ compact, light }: { compact?: boolean; light?: boolean }) {
  const mode = usePlayer((s) => s.mode)
  const isPlaying = usePlayer((s) => s.isPlaying)
  const shuffle = usePlayer((s) => s.shuffle)
  const repeat = usePlayer((s) => s.repeat)
  const hasCurrent = usePlayer((s) => !!s.current || s.mode === 'radio' || s.mode === 'ad')
  const { toggle, next, prev, toggleShuffle, cycleRepeat } = usePlayer.getState()
  const locked = mode === 'radio' || mode === 'ad'
  const repeatLabel = repeat === 'off' ? 'Tekrarla' : repeat === 'all' ? 'Tümünü tekrarla (açık)' : 'Bu şarkıyı tekrarla (açık)'
  const iconTone = light ? 'text-white/75 hover:text-white hover:bg-white/10' : ''
  const secondaryVis = compact ? 'hidden lg:inline-grid' : ''

  return (
    <div className={cn('flex shrink-0 items-center justify-center', compact ? 'gap-1 lg:gap-2.5' : 'gap-2.5')}>
      <IconButton
        label={shuffle ? 'Karıştır (açık)' : 'Karıştır'}
        size="sm"
        active={shuffle}
        disabled={locked || !hasCurrent}
        onClick={toggleShuffle}
        className={cn(secondaryVis, !shuffle && iconTone)}
      >
        <Shuffle className="h-[17px] w-[17px]" />
        {shuffle && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-brand" />}
      </IconButton>
      <IconButton label="Önceki" size="sm" disabled={locked || !hasCurrent} onClick={prev} className={iconTone}>
        <SkipBack className="h-[19px] w-[19px]" fill="currentColor" />
      </IconButton>
      <button
        aria-label={isPlaying ? 'Duraklat' : 'Çal'}
        title={isPlaying ? 'Duraklat' : 'Çal'}
        disabled={!hasCurrent}
        onClick={toggle}
        className={cn(
          'grid shrink-0 place-items-center rounded-full transition-[transform,box-shadow] duration-150 hover:scale-105 active:scale-95 disabled:opacity-40',
          light ? 'h-[52px] w-[52px] bg-white text-[#07080a] shadow-[0_12px_30px_rgba(0,0,0,0.45)]' : 'h-[42px] w-[42px] bg-paper text-night shadow-[0_8px_20px_-6px_rgba(0,0,0,0.45)]',
        )}
      >
        {isPlaying ? <Pause className="h-5 w-5" fill="currentColor" strokeWidth={0} /> : <Play className="ml-0.5 h-5 w-5" fill="currentColor" strokeWidth={0} />}
      </button>
      <IconButton label={mode === 'ad' ? 'Reklam atlanamaz' : 'Sonraki'} size="sm" disabled={locked || !hasCurrent} onClick={next} className={iconTone}>
        <SkipForward className="h-[19px] w-[19px]" fill="currentColor" />
      </IconButton>
      <IconButton
        label={repeatLabel}
        size="sm"
        active={repeat !== 'off'}
        disabled={locked || !hasCurrent}
        onClick={cycleRepeat}
        className={cn(secondaryVis, repeat === 'off' && iconTone)}
      >
        {repeat === 'one' ? <Repeat1 className="h-[17px] w-[17px]" /> : <Repeat className="h-[17px] w-[17px]" />}
        {repeat !== 'off' && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-brand" />}
      </IconButton>
    </div>
  )
}

export function Progress({ className }: { className?: string }) {
  const position = usePlayer((s) => s.position)
  const duration = usePlayer((s) => s.duration)
  const mode = usePlayer((s) => s.mode)
  const seek = usePlayer((s) => s.seek)
  const live = mode === 'radio'
  return (
    <div className={cn('flex w-full items-center gap-2.5 text-[11.5px] font-medium text-fog tabular-nums', className)}>
      <span className="w-9 text-right">{fmtTime(position)}</span>
      <Slider value={position} max={duration || 1} label="Şarkıda konum" format={fmtTime} disabled={mode !== 'track'} onCommit={seek} className="flex-1" />
      <span className="w-9">{live ? <span className="font-semibold text-live">Canlı</span> : mode === 'ad' ? `-${fmtTime(duration - position)}` : fmtTime(duration)}</span>
    </div>
  )
}

export function Volume({ className }: { className?: string }) {
  const volume = usePlayer((s) => s.volume)
  const muted = usePlayer((s) => s.muted)
  const { setVolume, toggleMute } = usePlayer.getState()
  const Icon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2
  return (
    <div className={cn('flex items-center gap-1', className)}>
      <IconButton label={muted ? 'Sesi aç' : 'Sesi kapat'} size="sm" onClick={toggleMute}>
        <Icon className="h-[17px] w-[17px]" />
      </IconButton>
      <Slider value={muted ? 0 : volume} max={1} label="Ses düzeyi" format={(v) => `%${Math.round(v * 100)}`} onChange={setVolume} onCommit={setVolume} className="w-24" />
    </div>
  )
}

export function PlayerBar() {
  const current = usePlayer((s) => s.current)
  const mode = usePlayer((s) => s.mode)
  const isPlaying = usePlayer((s) => s.isPlaying)
  const position = usePlayer((s) => s.position)
  const duration = usePlayer((s) => s.duration)
  const toggle = usePlayer((s) => s.toggle)
  const eq = usePlayer((s) => s.eq)
  const setFullscreen = useUi((s) => s.setFullscreen)
  const openModal = useUi((s) => s.openModal)
  const hasSomething = !!current || mode === 'radio' || mode === 'ad'
  const likeable: TrackDTO | null = mode !== 'ad' ? current : null
  const pct = duration ? Math.min(100, (position / duration) * 100) : 0

  return (
    <>
      {/* Masaüstü / Tablet: Soundloop yüzen cam kapsül oynatıcı (.sl-player-dock) */}
      <footer
        aria-label="Oynatıcı"
        className="pointer-events-none fixed right-2.5 bottom-4 left-[256px] z-40 hidden justify-center px-3 md:flex lg:left-[292px]"
      >
        <div className="am-glass-player pointer-events-auto relative grid h-[74px] w-full max-w-[1160px] grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 overflow-hidden rounded-[38px] pr-4 pl-3 lg:h-[80px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-4 lg:rounded-[40px] lg:pr-5 lg:pl-3.5">
          <div className="flex min-w-0 items-center gap-2.5 lg:gap-3">
            <button
              onClick={() => hasSomething && setFullscreen('cover')}
              className="group relative ml-0.5 shrink-0 overflow-hidden rounded-[12px] lg:ml-1 lg:rounded-[14px]"
              aria-label="Tam ekran oynatıcıyı aç"
            >
              <NowArt className="h-[46px] w-[46px] rounded-[12px] shadow-[0_10px_24px_-8px_rgba(0,0,0,0.6)] transition-transform duration-200 group-hover:scale-[1.04] lg:h-[52px] lg:w-[52px] lg:rounded-[14px]" />
            </button>
            <NowInfo />
            {likeable && <LikeButton track={likeable} always className="shrink-0" />}
          </div>

          <div className="flex min-w-0 flex-col items-center gap-0.5">
            <Transport compact />
            <Progress className="hidden max-w-[540px] lg:flex" />
          </div>

          <div className="flex shrink-0 items-center justify-end gap-0.5 lg:gap-1">
            <IconButton
              label="16 EQ Ekolayzır"
              size="sm"
              active={eq !== 'flat'}
              onClick={() => openModal({ type: 'eq' })}
            >
              <SlidersHorizontal className="h-[16px] w-[16px]" />
            </IconButton>
            <IconButton label="Senkron sözler" size="sm" disabled={!current || mode === 'ad'} onClick={() => setFullscreen('lyrics')}>
              <MicVocal className="h-[17px] w-[17px]" />
            </IconButton>
            <Link
              to="/sira"
              aria-label="Sıra"
              title="Sıra"
              className="hidden h-9 w-9 place-items-center rounded-full text-fog transition-colors hover:bg-[var(--am-hover-tint)] hover:text-paper lg:inline-grid"
            >
              <ListMusic className="h-[17px] w-[17px]" />
            </Link>
            <Volume className="hidden xl:flex" />
            <IconButton label="Tam ekran" size="sm" disabled={!hasSomething} onClick={() => setFullscreen('cover')}>
              <Maximize2 className="h-[17px] w-[17px]" />
            </IconButton>
          </div>

          {/* Orta boy ekranlarda (768px–1023px) kapsül altında ince ilerleme çizgisi */}
          {hasSomething && (
            <span className="pointer-events-none absolute inset-x-7 bottom-0 h-[2.5px] overflow-hidden rounded-full bg-paper/12 lg:hidden">
              <span
                className={cn('block h-full rounded-full transition-[width] duration-150', mode === 'radio' ? 'bg-live' : 'bg-brand')}
                style={{ width: `${pct}%` }}
              />
            </span>
          )}
        </div>
      </footer>

      {/* Mobil: Yüzen cam mini oynatıcı */}
      {hasSomething && (
        <div className="px-2.5 pb-1.5 md:hidden">
          <div className="am-glass-player relative flex h-[62px] items-center gap-1.5 overflow-hidden rounded-[24px] pr-2 pl-2.5">
            <button onClick={() => setFullscreen('cover')} aria-label="Tam ekran oynatıcıyı aç" className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <NowArt className="h-11 w-11 shrink-0 rounded-[12px]" />
              <span className="min-w-0 flex-1">
                <NowInfo plain />
              </span>
            </button>
            {likeable && <LikeButton track={likeable} always />}
            <IconButton label={isPlaying ? 'Duraklat' : 'Çal'} onClick={toggle} className="text-paper">
              {isPlaying ? <Pause className="h-5.5 w-5.5" fill="currentColor" strokeWidth={0} /> : <Play className="h-5.5 w-5.5" fill="currentColor" strokeWidth={0} />}
            </IconButton>
            <span className="absolute inset-x-4 bottom-0 h-[2.5px] overflow-hidden rounded-full bg-paper/15">
              <span
                className={cn('block h-full rounded-full transition-[width] duration-150', mode === 'radio' ? 'bg-live' : 'bg-brand')}
                style={{ width: `${pct}%` }}
              />
            </span>
          </div>
        </div>
      )}
    </>
  )
}

export { Transport }
