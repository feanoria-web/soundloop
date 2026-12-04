/**
 * Sanatçı Stüdyosu:
 * - Sanatçı başvurusu (veya Admin için tek tıkla sanatçı profili açma)
 * - Gerçek 28 günlük dinlenme analitiği ve yayın yönetimi (silme/inceleme)
 * - Çoklu gerçek ses dosyası yükleme (MP3/WAV/FLAC/OGG/M4A ilerleme çubuğuyla), kapak görseli yükleme,
 *   konuk sanatçı seçimi, dinamik krediler ve Canlı LRC Söz Zamanlama (Tap-to-Sync) aracı
 * - Sanatçı profili, avatar ve kapak banner düzenleyici
 */
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  FileAudio,
  ImagePlus,
  LoaderCircle,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { api } from '../api'
import type { ArtistDashboard, CoverPattern, CoverSpec, Credit, Palette, ReleaseDTO, ReleaseType, StatCard } from '../api/types'
import { useSubmitApplication, useSubmitRelease } from '../hooks/actions'
import { qk, useArtistDashboard, useArtists, useGenres, useLabels, useMe } from '../hooks/queries'
import { cn } from '../lib/cn'
import { fmtDate, fmtNumber, fmtShortDate, fmtTime } from '../lib/format'
import { Avatar, Banner, Cover } from '../ui/art'
import { TYPE_LABEL } from '../ui/cards'
import { Button, Chip, Field, Select, TextArea, TextInput } from '../ui/controls'
import { EmptyState, PageSkeleton, SectionTitle, useDocumentTitle } from '../ui/page'
import { toast } from '../ui/uiStore'

/* ---------- Yardımcılar ---------- */

function titleFromFile(name: string) {
  return name
    .replace(/\.[^.]+$/, '')
    .replace(/^\d+[\s._-]+/, '')
    .replace(/[_-]+/g, ' ')
    .trim()
}

function readDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const audio = new Audio()
    audio.preload = 'metadata'
    const done = (v: number) => {
      URL.revokeObjectURL(url)
      resolve(v)
    }
    audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 180)
    audio.onerror = () => done(180)
    audio.src = url
  })
}

function fmtLrcStamp(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  const cs = Math.floor((sec % 1) * 100)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `[${pad(m)}:${pad(s)}.${pad(cs)}]`
}

function nowLocalDatetime() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/* ---------- Sanatçı Başvurusu ---------- */

