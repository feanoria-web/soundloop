/** Uygulama genelindeki pencereler: liste oluştur/düzenle/sil, listeye ekle, 16 EQ ekolayzır, Premium teklifi. */
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Check, Crown, Lock, Plus, RotateCcw, SlidersHorizontal } from 'lucide-react'
import type { PlaylistDTO, TrackDTO } from '../api/types'
import { useAddToPlaylist, useCreatePlaylist, useDeletePlaylist, useUpdatePlaylist } from '../hooks/actions'
import { useLibrary, useMe, usePlans } from '../hooks/queries'
import { cn } from '../lib/cn'
import { fmtMoney } from '../lib/format'
import { EQ_BANDS, EQ_PRESETS, EQ_PRESET_LIST, getPresetLabel } from '../player/eq'
import { usePlayer } from '../player/store'
import { PlaylistCover } from '../ui/art'
import { Button, Field, TextArea, TextInput, Toggle } from '../ui/controls'
import { Modal } from '../ui/overlay'
import { useUi } from '../ui/uiStore'

function PlaylistForm({ initial, onClose }: { initial?: PlaylistDTO; onClose: () => void }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [isPublic, setPublic] = useState(initial?.isPublic ?? true)
  const create = useCreatePlaylist()
  const update = useUpdatePlaylist()
  const trackIds = (useUi.getState().modal as { trackIds?: string[] } | null)?.trackIds
  const busy = create.isPending || update.isPending
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (initial) update.mutate({ id: initial.id, patch: { name, description, isPublic } }, { onSuccess: onClose })
    else create.mutate({ name, description, isPublic, trackIds }, { onSettled: onClose })
  }
  return (
    <Modal
      title={initial ? 'Listeyi düzenle' : 'Yeni çalma listesi'}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button variant="primary" type="submit" form="playlist-form" disabled={busy || (!!initial && !name.trim())}>
            {initial ? 'Kaydet' : 'Oluştur'}
          </Button>
        </>
      }
    >
      <form id="playlist-form" onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Ad" htmlFor="pl-name" hint={initial ? undefined : 'Boş bırakırsan otomatik bir ad verilir.'}>
          <TextInput id="pl-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Örn. Gece Turları" />
        </Field>
        <Field label="Açıklama" htmlFor="pl-desc">
          <TextArea id="pl-desc" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} placeholder="Bu liste ne zaman dinlenir?" />
        </Field>
        <Toggle checked={isPublic} onChange={setPublic} label="Herkese açık" description="Açıksa profilinde görünür ve aramada çıkar." />
      </form>
    </Modal>
  )
}

function AddToPlaylist({ tracks, onClose }: { tracks: TrackDTO[]; onClose: () => void }) {
  const { data: library } = useLibrary()
  const { data: me } = useMe()
  const add = useAddToPlaylist()
  const openModal = useUi((s) => s.openModal)
  const mine = library?.playlists.filter((p) => p.ownerId === me?.character.id) ?? []
  const ids = tracks.map((t) => t.id)
  return (
    <Modal title="Çalma listesine ekle" onClose={onClose}>
      <p className="mb-4 truncate text-[13.5px] text-fog">{tracks.length === 1 ? tracks[0].title : `${tracks.length} şarkı`}</p>
      <button
        onClick={() => (me?.canCreatePlaylist ? openModal({ type: 'createPlaylist', trackIds: ids }) : openModal({ type: 'upsell', reason: 'playlist' }))}
        className="flex w-full items-center gap-3.5 rounded-[14px] px-2.5 py-2 text-left transition-colors hover:bg-[var(--am-hover-tint)]"
      >
        <span className="grid h-12 w-12 place-items-center rounded-[12px] border border-line bg-[var(--sl-surface-2)]">
          <Plus className="h-5.5 w-5.5" />
        </span>
        <span>
          <span className="block font-semibold">Yeni çalma listesi</span>
          {me && (
            <span className="block text-[12.5px] text-mist">
              {me.playlistCount}/{me.playlistLimit} liste kullanılıyor
            </span>
          )}
        </span>
      </button>
      <div className="mt-2 max-h-80 space-y-0.5 overflow-y-auto">
        {mine.length === 0 && <p className="px-2.5 py-4 text-fog">Henüz bir listen yok.</p>}
        {mine.map((p) => {
          const already = ids.every((id) => p.trackIds.includes(id))
          return (
            <button
              key={p.id}
              disabled={already || add.isPending}
              onClick={() => add.mutate({ id: p.id, trackIds: ids }, { onSuccess: onClose })}
              className="flex w-full items-center gap-3.5 rounded-[14px] px-2.5 py-2 text-left transition-colors hover:bg-[var(--am-hover-tint)] disabled:hover:bg-transparent"
            >
              <PlaylistCover playlist={p} className="h-12 w-12 rounded-[12px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.name}</span>
                <span className="block text-[12.5px] text-mist">{p.trackCount} şarkı</span>
              </span>
              {already ? (
                <span className="flex items-center gap-1 text-[13px] font-semibold text-brand">
                  <Check className="h-4 w-4" /> Listede
                </span>
              ) : (
                <span className="text-[13px] font-semibold text-fog">Ekle</span>
              )}
            </button>
          )
        })}
      </div>
    </Modal>
  )
}

