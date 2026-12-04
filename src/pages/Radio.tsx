/** Canlı radyo: FM bandı, istasyon kartları, şu an çalan, yayın akışı. */
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Headphones, Radio as RadioIcon, Shield, Square } from 'lucide-react'
import type { StationDTO } from '../api/types'
import { useContextPlaying, usePlayActions } from '../hooks/actions'
import { useMe, useNowPlaying, useStations } from '../hooks/queries'
import { cn } from '../lib/cn'
import { fmtNumber, fmtTime } from '../lib/format'
import { usePlayer } from '../player/store'
import { Cover } from '../ui/art'
import { Button, LiveBadge, PlayButton } from '../ui/controls'
import { EmptyState, PageSkeleton, SectionTitle, useDocumentTitle } from '../ui/page'

const BAND_MIN = 87.5
const BAND_MAX = 108

function useNow(interval = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), interval)
    return () => window.clearInterval(id)
  }, [interval])
  return now
}

/** FM bandı: istasyonlar frekanslarına göre dizilir, ibre seçili istasyonda durur. */
function Band({ stations, selected, onSelect }: { stations: StationDTO[]; selected: StationDTO; onSelect: (s: StationDTO) => void }) {
  const pos = (f: string) => Math.max(2, Math.min(98, ((Number(f) - BAND_MIN) / (BAND_MAX - BAND_MIN)) * 100))
  const ticks = []
  for (let f = 88; f <= 108; f += 0.5) ticks.push(f)
  return (
    <div className="relative mx-5 mt-6 select-none md:mx-8">
      <div className="sl-surface-card relative h-26 overflow-hidden rounded-[20px]">
        <div className="absolute inset-x-4 top-3 bottom-8">
          {ticks.map((f) => (
            <span
              key={f}
              className={cn('absolute bottom-0 w-px bg-fog/35', Number.isInteger(f) ? 'h-5' : 'h-2.5')}
              style={{ left: `${((f - BAND_MIN) / (BAND_MAX - BAND_MIN)) * 100}%` }}
            />
          ))}
          {[88, 92, 96, 100, 104, 108].map((f) => (
            <span key={f} className="absolute -bottom-6 -translate-x-1/2 text-[11.5px] font-medium text-mist tabular-nums" style={{ left: `${((f - BAND_MIN) / (BAND_MAX - BAND_MIN)) * 100}%` }}>
              {f}
            </span>
          ))}
          {stations.map((s) => (
            <button
              key={s.id}
              onClick={() => onSelect(s)}
              className={cn(
                'absolute top-0 -translate-x-1/2 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap transition-[background-color,color,box-shadow] @2xl:px-2.5 @2xl:py-1 @2xl:text-[12px]',
                s.id === selected.id ? 'sl-cta-glow z-10 bg-brand text-brand-ink' : 'border border-line bg-[var(--sl-surface-2)] text-paper hover:bg-[var(--sl-surface-3)]',
              )}
              style={{ left: `${pos(s.frequency)}%` }}
            >
              {s.frequency}
            </button>
          ))}
          <span
            className="absolute top-7 bottom-0 w-0.5 -translate-x-1/2 bg-brand shadow-[0_0_14px_rgba(var(--sl-accent-rgb),0.9)] transition-[left] duration-500 ease-out"
            style={{ left: `${pos(selected.frequency)}%` }}
            aria-hidden
          />
        </div>
      </div>
    </div>
  )
}

