/** Albüm / EP / single sayfası. */
import { Link, useParams } from 'react-router'
import { BellRing, Check, Ellipsis, Hourglass, Link2, ListEnd, ListPlus, Plus, Shuffle, UserRound } from 'lucide-react'
import { useContextPlaying, usePresave, useSaveRelease } from '../hooks/actions'
import { useRelease } from '../hooks/queries'
import { countdownParts, fmtDate, fmtLength, fmtYear } from '../lib/format'
import { copyLink } from '../lib/share'
import { usePlayer } from '../player/store'
import { Avatar, Cover } from '../ui/art'
import { ReleaseCard, Shelf, TYPE_LABEL } from '../ui/cards'
import { Button, IconButton, PlayButton } from '../ui/controls'
import { Menu } from '../ui/overlay'
import { DisplayTitle, ErrorState, Hero, Meta, PageSkeleton, useDocumentTitle } from '../ui/page'
import { TrackList } from '../ui/TrackList'
import { toast, useUi } from '../ui/uiStore'

export function ReleasePage() {
  const { id = '' } = useParams()
  const { data, isLoading, error, refetch } = useRelease(id)
  const state = useContextPlaying('release', id)
  const toggle = usePlayer((s) => s.toggle)
  const playContext = usePlayer((s) => s.playContext)
  const addToQueue = usePlayer((s) => s.addToQueue)
  const save = useSaveRelease()
  const presave = usePresave()
  const openModal = useUi((s) => s.openModal)
  useDocumentTitle(data?.release.title)

  if (isLoading) return <PageSkeleton />
  if (error || !data) return <ErrorState error={error} retry={refetch} />
  const { release, tracks } = data
  const context = { kind: 'release' as const, id, name: release.title, href: `/yayin/${id}` }
  const upcoming = release.status === 'scheduled'
  const inReview = release.status === 'review'
  const cd = countdownParts(release.releaseDate)

  return (
    <Hero palette={release.cover.palette}>
      <div className="flex flex-col gap-6 px-5 pt-24 pb-6 md:px-8 md:pt-28 @2xl:flex-row @2xl:items-end">
        <Cover spec={release.cover} title={`${release.title} kapağı`} className="w-52 shrink-0 rounded-[18px] shadow-[var(--sl-shadow-art)] md:w-60" />
        <div className="min-w-0">
          <p className="mb-2 text-[12.5px] font-semibold text-brand">{TYPE_LABEL[release.type]}</p>
          <DisplayTitle length={release.title.length}>{release.title}</DisplayTitle>
          <Meta
            className="mt-4"
            items={[
              <Link key="a" to={`/sanatci/${release.artist.id}`} className="inline-flex items-center gap-2 font-semibold text-paper hover:underline">
                <Avatar name={release.artist.name} palette={release.artist.palette} seed={release.artist.id} imageUrl={release.artist.avatarUrl} className="h-6 w-6" />
                {release.artist.name}
              </Link>,
              fmtYear(release.releaseDate),
              `${release.trackCount} şarkı, ${fmtLength(release.totalDurationSec)}`,
            ]}
          />
        </div>
      </div>

      {inReview && (
        <div className="mx-5 mb-4 flex items-center gap-3 rounded-[16px] border border-gold/30 bg-gold/12 px-4 py-3 text-[13.5px] text-gold md:mx-8">
          <Hourglass className="h-5 w-5 shrink-0" />
          Bu yayın admin onayı bekliyor. Onaylanana kadar yalnızca sen görebilirsin.
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 px-5 py-4 md:px-8">
        {upcoming ? (
          <>
            <Button
              variant={data.isPresaved ? 'secondary' : 'primary'}
              size="lg"
              icon={data.isPresaved ? <Check className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}
              onClick={() => presave.mutate({ id, on: !data.isPresaved })}
            >
              {data.isPresaved ? 'Ön kayıt yapıldı' : 'Ön kaydet'}
            </Button>
            <p className="text-[14px] text-fog">
              {fmtDate(release.releaseDate)} günü çıkıyor · Kalan: {cd.days} gün {cd.hours} saat {cd.minutes} dakika
            </p>
          </>
        ) : (
          <>
            <PlayButton playing={state === 'playing'} onClick={() => (state ? toggle() : playContext(context, tracks))} label={`${release.title} çal`} />
            <IconButton label="Karıştırarak çal" size="lg" disabled={inReview} onClick={() => playContext(context, tracks, 0, { shuffle: true })}>
              <Shuffle className="h-5.5 w-5.5" />
            </IconButton>
            <IconButton label={data.isSaved ? 'Kütüphaneden çıkar' : 'Kütüphaneye kaydet'} size="lg" active={data.isSaved} onClick={() => save.mutate({ id, save: !data.isSaved })}>
              {data.isSaved ? (
                <span className="grid h-7 w-7 place-items-center rounded-full bg-brand text-brand-ink">
                  <Check className="h-4 w-4" strokeWidth={3} />
                </span>
              ) : (
                <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-current">
                  <Plus className="h-4 w-4" strokeWidth={3} />
                </span>
              )}
            </IconButton>
          </>
        )}
        <Menu
          items={[
            {
              label: 'Tümünü sıraya ekle',
              icon: <ListEnd className="h-4 w-4" />,
              disabled: upcoming || inReview,
              onSelect: () => {
                const n = addToQueue(tracks)
                toast(`${n} şarkı sıraya eklendi`, { action: { label: 'Sırayı gör', href: '/sira' } })
              },
            },
            { label: 'Çalma listesine ekle', icon: <ListPlus className="h-4 w-4" />, disabled: upcoming || inReview, onSelect: () => openModal({ type: 'addToPlaylist', tracks }) },
            { label: 'Sanatçıya git', icon: <UserRound className="h-4 w-4" />, href: `/sanatci/${release.artist.id}` },
            {
              label: 'Bağlantıyı kopyala',
              icon: <Link2 className="h-4 w-4" />,
              onSelect: () =>
                copyLink(`/yayin/${id}`, `${release.title} – ${release.artist.name}`).then(
                  (k) => toast(k === 'link' ? 'Bağlantı kopyalandı' : 'Yayın adı kopyalandı'),
                  () => toast('Kopyalanamadı', { tone: 'error' }),
                ),
            },
          ]}
          trigger={(p) => (
            <IconButton label="Diğer seçenekler" size="lg" {...p}>
              <Ellipsis className="h-5.5 w-5.5" />
            </IconButton>
          )}
        />
      </div>

      <div className="px-2 md:px-4">
        <TrackList tracks={tracks} context={context} showPlays={!upcoming} />
      </div>

      <div className="mt-7 px-5 text-[13.5px] text-fog md:px-8">
        {release.description && <p className="mb-4 max-w-[64ch] text-[14.5px] leading-relaxed text-paper/80">{release.description}</p>}
        <p className="font-semibold text-paper/85">{fmtDate(release.releaseDate)}</p>
        <p className="mt-1">
          ℗ {fmtYear(release.releaseDate)}{' '}
          {data.label ? (
            <Link to={`/label/${data.label.id}`} className="hover:text-paper hover:underline">
              {data.label.name}
            </Link>
          ) : (
            `${release.artist.name} (bağımsız)`
          )}
        </p>
      </div>

      {data.moreByArtist.length > 0 && (
        <Shelf title={`${release.artist.name}: diğer yayınlar`} href={`/sanatci/${release.artist.id}`}>
          {data.moreByArtist.map((r) => (
            <ReleaseCard key={r.id} release={r} subtitle={`${fmtYear(r.releaseDate)}, ${TYPE_LABEL[r.type]}`} />
          ))}
        </Shelf>
      )}
    </Hero>
  )
}
