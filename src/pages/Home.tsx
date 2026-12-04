/** Ana sayfa: Soundloop vitrin kartı, son dinlenenler, yeni çıkanlar, listeler ve türler. */
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { BellRing, Check, ChevronLeft, ChevronRight, Disc3, Heart, Mic2, Radio, Shield, Users } from 'lucide-react'
import type { FeaturedItem, RecentItem, ReleaseDTO, TrackDTO } from '../api/types'
import { useContextPlaying, usePlayActions, usePresave, useSaveRelease } from '../hooks/actions'
import { useHome, useLibrary, useMe } from '../hooks/queries'
import { cn } from '../lib/cn'
import { countdownParts, fmtCompact, fmtDate, greeting } from '../lib/format'
import { usePlayer } from '../player/store'
import { Avatar, Cover, PlaylistCover } from '../ui/art'
import { ArtistCard, GenreTile, PlaylistCard, ReleaseCard, Shelf, StationCard, TYPE_LABEL } from '../ui/cards'
import { Button, EqBars, IconButton, PlayButton } from '../ui/controls'
import { ShelfSkeleton, useDocumentTitle } from '../ui/page'

function Billboard({ items }: { items: FeaturedItem[] }) {
  const [index, setIndex] = useState(0)
  const safeIndex = index % items.length
  const item = items[safeIndex]
  const { playRelease } = usePlayActions()
  const state = useContextPlaying('release', item.release.id)
  const toggle = usePlayer((s) => s.toggle)
  const { data: library } = useLibrary()
  const save = useSaveRelease()
  const saved = library?.savedReleases.some((r) => r.id === item.release.id) ?? false
  const [a, b, c] = item.release.cover.palette
  const r = item.release

  return (
    <section
      aria-label="Öne çıkanlar"
      className="relative isolate mx-4 mt-2 overflow-hidden rounded-[26px] border border-white/10 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)] md:mx-7"
      style={{
        background: `radial-gradient(75% 95% at 78% 0%, color-mix(in oklab, ${a} 45%, transparent), transparent 70%), linear-gradient(135deg, color-mix(in oklab, ${c} 88%, #07080a) 0%, color-mix(in oklab, ${b} 32%, #0d0f14) 100%)`,
      }}
    >
      <div className="grain opacity-12" />
      <div className="relative grid items-center gap-6 p-6 @2xl:grid-cols-[auto_minmax(0,1fr)] @2xl:gap-9 @2xl:p-9">
        <Link to={`/yayin/${r.id}`} className="relative block w-40 shrink-0 @2xl:w-56 @4xl:w-60" aria-label={r.title}>
          <div
            className="pointer-events-none absolute -inset-4 -z-10 rounded-full opacity-40 blur-[42px]"
            style={{ background: `radial-gradient(circle, ${a} 0%, transparent 70%)` }}
          />
          <Cover spec={r.cover} className="w-full rounded-[18px] shadow-[0_28px_60px_-18px_rgba(0,0,0,0.75)] transition-transform duration-300 hover:scale-[1.02]" />
        </Link>
        <div className="min-w-0">
          <span
            className="inline-flex h-7 items-center rounded-full border border-white/15 px-3 text-[12px] font-semibold backdrop-blur-md"
            style={{ backgroundColor: `color-mix(in srgb, ${a} 22%, rgba(255,255,255,0.06))`, color: '#ffffff' }}
          >
            {item.headline}
          </span>
          <h2 className="mt-3 font-display text-[26px] leading-[1.05] font-medium tracking-[-0.025em] wrap-break-word text-balance text-white @xl:text-[34px] @3xl:text-[44px]">{r.title}</h2>
          <p className="mt-2.5 text-[15px] font-semibold text-white/90">
            <Link to={`/sanatci/${r.artist.id}`} className="hover:underline">
              {r.artist.name}
            </Link>
          </p>
          <p className="mt-2 max-w-[50ch] text-[14.5px] leading-relaxed text-white/70">{item.blurb}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <PlayButton size="lg" playing={state === 'playing'} onClick={() => (state ? toggle() : playRelease(r.id))} label={`${r.title} çal`} />
            <Button
              variant="secondary"
              className="border-white/15 bg-white/10 text-white hover:border-white/25 hover:bg-white/18"
              icon={saved ? <Check className="h-4 w-4" /> : undefined}
              onClick={() => save.mutate({ id: r.id, save: !saved })}
            >
              {saved ? 'Kütüphanende' : 'Kütüphaneye kaydet'}
            </Button>
          </div>
        </div>
      </div>
      {items.length > 1 && (
        <div className="absolute top-4 right-4 flex items-center gap-1 rounded-full border border-white/12 bg-black/40 p-1 text-white backdrop-blur-xl @3xl:top-auto @3xl:right-6 @3xl:bottom-5">
          <IconButton label="Önceki öne çıkan" size="sm" className="text-white/85 hover:bg-white/12 hover:text-white" onClick={() => setIndex((safeIndex + items.length - 1) % items.length)}>
            <ChevronLeft className="h-4.5 w-4.5" />
          </IconButton>
          <span className="px-1.5 text-[12.5px] font-semibold tabular-nums">
            {safeIndex + 1}/{items.length}
          </span>
          <IconButton label="Sonraki öne çıkan" size="sm" className="text-white/85 hover:bg-white/12 hover:text-white" onClick={() => setIndex((safeIndex + 1) % items.length)}>
            <ChevronRight className="h-4.5 w-4.5" />
          </IconButton>
        </div>
      )}
    </section>
  )
}