function ApplicationForm() {
  const { data: me } = useMe()
  const { data: genres } = useGenres()
  const { data: labels } = useLabels()
  const qc = useQueryClient()
  const submit = useSubmitApplication()

  const [form, setForm] = useState({
    stageName: '',
    genreId: '',
    district: me?.character.district ?? '',
    bio: '',
    labelId: '',
    sampleUrl: '',
    avatarUrl: '' as string,
    rightsConfirmed: false,
  })
  const [uploadingSample, setUploadingSample] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [instantBusy, setInstantBusy] = useState(false)

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submit.mutate({
      stageName: form.stageName,
      genreId: form.genreId || null,
      district: form.district,
      bio: form.bio,
      labelId: form.labelId || null,
      sampleUrl: form.sampleUrl,
      avatarUrl: form.avatarUrl || null,
      rightsConfirmed: form.rightsConfirmed,
    })
  }

  const instantCreateForAdmin = async () => {
    if (!me || !form.stageName.trim()) {
      toast('Önce sahne adını yaz.', { tone: 'error' })
      return
    }
    setInstantBusy(true)
    try {
      await api.adminCreateArtist({
        name: form.stageName.trim(),
        bio: form.bio,
        district: form.district,
        genreIds: form.genreId ? [form.genreId] : [],
        labelId: form.labelId || null,
        avatarUrl: form.avatarUrl || undefined,
        ownerCharacterId: me.character.id,
        verified: true,
        palette: me.character.palette,
      })
      await qc.invalidateQueries({ queryKey: qk.me })
      await qc.invalidateQueries({ queryKey: qk.dashboard })
      toast('Sanatçı stüdyosu anında açıldı!')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Oluşturulamadı', { tone: 'error' })
    } finally {
      setInstantBusy(false)
    }
  }

  const steps = [
    { num: '01', title: 'Sahne kimliğini oluştur', body: 'Sahne adını, biyografini ve isteğe bağlı sanatçı fotoğrafını belirle.' },
    { num: '02', title: 'Yönetici onayı', body: 'Başvurun yönetim panelinden incelenir ve onaylandığında karakterine bağlanır.' },
    { num: '03', title: 'Stüdyodan yayınla', body: 'MP3/WAV/FLAC ses dosyalarını, kapaklarını ve LRC senkron sözlerini yükle.' },
  ]

  return (
    <div className="grid gap-10 px-5 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div>
        <p className="text-[12.5px] font-semibold text-brand">Sanatçı Stüdyosu</p>
        <h1 className="mt-1.5 font-display text-[32px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[44px]">Sanatçı profilini aç</h1>
        <p className="mt-4 max-w-[46ch] text-[15.5px] leading-relaxed text-fog">
          Onaylanan sanatçılar kendi albüm, EP ve single'larını doğrudan yükler, senkronize şarkı sözleri ekler ve gerçek zamanlı dinlenme istatistiklerini izler.
        </p>
        <ol className="mt-8 space-y-5">
          {steps.map((s) => (
            <li key={s.num}>
              <span className="block font-display text-[13px] font-medium text-brand tabular-nums">{s.num}</span>
              <div className="my-2 h-px w-full bg-line" />
              <span className="block text-[15.5px] font-semibold tracking-[-0.01em]">{s.title}</span>
              <span className="mt-1 block text-[13.5px] leading-relaxed text-fog">{s.body}</span>
            </li>
          ))}
        </ol>
      </div>

      <form onSubmit={onSubmit} className="sl-surface-card flex flex-col gap-5 rounded-[24px] p-5 md:p-7">
        <div className="flex items-center gap-4">
          <Avatar
            name={form.stageName || me?.character.name || 'SL'}
            palette={me?.character.palette ?? ['#22c55e', '#16a34a', '#07080a']}
            seed={form.stageName || 'artist'}
            imageUrl={form.avatarUrl || undefined}
            className="h-20 w-20 shrink-0"
          />
          <div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-[var(--sl-surface-2)] px-4 py-2 text-[13px] font-semibold hover:bg-[var(--sl-surface-3)]">
              <ImagePlus className="h-4 w-4 text-brand" />
              {uploadingAvatar ? 'Yükleniyor…' : 'Sanatçı Fotoğrafı Yükle'}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  setUploadingAvatar(true)
                  try {
                    const up = await api.uploadImage(f)
                    set('avatarUrl', up.url)
                  } catch (err) {
                    toast(err instanceof Error ? err.message : 'Yüklenemedi', { tone: 'error' })
                  } finally {
                    setUploadingAvatar(false)
                  }
                }}
              />
            </label>
            <p className="mt-1.5 text-[12px] text-mist">JPG, PNG veya WebP (isteğe bağlı)</p>
          </div>
        </div>

        <Field label="Sahne adı" htmlFor="ap-name">
          <TextInput id="ap-name" required value={form.stageName} onChange={(e) => set('stageName', e.target.value)} placeholder="Dinleyicilerin göreceği sanatçı adı" maxLength={48} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Ana tür" htmlFor="ap-genre">
            <Select id="ap-genre" value={form.genreId} onChange={(e) => set('genreId', e.target.value)}>
              <option value="">Tür seçilmedi</option>
              {genres?.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Plak şirketi" htmlFor="ap-label">
            <Select id="ap-label" value={form.labelId} onChange={(e) => set('labelId', e.target.value)}>
              <option value="">Bağımsız</option>
              {labels?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Bölge / Semt" htmlFor="ap-district">
          <TextInput id="ap-district" value={form.district} onChange={(e) => set('district', e.target.value)} placeholder="Örn. Vinewood, Davis" maxLength={48} />
        </Field>

        <Field label="Biyografi" htmlFor="ap-bio">
          <TextArea id="ap-bio" value={form.bio} onChange={(e) => set('bio', e.target.value)} maxLength={600} placeholder="Sanatçının hikayesi ve tarzı…" />
        </Field>

        <Field label="Örnek demo / ses kaydı (isteğe bağlı)" htmlFor="ap-sample">
          <div className="flex flex-wrap gap-2">
            <TextInput id="ap-sample" value={form.sampleUrl} onChange={(e) => set('sampleUrl', e.target.value)} placeholder="https:// veya ses dosyası yükle" className="min-w-48 flex-1" />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-[14px] border border-line bg-[var(--sl-surface-2)] px-4 text-[13px] font-semibold hover:bg-[var(--sl-surface-3)]">
              <Upload className="h-4 w-4 text-brand" />
              {uploadingSample ? 'Yükleniyor…' : 'Ses Seç'}
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  setUploadingSample(true)
                  try {
                    const up = await api.uploadAudio(f)
                    set('sampleUrl', up.url)
                    toast('Örnek ses kaydı yüklendi')
                  } catch (err) {
                    toast(err instanceof Error ? err.message : 'Ses yüklenemedi', { tone: 'error' })
                  } finally {
                    setUploadingSample(false)
                  }
                }}
              />
            </label>
          </div>
        </Field>

        <label className="flex cursor-pointer gap-3 rounded-[14px] border border-line bg-[var(--sl-surface-1)] p-3.5 text-[13.5px] leading-relaxed text-fog">
          <input type="checkbox" required checked={form.rightsConfirmed} onChange={(e) => set('rightsConfirmed', e.target.checked)} className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-[var(--color-brand)]" />
          <span>Yükleyeceğim eserlerin bana ait olduğunu ya da kullanma hakkım bulunduğunu onaylıyorum.</span>
        </label>

        {submit.error && <p className="text-[13.5px] text-live">{submit.error.message}</p>}

        <div className="flex flex-wrap gap-3">
          <Button variant="primary" size="lg" type="submit" disabled={submit.isPending || uploadingSample || uploadingAvatar}>
            {submit.isPending ? 'Gönderiliyor…' : 'Başvuruyu Gönder'}
          </Button>
          {me?.isAdmin && (
            <Button
              variant="secondary"
              size="lg"
              type="button"
              icon={<ShieldCheck className="h-4.5 w-4.5 text-brand" />}
              disabled={instantBusy}
              onClick={instantCreateForAdmin}
            >
              {instantBusy ? 'Açılıyor…' : 'Admin: Anında Stüdyoyu Aç'}
            </Button>
          )}
        </div>
      </form>
    </div>
  )
}

