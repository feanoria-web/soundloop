/** Kütüphane: listeler, beğenilen şarkılar, takip edilen sanatçılar, kaydedilen yayınlar. */
import { useState } from 'react'
import { Link } from 'react-router'
import { Heart, Plus } from 'lucide-react'
import { useContextPlaying, usePlayActions } from '../hooks/actions'
import { useLibrary, useLikedTracks, useMe } from '../hooks/queries'
import { usePlayer } from '../player/store'
import { ArtistCard, PlaylistCard, ReleaseCard, TYPE_LABEL } from '../ui/cards'
import { Button, Chip, PlayButton } from '../ui/controls'
import { EmptyState, PageSkeleton, useDocumentTitle } from '../ui/page'
import { TrackList } from '../ui/TrackList'
import { useUi } from '../ui/uiStore'

type Tab = 'playlists' | 'liked' | 'artists' | 'releases'

function LikedTile() {
  const { data } = useLibrary()
  const { data: tracks } = useLikedTracks()
  const { playLiked } = usePlayActions()
  const state = useContextPlaying('liked', 'liked')
  const toggle = usePlayer((s) => s.toggle)
  const titles = tracks?.slice(0, 4).map((t) => t.title).join(' · ')
  return (
    <div className="group relative col-span-2 flex min-h-[228px] flex-col justify-end overflow-hidden rounded-[22px] bg-linear-to-br from-[#22c55e] via-[#16a34a] to-[#0c4a2e] p-6 text-[#03140a] shadow-[0_20px_50px_-16px_rgba(34,197,94,0.35)] ring-1 ring-inset ring-white/20">
      <Heart className="absolute top-5 left-5 h-7 w-7" fill="currentColor" strokeWidth={0} />
      {titles && <p className="mb-3 line-clamp-2 max-w-[46ch] text-[13.5px] font-medium text-[#03140a]/75">{titles}</p>}
      <Link to="/begenilenler" className="font-display text-[26px] leading-[1.08] font-medium tracking-[-0.025em] after:absolute after:inset-0 md:text-[32px]">
        Beğenilen Şarkılar
      </Link>
      <p className="mt-1 text-[13.5px] font-semibold text-[#03140a]/80">{data?.likedTrackIds.length ?? 0} şarkı</p>
      {(data?.likedTrackIds.length ?? 0) > 0 && (
        <div className="absolute right-5 bottom-5 z-10">
          <PlayButton
            playing={state === 'playing'}
            onClick={() => (state ? toggle() : playLiked())}
            label="Beğenilen şarkıları çal"
            className="bg-[#07080a] text-white shadow-[0_12px_28px_rgba(0,0,0,0.45)] hover:bg-[#111216]"
          />
        </div>
      )}
    </div>
  )
}

export function LibraryPage() {
  useDocumentTitle('Kütüphane')
  const [tab, setTab] = useState<Tab>('playlists')
  const { data, isLoading } = useLibrary()
  const { data: me } = useMe()
  const { data: liked } = useLikedTracks()
  const openModal = useUi((s) => s.openModal)
  if (isLoading || !data) return <PageSkeleton />

  const owned = data.playlists.filter((p) => p.ownerId === me?.character.id)
  const followed = data.playlists.filter((p) => p.ownerId !== me?.character.id)
  const createList = () => (me && !me.canCreatePlaylist ? openModal({ type: 'upsell', reason: 'playlist' }) : openModal({ type: 'createPlaylist' }))
  const grid = 'grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7'

  return (
    <div className="px-5 pt-20 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-semibold text-brand">Koleksiyonun</p>
          <h1 className="mt-1 font-display text-[32px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[42px]">Kütüphanen</h1>
          {me && (
            <p className="mt-2 text-[13.5px] text-fog">
              {me.playlistCount}/{me.playlistLimit} çalma listesi oluşturdun ({me.plan.name} plan)
              {!me.canCreatePlaylist && (
                <>
                  {' '}
                  ·{' '}
                  <Link to="/magaza" className="font-semibold text-gold hover:underline">
                    Sınırı artır
                  </Link>
                </>
              )}
            </p>
          )}
        </div>
        <Button variant="primary" icon={<Plus className="h-4 w-4" />} onClick={createList}>
          Yeni çalma listesi
        </Button>
      </div>

      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto">
        <Chip active={tab === 'playlists'} onClick={() => setTab('playlists')}>
          Çalma listeleri
        </Chip>
        <Chip active={tab === 'liked'} onClick={() => setTab('liked')}>
          Beğenilen şarkılar
        </Chip>
        <Chip active={tab === 'artists'} onClick={() => setTab('artists')}>
          Sanatçılar
        </Chip>
        <Chip active={tab === 'releases'} onClick={() => setTab('releases')}>
          Yayınlar
        </Chip>
      </div>

      <div className="mt-8">
        {tab === 'playlists' && (
          <>
            <div className={grid}>
              <LikedTile />
              {owned.map((p) => (
                <PlaylistCard key={p.id} playlist={p} className="w-full" />
              ))}
            </div>
            {followed.length > 0 && (
              <>
                <h2 className="mt-12 mb-4 font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">Kaydettiğin listeler</h2>
                <div className={grid}>
                  {followed.map((p) => (
                    <PlaylistCard key={p.id} playlist={p} className="w-full" />
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {tab === 'liked' &&
          (liked && liked.length > 0 ? (
            <div className="-mx-3 md:-mx-4">
              <TrackList tracks={liked} context={{ kind: 'liked', id: 'liked', name: 'Beğenilen Şarkılar', href: '/begenilenler' }} showCover showRelease />
            </div>
          ) : (
            <EmptyState title="Henüz beğendiğin şarkı yok" body="Bir şarkının yanındaki kalbe dokun; burada toplanır." />
          ))}
        {tab === 'artists' &&
          (data.followedArtists.length > 0 ? (
            <div className={grid}>
              {data.followedArtists.map((a) => (
                <ArtistCard key={a.id} artist={a} className="w-full" />
              ))}
            </div>
          ) : (
            <EmptyState title="Takip ettiğin sanatçı yok" body="Sanatçı sayfasındaki Takip et düğmesiyle yeni çıkanlarını kaçırma." />
          ))}
        {tab === 'releases' &&
          (data.savedReleases.length > 0 ? (
            <div className={grid}>
              {data.savedReleases.map((r) => (
                <ReleaseCard key={r.id} release={r} subtitle={`${r.artist.name}, ${TYPE_LABEL[r.type]}`} className="w-full" />
              ))}
            </div>
          ) : (
            <EmptyState title="Kaydettiğin yayın yok" body="Bir albümün sayfasındaki artı düğmesiyle kütüphanene ekle." />
          ))}
      </div>
    </div>
  )
}
