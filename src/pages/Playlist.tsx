/** Çalma listesi (görüntüle, düzenle, şarkı ekle/çıkar) ve Beğenilen Şarkılar. */
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Check, Ellipsis, Globe, Heart, Link2, Lock, Pencil, Plus, Search, Shuffle, Trash2 } from 'lucide-react'
import type { Palette, TrackDTO } from '../api/types'
import { useAddToPlaylist, useContextPlaying, useFollowPlaylist, useMoveInPlaylist, useRemoveFromPlaylist } from '../hooks/actions'
import { useLikedTracks, useMe, usePlaylist, useRecommendations, useSearch } from '../hooks/queries'
import { BRAND_PALETTE } from '../config'
import { fmtLength, fmtNumber } from '../lib/format'
import { copyLink } from '../lib/share'
import { usePlayer } from '../player/store'
import { Avatar, Cover, PlaylistCover } from '../ui/art'
import { Button, IconButton, PlayButton, TextInput } from '../ui/controls'
import { Menu } from '../ui/overlay'
import { DisplayTitle, EmptyState, ErrorState, Hero, Meta, PageSkeleton, SectionTitle, useDocumentTitle } from '../ui/page'
import { ArtistLinks, TrackList } from '../ui/TrackList'
import { toast, useUi } from '../ui/uiStore'

const DEFAULT_PALETTE: Palette = BRAND_PALETTE

function AddRow({ track, onAdd, busy }: { track: TrackDTO; onAdd: () => void; busy: boolean }) {
  return (
    <div className="flex min-h-[58px] items-center gap-3.5 rounded-[14px] px-3.5 py-1.5 transition-colors hover:bg-[var(--am-hover-tint)]">
      <Cover spec={track.release.cover} className="h-11 w-11 shrink-0 rounded-[10px]" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14.5px] font-semibold tracking-[-0.01em]">{track.title}</span>
        <span className="mt-0.5 block truncate text-[13px] text-fog">
          <ArtistLinks track={track} />
        </span>
      </span>
      <span className="hidden min-w-0 flex-1 truncate text-[13.5px] text-fog md:block">{track.release.title}</span>
      <Button size="sm" variant="secondary" disabled={busy} onClick={onAdd}>
        Ekle
      </Button>
    </div>
  )
}

function AddSongs({ playlistId, trackIds }: { playlistId: string; trackIds: string[] }) {
  const [q, setQ] = useState('')
  const { data: search } = useSearch(q)
  const { data: recs } = useRecommendations(playlistId)
  const add = useAddToPlaylist()
  const list = q.trim() ? (search?.tracks ?? []).filter((t) => !trackIds.includes(t.id)).slice(0, 8) : (recs ?? [])
  return (
    <section className="mt-12 px-2 md:px-4">
      <div className="px-3 md:px-4">
        <SectionTitle>Listene şarkı ekle</SectionTitle>
        <label className="relative mb-3 block max-w-md">
          <span className="sr-only">Eklemek için şarkı ara</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-mist" />
          <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Şarkı ya da sanatçı ara…" className="pl-11" />
        </label>
        <p className="mb-2 text-[13.5px] text-fog">{q.trim() ? 'Arama sonuçları' : 'Listendeki şarkılara göre öneriler'}</p>
      </div>
      {list.length === 0 ? (
        <p className="px-3 py-4 text-fog md:px-4">{q.trim() ? 'Eklenecek sonuç yok.' : 'Öneri bulunamadı.'}</p>
      ) : (
        list.map((t) => <AddRow key={t.id} track={t} busy={add.isPending} onAdd={() => add.mutate({ id: playlistId, trackIds: [t.id] })} />)
      )}
    </section>
  )
}

