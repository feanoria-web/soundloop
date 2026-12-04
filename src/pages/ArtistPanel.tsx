/** Sanatçı paneli: başvuru, onay bekleme, istatistikler, yayın yükleme. */
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ArrowDown, ArrowUp, Check, FileAudio, ImagePlus, Sparkles, Trash2, Upload } from 'lucide-react'
import type { ArtistDashboard, CoverSpec, CoverPattern, NewTrackInput, Palette, ReleaseDTO, ReleaseType, StatCard } from '../api/types'
import { useApproveApplication, useSubmitApplication, useSubmitRelease } from '../hooks/actions'
import { useArtistDashboard, useGenres, useLabels, useMe } from '../hooks/queries'
import { IS_PROTOTYPE } from '../config'
import { cn } from '../lib/cn'
import { fmtDate, fmtNumber, fmtShortDate, fmtTime } from '../lib/format'
import { Avatar, Cover } from '../ui/art'
import { TYPE_LABEL } from '../ui/cards'
import { Button, Chip, Field, Select, TextArea, TextInput } from '../ui/controls'
import { PageSkeleton, SectionTitle, useDocumentTitle } from '../ui/page'

/* ---------- Başvuru ---------- */

function ApplicationForm() {
  const { data: genres } = useGenres()
  const { data: labels } = useLabels()
  const submit = useSubmitApplication()
  const [form, setForm] = useState({ stageName: '', genreId: 'pop', district: '', bio: '', labelId: '', sampleUrl: '', rightsConfirmed: false })
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    submit.mutate({ ...form, labelId: form.labelId || null })
  }
  const steps = [
    { num: '01', title: 'Formu doldur', body: 'Sahne adını seç ve eserlerinin hakkının sende olduğunu onayla.' },
    { num: '02', title: 'Yönetim incelemesi', body: 'Başvurun birkaç gün içinde incelenir; gerekirse oyun içinden ulaşılır.' },
    { num: '03', title: 'Yayına başla', body: 'Onaylanınca sanatçı sayfan açılır ve ilk yayınını yükleyebilirsin.' },
  ]
  return (
    <div className="grid gap-10 px-5 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div>
        <p className="text-[12.5px] font-semibold text-brand">Sanatçı programı</p>
        <h1 className="mt-1.5 font-display text-[32px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[44px]">Sanatçı olarak başvur</h1>
        <p className="mt-4 max-w-[46ch] text-[15.5px] leading-relaxed text-fog">
          Onaylanan sanatçılar kendi yayınlarını yükler, sayfalarını yönetir ve dinlenme istatistiklerini görür.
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
        <Field label="Sahne adı" htmlFor="ap-name">
          <TextInput id="ap-name" required value={form.stageName} onChange={(e) => set('stageName', e.target.value)} placeholder="Dinleyicilerin göreceği ad" maxLength={40} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Tür" htmlFor="ap-genre">
            <Select id="ap-genre" value={form.genreId} onChange={(e) => set('genreId', e.target.value)}>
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
        <Field label="Bölge" htmlFor="ap-district" hint="Sanatçı sayfasında görünür. Örn. Davis, Vespucci">
          <TextInput id="ap-district" value={form.district} onChange={(e) => set('district', e.target.value)} maxLength={40} />
        </Field>
        <Field label="Biyografi" htmlFor="ap-bio">
          <TextArea id="ap-bio" value={form.bio} onChange={(e) => set('bio', e.target.value)} maxLength={500} placeholder="Karakterin müziğe nasıl başladı?" />
        </Field>
        <Field label="Örnek çalışma bağlantısı" htmlFor="ap-sample" hint="İsteğe bağlı. Yönetimin dinleyebileceği bir bağlantı.">
          <TextInput id="ap-sample" type="url" value={form.sampleUrl} onChange={(e) => set('sampleUrl', e.target.value)} placeholder="https://" />
        </Field>
        <label className="flex cursor-pointer gap-3 rounded-[14px] border border-line bg-[var(--sl-surface-1)] p-3.5 text-[13.5px] leading-relaxed text-fog">
          <input type="checkbox" required checked={form.rightsConfirmed} onChange={(e) => set('rightsConfirmed', e.target.checked)} className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-[var(--color-brand)]" />
          <span>Yükleyeceğim eserlerin bana ait olduğunu ya da kullanma hakkım bulunduğunu onaylıyorum. Başkasına ait müziği izinsiz yüklemenin hesabımın kapatılmasına yol açacağını biliyorum.</span>
        </label>
        {submit.error && <p className="text-[13.5px] text-live">{submit.error.message}</p>}
        <Button variant="primary" size="lg" type="submit" disabled={submit.isPending}>
          {submit.isPending ? 'Gönderiliyor…' : 'Başvuruyu gönder'}
        </Button>
      </form>
    </div>
  )
}