function ZeroCatalogWelcome({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="mx-4 mt-2 space-y-5 md:mx-7">
      <section className="relative isolate overflow-hidden rounded-[26px] border border-white/10 bg-[#0b0d11] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)] @2xl:p-9">
        <div
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              'radial-gradient(65% 95% at 85% 0%, rgba(34,197,94,0.26), transparent 68%), radial-gradient(50% 80% at 10% 100%, rgba(14,165,233,0.14), transparent 70%)',
          }}
        />
        <span className="inline-flex h-7 items-center gap-2 rounded-full border border-brand/30 bg-brand/12 px-3 text-[12px] font-semibold text-[#4ade80]">
          <Disc3 className="h-3.5 w-3.5" /> Sıfırdan Canlı Katalog
        </span>
        <h2 className="mt-3.5 max-w-[24ch] font-display text-[26px] leading-[1.06] font-medium tracking-[-0.025em] text-white @xl:text-[34px] @3xl:text-[42px]">
          Soundloop yayına hazır — ilk müziği yükle.
        </h2>
        <p className="mt-3 max-w-[62ch] text-[15px] leading-relaxed text-white/72">
          Veritabanı sahte veya gösterimlik içerik olmadan %100 temiz başlatıldı. Sanatçı Stüdyosundan gerçek ses dosyalarını, kapak görsellerini ve senkron LRC sözlerini yükleyebilir; Yönetim Panelinden türleri, FM radyoları ve vitrini kurabilirsin.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link to="/sanatci-paneli">
            <Button variant="primary" size="lg" icon={<Mic2 className="h-4.5 w-4.5" />}>
              Sanatçı Stüdyosuna Git
            </Button>
          </Link>
          {isAdmin && (
            <Link to="/yonetim">
              <Button variant="secondary" size="lg" className="border-white/15 bg-white/10 text-white hover:bg-white/18" icon={<Shield className="h-4.5 w-4.5" />}>
                Yönetim Panelini Aç
              </Button>
            </Link>
          )}
          <Link to="/jam">
            <Button variant="ghost" size="lg" className="text-white/85 hover:bg-white/10 hover:text-white" icon={<Users className="h-4.5 w-4.5" />}>
              Jam Odası Kur
            </Button>
          </Link>
        </div>
      </section>

      <div className="grid gap-4 @2xl:grid-cols-3">
        <div className="sl-surface-card rounded-[22px] p-5">
          <div className="grid h-10 w-10 place-items-center rounded-[12px] bg-brand/12 text-brand">
            <Shield className="h-5 w-5" />
          </div>
          <h3 className="mt-3.5 font-display text-[17px] leading-tight font-medium tracking-[-0.02em]">1. Türleri ve Planları Kur</h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-fog">
            Yönetim panelinden müzik türlerini, plak şirketlerini ve abonelik planlarını tek tıkla ya da özel ayarlarla oluştur.
          </p>
        </div>
        <div className="sl-surface-card rounded-[22px] p-5">
          <div className="grid h-10 w-10 place-items-center rounded-[12px] bg-brand/12 text-brand">
            <Mic2 className="h-5 w-5" />
          </div>
          <h3 className="mt-3.5 font-display text-[17px] leading-tight font-medium tracking-[-0.02em]">2. İlk Albümü Yükle</h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-fog">
            MP3, WAV, FLAC veya OGG dosyalarını yükle; canlı LRC senkronlayıcıyla şarkı sözlerini saniyesine göre eşleştir.
          </p>
        </div>
        <div className="sl-surface-card rounded-[22px] p-5">
          <div className="grid h-10 w-10 place-items-center rounded-[12px] bg-brand/12 text-brand">
            <Radio className="h-5 w-5" />
          </div>
          <h3 className="mt-3.5 font-display text-[17px] leading-tight font-medium tracking-[-0.02em]">3. FM Radyo & Canlı Jam</h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-fog">
            İstasyon frekanslarını yayına al, vitrin kartlarını seç ve arkadaşlarınla <code className="text-paper">SLP-XXXX</code> kodlu Jam odalarında buluş.
          </p>
        </div>
      </div>
    </div>
  )
}