export function PlaylistPage() {
  const { id = '' } = useParams()
  const { data, isLoading, error, refetch } = usePlaylist(id)
  const { data: me } = useMe()
  const state = useContextPlaying('playlist', id)
  const toggle = usePlayer((s) => s.toggle)
  const playContext = usePlayer((s) => s.playContext)
  const follow = useFollowPlaylist()
  const remove = useRemoveFromPlaylist()
  const move = useMoveInPlaylist()
  const openModal = useUi((s) => s.openModal)
  useDocumentTitle(data?.playlist.name)

  if (isLoading) return <PageSkeleton />
  if (error || !data) return <ErrorState error={error} retry={refetch} />
  const { playlist, tracks, isOwner } = data
  const palette = playlist.cover?.palette ?? playlist.mosaic[0]?.palette ?? DEFAULT_PALETTE
  const context = { kind: 'playlist' as const, id, name: playlist.name, href: `/liste/${id}` }
  const kindLabel = playlist.editorial ? 'Editör listesi' : playlist.isPublic ? 'Herkese açık liste' : 'Gizli liste'

  return (
    <Hero palette={palette}>
      <div className="flex flex-col gap-6 px-5 pt-24 pb-6 md:px-8 md:pt-28 @2xl:flex-row @2xl:items-end">
        <button
          disabled={!isOwner}
          onClick={() => openModal({ type: 'editPlaylist', playlist })}
          className="group relative w-52 shrink-0 overflow-hidden rounded-[18px] md:w-60"
          aria-label={isOwner ? 'Listeyi düzenle' : playlist.name}
        >
          <PlaylistCover playlist={playlist} className="w-full rounded-[18px] shadow-[var(--sl-shadow-art)]" />
          {isOwner && (
            <span className="absolute inset-0 hidden flex-col items-center justify-center gap-2 bg-black/60 text-[13.5px] font-semibold text-white backdrop-blur-xs group-hover:flex">
              <Pencil className="h-7 w-7" /> Düzenle
            </span>
          )}
        </button>
        <div className="min-w-0">
          <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-brand">
            {!playlist.editorial && (playlist.isPublic ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />)}
            {kindLabel}
          </p>
          <DisplayTitle length={playlist.name.length}>{playlist.name}</DisplayTitle>
          {playlist.description && <p className="mt-3 max-w-[60ch] text-[14.5px] leading-relaxed text-fog">{playlist.description}</p>}
          <Meta
            className="mt-3"
            items={[
              playlist.editorial ? (
                <span key="o" className="font-semibold text-paper">
                  {playlist.ownerName}
                </span>
              ) : (
                <Link key="o" to={`/profil/${playlist.ownerId}`} className="font-semibold text-paper hover:underline">
                  {playlist.ownerName}
                </Link>
              ),
              playlist.followers > 0 ? `${fmtNumber(playlist.followers)} kaydetme` : null,
              tracks.length > 0 ? `${tracks.length} şarkı, ${fmtLength(playlist.totalDurationSec)}` : 'Boş liste',
            ]}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 px-5 py-4 md:px-8">
        {tracks.length > 0 && (
          <>
            <PlayButton playing={state === 'playing'} onClick={() => (state ? toggle() : playContext(context, tracks))} label={`${playlist.name} çal`} />
            <IconButton label="Karıştırarak çal" size="lg" onClick={() => playContext(context, tracks, 0, { shuffle: true })}>
              <Shuffle className="h-5.5 w-5.5" />
            </IconButton>
          </>
        )}
        {!isOwner && (
          <IconButton label={data.isFollowing ? 'Kütüphaneden çıkar' : 'Kütüphaneye ekle'} size="lg" active={data.isFollowing} onClick={() => follow.mutate({ id, follow: !data.isFollowing })}>
            {data.isFollowing ? (
              <span className="grid h-7 w-7 place-items-center rounded-full bg-brand text-brand-ink">
                <Check className="h-4 w-4" strokeWidth={3} />
              </span>
            ) : (
              <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-current">
                <Plus className="h-4 w-4" strokeWidth={3} />
              </span>
            )}
          </IconButton>
        )}
        <Menu
          items={[
            ...(isOwner
              ? [
                  { label: 'Bilgileri düzenle', icon: <Pencil className="h-4 w-4" />, onSelect: () => openModal({ type: 'editPlaylist', playlist }) },
                  { label: 'Listeyi sil', icon: <Trash2 className="h-4 w-4" />, danger: true, onSelect: () => openModal({ type: 'deletePlaylist', playlist }) },
                ]
              : []),
            {
              label: 'Bağlantıyı kopyala',
              icon: <Link2 className="h-4 w-4" />,
              disabled: !playlist.isPublic,
              onSelect: () => copyLink(`/liste/${id}`, playlist.name).then((k) => toast(k === 'link' ? 'Bağlantı kopyalandı' : 'Liste adı kopyalandı'), () => toast('Kopyalanamadı', { tone: 'error' })),
            },
          ]}
          trigger={(p) => (
            <IconButton label="Diğer seçenekler" size="lg" {...p}>
              <Ellipsis className="h-5.5 w-5.5" />
            </IconButton>
          )}
        />
        {isOwner && me && (
          <span className="ml-auto hidden text-[13px] text-mist sm:block">
            {me.playlistCount}/{me.playlistLimit} liste ({me.plan.name})
          </span>
        )}
      </div>

      <div className="px-2 md:px-4">
        {tracks.length > 0 ? (
          <TrackList
            tracks={tracks}
            context={context}
            showCover
            showRelease
            onRemove={isOwner ? (position) => remove.mutate({ id, position }) : undefined}
            onMove={isOwner ? (from, to) => move.mutate({ id, from, to }) : undefined}
          />
        ) : (
          <div className="px-3 md:px-4">
            <EmptyState title="Bu liste boş" body={isOwner ? 'Aşağıdan şarkı ara ya da önerilerden ekle. Şarkı satırlarındaki menüden de listeye ekleyebilirsin.' : 'Sahibi henüz şarkı eklememiş.'} />
          </div>
        )}
      </div>

      {isOwner && <AddSongs playlistId={id} trackIds={playlist.trackIds} />}
    </Hero>
  )
}