function ApplicationPending({ stageName, submittedAt }: { stageName: string; submittedAt: string }) {
  const approve = useApproveApplication()
  const steps = [
    { label: 'Başvuru alındı', detail: fmtDate(submittedAt), done: true },
    { label: 'Yönetim incelemesi', detail: 'Genellikle birkaç gün sürer', done: false, current: true },
    { label: 'Sanatçı sayfası açılır', detail: 'İlk yayınını yükleyebilirsin', done: false },
  ]
  return (
    <div className="mx-auto max-w-2xl px-5 md:px-8">
      <p className="text-[12.5px] font-semibold text-brand">Başvuru durumu</p>
      <h1 className="mt-1.5 font-display text-[32px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[44px]">Başvurun inceleniyor</h1>
      <p className="mt-3 text-[15.5px] text-fog">
        <strong className="text-paper">{stageName}</strong> adıyla yaptığın başvuru yönetimde. Sonuç bu sayfada ve oyun içi bildirimlerde görünecek.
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
      {IS_PROTOTYPE && (
        <div className="mt-8 rounded-[18px] border border-gold/30 bg-gold/10 p-4 text-[13.5px]">
          <p className="text-gold">Prototip kısayolu: gerçek sistemde bu adım yönetim panelinden yapılır.</p>
          <Button className="mt-3" variant="gold" size="sm" disabled={approve.isPending} onClick={() => approve.mutate()}>
            Başvuruyu onayla (demo)
          </Button>
        </div>
      )}
    </div>
  )
}

/* ---------- Panel ---------- */

function Sparkline({ values, up }: { values: number[]; up: boolean }) {
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${40 - ((v - min) / (max - min || 1)) * 36}`)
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

function Overview({ dash }: { dash: ArtistDashboard }) {
  const maxPlays = Math.max(1, ...dash.topTracks.map((t) => t.plays28))
  return (
    <>
      <section className="grid grid-cols-1 gap-3.5 px-5 sm:grid-cols-2 md:px-8 xl:grid-cols-4">
        {dash.stats.map((s) => (
          <StatTile key={s.key} stat={s} />
        ))}
      </section>
      <div className="mt-11 grid gap-8 px-5 md:px-8 xl:grid-cols-2">
        <section>
          <SectionTitle aside={<span className="text-[12.5px] text-mist">Son 28 gün</span>}>En çok dinlenenler</SectionTitle>
          {dash.topTracks.length === 0 ? (
            <p className="text-fog">İlk yayının çıktığında burada dinlenmeleri göreceksin.</p>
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
          <SectionTitle>Yayınların</SectionTitle>
          {dash.releases.length === 0 ? (
            <p className="text-fog">Henüz yayının yok. Yeni yayın sekmesinden ilkini yükle.</p>
          ) : (
            <ul className="space-y-1.5">
              {dash.releases.map((r) => (
                <li key={r.id}>
                  <Link to={`/yayin/${r.id}`} className="flex items-center gap-3.5 rounded-[14px] px-2.5 py-2 transition-colors hover:bg-[var(--am-hover-tint)]">
                    <Cover spec={r.cover} className="h-12 w-12 shrink-0 rounded-[10px]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold tracking-[-0.01em]">{r.title}</span>
                      <span className="mt-0.5 block text-[12.5px] text-fog">
                        {TYPE_LABEL[r.type]} · {r.trackCount} parça · {fmtShortDate(r.releaseDate)}
                      </span>
                    </span>
                    <span className={cn('rounded-full px-2.5 py-0.5 text-[11.5px] font-bold', STATUS[r.status].cls)}>{STATUS[r.status].label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}

/* ---------- Yükleme ---------- */

interface DraftTrack extends NewTrackInput {
  key: number
  showLyrics: boolean
}

const COVER_PATTERNS: CoverPattern[] = ['blob', 'sun', 'rings', 'stripes', 'wave', 'split', 'dots', 'arch', 'palms', 'grid']
const COVER_PALETTES: Palette[] = [
  ['#ff8a4c', '#ff4f7b', '#2b1631'],
  ['#3ff2d0', '#ff3fa4', '#0d0c1d'],
  ['#ffd166', '#06d6a0', '#118ab2'],
  ['#d9a441', '#9e2a2b', '#1d1a2f'],
  ['#c9a7ff', '#5b2a86', '#fbe7ff'],
  ['#e9a15e', '#5c3d2e', '#f3e6cc'],
]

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
    audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) ? audio.duration : 180)
    audio.onerror = () => done(180)
    audio.src = url
  })
}

function shrinkImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const size = 600
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const ctx = canvas.getContext('2d')!
      const s = Math.min(img.width, img.height)
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => reject(new Error('Görsel okunamadı'))
    img.src = url
  })
}

function defaultDate() {
  const d = new Date(Date.now() + 7 * 86400000)
  d.setHours(18, 0, 0, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T18:00`
}