function recentInfo(item: RecentItem) {
  switch (item.kind) {
    case 'release':
      return { key: `r-${item.release.id}`, name: item.release.title, href: `/yayin/${item.release.id}`, kind: 'release' as const, id: item.release.id }
    case 'playlist':
      return { key: `p-${item.playlist.id}`, name: item.playlist.name, href: `/liste/${item.playlist.id}`, kind: 'playlist' as const, id: item.playlist.id }
    case 'artist':
      return { key: `a-${item.artist.id}`, name: item.artist.name, href: `/sanatci/${item.artist.id}`, kind: 'artist' as const, id: item.artist.id }
    case 'station':
      return { key: `s-${item.station.id}`, name: item.station.name, href: '/radyo', kind: 'station' as const, id: item.station.id }
    case 'liked':
      return { key: 'liked', name: 'Beğenilen Şarkılar', href: '/begenilenler', kind: 'liked' as const, id: 'liked' }
  }
}

function RecentTile({ item }: { item: RecentItem }) {
  const info = recentInfo(item)
  const actions = usePlayActions()
  const state = useContextPlaying(info.kind, info.id)
  const toggle = usePlayer((s) => s.toggle)
  const play = () => {
    if (state) return toggle()
    if (item.kind === 'release') actions.playRelease(item.release.id)
    if (item.kind === 'playlist') actions.playPlaylist(item.playlist.id)
    if (item.kind === 'artist') actions.playArtist(item.artist.id)
    if (item.kind === 'station') actions.playStation(item.station)
    if (item.kind === 'liked') actions.playLiked()
  }
  const art =
    item.kind === 'release' ? (
      <Cover spec={item.release.cover} className="h-full w-full rounded-[10px]" />
    ) : item.kind === 'playlist' ? (
      <PlaylistCover playlist={item.playlist} className="h-full w-full rounded-[10px]" />
    ) : item.kind === 'artist' ? (
      <Avatar name={item.artist.name} palette={item.artist.palette} seed={item.artist.id} imageUrl={item.artist.avatarUrl} square className="h-full w-full rounded-[10px]" />
    ) : item.kind === 'station' ? (
      <Cover spec={{ pattern: 'dial', palette: item.station.palette, seed: item.station.id, text: item.station.frequency, imageUrl: item.station.coverUrl }} className="h-full w-full rounded-[10px]" />
    ) : (
      <span className="grid h-full w-full place-items-center rounded-[10px] bg-linear-to-br from-[#22c55e] via-[#16a34a] to-[#0d5c38]">
        <Heart className="h-5.5 w-5.5 text-[#03140a]" fill="currentColor" strokeWidth={0} />
      </span>
    )
  return (
    <div className="sl-surface-card group relative flex h-[64px] items-center overflow-hidden rounded-[14px] p-1.5 pr-2.5 transition-[background-color,border-color,box-shadow] duration-150 hover:border-[var(--am-hover-stroke)] hover:bg-[var(--sl-surface-2)]">
      <div className="h-[52px] w-[52px] shrink-0 overflow-hidden rounded-[10px]">{art}</div>
      <Link to={info.href} className={cn('min-w-0 flex-1 truncate px-3 text-[14px] font-semibold tracking-[-0.01em] after:absolute after:inset-0', state && 'text-brand')}>
        {info.name}
      </Link>
      {state === 'playing' ? (
        <EqBars className="mr-1.5 shrink-0" />
      ) : (
        <div className="relative z-10 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
          <PlayButton size="md" playing={false} onClick={play} label={`${info.name} çal`} className="h-9 w-9" />
        </div>
      )}
    </div>
  )
}

