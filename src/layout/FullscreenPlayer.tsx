/** Tam ekran oynatıcı ve Soundloop senkron söz görünümü. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ChevronDown, Lock, SlidersHorizontal } from 'lucide-react'
import type { Palette } from '../api/types'
import { BRAND_PALETTE } from '../config'
import { useMe, useTrack } from '../hooks/queries'
import { cn } from '../lib/cn'
import { activeLine, parseLrc } from '../player/lrc'
import { usePlayer } from '../player/store'
import { EQ_PRESETS, type EqPresetId } from '../player/synth'
import { Cover } from '../ui/art'
import { Menu } from '../ui/overlay'
import { LikeButton } from '../ui/TrackList'
import { useUi } from '../ui/uiStore'
import { NowInfo, Progress, Transport, Volume } from './PlayerBar'

function usePalette(): Palette {
  const mode = usePlayer((s) => s.mode)
  const current = usePlayer((s) => s.current)
  const station = usePlayer((s) => s.station)
  const ad = usePlayer((s) => s.ad)
  if (mode === 'ad' && ad) return ad.palette
  if (mode === 'radio' && station) return station.palette
  return current?.release.cover.palette ?? BRAND_PALETTE
}

function LyricsView() {
  const current = usePlayer((s) => s.current)
  const mode = usePlayer((s) => s.mode)
  const position = usePlayer((s) => s.position)
  const seek = usePlayer((s) => s.seek)
  const { data, isLoading } = useTrack(current?.id ?? '')
  const lines = useMemo(() => (data?.lyricsLrc ? parseLrc(data.lyricsLrc) : []), [data?.lyricsLrc])
  const active = activeLine(lines, position)
  const box = useRef<HTMLDivElement>(null)
  const [userScrolledAt, setUserScrolledAt] = useState(0)

  useEffect(() => {
    if (active < 0 || Date.now() - userScrolledAt < 3000) return
    const el = box.current?.querySelector<HTMLElement>(`[data-line="${active}"]`)
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [active, userScrolledAt])

  if (!current || mode === 'ad') return null
  if (isLoading) return <div className="skeleton h-64 w-full rounded-[20px] opacity-30" />
  if (lines.length === 0)
    return (
      <div className="flex h-full flex-col justify-center">
        <p className="text-[12px] font-semibold text-[#22c55e]">Sözlerle birlikte · senkron</p>
        <p className="mt-2 font-display text-[26px] leading-[1.1] font-medium tracking-[-0.025em] text-white md:text-[32px]">Bu şarkının senkron sözleri yok</p>
        <p className="mt-3 max-w-md text-[15px] text-white/65">Sanatçılar sözlerini, yayın yüklerken zaman damgalı LRC metni olarak ekleyebiliyor.</p>
        {data && data.credits.length > 0 && (
          <dl className="mt-8 grid max-w-md grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[14.5px]">
            {data.credits.map((c) => (
              <div key={c.role} className="contents">
                <dt className="text-white/55">{c.role}</dt>
                <dd className="font-semibold text-white">{c.names.join(', ')}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    )

  return (
    <div className="flex h-full flex-col">
      <p className="mb-2 text-[12px] font-semibold text-[#4ade80]">Sözlerle birlikte · senkron</p>
      <div
        ref={box}
        onWheel={() => setUserScrolledAt(Date.now())}
        onTouchMove={() => setUserScrolledAt(Date.now())}
        className="no-scrollbar -mx-3 min-h-0 flex-1 overflow-y-auto px-3 py-[24vh] [mask-image:linear-gradient(transparent,black_16%,black_84%,transparent)]"
      >
        {lines.map((line, i) => {
          const state = i === active ? 'now' : i < active ? 'past' : 'next'
          return (
            <button
              key={i}
              data-line={i}
              onClick={() => mode === 'track' && seek(line.time)}
              disabled={mode !== 'track'}
              className={cn(
                'block w-full py-2 text-left font-sans text-[22px] leading-[1.25] font-semibold tracking-[-0.015em] transition-[color,opacity,transform] duration-300 md:text-[30px]',
                state === 'now' && 'translate-x-1 text-white drop-shadow-[0_4px_24px_rgba(255,255,255,0.22)]',
                state === 'past' && 'text-white/45 hover:text-white/80',
                state === 'next' && 'text-white/28 hover:text-white/75',
                !line.text && 'h-9',
              )}
            >
              {line.text || (state === 'now' ? '♪' : '')}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function EqMenu() {
  const { data: me } = useMe()
  const eq = usePlayer((s) => s.eq)
  const setEq = usePlayer((s) => s.setEq)
  const openModal = useUi((s) => s.openModal)
  const allowed = me?.plan.eq ?? false
  return (
    <Menu
      align="end"
      items={(Object.keys(EQ_PRESETS) as EqPresetId[]).map((id) => ({
        label: `${EQ_PRESETS[id].label}${eq === id ? ' ✓' : ''}`,
        icon: allowed ? undefined : <Lock className="h-4 w-4" />,
        onSelect: () => (allowed ? setEq(id) : openModal({ type: 'upsell', reason: 'eq' })),
      }))}
      trigger={(p) => (
        <button
          {...p}
          className="inline-flex h-9 items-center gap-2 rounded-full border border-white/12 bg-white/10 px-3.5 text-[13px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/16"
        >
          <SlidersHorizontal className="h-4 w-4" />
          EQ: {EQ_PRESETS[eq].label}
          {!allowed && <Lock className="h-3.5 w-3.5 text-gold" />}
        </button>
      )}
    />
  )
}

export function FullscreenPlayer() {
  const view = useUi((s) => s.fullscreen)
  const setView = useUi((s) => s.setFullscreen)
  const mode = usePlayer((s) => s.mode)
  const current = usePlayer((s) => s.current)
  const context = usePlayer((s) => s.context)
  const station = usePlayer((s) => s.station)
  const ad = usePlayer((s) => s.ad)
  const [a, b] = usePalette()

  useEffect(() => {
    if (!view) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setView(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, setView])

  if (!view) return null
  const canLyrics = !!current && mode !== 'ad'
  const coverSpec =
    mode === 'ad' && ad
      ? { pattern: 'type' as const, palette: ad.palette, seed: ad.id, text: ad.sponsor }
      : mode === 'radio' && station
        ? { pattern: 'dial' as const, palette: station.palette, seed: station.id, text: station.frequency }
        : current?.release.cover
  const from = mode === 'radio' ? station?.name : mode === 'ad' ? 'Reklam arası' : context?.name

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tam ekran oynatıcı"
      className="sheet-up fixed inset-0 z-[60] flex flex-col overflow-hidden text-white"
      style={{
        background: `linear-gradient(135deg, color-mix(in oklab, ${a} 48%, rgb(12, 18, 48)) 0%, color-mix(in oklab, ${b} 42%, rgb(26, 16, 64)) 55%, rgb(10, 12, 22) 100%)`,
      }}
    >
      <div className="grain opacity-12" />
      <header className="relative flex items-center gap-3 px-4 pt-4 md:px-10 md:pt-6">
        <button
          onClick={() => setView(null)}
          aria-label="Küçült"
          className="grid h-10 w-10 place-items-center rounded-full border border-white/12 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/18"
        >
          <ChevronDown className="h-5.5 w-5.5" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <div className="text-[11.5px] font-semibold text-white/60">{mode === 'radio' ? 'Canlı radyo' : 'Şimdi çalıyor'}</div>
          {context?.href && mode === 'track' ? (
            <Link to={context.href} onClick={() => setView(null)} className="block truncate text-[14.5px] font-semibold text-white hover:underline">
              {from}
            </Link>
          ) : (
            <div className="truncate text-[14.5px] font-semibold text-white">{from ?? '—'}</div>
          )}
        </div>
        <div className="flex rounded-full border border-white/12 bg-white/10 p-1 text-[13px] font-semibold backdrop-blur-md">
          <button onClick={() => setView('cover')} className={cn('rounded-full px-3.5 py-1.5 transition-colors', view === 'cover' ? 'bg-white text-[#07080a]' : 'text-white/80 hover:text-white')}>
            Kapak
          </button>
          <button
            onClick={() => canLyrics && setView('lyrics')}
            disabled={!canLyrics}
            className={cn('rounded-full px-3.5 py-1.5 transition-colors disabled:opacity-40', view === 'lyrics' ? 'bg-white text-[#07080a]' : 'text-white/80 hover:text-white')}
          >
            Sözler
          </button>
        </div>
      </header>

      <div className="relative mx-auto grid min-h-0 w-full max-w-[1180px] flex-1 gap-8 px-6 py-6 md:px-12 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-16">
        <div className={cn('min-h-0 flex-col justify-center gap-6', view === 'lyrics' ? 'hidden lg:flex' : 'flex')}>
          {coverSpec && (
            <div className="relative mx-auto w-full max-w-[min(360px,45vh)] lg:mx-0">
              <div
                className="pointer-events-none absolute -inset-6 -z-10 rounded-full opacity-35 blur-[56px]"
                style={{ background: `radial-gradient(circle, ${a} 0%, transparent 70%)` }}
              />
              <Cover spec={coverSpec} className="w-full rounded-[20px] shadow-[0_30px_70px_rgba(0,0,0,0.55)]" />
            </div>
          )}
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <NowInfo large />
            </div>
            {current && mode !== 'ad' && <LikeButton track={current} always className="mb-1 text-white hover:bg-white/10" />}
          </div>
        </div>
        <div className={cn('min-h-0', view === 'lyrics' ? 'block' : 'hidden lg:block')}>
          {canLyrics ? <LyricsView /> : <div className="grid h-full place-items-center text-white/60">Reklam bitince müziğe dönülecek.</div>}
        </div>
      </div>

      <footer className="relative mx-auto w-full max-w-[1180px] px-6 pb-6 md:px-12 md:pb-8">
        <Progress className="mx-auto max-w-3xl text-white/75" />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="hidden w-48 md:block">{mode !== 'ad' && <EqMenu />}</div>
          <Transport light />
          <div className="hidden w-48 justify-end text-white md:flex [&_button]:text-white/75 [&_button:hover]:bg-white/10 [&_button:hover]:text-white">
            <Volume />
          </div>
        </div>
      </footer>
    </div>
  )
}