function EqModal({ onClose }: { onClose: () => void }) {
  const { data: me } = useMe()
  const eq = usePlayer((s) => s.eq)
  const customGains = usePlayer((s) => s.customGains)
  const setEq = usePlayer((s) => s.setEq)
  const setCustomBand = usePlayer((s) => s.setCustomBand)
  const openModal = useUi((s) => s.openModal)
  const allowed = me?.plan.eq ?? true

  const activeGains = eq === 'custom' ? customGains : EQ_PRESETS[eq]?.gains ?? [0, 0, 0, 0, 0]

  return (
    <Modal
      title="16 EQ & Ses Şekillendirici"
      wide
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" icon={<RotateCcw className="h-4 w-4" />} onClick={() => allowed && setEq('flat')} disabled={!allowed || eq === 'flat'}>
            Sıfırla (Düz)
          </Button>
          <Button variant="primary" onClick={onClose}>
            Tamam
          </Button>
        </>
      }
    >
      {!allowed && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-gold/30 bg-gold/10 px-4 py-3 text-[13.5px]">
          <span className="flex items-center gap-2 text-gold">
            <Lock className="h-4 w-4 shrink-0" />
            16 EQ ön ayarı ve 5 bant ekolayzır Premium planda açıktır.
          </span>
          <Button size="sm" variant="gold" onClick={() => openModal({ type: 'upsell', reason: 'eq' })}>
            Kilidi aç
          </Button>
        </div>
      )}

      <div className="mb-2 flex items-center justify-between text-[13px]">
        <span className="font-semibold text-fog">Aktif ön ayar</span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-brand">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {getPresetLabel(eq)}
        </span>
      </div>

      {/* 5 Bant Parametrik Kaydırıcılar */}
      <div className="sl-surface-card grid grid-cols-5 gap-3 rounded-[18px] p-4">
        {EQ_BANDS.map((band, idx) => {
          const val = activeGains[idx] ?? 0
          return (
            <div key={band.freq} className="flex flex-col items-center gap-2">
              <span className="text-[11.5px] font-semibold text-brand tabular-nums">
                {val > 0 ? `+${val}` : val} dB
              </span>
              <input
                type="range"
                min={-12}
                max={12}
                step={1}
                disabled={!allowed}
                value={val}
                onChange={(e) => setCustomBand(idx, Number(e.target.value))}
                aria-label={`${band.label} kazancı`}
                className="h-28 w-2 cursor-pointer accent-[var(--color-brand)] [writing-mode:vertical-lr] [direction:rtl] disabled:opacity-40"
              />
              <span className="text-[11.5px] font-medium text-fog">{band.label}</span>
            </div>
          )
        })}
      </div>

      {/* 16 Ön Ayar Izgarası */}
      <p className="mt-5 mb-2.5 text-[13px] font-semibold text-fog">16 Soundloop Ön Ayarı</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {EQ_PRESET_LIST.map(([id, preset]) => {
          const active = eq === id
          return (
            <button
              key={id}
              type="button"
              disabled={!allowed}
              onClick={() => setEq(id)}
              className={cn(
                'flex items-center justify-between rounded-[12px] border px-3 py-2.5 text-left text-[13px] font-semibold transition-colors disabled:opacity-45',
                active
                  ? 'border-brand/50 bg-brand/15 text-brand'
                  : 'border-line bg-[var(--sl-surface-1)] text-paper hover:bg-[var(--sl-surface-2)]',
              )}
            >
              <span className="truncate">{preset.label}</span>
              {active && <Check className="h-3.5 w-3.5 shrink-0" />}
            </button>
          )
        })}
      </div>
    </Modal>
  )
}