function ApplicationPending({ stageName, submittedAt, isAdmin }: { stageName: string; submittedAt: string; isAdmin?: boolean }) {
  const steps = [
    { label: 'Başvuru alındı', detail: fmtDate(submittedAt), done: true },
    { label: 'Yönetici incelemesi', detail: 'Yönetim panelinden onaylandığında aktifleşir', done: false, current: true },
    { label: 'Sanatçı stüdyosu açılır', detail: 'Albüm ve parçalarını yüklemeye başlayabilirsin', done: false },
  ]
  return (
    <div className="mx-auto max-w-2xl px-5 md:px-8">
      <p className="text-[12.5px] font-semibold text-brand">Başvuru durumu</p>
      <h1 className="mt-1.5 font-display text-[32px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[44px]">Başvurun inceleniyor</h1>
      <p className="mt-3 text-[15.5px] text-fog">
        <strong className="text-paper">{stageName}</strong> adıyla yaptığın başvuru alındı.
      </p>
      <ol className="mt-8 space-y-3">
        {steps.map((s, i) => (
          <li
            key={s.label}
            className={cn(
              'flex items-center gap-4 rounded-[18px] border p-4',
              s.current ? 'border-brand/35 bg-[var(--sl-surface-2)]' : 'sl-surface-card',
            )}
          >
            <span
              className={cn(
                'grid h-9 w-9 shrink-0 place-items-center rounded-full font-display text-[14px] font-medium',
                s.done ? 'bg-brand text-brand-ink' : s.current ? 'bg-paper text-night' : 'bg-[var(--sl-surface-2)] text-fog',
              )}
            >
              {s.done ? <Check className="h-4.5 w-4.5" strokeWidth={3} /> : `0${i + 1}`}
            </span>
            <span>
              <span className="block font-semibold">{s.label}</span>
              <span className="block text-[13.5px] text-fog">{s.detail}</span>
            </span>
          </li>
        ))}
      </ol>
      {isAdmin && (
        <div className="mt-6">
          <Link to="/yonetim">
            <Button variant="primary" icon={<ShieldCheck className="h-4 w-4" />}>
              Yönetim Panelinden Onayla
            </Button>
          </Link>
        </div>
      )}
    </div>
  )
}

/* ---------- Genel Bakış ---------- */

