/** Anlık arama: şarkı, sanatçı, yayın, liste, profil; boşken tür kartları. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Search, X } from 'lucide-react'
import type { SearchResults } from '../api/types'
import { useContextPlaying, usePlayActions } from '../hooks/actions'
import { useGenres, useSearch } from '../hooks/queries'
import { cn } from '../lib/cn'
import { readJSON, writeJSON } from '../lib/storage'
import { usePlayer } from '../player/store'
import { Avatar, Cover, PlaylistCover } from '../ui/art'
import { ArtistCard, GenreTile, PlaylistCard, ReleaseCard, Shelf, TYPE_LABEL } from '../ui/cards'
import { Chip, PlayButton } from '../ui/controls'
import { useDocumentTitle } from '../ui/page'
import { TrackList } from '../ui/TrackList'

type Filter = 'all' | 'tracks' | 'artists' | 'releases' | 'playlists' | 'profiles'
const FILTERS: Array<[Filter, string]> = [
  ['all', 'Tümü'],
  ['tracks', 'Şarkılar'],
  ['artists', 'Sanatçılar'],
  ['releases', 'Yayınlar'],
  ['playlists', 'Listeler'],
  ['profiles', 'Profiller'],
]

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setV(value), ms)
    return () => window.clearTimeout(id)
  }, [value, ms])
  return v
}

function TopResult({ top }: { top: NonNullable<SearchResults['top']> }) {
  const actions = usePlayActions()
  const toggle = usePlayer((s) => s.toggle)
  const playTrack = usePlayer((s) => s.playTrack)
  const currentId = usePlayer((s) => (s.mode === 'track' ? s.current?.id : null))
  const isPlaying = usePlayer((s) => s.isPlaying)
  const ctxKind = top.kind === 'track' ? 'track' : top.kind
  const ctxId = top.kind === 'track' ? top.track.id : top.kind === 'artist' ? top.artist.id : top.kind === 'release' ? top.release.id : top.playlist.id
  const ctxState = useContextPlaying(ctxKind, ctxId)
  const state = top.kind === 'track' ? (currentId === top.track.id ? (isPlaying ? 'playing' : 'paused') : null) : ctxState

  const view =
    top.kind === 'artist'
      ? {
          art: <Avatar name={top.artist.name} palette={top.artist.palette} seed={top.artist.id} imageUrl={top.artist.avatarUrl} className="h-24 w-24 shadow-[0_16px_36px_-12px_rgba(0,0,0,0.55)]" />,
          title: top.artist.name,
          sub: 'Sanatçı',
          href: `/sanatci/${top.artist.id}`,
          play: () => actions.playArtist(top.artist.id),
        }
      : top.kind === 'release'
        ? {
            art: <Cover spec={top.release.cover} className="h-24 w-24 rounded-[16px] shadow-[0_16px_36px_-12px_rgba(0,0,0,0.55)]" />,
            title: top.release.title,
            sub: `${TYPE_LABEL[top.release.type]} · ${top.release.artist.name}`,
            href: `/yayin/${top.release.id}`,
            play: () => actions.playRelease(top.release.id),
          }
        : top.kind === 'playlist'
          ? {
              art: <PlaylistCover playlist={top.playlist} className="h-24 w-24 rounded-[16px] shadow-[0_16px_36px_-12px_rgba(0,0,0,0.55)]" />,
              title: top.playlist.name,
              sub: `Çalma listesi · ${top.playlist.ownerName}`,
              href: `/liste/${top.playlist.id}`,
              play: () => actions.playPlaylist(top.playlist.id),
            }
          : {
              art: <Cover spec={top.track.release.cover} className="h-24 w-24 rounded-[16px] shadow-[0_16px_36px_-12px_rgba(0,0,0,0.55)]" />,
              title: top.track.title,
              sub: `Şarkı · ${top.track.artists.map((a) => a.name).join(', ')}`,
              href: `/sarki/${top.track.id}`,
              play: () => playTrack(top.track),
            }

  return (
    <div className="sl-surface-card group relative flex h-full flex-col justify-between gap-5 rounded-[22px] p-6 transition-colors hover:bg-[var(--sl-surface-2)]">
      {view.art}
      <div className="min-w-0">
        <Link to={view.href} className="block truncate font-display text-[24px] leading-[1.08] font-medium tracking-[-0.025em] after:absolute after:inset-0 md:text-[28px]">
          {view.title}
        </Link>
        <p className="mt-1.5 truncate text-[13.5px] text-fog">{view.sub}</p>
      </div>
      <div className={cn('absolute right-5 bottom-5 z-10 transition-[opacity,transform] duration-200', state ? 'opacity-100' : 'translate-y-1 opacity-0 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100')}>
        <PlayButton playing={state === 'playing'} onClick={() => (state ? toggle() : view.play())} />
      </div>
    </div>
  )
}

const RECENT_KEY = 'recent-searches'

export function SearchPage() {
  useDocumentTitle('Ara')
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState(params.get('q') ?? '')
  const [filter, setFilter] = useState<Filter>('all')
  const q = useDebounced(text.trim(), 140)
  const { data, isFetching } = useSearch(q)
  const { data: genres } = useGenres()
  const input = useRef<HTMLInputElement>(null)
  const [recent, setRecent] = useState<string[]>(() => readJSON<string[]>(RECENT_KEY) ?? [])

  useEffect(() => {
    input.current?.focus()
  }, [])

  useEffect(() => {
    setParams(q ? { q } : {}, { replace: true })
  }, [q, setParams])

  const remember = () => {
    if (!q) return
    const next = [q, ...recent.filter((r) => r.toLocaleLowerCase('tr-TR') !== q.toLocaleLowerCase('tr-TR'))].slice(0, 6)
    setRecent(next)
    writeJSON(RECENT_KEY, next)
  }

  const results = data
  const total = useMemo(
    () => (results ? results.tracks.length + results.artists.length + results.releases.length + results.playlists.length + results.profiles.length : 0),
    [results],
  )

  return (
    <div className="pt-20">
      <div className="px-5 md:px-8">
        <label className="relative block max-w-2xl">
          <span className="sr-only">Ara</span>
          <Search className="pointer-events-none absolute top-1/2 left-4.5 h-5 w-5 -translate-y-1/2 text-mist" />
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && remember()}
            placeholder="Şarkı, sanatçı, albüm ya da liste ara…"
            className="h-[50px] w-full rounded-full border border-line bg-[var(--sl-surface-1)] pr-12 pl-12 text-[15.5px] font-medium text-paper outline-none transition-[border-color,box-shadow,background-color] placeholder:text-mist focus:border-brand focus:bg-[var(--sl-surface-2)] focus:shadow-[0_0_0_3px_rgba(var(--sl-accent-rgb),0.20)]"
          />
          {text && (
            <button
              onClick={() => setText('')}
              aria-label="Aramayı temizle"
              className="absolute top-1/2 right-3 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-fog hover:bg-[var(--am-hover-tint)] hover:text-paper"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          )}
        </label>
        {q && (
          <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
            {FILTERS.map(([f, label]) => (
              <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>
                {label}
              </Chip>
            ))}
          </div>
        )}
      </div>

      {!q && (
        <>
          {recent.length > 0 && (
            <section className="mt-9 px-5 md:px-8">
              <div className="mb-3.5 flex items-end justify-between">
                <h2 className="font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">Son aramalar</h2>
                <button
                  className="text-[13.5px] font-semibold text-fog hover:text-paper"
                  onClick={() => {
                    setRecent([])
                    writeJSON(RECENT_KEY, [])
                  }}
                >
                  Temizle
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recent.map((r) => (
                  <Chip key={r} onClick={() => setText(r)}>
                    {r}
                  </Chip>
                ))}
              </div>
            </section>
          )}
          {genres && genres.length > 0 ? (
            <section className="mt-9 px-5 md:px-8">
              <h2 className="mb-4 font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">Türlere göz at</h2>
              <div className="grid grid-cols-2 gap-3.5 @xl:grid-cols-3 @4xl:grid-cols-4 @6xl:grid-cols-6">
                {genres.map((g) => (
                  <GenreTile key={g.id} genre={g} />
                ))}
              </div>
            </section>
          ) : (
            <section className="mt-9 px-5 md:px-8">
              <p className="text-[14.5px] text-fog">Katalogdaki şarkı, sanatçı, albüm, liste veya karakter profillerinde arama yapmak için yukarıya yazmaya başla.</p>
            </section>
          )}
        </>
      )}

      {q && results && (
        <div onClickCapture={remember} className={cn('transition-opacity', isFetching && 'opacity-70')}>
          {total === 0 && !results.top ? (
            <div className="px-5 pt-16 md:px-8">
              <p className="font-display text-[26px] leading-[1.1] font-medium tracking-[-0.025em]">“{q}” için sonuç yok</p>
              <p className="mt-3 text-fog">Yazımı kontrol et ya da daha kısa bir kelime dene. Türkçe karakterler fark etmez: “sarki” de “şarkı”yı bulur.</p>
            </div>
          ) : filter === 'all' ? (
            <>
              <div className="mt-7 grid gap-6 px-5 md:px-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                {results.top && (
                  <section>
                    <h2 className="mb-3.5 font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em]">En iyi sonuç</h2>
                    <TopResult top={results.top} />
                  </section>
                )}
                {results.tracks.length > 0 && (
                  <section className="min-w-0">
                    <h2 className="mb-3.5 font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em]">Şarkılar</h2>
                    <TrackList tracks={results.tracks.slice(0, 4)} context={{ kind: 'search', id: q, name: `“${q}” araması`, href: `/ara?q=${encodeURIComponent(q)}` }} showCover showHeader={false} />
                  </section>
                )}
              </div>
              {results.artists.length > 0 && (
                <Shelf title="Sanatçılar">
                  {results.artists.map((a) => (
                    <ArtistCard key={a.id} artist={a} />
                  ))}
                </Shelf>
              )}
              {results.releases.length > 0 && (
                <Shelf title="Yayınlar">
                  {results.releases.map((r) => (
                    <ReleaseCard key={r.id} release={r} />
                  ))}
                </Shelf>
              )}
              {results.playlists.length > 0 && (
                <Shelf title="Listeler">
                  {results.playlists.map((p) => (
                    <PlaylistCard key={p.id} playlist={p} />
                  ))}
                </Shelf>
              )}
              {results.profiles.length > 0 && (
                <Shelf title="Profiller">
                  {results.profiles.map((c) => (
                    <Link key={c.id} to={`/profil/${c.id}`} className="group block rounded-[18px] p-2.5 -m-2.5 transition-colors hover:bg-[var(--am-hover-tint)]">
                      <Avatar name={c.name} palette={c.palette} seed={c.id} imageUrl={c.avatarUrl} className="w-full transition-transform duration-300 group-hover:scale-[1.02]" />
                      <span className="mt-2.5 block truncate text-[14.5px] font-semibold group-hover:underline">{c.name}</span>
                      <span className="block text-[13px] text-fog">Profil</span>
                    </Link>
                  ))}
                </Shelf>
              )}
            </>
          ) : (
            <div className="mt-6 px-5 md:px-8">
              {filter === 'tracks' && <TrackList tracks={results.tracks} context={{ kind: 'search', id: q, name: `“${q}” araması` }} showCover showRelease showPlays />}
              {filter !== 'tracks' && (
                <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-7">
                  {filter === 'artists' && results.artists.map((a) => <ArtistCard key={a.id} artist={a} className="w-full" />)}
                  {filter === 'releases' && results.releases.map((r) => <ReleaseCard key={r.id} release={r} className="w-full" />)}
                  {filter === 'playlists' && results.playlists.map((p) => <PlaylistCard key={p.id} playlist={p} className="w-full" />)}
                  {filter === 'profiles' &&
                    results.profiles.map((c) => (
                      <Link key={c.id} to={`/profil/${c.id}`} className="group block rounded-[18px] p-2.5 -m-2.5 transition-colors hover:bg-[var(--am-hover-tint)]">
                        <Avatar name={c.name} palette={c.palette} seed={c.id} imageUrl={c.avatarUrl} className="w-full transition-transform duration-300 group-hover:scale-[1.02]" />
                        <span className="mt-2.5 block truncate text-[14.5px] font-semibold group-hover:underline">{c.name}</span>
                        <span className="block text-[13px] text-fog">{c.district}</span>
                      </Link>
                    ))}
                </div>
              )}
              {((filter === 'tracks' && results.tracks.length === 0) ||
                (filter === 'artists' && results.artists.length === 0) ||
                (filter === 'releases' && results.releases.length === 0) ||
                (filter === 'playlists' && results.playlists.length === 0) ||
                (filter === 'profiles' && results.profiles.length === 0)) && <p className="pt-6 text-fog">Bu türde sonuç yok.</p>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