export function LikedPage() {
  const { data: tracks, isLoading, error, refetch } = useLikedTracks()
  const { data: me } = useMe()
  const state = useContextPlaying('liked', 'liked')
  const toggle = usePlayer((s) => s.toggle)
  const playContext = usePlayer((s) => s.playContext)
  useDocumentTitle('Beğenilen Şarkılar')
  if (isLoading) return <PageSkeleton />
  if (error || !tracks) return <ErrorState error={error} retry={refetch} />
  const context = { kind: 'liked' as const, id: 'liked', name: 'Beğenilen Şarkılar', href: '/begenilenler' }
  const total = tracks.reduce((s, t) => s + t.durationSec, 0)
  return (
    <Hero palette={['#22c55e', '#0d5c38', '#07080a']}>
      <div className="flex flex-col gap-6 px-5 pt-24 pb-6 md:px-8 md:pt-28 @2xl:flex-row @2xl:items-end">
        <div className="grid aspect-square w-52 shrink-0 place-items-center rounded-[18px] bg-linear-to-br from-[#22c55e] via-[#16a34a] to-[#0c4a2e] shadow-[var(--sl-shadow-art)] ring-1 ring-inset ring-white/20 md:w-60">
          <Heart className="h-1/3 w-1/3 text-[#03140a]" fill="currentColor" strokeWidth={0} />
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-[12.5px] font-semibold text-brand">Gizli liste</p>
          <DisplayTitle length={18}>Beğenilen Şarkılar</DisplayTitle>
          <Meta
            className="mt-4"
            items={[
              me ? (
                <span key="m" className="inline-flex items-center gap-2 font-semibold text-paper">
                  <Avatar name={me.character.name} palette={me.character.palette} seed={me.character.id} imageUrl={me.character.avatarUrl} className="h-6 w-6" />
                  {me.character.name}
                </span>
              ) : null,
              `${tracks.length} şarkı, ${fmtLength(total)}`,
            ]}
          />
        </div>
      </div>
      <div className="flex items-center gap-3 px-5 py-4 md:px-8">
        {tracks.length > 0 && (
          <>
            <PlayButton playing={state === 'playing'} onClick={() => (state ? toggle() : playContext(context, tracks))} label="Beğenilen şarkıları çal" />
            <IconButton label="Karıştırarak çal" size="lg" onClick={() => playContext(context, tracks, 0, { shuffle: true })}>
              <Shuffle className="h-5.5 w-5.5" />
            </IconButton>
          </>
        )}
      </div>
      <div className="px-2 md:px-4">
        {tracks.length > 0 ? (
          <TrackList tracks={tracks} context={context} showCover showRelease />
        ) : (
          <div className="px-3 md:px-4">
            <EmptyState
              title="Henüz beğendiğin şarkı yok"
              body="Bir şarkının yanındaki kalbe dokun; burada toplanır."
              action={
                <Link to="/ara">
                  <Button variant="primary">Şarkı bul</Button>
                </Link>
              }
            />
          </div>
        )}
      </div>
    </Hero>
  )
}