function Sparkline({ values, up }: { values: number[]; up: boolean }) {
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${40 - ((v - min) / (max - min || 1)) * 36}`)
  const color = up ? 'var(--color-brand)' : 'var(--color-fog)'
  return (
    <svg viewBox="0 0 100 42" preserveAspectRatio="none" className="h-12 w-full" aria-hidden>
      <polygon points={`0,42 ${pts.join(' ')} 100,42`} fill={color} opacity="0.14" />
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

function StatTile({ stat }: { stat: StatCard }) {
  const up = stat.delta >= 0
  return (
    <div className="sl-surface-card flex flex-col rounded-[22px] p-5">
      <p className="text-[13px] font-medium text-fog">{stat.label}</p>
      <p className="mt-2 font-display text-[32px] leading-none font-medium tracking-[-0.025em] tabular-nums">{fmtNumber(stat.value)}</p>
      <p className={cn('mt-1.5 text-[12.5px] font-semibold', up ? 'text-brand' : 'text-fog')}>
        {up ? '+' : ''}
        {stat.delta}% önceki 28 güne göre
      </p>
      <div className="mt-3">
        <Sparkline values={stat.series} up={up} />
      </div>
    </div>
  )
}

const STATUS: Record<ReleaseDTO['status'], { label: string; cls: string }> = {
  published: { label: 'Yayında', cls: 'bg-brand/15 text-brand ring-1 ring-inset ring-brand/25' },
  scheduled: { label: 'Planlandı', cls: 'bg-[var(--sl-surface-2)] text-paper ring-1 ring-inset ring-line' },
  review: { label: 'İncelemede', cls: 'bg-gold/15 text-gold ring-1 ring-inset ring-gold/30' },
  rejected: { label: 'Reddedildi', cls: 'bg-live/15 text-live ring-1 ring-inset ring-live/30' },
}

function Overview({ dash, onGoUpload }: { dash: ArtistDashboard; onGoUpload: () => void }) {
  const qc = useQueryClient()
  const maxPlays = Math.max(1, ...dash.topTracks.map((t) => t.plays28))

  const removeRelease = async (r: ReleaseDTO) => {
    if (!window.confirm(`'${r.title}' yayınını ve içindeki tüm parçaları silmek istediğine emin misin?`)) return
    try {
      await api.deleteRelease(r.id)
      await qc.invalidateQueries({ queryKey: qk.dashboard })
      await qc.invalidateQueries({ queryKey: qk.home })
      toast('Yayın silindi')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Silinemedi', { tone: 'error' })
    }
  }

  return (
    <>
      <section className="grid grid-cols-1 gap-3.5 px-5 sm:grid-cols-2 md:px-8 xl:grid-cols-4">
        {dash.stats.map((s) => (
          <StatTile key={s.key} stat={s} />
        ))}
      </section>
      <div className="mt-11 grid gap-8 px-5 md:px-8 xl:grid-cols-2">
        <section>
          <SectionTitle aside={<span className="text-[12.5px] text-mist">Son 28 gün</span>}>En çok dinlenen parçaların</SectionTitle>
          {dash.topTracks.length === 0 ? (
            <EmptyState
              title="Henüz dinlenme verisi yok"
              body="İlk yayınını yüklediğinde parçalarının günlük dinlenme grafikleri burada görünür."
              action={
                <Button variant="primary" size="sm" onClick={onGoUpload}>
                  İlk Yayınını Yükle
                </Button>
              }
            />
          ) : (
            <ol className="space-y-1.5">
              {dash.topTracks.map(({ track, plays28 }, i) => (
                <li key={track.id} className="flex items-center gap-3.5 rounded-[14px] px-2.5 py-2 transition-colors hover:bg-[var(--am-hover-tint)]">
                  <span className="w-6 text-right font-display text-[15px] font-medium text-mist tabular-nums">{i + 1}</span>
                  <Cover spec={track.release.cover} className="h-11 w-11 shrink-0 rounded-[10px]" />
                  <span className="min-w-0 flex-1">
                    <Link to={`/sarki/${track.id}`} className="block truncate text-[14.5px] font-semibold tracking-[-0.01em] hover:underline">
                      {track.title}
                    </Link>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--sl-surface-2)]">
                      <span className="block h-full rounded-full bg-brand" style={{ width: `${(plays28 / maxPlays) * 100}%` }} />
                    </span>
                  </span>
                  <span className="w-16 text-right text-[13.5px] text-fog tabular-nums">{fmtNumber(plays28)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section>
          <SectionTitle
            aside={
              <Button size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={onGoUpload}>
                Yeni yayın
              </Button>
            }
          >
            Yayınların
          </SectionTitle>
          {dash.releases.length === 0 ? (
            <EmptyState title="Henüz yayının yok" body="Yeni yayın sekmesinden MP3, WAV veya FLAC dosyalarını yükleyerek başla." />
          ) : (
            <ul className="space-y-2">
              {dash.releases.map((r) => (
                <li key={r.id} className="sl-surface-card flex items-center gap-3.5 rounded-[16px] p-2.5">
                  <Link to={`/yayin/${r.id}`} className="flex min-w-0 flex-1 items-center gap-3.5">
                    <Cover spec={r.cover} className="h-12 w-12 shrink-0 rounded-[10px]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold tracking-[-0.01em] hover:underline">{r.title}</span>
                      <span className="mt-0.5 block text-[12.5px] text-fog">
                        {TYPE_LABEL[r.type]} · {r.trackCount} parça · {fmtShortDate(r.releaseDate)}
                      </span>
                      {r.rejectReason && <span className="mt-0.5 block text-[12px] text-live">Not: {r.rejectReason}</span>}
                    </span>
                  </Link>
                  <span className={cn('rounded-full px-2.5 py-0.5 text-[11.5px] font-bold', STATUS[r.status].cls)}>{STATUS[r.status].label}</span>
                  <button
                    type="button"
                    onClick={() => void removeRelease(r)}
                    title="Yayını sil"
                    className="grid h-8 w-8 place-items-center rounded-full text-fog hover:bg-live/15 hover:text-live"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}

/* ---------- Canlı LRC Söz Zamanlayıcı (Tap-to-Sync) ---------- */

function LiveLrcSyncTool({
  audioUrl,
  lyricsLrc,
  onChange,
}: {
  audioUrl: string
  lyricsLrc: string
  onChange: (next: string) => void
}) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0)
  const [lineIdx, setLineIdx] = useState(0)

  const rawLines = useMemo(() => lyricsLrc.split(/\r?\n/), [lyricsLrc])

  const stampCurrentLine = () => {
    const el = audioRef.current
    if (!el || rawLines.length === 0) return
    const idx = Math.min(lineIdx, rawLines.length - 1)
    const stripped = rawLines[idx].replace(/^\[\d{2}:\d{2}(?:\.\d{1,3})?\]\s*/, '')
    const updated = [...rawLines]
    updated[idx] = `${fmtLrcStamp(el.currentTime)}${stripped}`
    onChange(updated.join('\n'))
    setLineIdx(Math.min(rawLines.length - 1, idx + 1))
  }

  return (
    <div className="mt-3 rounded-[14px] border border-brand/25 bg-brand/6 p-3.5">
      <audio
        ref={audioRef}
        src={audioUrl}
        onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            icon={playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            onClick={() => {
              const el = audioRef.current
              if (!el) return
              if (el.paused) void el.play()
              else el.pause()
            }}
          >
            {playing ? 'Duraklat' : 'Önizle'} ({fmtTime(pos)})
          </Button>
          <Button
            type="button"
            size="sm"
            variant="primary"
            icon={<Clock className="h-3.5 w-3.5" />}
            disabled={!audioUrl || rawLines.length === 0}
            onClick={stampCurrentLine}
          >
            {lineIdx + 1}. Satırı Damgala ({fmtLrcStamp(pos)})
          </Button>
        </div>
        <button
          type="button"
          onClick={() => setLineIdx(0)}
          className="text-[12px] font-semibold text-fog hover:text-paper"
        >
          1. satıra dön
        </button>
      </div>
      <p className="mt-2 text-[12px] text-fog">
        Önce sözleri satır satır aşağıya yapıştır, şarkıyı başlat ve her satır söylendiğinde <strong>Satırı Damgala</strong> düğmesine bas.
      </p>
    </div>
  )
}

/* ---------- Gerçek Ses & Kapak Yükleme Formu ---------- */

interface DraftTrack {
  key: number
  title: string
  durationSec: number
  audioUrl: string
  uploadPct: number
  uploading: boolean
  explicit: boolean
  fileName: string
  featuredArtistIds: string[]
  lyricsLrc: string
  credits: Credit[]
  expanded: boolean
}

const COVER_PATTERNS: CoverPattern[] = ['blob', 'sun', 'rings', 'stripes', 'wave', 'split', 'dots', 'arch', 'palms', 'grid']
const COVER_PALETTES: Palette[] = [
  ['#22c55e', '#0ea5e9', '#091510'],
  ['#ff8a4c', '#ff4f7b', '#2b1631'],
  ['#3ff2d0', '#ff3fa4', '#0d0c1d'],
  ['#ffd166', '#06d6a0', '#118ab2'],
  ['#c9a7ff', '#5b2a86', '#160d24'],
  ['#e9a15e', '#ef4444', '#1f100e'],
]

function UploadForm({ dash, onDone }: { dash: ArtistDashboard; onDone: () => void }) {
  const { data: genres } = useGenres()
  const { data: labels } = useLabels()
  const { data: allArtists } = useArtists()
  const submit = useSubmitRelease()

  const [type, setType] = useState<ReleaseType>('single')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(nowLocalDatetime)
  const [genreId, setGenreId] = useState(dash.artist.genreIds[0] ?? '')
  const [labelId, setLabelId] = useState(dash.artist.labelId ?? '')

  const [coverMode, setCoverMode] = useState<'upload' | 'generate'>('upload')
  const [pattern, setPattern] = useState<CoverPattern>('blob')
  const [palette, setPalette] = useState<Palette>(dash.artist.palette)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [coverUploading, setCoverUploading] = useState(false)

  const [tracks, setTracks] = useState<DraftTrack[]>([])
  const [rights, setRights] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const keyRef = useRef(1)
  const fileInput = useRef<HTMLInputElement>(null)

  const cover: CoverSpec = useMemo(
    () =>
      coverMode === 'upload' && imageUrl
        ? { pattern, palette, seed: 'upload', imageUrl }
        : { pattern, palette, seed: `${title || 'yeni'}-${pattern}`, text: title || undefined },
    [coverMode, imageUrl, pattern, palette, title],
  )

  const updateTrack = (key: number, patch: Partial<DraftTrack>) =>
    setTracks((ts) => ts.map((t) => (t.key === key ? { ...t, ...patch } : t)))

  const addAudioFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const fileList = [...files]

    for (const f of fileList) {
      const k = keyRef.current++
      const dur = Math.round(await readDuration(f))
      const initial: DraftTrack = {
        key: k,
        title: titleFromFile(f.name) || 'Yeni Parça',
        durationSec: dur,
        audioUrl: '',
        uploadPct: 0,
        uploading: true,
        explicit: false,
        fileName: f.name,
        featuredArtistIds: [],
        lyricsLrc: '',
        credits: [
          { role: 'Vokal & İcra', names: [dash.artist.name] },
          { role: 'Söz & Beste', names: [dash.artist.name] },
        ],
        expanded: false,
      }
      setTracks((prev) => [...prev, initial])
      if (!title && fileList.length === 1) {
        setTitle(initial.title)
      }

      try {
        const res = await api.uploadAudio(f, (pct) => updateTrack(k, { uploadPct: pct }))
        updateTrack(k, { audioUrl: res.url, uploadPct: 100, uploading: false })
      } catch (err) {
        toast(err instanceof Error ? err.message : `${f.name} yüklenemedi`, { tone: 'error' })
        setTracks((prev) => prev.filter((x) => x.key !== k))
      }
    }
  }

  const move = (i: number, dir: -1 | 1) =>
    setTracks((ts) => {
      const next = ts.slice()
      const j = i + dir
      if (j < 0 || j >= next.length) return ts
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })

  const anyUploading = coverUploading || tracks.some((t) => t.uploading)
  const otherArtists = (allArtists ?? []).filter((a) => a.id !== dash.artist.id)

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (tracks.length === 0) return setError('En az bir ses dosyası yüklemelisin.')
    if (anyUploading) return setError('Dosya yüklemelerinin tamamlanmasını bekle.')
    if (type === 'single' && tracks.length > 3) return setError('Single en fazla 3 parça olabilir; EP veya Albüm seç.')

    submit.mutate(
      {
        title,
        type,
        releaseDate: new Date(date).toISOString(),
        genreId: genreId || null,
        labelId: labelId || null,
        description: description.trim() || undefined,
        cover,
        rightsConfirmed: rights,
        tracks: tracks.map((t) => ({
          title: t.title,
          durationSec: t.durationSec,
          audioUrl: t.audioUrl,
          explicit: t.explicit,
          fileName: t.fileName,
          genreId: genreId || null,
          featuredArtistIds: t.featuredArtistIds,
          lyricsLrc: t.lyricsLrc.trim() || undefined,
          credits: t.credits.filter((c) => c.role.trim() && c.names.some((n) => n.trim())),
        })),
      },
      {
        onSuccess: onDone,
        onError: (err) => setError(err.message),
      },
    )
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-8 px-5 md:px-8 xl:grid-cols-[320px_minmax(0,1fr)]">
      {/* Sol Sütun: Kapak Görseli */}
      <div className="flex flex-col gap-4">
        <Cover spec={cover} className="w-full max-w-[320px] rounded-[20px] shadow-[var(--sl-shadow-art)]" />
        <div className="flex gap-2">
          <Chip active={coverMode === 'upload'} onClick={() => setCoverMode('upload')}>
            <span className="inline-flex items-center gap-1.5">
              <ImagePlus className="h-4 w-4" /> Görsel Yükle
            </span>
          </Chip>
          <Chip active={coverMode === 'generate'} onClick={() => setCoverMode('generate')}>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" /> Kapak Tasarla
            </span>
          </Chip>
        </div>

        {coverMode === 'upload' ? (
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-[18px] border border-dashed border-line bg-[var(--sl-surface-1)] p-5 text-center text-[13.5px] text-fog transition-colors hover:border-brand hover:text-paper">
            {coverUploading ? <LoaderCircle className="h-6 w-6 animate-spin text-brand" /> : <ImagePlus className="h-6 w-6 text-brand" />}
            <span className="font-semibold text-paper">{coverUploading ? 'Kapak yükleniyor…' : imageUrl ? 'Kapak görselini değiştir' : 'Kare kapak görseli seç (JPG, PNG, WebP)'}</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                setCoverUploading(true)
                try {
                  const up = await api.uploadImage(f)
                  setImageUrl(up.url)
                  toast('Kapak görseli yüklendi')
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'Kapak yüklenemedi', { tone: 'error' })
                } finally {
                  setCoverUploading(false)
                }
              }}
            />
          </label>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Desen">
              {COVER_PATTERNS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPattern(p)}
                  className={cn('rounded-[10px] p-0.5 transition-opacity', pattern === p ? 'ring-2 ring-brand' : 'opacity-70 hover:opacity-100')}
                >
                  <Cover spec={{ pattern: p, palette, seed: `onizleme-${p}` }} className="h-10 w-10 rounded-[8px]" />
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Renkler">
              {[dash.artist.palette, ...COVER_PALETTES].map((pal, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPalette(pal)}
                  className={cn('flex h-8 overflow-hidden rounded-full', palette === pal ? 'ring-2 ring-brand ring-offset-2 ring-offset-deck' : '')}
                >
                  {pal.map((c) => (
                    <span key={c} className="h-8 w-4" style={{ backgroundColor: c }} />
                  ))}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Sağ Sütun: Yayın Bilgileri ve Çoklu Ses Yükleyici */}
      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex gap-2" role="radiogroup" aria-label="Yayın türü">
          {(['single', 'ep', 'album'] as ReleaseType[]).map((t) => (
            <Chip key={t} active={type === t} onClick={() => setType(t)}>
              {TYPE_LABEL[t]}
            </Chip>
          ))}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Yayın adı" htmlFor="up-title">
            <TextInput id="up-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Albüm, EP veya single adı" maxLength={80} />
          </Field>
          <Field label="Yayınlanma tarihi" htmlFor="up-date" hint="Şimdiki zamanı bırakırsan hemen yayına girer; ileri tarih seçersen Presave geri sayımı açılır.">
            <TextInput id="up-date" type="datetime-local" required value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Tür" htmlFor="up-genre">
            <Select id="up-genre" value={genreId} onChange={(e) => setGenreId(e.target.value)}>
              <option value="">Tür seçilmedi</option>
              {genres?.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Plak şirketi" htmlFor="up-label">
            <Select id="up-label" value={labelId} onChange={(e) => setLabelId(e.target.value)}>
              <option value="">Bağımsız</option>
              {labels?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Yayın açıklaması / hikayesi (isteğe bağlı)" htmlFor="up-desc">
          <TextArea id="up-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={600} placeholder="Albüm veya parça hakkında dinleyicilere not…" className="min-h-20" />
        </Field>

        {/* Ses Dosyası Bırakma Alanı */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13.5px] font-semibold">Ses Dosyaları ({tracks.length})</span>
            <span className="text-[12.5px] text-mist">MP3, WAV, FLAC, M4A, OGG (parça başı 100 MB'a kadar)</span>
          </div>
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              void addAudioFiles(e.dataTransfer.files)
            }}
            className="flex w-full flex-col items-center gap-2 rounded-[18px] border border-dashed border-line bg-[var(--sl-surface-1)] p-6 text-center text-fog transition-colors hover:border-brand hover:bg-[var(--sl-surface-2)] hover:text-paper"
          >
            <Upload className="h-6 w-6 text-brand" />
            <span className="font-semibold text-paper">Ses dosyalarını seç veya sürükleyip bırak</span>
            <span className="text-[13px]">Birden fazla parça seçerek tüm albümü tek seferde yükleyebilirsin.</span>
          </button>
          <input ref={fileInput} type="file" accept="audio/*" multiple className="sr-only" onChange={(e) => void addAudioFiles(e.target.files)} />

          {tracks.length > 0 && (
            <ol className="mt-4 space-y-3">
              {tracks.map((t, i) => (
                <li key={t.key} className="sl-surface-card rounded-[18px] p-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="w-6 text-right font-display text-[15px] font-medium text-mist tabular-nums">{i + 1}</span>
                    {t.uploading ? <LoaderCircle className="h-5 w-5 shrink-0 animate-spin text-brand" /> : <FileAudio className="h-5 w-5 shrink-0 text-brand" />}
                    <TextInput
                      aria-label={`${i + 1}. parçanın adı`}
                      value={t.title}
                      onChange={(e) => updateTrack(t.key, { title: e.target.value })}
                      className="min-h-10 min-w-44 flex-1 py-1.5"
                      required
                    />
                    <span className="w-12 text-right text-[13px] text-fog tabular-nums">{fmtTime(t.durationSec)}</span>
                    <label className="flex items-center gap-1.5 text-[12.5px] text-fog">
                      <input type="checkbox" checked={t.explicit} onChange={(e) => updateTrack(t.key, { explicit: e.target.checked })} className="h-4 w-4 accent-[var(--color-brand)]" />
                      +18 (E)
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      variant={t.expanded ? 'primary' : 'secondary'}
                      onClick={() => updateTrack(t.key, { expanded: !t.expanded })}
                    >
                      {t.expanded ? 'Detayları Kapat' : 'Sözler, Konuk & Kredi'}
                    </Button>
                    <button type="button" aria-label="Yukarı taşı" onClick={() => move(i, -1)} className="grid h-8 w-8 place-items-center rounded-full text-fog hover:bg-[var(--am-hover-tint)] hover:text-paper">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" aria-label="Aşağı taşı" onClick={() => move(i, 1)} className="grid h-8 w-8 place-items-center rounded-full text-fog hover:bg-[var(--am-hover-tint)] hover:text-paper">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button type="button" aria-label="Parçayı kaldır" onClick={() => setTracks((ts) => ts.filter((x) => x.key !== t.key))} className="grid h-8 w-8 place-items-center rounded-full text-fog hover:bg-live/15 hover:text-live">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Yükleme Çubuğu */}
                  <div className="mt-2 ml-8 flex items-center gap-3">
                    <span className="truncate text-[12px] text-mist">{t.fileName}</span>
                    {t.uploading ? (
                      <span className="text-[12px] font-semibold text-brand">Yükleniyor %{t.uploadPct}</span>
                    ) : (
                      <span className="text-[12px] font-semibold text-brand">✓ Sunucuya yüklendi</span>
                    )}
                  </div>

                  {/* Genişletilmiş Parça Stüdyosu */}
                  {t.expanded && (
                    <div className="mt-4 space-y-4 border-t border-line pt-4">
                      {/* Konuk Sanatçılar */}
                      {otherArtists.length > 0 && (
                        <div>
                          <p className="mb-2 text-[12.5px] font-semibold text-fog">Konuk Sanatçılar (Feat.)</p>
                          <div className="flex flex-wrap gap-1.5">
                            {otherArtists.map((art) => {
                              const selected = t.featuredArtistIds.includes(art.id)
                              return (
                                <Chip
                                  key={art.id}
                                  active={selected}
                                  onClick={() =>
                                    updateTrack(t.key, {
                                      featuredArtistIds: selected
                                        ? t.featuredArtistIds.filter((id) => id !== art.id)
                                        : [...t.featuredArtistIds, art.id],
                                    })
                                  }
                                >
                                  {art.name}
                                </Chip>
                              )
                            })}
                          </div>
                        </div>
                      )}

                      {/* Krediler */}
                      <div>
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-[12.5px] font-semibold text-fog">Parça Kredileri (Söz, Beste, Prodüksiyon)</span>
                          <button
                            type="button"
                            onClick={() => updateTrack(t.key, { credits: [...t.credits, { role: 'Prodüksiyon', names: [''] }] })}
                            className="text-[12px] font-semibold text-brand hover:underline"
                          >
                            + Kredi Satırı Ekle
                          </button>
                        </div>
                        <div className="space-y-2">
                          {t.credits.map((cr, ci) => (
                            <div key={ci} className="flex gap-2">
                              <TextInput
                                value={cr.role}
                                onChange={(e) => {
                                  const next = [...t.credits]
                                  next[ci] = { ...cr, role: e.target.value }
                                  updateTrack(t.key, { credits: next })
                                }}
                                placeholder="Rol (Örn. Prodüksiyon)"
                                className="min-h-9 w-40 py-1 text-[13px]"
                              />
                              <TextInput
                                value={cr.names.join(', ')}
                                onChange={(e) => {
                                  const next = [...t.credits]
                                  next[ci] = { ...cr, names: e.target.value.split(',').map((s) => s.trim()) }
                                  updateTrack(t.key, { credits: next })
                                }}
                                placeholder="İsimler (virgülle ayır)"
                                className="min-h-9 flex-1 py-1 text-[13px]"
                              />
                              <IconSmallRemove
                                onClick={() => updateTrack(t.key, { credits: t.credits.filter((_, idx) => idx !== ci) })}
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Senkron LRC Söz Stüdyosu */}
                      <div>
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[12.5px] font-semibold text-fog">Şarkı Sözleri (Düz metin veya zaman damgalı LRC)</span>
                          <label className="cursor-pointer text-[12px] font-semibold text-brand hover:underline">
                            .lrc / .txt dosyası içe aktar
                            <input
                              type="file"
                              accept=".lrc,.txt,text/plain"
                              className="sr-only"
                              onChange={async (e) => {
                                const f = e.target.files?.[0]
                                if (!f) return
                                const txt = await f.text()
                                updateTrack(t.key, { lyricsLrc: txt })
                              }}
                            />
                          </label>
                        </div>

                        {t.audioUrl && (
                          <LiveLrcSyncTool
                            audioUrl={t.audioUrl}
                            lyricsLrc={t.lyricsLrc}
                            onChange={(next) => updateTrack(t.key, { lyricsLrc: next })}
                          />
                        )}

                        <TextArea
                          className="mt-2 min-h-36 font-mono text-[13px]"
                          value={t.lyricsLrc}
                          onChange={(e) => updateTrack(t.key, { lyricsLrc: e.target.value })}
                          placeholder={'[00:12.00]İlk satır sözleri\n[00:16.40]İkinci satır sözleri'}
                        />
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>

        <label className="flex cursor-pointer gap-3 rounded-[14px] border border-line bg-[var(--sl-surface-1)] p-3.5 text-[13.5px] text-fog">
          <input type="checkbox" required checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-[var(--color-brand)]" />
          <span>Bu yayındaki tüm ses kayıtlarının, sözlerin ve kapak görselinin telif ve paylaşım haklarının bende olduğunu onaylıyorum.</span>
        </label>

        {error && <p className="text-[13.5px] text-live">{error}</p>}

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" size="lg" type="submit" disabled={submit.isPending || anyUploading}>
            {submit.isPending ? 'Yayımlanıyor…' : anyUploading ? 'Dosyalar yükleniyor…' : 'Yayını Kaydet ve Yayımla'}
          </Button>
        </div>
      </div>
    </form>
  )
}

function IconSmallRemove({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-fog hover:bg-live/15 hover:text-live" title="Kaldır">
      <Trash2 className="h-4 w-4" />
    </button>
  )
}

/* ---------- Sanatçı Profili, Avatar ve Banner Düzenleyici ---------- */

function ArtistProfileEditor({ dash }: { dash: ArtistDashboard }) {
  const { data: genres } = useGenres()
  const { data: labels } = useLabels()
  const qc = useQueryClient()
  const a = dash.artist

  const [name, setName] = useState(a.name)
  const [district, setDistrict] = useState(a.district)
  const [bio, setBio] = useState(a.bio)
  const [labelId, setLabelId] = useState(a.labelId ?? '')
  const [genreIds, setGenreIds] = useState<string[]>(a.genreIds)
  const [membersText, setMembersText] = useState(a.members.join(', '))
  const [avatarUrl, setAvatarUrl] = useState<string | null>(a.avatarUrl ?? null)
  const [bannerUrl, setBannerUrl] = useState<string | null>(a.bannerUrl ?? null)
  const [busy, setBusy] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.updateArtistProfile({
        name,
        district,
        bio,
        labelId: labelId || null,
        genreIds,
        members: membersText.split(',').map((s) => s.trim()).filter(Boolean),
        avatarUrl,
        bannerUrl,
      })
      await qc.invalidateQueries({ queryKey: qk.dashboard })
      await qc.invalidateQueries({ queryKey: qk.artist(a.id) })
      toast('Sanatçı profili güncellendi')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Güncellenemedi', { tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="mx-auto max-w-4xl space-y-6 px-5 md:px-8">
      {/* Banner ve Avatar Önizleme */}
      <div className="relative h-52 overflow-hidden rounded-[24px] border border-line">
        <Banner palette={a.palette} seed={a.id} imageUrl={bannerUrl ?? undefined} />
        <div className="absolute inset-0 bg-black/35" />
        <div className="absolute right-4 bottom-4 flex gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-black/60 px-3.5 py-1.5 text-[12.5px] font-semibold text-white backdrop-blur-md hover:bg-black/80">
            <ImagePlus className="h-4 w-4 text-[#22c55e]" />
            Kapak Banner Yükle
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                const up = await api.uploadImage(f)
                setBannerUrl(up.url)
              }}
            />
          </label>
        </div>
        <div className="absolute bottom-4 left-5 flex items-end gap-4">
          <div className="relative">
            <Avatar name={name} palette={a.palette} seed={a.id} imageUrl={avatarUrl ?? undefined} className="h-24 w-24 ring-2 ring-white/25" />
            <label
              title="Avatar yükle"
              className="absolute right-0 bottom-0 grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-brand text-brand-ink shadow-md"
            >
              <ImagePlus className="h-4 w-4" />
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  const up = await api.uploadImage(f)
                  setAvatarUrl(up.url)
                }}
              />
            </label>
          </div>
          <div className="pb-1 text-white">
            <p className="font-display text-[22px] font-medium">{name}</p>
            <p className="text-[12.5px] text-white/75">{district || 'Los Santos'}</p>
          </div>
        </div>
      </div>

      <div className="sl-surface-card space-y-5 rounded-[24px] p-6">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Sahne adı" htmlFor="ed-name">
            <TextInput id="ed-name" required value={name} onChange={(e) => setName(e.target.value)} maxLength={48} />
          </Field>
          <Field label="Bölge / Semt" htmlFor="ed-dist">
            <TextInput id="ed-dist" value={district} onChange={(e) => setDistrict(e.target.value)} maxLength={48} />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Plak şirketi" htmlFor="ed-label">
            <Select id="ed-label" value={labelId} onChange={(e) => setLabelId(e.target.value)}>
              <option value="">Bağımsız</option>
              {labels?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Grup üyeleri / İsimler (virgülle)" htmlFor="ed-mem">
            <TextInput id="ed-mem" value={membersText} onChange={(e) => setMembersText(e.target.value)} />
          </Field>
        </div>

        {genres && genres.length > 0 && (
          <div>
            <p className="mb-2 text-[13.5px] font-semibold">Türler</p>
            <div className="flex flex-wrap gap-2">
              {genres.map((g) => {
                const active = genreIds.includes(g.id)
                return (
                  <Chip
                    key={g.id}
                    active={active}
                    onClick={() => setGenreIds(active ? genreIds.filter((x) => x !== g.id) : [...genreIds, g.id])}
                  >
                    {g.name}
                  </Chip>
                )
              })}
            </div>
          </div>
        )}

        <Field label="Sanatçı biyografisi" htmlFor="ed-bio">
          <TextArea id="ed-bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={800} />
        </Field>

        <Button variant="primary" size="lg" type="submit" disabled={busy}>
          {busy ? 'Kaydediliyor…' : 'Profili Güncelle'}
        </Button>
      </div>
    </form>
  )
}

export function ArtistPanelPage() {
  useDocumentTitle('Sanatçı Stüdyosu')
  const { data: me, isLoading } = useMe()
  const { data: dash, isLoading: dashLoading } = useArtistDashboard()
  const [tab, setTab] = useState<'overview' | 'upload' | 'profile'>('overview')
  if (isLoading || !me || dashLoading) return <PageSkeleton />

  if (!me.artistId || !dash) {
    return (
      <div className="pt-24">
        {me.application?.status === 'pending' ? (
          <ApplicationPending stageName={me.application.stageName} submittedAt={me.application.submittedAt} isAdmin={me.isAdmin} />
        ) : (
          <ApplicationForm />
        )}
      </div>
    )
  }

  return (
    <div className="pt-20">
      <div className="flex flex-wrap items-center gap-5 px-5 pb-8 md:px-8">
        <Avatar
          name={dash.artist.name}
          palette={dash.artist.palette}
          seed={dash.artist.id}
          imageUrl={dash.artist.avatarUrl}
          className="h-22 w-22 shadow-[var(--sl-shadow-art)]"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-semibold text-brand">Sanatçı Stüdyosu</p>
          <h1 className="mt-1 font-display text-[30px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[40px]">{dash.artist.name}</h1>
          <Link to={`/sanatci/${dash.artist.id}`} className="mt-1.5 inline-block text-[13.5px] font-semibold text-fog transition-colors hover:text-paper hover:underline">
            Herkese açık sanatçı sayfanı gör →
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip active={tab === 'overview'} onClick={() => setTab('overview')}>
            Genel bakış
          </Chip>
          <Chip active={tab === 'upload'} onClick={() => setTab('upload')}>
            Yeni yayın yükle
          </Chip>
          <Chip active={tab === 'profile'} onClick={() => setTab('profile')}>
            Profil & Görseller
          </Chip>
        </div>
      </div>

      {tab === 'overview' && <Overview dash={dash} onGoUpload={() => setTab('upload')} />}
      {tab === 'upload' && <UploadForm dash={dash} onDone={() => setTab('overview')} />}
      {tab === 'profile' && <ArtistProfileEditor dash={dash} />}
    </div>
  )
}