const UPSELL_COPY = {
  playlist: {
    title: 'Liste sınırına ulaştın',
    body: 'Mevcut planındaki çalma listesi sınırına ulaştın. Üst plana geçerek daha fazla liste oluşturabilir ve ekolayzır kilidini açabilirsin.',
  },
  eq: {
    title: '16 EQ Ses Şekillendirici',
    body: '16 hazır frekans ön ayarı ve 5 bant özel ekolayzır erişimi ücretli abonelik planlarında açıktır.',
  },
  ads: {
    title: 'Reklamsız dinle',
    body: 'Ücretsiz planda şarkı aralarında kısa sponsor spotları çalabilir. Üst plana geçerek kesintisiz dinleyebilirsin.',
  },
}

function Upsell({ reason, onClose }: { reason: keyof typeof UPSELL_COPY; onClose: () => void }) {
  const navigate = useNavigate()
  const copy = UPSELL_COPY[reason]
  const { data: plans } = usePlans()
  const premium = plans?.plans.find((p) => p.priceMonthly > 0)
  return (
    <Modal title={copy.title} onClose={onClose}>
      <div className="mb-5 grid h-14 w-14 place-items-center rounded-full bg-gold/15 text-gold ring-1 ring-inset ring-gold/30">
        <Crown className="h-7 w-7" />
      </div>
      <p className="text-[15px] leading-relaxed text-paper/90">{copy.body}</p>
      {premium && (
        <p className="mt-3 text-[13.5px] text-fog">
          {premium.name} aylık {fmtMoney(premium.priceMonthly)}, oyun içi bakiyenden ödenir.
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          variant="gold"
          onClick={() => {
            onClose()
            navigate('/magaza')
          }}
        >
          Planları gör
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Şimdi değil
        </Button>
      </div>
    </Modal>
  )
}

function DeletePlaylist({ playlist, onClose }: { playlist: PlaylistDTO; onClose: () => void }) {
  const del = useDeletePlaylist()
  return (
    <Modal
      title="Liste silinsin mi?"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button variant="danger" disabled={del.isPending} onClick={() => del.mutate(playlist.id, { onSettled: onClose })}>
            Sil
          </Button>
        </>
      }
    >
      <p className="text-[15px] text-paper/85">
        <strong>{playlist.name}</strong> kalıcı olarak silinecek. Listeyi takip edenler de artık göremeyecek.
      </p>
    </Modal>
  )
}

export function ModalHost() {
  const modal = useUi((s) => s.modal)
  const close = useUi((s) => s.closeModal)
  if (!modal) return null
  switch (modal.type) {
    case 'createPlaylist':
      return <PlaylistForm key="create" onClose={close} />
    case 'editPlaylist':
      return <PlaylistForm key={modal.playlist.id} initial={modal.playlist} onClose={close} />
    case 'deletePlaylist':
      return <DeletePlaylist playlist={modal.playlist} onClose={close} />
    case 'addToPlaylist':
      return <AddToPlaylist tracks={modal.tracks} onClose={close} />
    case 'eq':
      return <EqModal onClose={close} />
    case 'upsell':
      return <Upsell reason={modal.reason} onClose={close} />
  }
}