function StationDetail({ station }: { station: StationDTO }) {
  const { data: np } = useNowPlaying(station.id)
  const now = useNow()
  const state = useContextPlaying('station', station.id)
  const { playStation } = usePlayActions()
  const toggle = usePlayer((s) => s.toggle)
  const pause = usePlayer((s) => s.pause)
  const [a, , c] = station.palette
  const elapsed = np?.track ? Math.min(np.track.durationSec, Math.max(0, (now - np.startedAt) / 1000)) : 0

  return (
    <section
      className="mx-5 mt-8 grid gap-6 overflow-hidden rounded-[26px] border border-white/10 p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)] md:mx-8 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] @2xl:p-8"
      style={{ background: `radial-gradient(75% 95% at 85% 0%, color-mix(in oklab, ${a} 42%, transparent), transparent 70%), linear-gradient(135deg, color-mix(in oklab, ${c} 88%, #07080a), #090b10)` }}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <LiveBadge live={np?.isLive ?? Boolean(station.streamUrl)} />
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/75">
            <Headphones className="h-4 w-4" /> {np ? fmtNumber(np.listeners) : '0'} dinleyici
          </span>
        </div>
        <h2 className="mt-3.5 font-display text-[32px] leading-[1.02] font-medium tracking-[-0.025em] text-white md:text-[46px]">{station.name}</h2>
        <p className="mt-2 text-[15.5px] text-white/80">
          {station.frequency} FM · {station.tagline}
        </p>
        {np && (
          <p className="mt-4 text-[14.5px] text-white/75">
            Şu an <strong className="text-white">{np.slot.show}</strong>
            {np.slot.host ? (
              <>
                , sunan <strong className="text-white">{np.slot.host}</strong>
              </>
            ) : (
              ', otomatik yayın'
            )}
          </p>
        )}
        <div className="mt-6 flex items-center gap-3">
          <PlayButton playing={state === 'playing'} onClick={() => (state ? toggle() : playStation(station))} label={`${station.name} dinle`} size="xl" />
          {state === 'playing' && (
            <Button variant="secondary" className="border-white/15 bg-white/10 text-white hover:bg-white/18" icon={<Square className="h-4 w-4" fill="currentColor" />} onClick={pause}>
              Durdur
            </Button>
          )}
        </div>
      </div>

      {np && (
        <div className="flex min-w-0 flex-col justify-end gap-4">
          {np.track ? (
            <>
              <div className="flex items-center gap-4 rounded-[18px] border border-white/10 bg-black/35 p-3.5 backdrop-blur-xl">
                <Cover spec={np.track.release.cover} className="h-20 w-20 shrink-0 rounded-[12px]" />
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold text-[#4ade80]">Şimdi çalıyor</p>
                  <Link to={`/sarki/${np.track.id}`} className="mt-0.5 block truncate font-display text-[19px] leading-tight font-medium tracking-[-0.02em] text-white hover:underline">
                    {np.track.title}
                  </Link>
                  <p className="mt-0.5 truncate text-[13.5px] text-white/75">{np.track.artists.map((x) => x.name).join(', ')}</p>
                  <div className="mt-2.5 flex items-center gap-2 text-[11.5px] text-white/65 tabular-nums">
                    <span>{fmtTime(elapsed)}</span>
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
                      <span className="block h-full rounded-full bg-white" style={{ width: `${Math.min(100, (elapsed / Math.max(1, np.track.durationSec)) * 100)}%` }} />
                    </span>
                    <span>{fmtTime(np.track.durationSec)}</span>
                  </div>
                </div>
              </div>
              {np.next && (
                <div className="flex items-center gap-3 px-1 text-[13.5px] text-white/75">
                  <span className="shrink-0 font-semibold text-white/55">Sıradaki</span>
                  <Cover spec={np.next.release.cover} className="h-8 w-8 shrink-0 rounded-[8px]" />
                  <span className="truncate">
                    <strong className="text-white">{np.next.title}</strong> · {np.next.artists.map((x) => x.name).join(', ')}
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center gap-4 rounded-[18px] border border-white/10 bg-black/35 p-4 backdrop-blur-xl">
              <Cover spec={{ pattern: 'dial', palette: station.palette, seed: station.id, text: station.frequency, imageUrl: station.coverUrl }} className="h-20 w-20 shrink-0 rounded-[12px]" />
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-[#4ade80]">{station.streamUrl ? 'Canlı Akış Yayında' : 'AutoDJ Beklemede'}</p>
                <p className="mt-1 font-display text-[18px] leading-tight font-medium tracking-[-0.02em] text-white">{np.slot.show}</p>
                <p className="mt-1 text-[13px] text-white/70">
                  {station.streamUrl ? 'Harici Icecast / AzuraCast ses akışı üzerinden kesintisiz yayın.' : 'Katalogda bu istasyon için henüz parça bulunmuyor.'}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {station.schedule.length > 0 && (
        <div className="border-t border-white/10 pt-5 @2xl:col-span-2">
          <h3 className="mb-3 text-[12.5px] font-semibold text-white/65">Bugünün yayın akışı</h3>
          <ol className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {station.schedule.map((slot) => {
              const current = np && slot.start === np.slot.start && slot.show === np.slot.show
              return (
                <li
                  key={`${slot.start}-${slot.show}`}
                  className={cn(
                    'flex items-baseline gap-3 rounded-[12px] px-3.5 py-2.5 transition-colors',
                    current ? 'bg-white text-[#07080a] shadow-sm' : 'border border-white/[0.06] bg-white/[0.04]',
                  )}
                >
                  <span className="w-24 shrink-0 text-[12.5px] font-semibold tabular-nums opacity-75">
                    {slot.start}–{slot.end}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-semibold">{slot.show}</span>
                    <span className="block truncate text-[12px] opacity-70">{slot.host ?? 'AutoDJ'}</span>
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </section>
  )
}

function StationRow({ station, selected, onSelect }: { station: StationDTO; selected: boolean; onSelect: () => void }) {
  const { data: np } = useNowPlaying(station.id)
  const state = useContextPlaying('station', station.id)
  const { playStation } = usePlayActions()
  const toggle = usePlayer((s) => s.toggle)
  return (
    <div
      onClick={onSelect}
      className={cn(
        'group flex cursor-pointer items-center gap-4 rounded-[20px] border p-3.5 transition-[background-color,border-color,box-shadow]',
        selected ? 'border-brand/45 bg-[var(--sl-surface-2)] shadow-[var(--am-hover-glow)]' : 'sl-surface-card hover:bg-[var(--sl-surface-2)]',
      )}
    >
      <Cover spec={{ pattern: 'dial', palette: station.palette, seed: station.id, text: station.frequency, imageUrl: station.coverUrl }} className="h-22 w-22 shrink-0 rounded-[14px]" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <button onClick={onSelect} aria-pressed={selected} className="truncate text-left font-display text-[18px] leading-tight font-medium tracking-[-0.02em] hover:underline">
            {station.name}
          </button>
          {(np?.isLive || Boolean(station.streamUrl)) && <span className="live-dot h-2 w-2 shrink-0 rounded-full bg-live" title="Canlı" />}
        </div>
        <p className="mt-0.5 truncate text-[12.5px] text-fog">{station.genres.length > 0 ? station.genres.map((g) => g.name).join(', ') : `${station.frequency} FM`}</p>
        {np?.track ? (
          <p className="mt-1.5 truncate text-[13.5px]">
            <span className="text-mist">Çalıyor: </span>
            <span className="font-semibold">{np.track.title}</span>
            <span className="text-fog"> · {np.track.artists.map((a) => a.name).join(', ')}</span>
          </p>
        ) : np ? (
          <p className="mt-1.5 truncate text-[13.5px] text-fog">{np.slot.show}</p>
        ) : null}
        <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-mist">
          <Headphones className="h-3.5 w-3.5" /> {np ? fmtNumber(np.listeners) : '0'}
        </p>
      </div>
      <div className="self-center" onClick={(e) => e.stopPropagation()}>
        <PlayButton size="md" playing={state === 'playing'} onClick={() => (state ? toggle() : playStation(station))} label={`${station.name} dinle`} />
      </div>
    </div>
  )
}

export function RadioPage() {
  useDocumentTitle('Radyo')
  const { data: stations, isLoading } = useStations()
  const { data: me } = useMe()
  const playingStation = usePlayer((s) => (s.mode === 'radio' ? s.station?.id : null))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  if (isLoading || !stations) return <PageSkeleton />
  const selected = stations.find((s) => s.id === (selectedId ?? playingStation)) ?? stations[0]

  return (
    <div className="pt-20">
      <div className="px-5 md:px-8">
        <p className="text-[12px] font-semibold text-brand">FM Frekansları · 7/24</p>
        <h1 className="mt-1 font-display text-[32px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[42px]">Canlı radyo</h1>
        <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-fog">
          Los Santos'ta yayın yapan istasyonlar. Harici canlı yayın akışlarıyla ya da katalogdaki şarkılardan oluşan AutoDJ rotasyonuyla kesintisiz çalar.
        </p>
      </div>

      {stations.length === 0 ? (
        <div className="mt-8 px-5 md:px-8">
          <EmptyState
            title="Henüz radyo istasyonu eklenmemiş"
            body="Yönetim panelinden FM frekansı, Icecast/AzuraCast canlı yayın adresi veya AutoDJ rotasyonu tanımlayarak ilk istasyonu yayına alabilirsin."
            action={
              me?.isAdmin ? (
                <Link to="/yonetim">
                  <Button variant="primary" icon={<Shield className="h-4 w-4" />}>
                    Yönetim Panelinden İstasyon Kur
                  </Button>
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <Band stations={stations} selected={selected} onSelect={(s) => setSelectedId(s.id)} />
          <StationDetail station={selected} />

          <section className="mt-12 px-5 md:px-8">
            <SectionTitle>Tüm istasyonlar</SectionTitle>
            <div className="grid gap-3.5 lg:grid-cols-2">
              {stations.map((s) => (
                <StationRow key={s.id} station={s} selected={s.id === selected.id} onSelect={() => setSelectedId(s.id)} />
              ))}
            </div>
          </section>
        </>
      )}

      <section className="sl-surface-card mx-5 mt-12 flex flex-col gap-4 rounded-[24px] p-6 md:mx-8 md:flex-row md:items-center">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-brand/15 text-brand ring-1 ring-inset ring-brand/25">
          <RadioIcon className="h-6.5 w-6.5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[20px] leading-tight font-medium tracking-[-0.02em]">Canlı Yayın & AutoDJ Desteği</h2>
          <p className="mt-1.5 max-w-[62ch] text-[14px] leading-relaxed text-fog">
            Her istasyon hem harici Icecast/AzuraCast ses akışlarını hem de seçilen müzik türlerine göre senkronize çalışan AutoDJ sistemini destekler.
          </p>
        </div>
        {me?.isAdmin && (
          <Link to="/yonetim">
            <Button variant="secondary">İstasyonları Yönet</Button>
          </Link>
        )}
      </section>
    </div>
  )
}