function Countdown({ iso }: { iso: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const p = countdownParts(iso, now)
  const cells = [
    [p.days, 'gün'],
    [p.hours, 'saat'],
    [p.minutes, 'dk'],
    [p.seconds, 'sn'],
  ] as const
  return (
    <div className="flex gap-2" aria-label={`Çıkışa ${p.days} gün ${p.hours} saat ${p.minutes} dakika`}>
      {cells.map(([v, label]) => (
        <div key={label} className="w-[58px] rounded-[12px] border border-white/10 bg-black/35 py-2 text-center text-white backdrop-blur-md">
          <div className="font-display text-[20px] leading-none font-medium tabular-nums">{String(v).padStart(2, '0')}</div>
          <div className="mt-1 text-[11px] text-white/65">{label}</div>
        </div>
      ))}
    </div>
  )
}

export function UpcomingCard({ release }: { release: ReleaseDTO }) {
  const { data: library } = useLibrary()
  const presave = usePresave()
  const on = library?.presavedReleaseIds.includes(release.id) ?? false
  const [a, , c] = release.cover.palette
  return (
    <div
      className="relative flex flex-col gap-5 overflow-hidden rounded-[24px] border border-white/10 p-5 text-white @2xl:flex-row @2xl:items-center @2xl:p-6"
      style={{ background: `linear-gradient(125deg, color-mix(in oklab, ${c} 90%, #07080a), color-mix(in oklab, ${a} 32%, ${c}))` }}
    >
      <Link to={`/yayin/${release.id}`} className="w-28 shrink-0 @2xl:w-32">
        <Cover spec={release.cover} className="w-full rounded-[16px] shadow-[0_20px_40px_-16px_rgba(0,0,0,0.85)]" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-[12.5px] font-semibold text-white/70">
          {TYPE_LABEL[release.type]} · {fmtDate(release.releaseDate)} günü çıkıyor
        </p>
        <Link to={`/yayin/${release.id}`} className="mt-1 block truncate font-display text-[22px] leading-[1.08] font-medium tracking-[-0.025em] text-white hover:underline @2xl:text-[28px]">
          {release.title}
        </Link>
        <Link to={`/sanatci/${release.artist.id}`} className="mt-1.5 inline-block text-[14.5px] font-semibold text-white/85 hover:underline">
          {release.artist.name}
        </Link>
      </div>
      <div className="flex flex-wrap items-center gap-3 @2xl:flex-col @2xl:items-end">
        <Countdown iso={release.releaseDate} />
        <Button
          variant={on ? 'secondary' : 'primary'}
          icon={on ? <Check className="h-4 w-4" /> : <BellRing className="h-4 w-4" />}
          onClick={() => presave.mutate({ id: release.id, on: !on })}
          className={on ? 'border-white/15 bg-white/10 text-white hover:bg-white/18' : ''}
        >
          {on ? 'Ön kayıt yapıldı' : 'Ön kaydet'}
        </Button>
      </div>
    </div>
  )
}

function ChartList({ tracks }: { tracks: TrackDTO[] }) {
  const playContext = usePlayer((s) => s.playContext)
  const currentId = usePlayer((s) => (s.mode === 'track' ? s.current?.id : null))
  return (
    <ol className="grid gap-x-6 gap-y-1 md:grid-cols-2">
      {tracks.map((t, i) => (
        <li key={t.id}>
          <button
            onClick={() => playContext({ kind: 'chart', id: 'haftalik', name: 'Bu haftanın listesi', href: '/' }, tracks, i)}
            className="group flex w-full items-center gap-3.5 rounded-[14px] px-3 py-2 text-left transition-colors hover:bg-[var(--am-hover-tint)]"
          >
            <span className={cn('w-8 text-right font-display text-[20px] leading-none font-medium tabular-nums', i < 3 ? 'text-brand' : 'text-mist')}>{i + 1}</span>
            <Cover spec={t.release.cover} className="h-12 w-12 shrink-0 rounded-[10px]" />
            <span className="min-w-0 flex-1">
              <span className={cn('block truncate text-[14.5px] font-semibold tracking-[-0.01em]', currentId === t.id && 'text-brand')}>{t.title}</span>
              <span className="mt-0.5 block truncate text-[13px] text-fog">{t.artists.map((a) => a.name).join(', ')}</span>
            </span>
            <span className="text-[12.5px] font-medium text-mist tabular-nums">{fmtCompact(t.plays)}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}

export function HomePage() {
  const { data, isLoading } = useHome()
  const { data: me } = useMe()
  const first = me?.character.name.split(' ')[0]
  useDocumentTitle('Ana sayfa')

  const isCatalogEmpty =
    !!data &&
    data.featured.length === 0 &&
    data.newReleases.length === 0 &&
    data.upcoming.length === 0 &&
    data.chart.length === 0 &&
    data.popularArtists.length === 0 &&
    data.editorial.length === 0 &&
    data.stations.length === 0

  return (
    <div className="pt-[72px]">
      <div className="px-5 pt-3 pb-4 md:px-8">
        <p className="text-[12px] font-semibold text-brand">Şehrin sesi · tek bir akışta</p>
        <h1 className="mt-1 font-display text-[28px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[38px]">
          {greeting()}
          {first ? `, ${first}` : ''}
        </h1>
      </div>

      {isLoading || !data ? (
        <>
          <div className="skeleton mx-4 h-[340px] rounded-[26px] md:mx-7" />
          <ShelfSkeleton />
        </>
      ) : (
        <>
          {data.featured.length > 0 ? (
            <Billboard items={data.featured} />
          ) : (
            isCatalogEmpty && <ZeroCatalogWelcome isAdmin={me?.isAdmin ?? false} />
          )}

          {data.recent.length > 0 && (
            <section className="mt-9 px-5 md:px-8">
              <h2 className="mb-3.5 font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">Son dinlenenler</h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
                {data.recent.map((item) => (
                  <RecentTile key={recentInfo(item).key} item={item} />
                ))}
              </div>
            </section>
          )}

          {data.upcoming.length > 0 && (
            <section className="mt-11 px-5 md:px-8">
              <h2 className="mb-3.5 font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">Yakında</h2>
              <div className="grid gap-4">
                {data.upcoming.map((r) => (
                  <UpcomingCard key={r.id} release={r} />
                ))}
              </div>
            </section>
          )}

          {data.newReleases.length > 0 && (
            <Shelf title="Yeni çıkanlar" subtitle="Son haftalarda yayımlanan albüm, EP ve single'lar">
              {data.newReleases.map((r) => (
                <ReleaseCard key={r.id} release={r} subtitle={`${r.artist.name}, ${TYPE_LABEL[r.type]}`} />
              ))}
            </Shelf>
          )}

          {data.chart.length > 0 && (
            <section className="mt-11 px-5 md:px-8">
              <h2 className="font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">Bu hafta en çok dinlenenler</h2>
              <p className="mt-1 mb-3.5 text-[13.5px] text-fog">Toplam dinlenmeye göre ilk on şarkı</p>
              <ChartList tracks={data.chart} />
            </section>
          )}

          {data.popularArtists.length > 0 && (
            <Shelf title="Popüler sanatçılar">
              {data.popularArtists.map((a) => (
                <ArtistCard key={a.id} artist={a} />
              ))}
            </Shelf>
          )}

          {data.editorial.length > 0 && (
            <Shelf title="Editörden listeler">
              {data.editorial.map((p) => (
                <PlaylistCard key={p.id} playlist={p} />
              ))}
            </Shelf>
          )}

          {data.stations.length > 0 && (
            <Shelf title="Şu an yayında" href="/radyo" subtitle="Los Santos radyoları, canlı">
              {data.stations.map((s) => (
                <StationCard key={s.id} station={s} />
              ))}
            </Shelf>
          )}

          {data.genres.length > 0 && (
            <section className="mt-11 px-5 md:px-8">
              <h2 className="mb-4 font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">Türler</h2>
              <div className="grid grid-cols-2 gap-3.5 @xl:grid-cols-3 @4xl:grid-cols-4 @6xl:grid-cols-6">
                {data.genres.map((g) => (
                  <GenreTile key={g.id} genre={g} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
