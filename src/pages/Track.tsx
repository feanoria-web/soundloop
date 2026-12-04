/** Şarkı sayfası: sözler, krediler, aynı sanatçıdan diğerleri. */
import { Link, useParams } from 'react-router'
import { ListPlus, MicVocal } from 'lucide-react'
import { useTrack } from '../hooks/queries'
import { fmtNumber, fmtTime, fmtYear } from '../lib/format'
import { plainLyrics } from '../player/lrc'
import { usePlayer } from '../player/store'
import { Avatar, Cover } from '../ui/art'
import { Button, Explicit, IconButton, PlayButton } from '../ui/controls'
import { DisplayTitle, ErrorState, Hero, Meta, PageSkeleton, SectionTitle, useDocumentTitle } from '../ui/page'
import { LikeButton, TrackList, TrackMenu } from '../ui/TrackList'
import { useUi } from '../ui/uiStore'

export function TrackPage() {
  const { id = '' } = useParams()
  const { data, isLoading, error, refetch } = useTrack(id)
  const isCurrent = usePlayer((s) => s.mode === 'track' && s.current?.id === id)
  const isPlaying = usePlayer((s) => s.isPlaying)
  const toggle = usePlayer((s) => s.toggle)
  const playTrack = usePlayer((s) => s.playTrack)
  const openModal = useUi((s) => s.openModal)
  const setFullscreen = useUi((s) => s.setFullscreen)
  useDocumentTitle(data?.track.title)

  if (isLoading) return <PageSkeleton />
  if (error || !data) return <ErrorState error={error} retry={refetch} />
  const { track } = data
  const artist = track.artists[0]
  const blocks = data.lyricsLrc ? plainLyrics(data.lyricsLrc) : []
  const play = () => (isCurrent ? toggle() : playTrack(track))

  return (
    <Hero palette={track.release.cover.palette}>
      <div className="flex flex-col gap-6 px-5 pt-24 pb-6 md:px-8 md:pt-28 @2xl:flex-row @2xl:items-end">
        <Cover spec={track.release.cover} title={`${track.release.title} kapağı`} className="w-52 shrink-0 rounded-[18px] shadow-[var(--sl-shadow-art)] md:w-60" />
        <div className="min-w-0">
          <p className="mb-2 flex items-center gap-2 text-[12.5px] font-semibold text-brand">
            Şarkı {track.explicit && <Explicit />}
          </p>
          <DisplayTitle length={track.title.length}>{track.title}</DisplayTitle>
          <Meta
            className="mt-4"
            items={[
              <span key="a" className="inline-flex items-center gap-2">
                {artist && <Avatar name={artist.name} palette={artist.palette} seed={artist.id} imageUrl={artist.avatarUrl} className="h-6 w-6" />}
                {[...track.artists, ...track.featured].map((a, i) => (
                  <span key={a.id}>
                    {i > 0 && ', '}
                    <Link to={`/sanatci/${a.id}`} className="font-semibold text-paper hover:underline">
                      {a.name}
                    </Link>
                  </span>
                ))}
              </span>,
              <Link key="r" to={`/yayin/${track.release.id}`} className="hover:text-paper hover:underline">
                {track.release.title}
              </Link>,
              fmtYear(track.release.releaseDate),
              fmtTime(track.durationSec),
              track.playable ? `${fmtNumber(track.plays)} dinlenme` : 'Henüz çıkmadı',
            ]}
          />
        </div>
      </div>

      <div className="flex items-center gap-3 px-5 py-4 md:px-8">
        {track.playable && <PlayButton playing={isCurrent && isPlaying} onClick={play} label={`${track.title} çal`} />}
        <LikeButton track={track} always className="h-11 w-11 [&>svg]:h-6 [&>svg]:w-6" />
        <IconButton label="Çalma listesine ekle" size="lg" onClick={() => openModal({ type: 'addToPlaylist', tracks: [track] })}>
          <ListPlus className="h-5.5 w-5.5" />
        </IconButton>
        <TrackMenu track={track} className="h-11 w-11" />
      </div>

      <div className="grid gap-10 px-5 pt-4 md:px-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section>
          <SectionTitle
            aside={
              blocks.length > 0 && track.playable ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<MicVocal className="h-4 w-4" />}
                  onClick={() => {
                    if (!isCurrent) playTrack(track)
                    setFullscreen('lyrics')
                  }}
                >
                  Senkron sözlerle dinle
                </Button>
              ) : undefined
            }
          >
            Sözler
          </SectionTitle>
          {blocks.length === 0 ? (
            <p className="text-fog">{track.hasLyrics ? 'Sözler yükleniyor…' : 'Bu şarkı için söz eklenmemiş. Enstrümantal olabilir ya da sanatçı sözleri henüz yüklememiş.'}</p>
          ) : (
            <div className="space-y-6 text-[19px] leading-[1.5] font-semibold tracking-[-0.01em] text-paper/90 md:text-[22px]">
              {blocks.map((b, i) => (
                <p key={i}>
                  {b.map((line, j) => (
                    <span key={j} className="block">
                      {line}
                    </span>
                  ))}
                </p>
              ))}
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-4">
          <div className="sl-surface-card rounded-[22px] p-5">
            <h2 className="mb-4 font-display text-[18px] leading-none font-medium tracking-[-0.02em]">Krediler</h2>
            <dl className="space-y-3">
              {data.credits.length === 0 && !data.label && <p className="text-[13.5px] text-fog">Kredi bilgisi girilmemiş.</p>}
              {data.credits.map((c) => (
                <div key={c.role}>
                  <dt className="text-[12.5px] text-mist">{c.role}</dt>
                  <dd className="mt-0.5 text-[14.5px] font-semibold">{c.names.join(', ')}</dd>
                </div>
              ))}
              {data.label && (
                <div>
                  <dt className="text-[12.5px] text-mist">Plak şirketi</dt>
                  <dd className="mt-0.5 text-[14.5px] font-semibold">
                    <Link to={`/label/${data.label.id}`} className="hover:underline">
                      {data.label.name}
                    </Link>
                  </dd>
                </div>
              )}
            </dl>
          </div>
          {artist && (
            <Link to={`/sanatci/${artist.id}`} className="sl-surface-card flex items-center gap-4 rounded-[22px] p-4 transition-colors hover:bg-[var(--sl-surface-2)]">
              <Avatar name={artist.name} palette={artist.palette} seed={artist.id} imageUrl={artist.avatarUrl} className="h-16 w-16" />
              <span>
                <span className="block text-[12px] font-semibold text-brand">Sanatçı</span>
                <span className="mt-0.5 block font-display text-[19px] leading-tight font-medium tracking-[-0.02em]">{artist.name}</span>
              </span>
            </Link>
          )}
        </aside>
      </div>

      {artist && data.moreByArtist.length > 0 && (
        <section className="mt-11 px-2 md:px-4">
          <h2 className="mb-3 px-3.5 font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">{artist.name}: diğer şarkılar</h2>
          <TrackList tracks={data.moreByArtist} context={{ kind: 'artist', id: artist.id, name: artist.name, href: `/sanatci/${artist.id}` }} showCover showRelease showHeader={false} />
        </section>
      )}
    </Hero>
  )
}