function UploadForm({ dash, onDone }: { dash: ArtistDashboard; onDone: () => void }) {
  const { data: genres } = useGenres()
  const { data: labels } = useLabels()
  const submit = useSubmitRelease()
  const [type, setType] = useState<ReleaseType>('single')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(defaultDate)
  const [genreId, setGenreId] = useState(dash.artist.genreIds[0] ?? 'pop')
  const [labelId, setLabelId] = useState(dash.artist.labelId ?? '')
  const [coverMode, setCoverMode] = useState<'generate' | 'upload'>('generate')
  const [pattern, setPattern] = useState<CoverPattern>('blob')
  const [palette, setPalette] = useState<Palette>(dash.artist.palette)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [tracks, setTracks] = useState<DraftTrack[]>([])
  const [rights, setRights] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const keyRef = useRef(1)
  const fileInput = useRef<HTMLInputElement>(null)

  const cover: CoverSpec = useMemo(
    () => (coverMode === 'upload' && imageUrl ? { pattern, palette, seed: 'upload', imageUrl } : { pattern, palette, seed: `${title || 'yeni'}-${pattern}`, text: title ? title : undefined }),
    [coverMode, imageUrl, pattern, palette, title],
  )

  const addFiles = async (files: FileList | null) => {
    if (!files) return
    const list = [...files]
    const drafts = await Promise.all(
      list.map(async (f) => ({ key: keyRef.current++, title: titleFromFile(f.name), durationSec: Math.round(await readDuration(f)), explicit: false, fileName: f.name, showLyrics: false, lyricsLrc: '' })),
    )
    setTracks((t) => [...t, ...drafts])
  }

  const update = (key: number, patch: Partial<DraftTrack>) => setTracks((ts) => ts.map((t) => (t.key === key ? { ...t, ...patch } : t)))
  const move = (i: number, dir: -1 | 1) =>
    setTracks((ts) => {
      const next = ts.slice()
      const j = i + dir
      if (j < 0 || j >= next.length) return ts
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (tracks.length === 0) return setError('En az bir parça ekle.')
    if (type === 'single' && tracks.length > 3) return setError('Single en fazla 3 parça olabilir; EP ya da albüm seç.')
    submit.mutate(
      {
        title,
        type,
        releaseDate: new Date(date).toISOString(),
        genreId,
        labelId: labelId || null,
        cover,
        rightsConfirmed: rights,
        tracks: tracks.map(({ title: t, durationSec, explicit, fileName, lyricsLrc, showLyrics }) => ({ title: t, durationSec, explicit, fileName, lyricsLrc: showLyrics ? lyricsLrc : undefined })),
      },
      {
        onSuccess: onDone,
        onError: (err) => setError(err.message),
      },
    )
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-8 px-5 md:px-8 xl:grid-cols-[320px_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <Cover spec={cover} className="w-full max-w-[320px] rounded-[20px] shadow-[var(--sl-shadow-art)]" />
        <div className="flex gap-2">
          <Chip active={coverMode === 'generate'} onClick={() => setCoverMode('generate')}>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" /> Kapak üret
            </span>
          </Chip>
          <Chip active={coverMode === 'upload'} onClick={() => setCoverMode('upload')}>
            <span className="inline-flex items-center gap-1.5">
              <ImagePlus className="h-4 w-4" /> Görsel yükle
            </span>
          </Chip>
        </div>
        {coverMode === 'generate' ? (
          <>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Desen">
              {COVER_PATTERNS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPattern(p)}
                  aria-pressed={pattern === p}
                  aria-label={`Desen ${p}`}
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
                  aria-label={`Renk takımı ${i + 1}`}
                  aria-pressed={palette === pal}
                  className={cn('flex h-8 overflow-hidden rounded-full', palette === pal ? 'ring-2 ring-brand ring-offset-2 ring-offset-deck' : '')}
                >
                  {pal.map((c) => (
                    <span key={c} className="h-8 w-4" style={{ backgroundColor: c }} />
                  ))}
                </button>
              ))}
            </div>
          </>
        ) : (
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-[18px] border border-dashed border-line bg-[var(--sl-surface-1)] p-5 text-center text-[13.5px] text-fog hover:border-[var(--am-hover-stroke)]">
            <ImagePlus className="h-6 w-6" />
            {imageUrl ? 'Başka bir görsel seç' : 'Kare bir JPG ya da PNG seç (en az 600 piksel)'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (f) setImageUrl(await shrinkImage(f).catch(() => null))
              }}
            />
          </label>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        <div className="flex gap-2" role="radiogroup" aria-label="Yayın türü">
          {(['single', 'ep', 'album'] as ReleaseType[]).map((t) => (
            <Chip key={t} active={type === t} onClick={() => setType(t)}>
              {TYPE_LABEL[t]}
            </Chip>
          ))}
        </div>
        <Field label="Yayın adı" htmlFor="up-title">
          <TextInput id="up-title" required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-3">
          <Field label="Çıkış tarihi" htmlFor="up-date" hint="İleri bir tarih seçersen dinleyiciler ön kayıt yapabilir.">
            <TextInput id="up-date" type="datetime-local" required value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Tür" htmlFor="up-genre">
            <Select id="up-genre" value={genreId} onChange={(e) => setGenreId(e.target.value)}>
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

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13.5px] font-semibold">Parçalar</span>
            <span className="text-[12.5px] text-mist">Dosya adları parça adına çevrilir, süreler dosyadan okunur.</span>
          </div>
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              addFiles(e.dataTransfer.files)
            }}
            className="flex w-full flex-col items-center gap-2 rounded-[18px] border border-dashed border-line bg-[var(--sl-surface-1)] p-6 text-center text-fog transition-colors hover:border-[var(--am-hover-stroke)] hover:bg-[var(--sl-surface-2)] hover:text-paper"
          >
            <Upload className="h-6 w-6 text-brand" />
            <span className="font-semibold text-paper">Ses dosyalarını seç ya da buraya bırak</span>
            <span className="text-[13px]">Birden fazla dosya seçebilirsin: bütün albümü tek seferde yükle.</span>
          </button>
          <input ref={fileInput} type="file" accept="audio/*" multiple className="sr-only" onChange={(e) => addFiles(e.target.files)} />

          {tracks.length > 0 && (
            <ol className="mt-3 space-y-2">
              {tracks.map((t, i) => (
                <li key={t.key} className="sl-surface-card rounded-[16px] p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="w-6 text-right font-display text-[15px] font-medium text-mist tabular-nums">{i + 1}</span>
                    <FileAudio className="h-5 w-5 shrink-0 text-mist" />
                    <TextInput aria-label={`${i + 1}. parçanın adı`} value={t.title} onChange={(e) => update(t.key, { title: e.target.value })} className="min-h-10 min-w-40 flex-1 py-1.5" required />
                    <span className="w-12 text-right text-[13.5px] text-fog tabular-nums">{fmtTime(t.durationSec)}</span>
                    <label className="flex items-center gap-1.5 text-[13px] text-fog">
                      <input type="checkbox" checked={t.explicit} onChange={(e) => update(t.key, { explicit: e.target.checked })} className="h-4 w-4 accent-[var(--color-brand)]" />
                      Müstehcen
                    </label>
                    <button type="button" onClick={() => update(t.key, { showLyrics: !t.showLyrics })} className="text-[13px] font-semibold text-fog hover:text-paper">
                      {t.showLyrics ? 'Sözleri gizle' : 'Söz ekle'}
                    </button>
                    <button type="button" aria-label="Yukarı taşı" onClick={() => move(i, -1)} className="grid h-8 w-8 place-items-center rounded-full text-fog hover:bg-[var(--am-hover-tint)] hover:text-paper">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" aria-label="Aşağı taşı" onClick={() => move(i, 1)} className="grid h-8 w-8 place-items-center rounded-full text-fog hover:bg-[var(--am-hover-tint)] hover:text-paper">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button type="button" aria-label="Parçayı kaldır" onClick={() => setTracks((ts) => ts.filter((x) => x.key !== t.key))} className="grid h-8 w-8 place-items-center rounded-full text-fog hover:bg-live/12 hover:text-live">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1 ml-8 truncate text-[12px] text-mist">{t.fileName}</p>
                  {t.showLyrics && (
                    <TextArea
                      className="mt-2 font-mono text-[13.5px]"
                      value={t.lyricsLrc}
                      onChange={(e) => update(t.key, { lyricsLrc: e.target.value })}
                      placeholder={'[00:12.00]İlk satır\n[00:16.50]İkinci satır'}
                      aria-label={`${i + 1}. parçanın senkron sözleri (LRC)`}
                    />
                  )}
                </li>
              ))}
            </ol>
          )}
          <button
            type="button"
            onClick={() => setTracks((ts) => [...ts, { key: keyRef.current++, title: '', durationSec: 180, explicit: false, fileName: 'dosya seçilmedi', showLyrics: false, lyricsLrc: '' }])}
            className="mt-2.5 text-[13.5px] font-semibold text-brand hover:underline"
          >
            + Dosyasız parça satırı ekle
          </button>
        </div>

        <label className="flex cursor-pointer gap-3 rounded-[14px] border border-line bg-[var(--sl-surface-1)] p-3.5 text-[13.5px] text-fog">
          <input type="checkbox" required checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-[var(--color-brand)]" />
          <span>Bu yayındaki tüm parçaların ve kapağın bana ait olduğunu ya da kullanma hakkım bulunduğunu onaylıyorum.</span>
        </label>
        {error && <p className="text-[13.5px] text-live">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" size="lg" type="submit" disabled={submit.isPending}>
            {submit.isPending ? 'Gönderiliyor…' : 'İncelemeye gönder'}
          </Button>
          {IS_PROTOTYPE && <span className="text-[12.5px] text-mist">Prototip: dosyalar hiçbir yere yüklenmez, yalnızca adları ve süreleri okunur.</span>}
        </div>
      </div>
    </form>
  )
}

