/** Tür ve label sayfaları, bulunamadı sayfası. */
import { useParams } from 'react-router'
import { ApiError } from '../api'
import { useGenre, useLabel } from '../hooks/queries'
import { ArtistCard, PlaylistCard, ReleaseCard, Shelf, TYPE_LABEL } from '../ui/cards'
import { ErrorState, Hero, PageSkeleton, SectionTitle, useDocumentTitle } from '../ui/page'
import { TrackList } from '../ui/TrackList'
import { fmtYear } from '../lib/format'
import { BRAND_PALETTE } from '../config'

export function GenrePage() {
  const { id = '' } = useParams()
  const { data, isLoading, error, refetch } = useGenre(id)
  useDocumentTitle(data?.genre.name)
  if (isLoading) return <PageSkeleton />
  if (error || !data) return <ErrorState error={error} retry={refetch} />
  const { genre } = data
  return (
    <Hero palette={genre.palette}>
      <div className="px-5 pt-26 pb-8 md:px-8 md:pt-30">
        <p className="text-[12.5px] font-semibold text-brand">Tür</p>
        <h1 className="mt-1.5 font-display text-[38px] leading-[1.02] font-medium tracking-[-0.025em] md:text-[56px]">{genre.name}</h1>
        <p className="mt-3 max-w-prose text-[15.5px] leading-relaxed text-fog">{genre.blurb}</p>
      </div>
      <section className="px-5 md:px-8">
        <SectionTitle>Bu türün en çok dinlenenleri</SectionTitle>
        <TrackList tracks={data.tracks} context={{ kind: 'genre', id, name: genre.name, href: `/tur/${id}` }} showCover showRelease showPlays />
      </section>
      {data.releases.length > 0 && (
        <Shelf title="Yayınlar">
          {data.releases.map((r) => (
            <ReleaseCard key={r.id} release={r} subtitle={`${r.artist.name}, ${fmtYear(r.releaseDate)}`} />
          ))}
        </Shelf>
      )}
      {data.artists.length > 0 && (
        <Shelf title="Sanatçılar">
          {data.artists.map((a) => (
            <ArtistCard key={a.id} artist={a} />
          ))}
        </Shelf>
      )}
      {data.playlists.length > 0 && (
        <Shelf title="Bu türün çaldığı listeler">
          {data.playlists.map((p) => (
            <PlaylistCard key={p.id} playlist={p} />
          ))}
        </Shelf>
      )}
    </Hero>
  )
}

export function LabelPage() {
  const { id = '' } = useParams()
  const { data, isLoading, error, refetch } = useLabel(id)
  useDocumentTitle(data?.label.name)
  if (isLoading) return <PageSkeleton />
  if (error || !data) return <ErrorState error={error} retry={refetch} />
  const palette = data.releases[0]?.cover.palette ?? BRAND_PALETTE
  return (
    <Hero palette={palette}>
      <div className="px-5 pt-26 pb-8 md:px-8 md:pt-30">
        <p className="text-[12.5px] font-semibold text-brand">Plak şirketi</p>
        <h1 className="mt-1.5 font-display text-[36px] leading-[1.04] font-medium tracking-[-0.025em] md:text-[52px]">{data.label.name}</h1>
        <p className="mt-3 max-w-prose text-[15.5px] leading-relaxed text-fog">{data.label.blurb}</p>
        <p className="mt-2 text-[13.5px] text-mist">
          {data.label.city} · {data.label.founded} yılından beri
        </p>
      </div>
      {data.releases.length > 0 && (
        <Shelf title="Yayınlar">
          {data.releases.map((r) => (
            <ReleaseCard key={r.id} release={r} subtitle={`${r.artist.name}, ${TYPE_LABEL[r.type]}`} />
          ))}
        </Shelf>
      )}
      {data.artists.length > 0 && (
        <Shelf title="Kadro">
          {data.artists.map((a) => (
            <ArtistCard key={a.id} artist={a} />
          ))}
        </Shelf>
      )}
    </Hero>
  )
}

export function NotFoundPage() {
  useDocumentTitle('Bulunamadı')
  return <ErrorState error={new ApiError('NOT_FOUND', 'Sayfa bulunamadı.')} />
}
