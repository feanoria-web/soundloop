/** Sanatçı sayfası: kapak görseli, takip, popüler şarkılar, diskografi, hakkında. */
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { BadgeCheck, Check, Ellipsis, Link2, Shuffle } from 'lucide-react'
import { useContextPlaying, useFollowArtist } from '../hooks/actions'
import { useArtist } from '../hooks/queries'
import { cn } from '../lib/cn'
import { fmtNumber, fmtYear } from '../lib/format'
import { copyLink } from '../lib/share'
import { usePlayer } from '../player/store'
import { Avatar, Banner } from '../ui/art'
import { ArtistCard, ReleaseCard, Shelf, TYPE_LABEL } from '../ui/cards'
import { Button, Chip, IconButton, PlayButton } from '../ui/controls'
import { Menu } from '../ui/overlay'
import { ErrorState, PageSkeleton, SectionTitle, useDocumentTitle } from '../ui/page'
import { TrackList } from '../ui/TrackList'
import { toast } from '../ui/uiStore'
import { UpcomingCard } from './Home'

export function ArtistPage() {
  const { id = '' } = useParams()
  const { data, isLoading, error, refetch } = useArtist(id)
  const follow = useFollowArtist()
  const state = useContextPlaying('artist', id)
  const toggle = usePlayer((s) => s.toggle)
  const playContext = usePlayer((s) => s.playContext)
  const [disc, setDisc] = useState<'all' | 'album' | 'small'>('all')
  useDocumentTitle(data?.artist.name)

  if (isLoading) return <PageSkeleton />
  if (error || !data) return <ErrorState error={error} retry={refetch} />
  const { artist } = data
  const context = { kind: 'artist' as const, id, name: artist.name, href: `/sanatci/${id}` }
  const releases = data.releases.filter((r) => disc === 'all' || (disc === 'album' ? r.type === 'album' : r.type !== 'album'))

  return (
    <div>
      <div className="relative h-[320px] md:h-[380px]">
        <Banner palette={artist.palette} seed={artist.id} imageUrl={artist.bannerUrl} />
        <div className="absolute inset-0 bg-linear-to-b from-black/10 via-black/35 to-black/75" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-b from-transparent to-deck" />
        <div className="absolute inset-x-0 bottom-0 px-5 pb-6 text-white md:px-8">
          {artist.verified && (
            <span className="mb-2.5 inline-flex h-7 items-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-3 text-[12px] font-semibold text-white backdrop-blur-md">
              <BadgeCheck className="h-4 w-4 text-[#22c55e]" fill="#07080a" />
              Onaylı sanatçı
            </span>
          )}
          <h1 className="font-display text-[40px] leading-[1.0] font-medium tracking-[-0.025em] drop-shadow-[0_4px_28px_rgba(0,0,0,0.45)] md:text-[64px]">{artist.name}</h1>
          <p className="mt-2.5 text-[14.5px] font-medium text-white/80">{fmtNumber(artist.monthlyListeners)} aylık dinleyici</p>
        </div>
      </div>

      <div className="flex items-center gap-3 px-5 py-5 md:px-8">
        {data.popular.length > 0 && (
          <>
            <PlayButton playing={state === 'playing'} onClick={() => (state ? toggle() : playContext(context, data.popular))} label={`${artist.name} çal`} />
            <IconButton label="Karıştırarak çal" size="lg" onClick={() => playContext(context, data.popular, 0, { shuffle: true })}>
              <Shuffle className="h-5.5 w-5.5" />
            </IconButton>
          </>
        )}
        <Button
          variant="secondary"
          icon={data.isFollowing ? <Check className="h-4 w-4" /> : undefined}
          onClick={() => follow.mutate({ id, follow: !data.isFollowing, name: artist.name })}
          disabled={follow.isPending}
        >
          {data.isFollowing ? 'Takip ediliyor' : 'Takip et'}
        </Button>
        <Menu
          items={[
            {
              label: 'Bağlantıyı kopyala',
              icon: <Link2 className="h-4 w-4" />,
              onSelect: () => copyLink(`/sanatci/${id}`, artist.name).then((k) => toast(k === 'link' ? 'Bağlantı kopyalandı' : 'Sanatçı adı kopyalandı'), () => toast('Kopyalanamadı', { tone: 'error' })),
            },
          ]}
          trigger={(p) => (
            <IconButton label="Diğer seçenekler" {...p}>
              <Ellipsis className="h-5.5 w-5.5" />
            </IconButton>
          )}
        />
      </div>

      <section className="px-5 md:px-8">
        <SectionTitle>Popüler</SectionTitle>
        <TrackList tracks={data.popular} context={context} showCover showPlays showHeader={false} />
      </section>

      {data.upcoming.length > 0 && (
        <section className="mt-11 px-5 md:px-8">
          <SectionTitle>Yakında</SectionTitle>
          <div className="grid gap-4">
            {data.upcoming.map((r) => (
              <UpcomingCard key={r.id} release={r} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-11">
        <div className="flex flex-wrap items-end justify-between gap-3 px-5 md:px-8">
          <h2 className="font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">Diskografi</h2>
          <div className="flex gap-2">
            <Chip active={disc === 'all'} onClick={() => setDisc('all')}>
              Tümü
            </Chip>
            <Chip active={disc === 'album'} onClick={() => setDisc('album')}>
              Albümler
            </Chip>
            <Chip active={disc === 'small'} onClick={() => setDisc('small')}>
              Single ve EP
            </Chip>
          </div>
        </div>
        {releases.length === 0 ? (
          <p className="px-5 pt-4 text-fog md:px-8">Bu türde yayın yok.</p>
        ) : (
          <div className="mt-3">
            <Shelf>
              {releases.map((r) => (
                <ReleaseCard key={r.id} release={r} subtitle={`${fmtYear(r.releaseDate)}, ${TYPE_LABEL[r.type]}`} />
              ))}
            </Shelf>
          </div>
        )}
      </section>

      {data.appearsOn.length > 0 && (
        <Shelf title="Konuk olduğu yayınlar">
          {data.appearsOn.map((r) => (
            <ReleaseCard key={r.id} release={r} subtitle={`${r.artist.name}, ${fmtYear(r.releaseDate)}`} />
          ))}
        </Shelf>
      )}

      <section className="mt-11 px-5 md:px-8">
        <SectionTitle>Hakkında</SectionTitle>
        <div className="sl-surface-card grid gap-6 overflow-hidden rounded-[24px] p-5 md:grid-cols-[200px_minmax(0,1fr)] md:p-7">
          <Avatar name={artist.name} palette={artist.palette} seed={artist.id} imageUrl={artist.avatarUrl} className="w-36 shadow-[var(--sl-shadow-art)] md:w-full" />
          <div className="min-w-0">
            <p className="max-w-[60ch] text-[15.5px] leading-relaxed text-paper/90">{artist.bio}</p>
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 text-[13.5px] sm:grid-cols-4">
              <div>
                <dt className="text-mist">Takipçi</dt>
                <dd className="mt-1 font-display text-[22px] leading-none font-medium tabular-nums">{fmtNumber(artist.followers)}</dd>
              </div>
              <div>
                <dt className="text-mist">Bölge</dt>
                <dd className="mt-1 font-semibold">{artist.district}</dd>
              </div>
              <div>
                <dt className="text-mist">Plak şirketi</dt>
                <dd className="mt-1 font-semibold">
                  {artist.label ? (
                    <Link to={`/label/${artist.label.id}`} className="hover:underline">
                      {artist.label.name}
                    </Link>
                  ) : (
                    'Bağımsız'
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-mist">{artist.members.length > 1 ? 'Üyeler' : 'Karakter'}</dt>
                <dd className={cn('mt-1 font-semibold', artist.members.length > 2 && 'text-[13px]')}>{artist.members.join(', ')}</dd>
              </div>
            </dl>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {artist.genres.map((g) => (
                <Link
                  key={g.id}
                  to={`/tur/${g.id}`}
                  className="rounded-full border border-line bg-[var(--sl-surface-2)] px-3.5 py-1 text-[12.5px] font-semibold transition-colors hover:bg-[var(--sl-surface-3)]"
                >
                  {g.name}
                </Link>
              ))}
              <span className="px-2 py-1 text-[12.5px] text-mist">{artist.since} yılından beri yayında</span>
            </div>
          </div>
        </div>
      </section>

      {data.related.length > 0 && (
        <Shelf title="Dinleyicileri bunları da seviyor">
          {data.related.map((a) => (
            <ArtistCard key={a.id} artist={a} />
          ))}
        </Shelf>
      )}
    </div>
  )
}
