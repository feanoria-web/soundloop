/**
 * Canlı Jam Oturumu (SLP-XXXX):
 * Gerçek zamanlı WebSocket ile senkronize müzik dinleme, ortak şarkı sırası ve canlı oda sohbeti.
 */
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Copy, Crown, Headphones, LogOut, MessageSquare, Play, Plus, Search, Send, SkipForward, Trash2, Users } from 'lucide-react'
import { useJams, useMe, useSearch } from '../hooks/queries'
import { cn } from '../lib/cn'
import { fmtTime } from '../lib/format'
import { useJam } from '../player/jamStore'
import { usePlayer } from '../player/store'
import { Avatar, Cover } from '../ui/art'
import { Button, EqBars, Field, IconButton, PlayButton, TextInput, Toggle } from '../ui/controls'
import { EmptyState, SectionTitle, useDocumentTitle } from '../ui/page'
import { toast } from '../ui/uiStore'

const QUICK_REACTIONS = ['🔥', '💚', '🎧', '👏', '✨']

export function JamPage() {
  const { code: routeCode } = useParams()
  const navigate = useNavigate()
  const { data: me } = useMe()
  const { data: activeJams } = useJams()
  const room = useJam((s) => s.room)
  const isPlaying = usePlayer((s) => s.isPlaying)
  const toggle = usePlayer((s) => s.toggle)

  const [roomName, setRoomName] = useState('')
  const [allowGuests, setAllowGuests] = useState(true)
  const [joinCode, setJoinCode] = useState('')
  const [creating, setCreating] = useState(false)

  const [trackQuery, setTrackQuery] = useState('')
  const { data: searchRes } = useSearch(trackQuery)
  const [chatText, setChatText] = useState('')

  useDocumentTitle(room ? `Jam · ${room.code}` : 'Jam Oturumu')

  useEffect(() => {
    if (routeCode && (!room || room.code !== routeCode.toUpperCase())) {
      useJam.getState().joinJam(routeCode)
    }
  }, [routeCode, room])

  const startJam = async (e: FormEvent) => {
    e.preventDefault()
    setCreating(true)
    try {
      const created = await useJam.getState().createAndJoinJam(roomName, allowGuests)
      navigate(`/jam/${created.code}`, { replace: true })
      toast(`Jam odası açıldı: ${created.code}`)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Jam başlatılamadı', { tone: 'error' })
    } finally {
      setCreating(false)
    }
  }

  const handleJoin = (e: FormEvent) => {
    e.preventDefault()
    const clean = joinCode.trim().toUpperCase()
    if (!clean) return
    useJam.getState().joinJam(clean)
    navigate(`/jam/${clean}`)
  }

  const copyInvite = () => {
    if (!room) return
    const url = `${window.location.origin}/jam/${room.code}`
    navigator.clipboard
      ?.writeText(url)
      .then(() => toast(`Davet bağlantısı kopyalandı (${room.code})`))
      .catch(() => toast(`Davet kodu: ${room.code}`))
  }

  const sendMessage = (e: FormEvent) => {
    e.preventDefault()
    if (!chatText.trim()) return
    useJam.getState().sendChat(chatText)
    setChatText('')
  }

  if (!room) {
    return (
      <div className="px-5 pt-20 md:px-8">
        <p className="text-[12px] font-semibold text-brand">Birlikte dinle · canlı senkron</p>
        <h1 className="mt-1 font-display text-[32px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[42px]">Jam Oturumu</h1>
        <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-fog">
          Bir Jam odası aç veya arkadaşının paylaştığı <code className="rounded bg-[var(--sl-surface-2)] px-1.5 py-0.5 text-[13px] text-paper">SLP-XXXX</code> davet kodunu gir; aynı anda aynı müziği dinleyin.
        </p>

        <div className="mt-8 grid gap-5 @3xl:grid-cols-2">
          {/* Yeni Jam Aç */}
          <form onSubmit={startJam} className="sl-surface-card flex flex-col justify-between gap-5 rounded-[24px] p-6">
            <div>
              <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-brand/15 text-brand">
                <Headphones className="h-6 w-6" />
              </div>
              <h2 className="font-display text-[21px] leading-tight font-medium tracking-[-0.02em]">Yeni Jam Başlat</h2>
              <p className="mt-1.5 text-[13.5px] text-fog">Şu an çalan parçan ve sıran otomatik olarak odaya aktarılır.</p>
              <div className="mt-5 space-y-4">
                <Field label="Oda adı (isteğe bağlı)" htmlFor="jam-name">
                  <TextInput
                    id="jam-name"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder={me ? `${me.character.name} Jam Oturumu` : 'Gece Sürüşü Jam'}
                    maxLength={60}
                  />
                </Field>
                <Toggle
                  checked={allowGuests}
                  onChange={setAllowGuests}
                  label="Ortak DJ kontrolü"
                  description="Açıksa odadaki herkes şarkı ekleyip değiştirebilir."
                />
              </div>
            </div>
            <Button variant="primary" size="lg" type="submit" disabled={creating}>
              {creating ? 'Oda açılıyor…' : 'Jam Odası Oluştur'}
            </Button>
          </form>

          {/* Kodu Girerek Katıl */}
          <form onSubmit={handleJoin} className="sl-surface-card flex flex-col justify-between gap-5 rounded-[24px] p-6">
            <div>
              <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-[var(--sl-surface-2)] text-paper">
                <Users className="h-6 w-6" />
              </div>
              <h2 className="font-display text-[21px] leading-tight font-medium tracking-[-0.02em]">Davet Koduyla Katıl</h2>
              <p className="mt-1.5 text-[13.5px] text-fog">Arkadaşının paylaştığı SLP-XXXX kodunu aşağıya yaz.</p>
              <div className="mt-5">
                <Field label="Davet kodu" htmlFor="jam-code">
                  <TextInput
                    id="jam-code"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="SLP-7K4M"
                    maxLength={12}
                    className="font-mono text-[17px] font-bold tracking-[0.16em] uppercase"
                  />
                </Field>
              </div>
            </div>
            <Button variant="secondary" size="lg" type="submit" disabled={!joinCode.trim()}>
              Odaya Bağlan
            </Button>
          </form>
        </div>

        {/* Açık Jam Odaları */}
        <section className="mt-11">
          <SectionTitle>Şu an açık Jam odaları</SectionTitle>
          {!activeJams || activeJams.length === 0 ? (
            <EmptyState title="Şu an aktif Jam odası yok" body="Yukarıdan ilk odayı sen başlatıp davet kodunu paylaşabilirsin." />
          ) : (
            <div className="grid gap-3.5 @2xl:grid-cols-2">
              {activeJams.map((j) => (
                <div key={j.code} className="sl-surface-card flex items-center justify-between gap-4 rounded-[20px] p-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-brand/15 px-2.5 py-0.5 font-mono text-[12px] font-bold text-brand">{j.code}</span>
                      <span className="text-[12.5px] text-fog">{j.participants.length} dinleyici</span>
                    </div>
                    <p className="mt-1.5 truncate font-display text-[17px] font-medium tracking-[-0.02em]">{j.name}</p>
                    <p className="mt-0.5 truncate text-[13px] text-fog">
                      {j.currentTrack ? `Çalıyor: ${j.currentTrack.title} — ${j.currentTrack.artists.map((a) => a.name).join(', ')}` : 'Henüz şarkı seçilmedi'}
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      useJam.getState().joinJam(j.code)
                      navigate(`/jam/${j.code}`)
                    }}
                  >
                    Katıl
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    )
  }

  const isHost = room.hostCharacterId === me?.character.id
  const canControl = isHost || room.allowGuestControl

  return (
    <div className="px-5 pt-20 md:px-8">
      {/* Üst Başlık & Davet Kodu */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/15 px-3 py-1 text-[12px] font-bold text-brand">
              <span className="live-dot h-2 w-2 rounded-full bg-brand" />
              Canlı Jam
            </span>
            <button
              type="button"
              onClick={copyInvite}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-[var(--sl-surface-2)] px-3 py-1 font-mono text-[12.5px] font-bold tracking-wider text-paper hover:border-brand"
            >
              {room.code}
              <Copy className="h-3.5 w-3.5 text-fog" />
            </button>
          </div>
          <h1 className="mt-2.5 font-display text-[28px] leading-[1.08] font-medium tracking-[-0.025em] md:text-[38px]">{room.name}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isHost && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => useJam.getState().updateJamSettings({ allowGuestControl: !room.allowGuestControl })}
            >
              {room.allowGuestControl ? 'Kontrol: Herkese Açık' : 'Kontrol: Yalnızca Host'}
            </Button>
          )}
          <Button
            size="sm"
            variant="danger"
            icon={<LogOut className="h-4 w-4" />}
            onClick={() => {
              useJam.getState().leaveJam()
              navigate('/jam', { replace: true })
            }}
          >
            Odadan Ayrıl
          </Button>
        </div>
      </div>

      {/* Katılımcılar Şeridi */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {room.participants.map((p) => {
          const host = p.id === room.hostCharacterId
          return (
            <Link
              key={p.id}
              to={`/profil/${p.id}`}
              className={cn(
                'inline-flex items-center gap-2.5 rounded-full border py-1 pr-3.5 pl-1 text-[13px] font-semibold transition-colors hover:bg-[var(--sl-surface-2)]',
                host ? 'border-brand/40 bg-brand/10' : 'border-line bg-[var(--sl-surface-1)]',
              )}
            >
              <Avatar name={p.name} palette={p.palette} seed={p.id} imageUrl={p.avatarUrl} className="h-7 w-7" />
              <span>{p.name}</span>
              {host && <Crown className="h-3.5 w-3.5 text-gold" />}
            </Link>
          )
        })}
      </div>

      <div className="mt-8 grid gap-6 @4xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* Sol: Sahne + Ortak Sıra + Şarkı Arama */}
        <div className="space-y-6">
          <div className="sl-surface-card flex flex-col gap-5 rounded-[24px] p-6 sm:flex-row sm:items-center">
            {room.currentTrack ? (
              <>
                <Cover spec={room.currentTrack.release.cover} className="h-32 w-32 shrink-0 rounded-[16px] shadow-xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[12px] font-semibold text-brand">
                    <EqBars playing={room.isPlaying} />
                    <span>{room.isPlaying ? 'Şu an birlikte dinleniyor' : 'Duraklatıldı'}</span>
                  </div>
                  <Link to={`/sarki/${room.currentTrack.id}`} className="mt-1.5 block truncate font-display text-[22px] font-medium tracking-[-0.02em] hover:underline">
                    {room.currentTrack.title}
                  </Link>
                  <p className="mt-0.5 truncate text-[14px] text-fog">
                    {room.currentTrack.artists.map((a) => a.name).join(', ')}
                  </p>
                  {canControl && (
                    <div className="mt-4 flex items-center gap-2.5">
                      <PlayButton size="md" playing={isPlaying} onClick={toggle} />
                      {room.queue.length > 0 && (
                        <Button size="sm" variant="secondary" icon={<SkipForward className="h-4 w-4" />} onClick={() => useJam.getState().nextInJam()}>
                          Sıradakine geç
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="py-4">
                <p className="font-display text-[20px] font-medium">Henüz şarkı seçilmedi</p>
                <p className="mt-1 text-[14px] text-fog">Aşağıdan bir şarkı arayıp Jam sahnesini başlat.</p>
              </div>
            )}
          </div>

          {/* Ortak Sıra */}
          <div className="sl-surface-card rounded-[24px] p-5">
            <h2 className="font-display text-[18px] font-medium tracking-[-0.02em]">Ortak Jam Sırası ({room.queue.length})</h2>
            {room.queue.length === 0 ? (
              <p className="mt-2 text-[13.5px] text-fog">Sırada bekleyen parça yok.</p>
            ) : (
              <ol className="mt-3 space-y-1.5">
                {room.queue.map((t, idx) => (
                  <li key={`${t.id}-${idx}`} className="flex items-center gap-3 rounded-[12px] px-2.5 py-1.5 hover:bg-[var(--am-hover-tint)]">
                    <Cover spec={t.release.cover} className="h-10 w-10 shrink-0 rounded-[8px]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold">{t.title}</span>
                      <span className="block truncate text-[12.5px] text-fog">{t.artists.map((a) => a.name).join(', ')}</span>
                    </span>
                    <span className="text-[12.5px] text-mist tabular-nums">{fmtTime(t.durationSec)}</span>
                    {canControl && (
                      <IconButton label="Sıradan çıkar" size="sm" onClick={() => useJam.getState().removeTrackFromJam(idx)}>
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    )}
                  </li>
                ))}
              </ol>
            )}

            {canControl && (
              <div className="mt-5 border-t border-line pt-4">
                <label className="relative block">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-mist" />
                  <TextInput
                    value={trackQuery}
                    onChange={(e) => setTrackQuery(e.target.value)}
                    placeholder="Odaya eklemek için şarkı ara…"
                    className="pl-10"
                  />
                </label>
                {trackQuery.trim() && searchRes && (
                  <div className="mt-2.5 max-h-56 space-y-1 overflow-y-auto">
                    {searchRes.tracks.length === 0 ? (
                      <p className="px-2 py-3 text-[13px] text-fog">Eşleşen şarkı bulunamadı.</p>
                    ) : (
                      searchRes.tracks.slice(0, 6).map((t) => (
                        <div key={t.id} className="flex items-center gap-3 rounded-[12px] px-2.5 py-1.5 hover:bg-[var(--am-hover-tint)]">
                          <Cover spec={t.release.cover} className="h-9 w-9 shrink-0 rounded-[8px]" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13.5px] font-semibold">{t.title}</span>
                            <span className="block truncate text-[12px] text-fog">{t.artists.map((a) => a.name).join(', ')}</span>
                          </span>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={room.currentTrack ? <Plus className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                            onClick={() => useJam.getState().addTrackToJam(t)}
                          >
                            {room.currentTrack ? 'Sıraya ekle' : 'Şimdi çal'}
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sağ: Canlı Oda Sohbeti ve Tepkiler */}
        <div className="sl-surface-card flex h-[480px] flex-col rounded-[24px] p-5">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <span className="flex items-center gap-2 font-display text-[16px] font-medium">
              <MessageSquare className="h-4.5 w-4.5 text-brand" />
              Oda Sohbeti
            </span>
            <div className="flex gap-1">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => useJam.getState().sendChat(emoji)}
                  className="grid h-7 w-7 place-items-center rounded-full bg-[var(--sl-surface-2)] text-[14px] transition-transform hover:scale-110 active:scale-95"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="my-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
            {room.messages.length === 0 ? (
              <p className="pt-8 text-center text-[13.5px] text-mist">Henüz mesaj yok. İlk selamı sen gönder!</p>
            ) : (
              room.messages.map((m) => {
                const mine = m.characterId === me?.character.id
                return (
                  <div key={m.id} className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
                    <span className="px-1 text-[11px] text-mist">{m.characterName}</span>
                    <div
                      className={cn(
                        'mt-0.5 max-w-[85%] rounded-[14px] px-3.5 py-2 text-[13.5px]',
                        mine ? 'bg-brand text-brand-ink font-medium' : 'bg-[var(--sl-surface-2)] text-paper',
                      )}
                    >
                      {m.text}
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <form onSubmit={sendMessage} className="flex gap-2">
            <TextInput
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Mesaj yaz…"
              maxLength={240}
              className="min-h-[42px] flex-1"
            />
            <Button type="submit" variant="primary" className="h-[42px] px-4" disabled={!chatText.trim()}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