export function ArtistPanelPage() {
  useDocumentTitle('Sanatçı paneli')
  const { data: me, isLoading } = useMe()
  const { data: dash, isLoading: dashLoading } = useArtistDashboard()
  const [tab, setTab] = useState<'overview' | 'upload'>('overview')
  if (isLoading || !me || dashLoading) return <PageSkeleton />

  if (!me.artistId || !dash) {
    return (
      <div className="pt-24">
        {me.application?.status === 'pending' ? <ApplicationPending stageName={me.application.stageName} submittedAt={me.application.submittedAt} /> : <ApplicationForm />}
      </div>
    )
  }

  return (
    <div className="pt-20">
      <div className="flex flex-wrap items-center gap-5 px-5 pb-8 md:px-8">
        <Avatar name={dash.artist.name} palette={dash.artist.palette} seed={dash.artist.id} className="h-22 w-22 shadow-[var(--sl-shadow-art)]" />
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] font-semibold text-brand">Sanatçı paneli</p>
          <h1 className="mt-1 font-display text-[30px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[40px]">{dash.artist.name}</h1>
          <Link to={`/sanatci/${dash.artist.id}`} className="mt-1.5 inline-block text-[13.5px] font-semibold text-fog transition-colors hover:text-paper hover:underline">
            Herkese açık sayfanı gör →
          </Link>
        </div>
        <div className="flex gap-2">
          <Chip active={tab === 'overview'} onClick={() => setTab('overview')}>
            Genel bakış
          </Chip>
          <Chip active={tab === 'upload'} onClick={() => setTab('upload')}>
            Yeni yayın
          </Chip>
        </div>
      </div>
      {tab === 'overview' ? <Overview dash={dash} /> : <UploadForm dash={dash} onDone={() => setTab('overview')} />}
    </div>
  )
}
