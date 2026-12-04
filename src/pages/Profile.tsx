/** Karakterin herkese açık profili. */
import { Link, useParams } from 'react-router'
import { Check, Mic2, ShieldCheck } from 'lucide-react'
import { useFollowCharacter } from '../hooks/actions'
import { useProfile } from '../hooks/queries'
import { fmtNumber } from '../lib/format'
import { Avatar } from '../ui/art'
import { ArtistCard, PlaylistCard, Shelf } from '../ui/cards'
import { Button, PremiumBadge } from '../ui/controls'
import { EmptyState, ErrorState, Hero, Meta, PageSkeleton, SectionTitle, useDocumentTitle } from '../ui/page'
import { TrackList } from '../ui/TrackList'

export function ProfilePage() {
  const { id = '' } = useParams()
  const { data, isLoading, error, refetch } = useProfile(id)
  const follow = useFollowCharacter()
  useDocumentTitle(data?.character.name)
  if (isLoading) return <PageSkeleton />
  if (error || !data) return <ErrorState error={error} retry={refetch} />
  const { character: c } = data

  return (
    <Hero palette={c.palette}>
      <div className="flex flex-col gap-6 px-5 pt-24 pb-6 md:px-8 md:pt-28 @2xl:flex-row @2xl:items-end">
        <Avatar name={c.name} palette={c.palette} seed={c.id} imageUrl={c.avatarUrl} className="w-44 shrink-0 shadow-[var(--sl-shadow-art)] md:w-52" />
        <div className="min-w-0">
          <p className="mb-2 flex items-center gap-2 text-[12.5px] font-semibold text-brand">
            Profil {c.isPremium && <PremiumBadge />}
          </p>
          <h1 className="font-display text-[36px] leading-[1.02] font-medium tracking-[-0.025em] md:text-[54px]">{c.name}</h1>
          {c.bio && <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-fog">{c.bio}</p>}
          <Meta className="mt-3" items={[c.district, `${data.playlists.length} herkese açık liste`, `${fmtNumber(c.followers)} takipçi`, `${fmtNumber(c.following)} takip`]} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 px-5 py-4 md:px-8">
        {!data.isMe && (
          <Button variant="secondary" icon={data.isFollowing ? <Check className="h-4 w-4" /> : undefined} onClick={() => follow.mutate({ id, follow: !data.isFollowing })}>
            {data.isFollowing ? 'Takip ediliyor' : 'Takip et'}
          </Button>
        )}
        {data.artist && (
          <Link
            to={`/sanatci/${data.artist.id}`}
            className="inline-flex h-[42px] items-center gap-2 rounded-full border border-brand/25 bg-brand/12 px-4 text-[13.5px] font-semibold text-brand transition-colors hover:bg-brand/20"
          >
            <Mic2 className="h-4 w-4" /> Sanatçı sayfası: {data.artist.name}
          </Link>
        )}
      </div>

      {data.isMe && (
        <p className="sl-surface-card mx-5 mb-2 flex items-start gap-2.5 rounded-[18px] px-4 py-3.5 text-[13.5px] text-fog md:mx-8">
          <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-brand" />
          Profilinde yalnızca karakter bilgilerin görünür. GTA World hesap adın ve OOC bilgilerin hiçbir sayfada gösterilmez.
        </p>
      )}

      {data.topArtists.length > 0 && (
        <Shelf title="Bu ay en çok dinlediği sanatçılar">
          {data.topArtists.map((a) => (
            <ArtistCard key={a.id} artist={a} />
          ))}
        </Shelf>
      )}

      {data.isMe && data.topTracks.length > 0 && (
        <section className="mt-11 px-2 md:px-4">
          <div className="px-3.5">
            <SectionTitle aside={<span className="text-[12.5px] text-mist">Yalnızca sen görebilirsin</span>}>Bu ay en çok dinlediğin şarkılar</SectionTitle>
          </div>
          <TrackList tracks={data.topTracks} context={{ kind: 'profile', id, name: `${c.name}: en çok dinlenenler`, href: `/profil/${id}` }} showCover showRelease showHeader={false} />
        </section>
      )}

      <section className="mt-11 px-5 md:px-8">
        <SectionTitle>Herkese açık çalma listeleri</SectionTitle>
        {data.playlists.length > 0 ? (
          <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-7">
            {data.playlists.map((p) => (
              <PlaylistCard key={p.id} playlist={p} className="w-full" />
            ))}
          </div>
        ) : (
          <EmptyState title="Herkese açık liste yok" body={data.isMe ? 'Listelerini herkese açık yaparsan burada görünür.' : undefined} />
        )}
      </section>

      {data.followingArtists.length > 0 && (
        <Shelf title="Takip ettiği sanatçılar">
          {data.followingArtists.map((a) => (
            <ArtistCard key={a.id} artist={a} />
          ))}
        </Shelf>
      )}
    </Hero>
  )
}
