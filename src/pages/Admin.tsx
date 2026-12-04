/**
 * Soundloop Yönetim Paneli (/yonetim):
 * %100 sıfır veritabanından başlayarak tüm platformu yönetmek için tam kapsamlı kontrol merkezi.
 */
import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import {
  BadgeCheck,
  Check,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { api } from '../api'
import type { StationSlot } from '../api/types'
import { qk, useAdminOverview, useAdminUsers, useMe } from '../hooks/queries'
import { cn } from '../lib/cn'
import { fmtMoney, fmtNumber } from '../lib/format'
import { Cover } from '../ui/art'
import { Button, Chip, Field, Select, TextArea, TextInput, Toggle } from '../ui/controls'
import { EmptyState, PageSkeleton, SectionTitle, useDocumentTitle } from '../ui/page'
import { toast } from '../ui/uiStore'

type AdminTab = 'overview' | 'moderation' | 'featured' | 'taxonomy' | 'radio' | 'plans' | 'users'

export function AdminPage() {
  useDocumentTitle('Yönetim Paneli')
  const { data: me, isLoading: meLoading } = useMe()
  const { data, isLoading } = useAdminOverview()
  const { data: users } = useAdminUsers()
  const qc = useQueryClient()
  const [tab, setTab] = useState<AdminTab>('overview')

  // Tür & Label formları
  const [genreName, setGenreName] = useState('')
  const [genreBlurb, setGenreBlurb] = useState('')
  const [genreColorA, setGenreColorA] = useState('#22c55e')
  const [genreColorB, setGenreColorB] = useState('#0ea5e9')
  const [genreColorC, setGenreColorC] = useState('#091510')

  const [labelName, setLabelName] = useState('')
  const [labelCity, setLabelCity] = useState('Los Santos')
  const [labelFounded, setLabelFounded] = useState('2026')
  const [labelBlurb, setLabelBlurb] = useState('')

  // Vitrin & Editör listesi
  const [featReleaseId, setFeatReleaseId] = useState('')
  const [featHeadline, setFeatHeadline] = useState('Yeni Albüm')
  const [featBlurb, setFeatBlurb] = useState('')

  const [edName, setEdName] = useState('')
  const [edDesc, setEdDesc] = useState('')
  const [edTrackIds, setEdTrackIds] = useState<string[]>([])

  // Radyo İstasyonu formu
  const [stName, setStName] = useState('')
  const [stFreq, setStFreq] = useState('98.4')
  const [stTagline, setStTagline] = useState('')
  const [stStreamUrl, setStStreamUrl] = useState('')
  const [stRotation, setStRotation] = useState<string[]>([])
  const [stScheduleText, setStScheduleText] = useState('00:00-12:00 | Sabah Akışı |\n12:00-24:00 | Gece Sürüşü | DJ')

  // Plan & Reklam formu
  const [plName, setPlName] = useState('')
  const [plPrice, setPlPrice] = useState('2500')
  const [plLimit, setPlLimit] = useState('25')
  const [plTagline, setPlTagline] = useState('')
  const [plHighlights, setPlHighlights] = useState('Reklamsız dinleme, 16 EQ ön ayarı, 25 çalma listesi')
  const [plAds, setPlAds] = useState(false)
  const [plEq, setPlEq] = useState(true)
  const [plDefault, setPlDefault] = useState(false)

  const [adSponsor, setAdSponsor] = useState('')
  const [adLine, setAdLine] = useState('')
  const [adDuration, setAdDuration] = useState('12')
  const [adAudioUrl, setAdAudioUrl] = useState('')
  const [adUploading, setAdUploading] = useState(false)

  // Doğrudan sanatçı oluşturma
  const [newArtName, setNewArtName] = useState('')
  const [newArtDist, setNewArtDist] = useState('')
  const [newArtOwner, setNewArtOwner] = useState('')

  if (meLoading || isLoading) return <PageSkeleton />
  if (!me?.isAdmin) return <Navigate to="/" replace />
  if (!data) return null

  const refreshAll = async () => {
    await qc.invalidateQueries({ queryKey: qk.adminOverview })
    await qc.invalidateQueries({ queryKey: qk.adminUsers })
    await qc.invalidateQueries({ queryKey: qk.home })
    await qc.invalidateQueries({ queryKey: qk.genres })
    await qc.invalidateQueries({ queryKey: qk.labels })
    await qc.invalidateQueries({ queryKey: qk.stations })
    await qc.invalidateQueries({ queryKey: qk.plans })
    await qc.invalidateQueries({ queryKey: qk.me })
  }

  const pendingApps = data.applications.filter((a) => a.status === 'pending')
  const pendingReleases = data.releases.filter((r) => r.rawStatus === 'review')
  const badgeCount = pendingApps.length + pendingReleases.length

  const parseSchedule = (raw: string): StationSlot[] =>
    raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [times = '00:00-24:00', show = 'Kesintisiz Yayın', host = ''] = line.split('|').map((s) => s.trim())
        const [start = '00:00', end = '24:00'] = times.split('-').map((s) => s.trim())
        return { start, end, show, host: host || null }
      })

  const allCharacters = (users ?? []).flatMap((u) => u.characters.map((c) => ({ ...c, username: u.username })))

  return (
    <div className="px-5 pt-20 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-brand">
            <ShieldCheck className="h-4 w-4" /> Platform Kontrol Merkezi
          </span>
          <h1 className="mt-1 font-display text-[32px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[42px]">Yönetim Paneli</h1>
        </div>
      </div>

      {/* Sekmeler */}
      <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-1">
        <Chip active={tab === 'overview'} onClick={() => setTab('overview')}>
          Özet & Ayarlar
        </Chip>
        <Chip active={tab === 'moderation'} onClick={() => setTab('moderation')}>
          Onay Kuyruğu {badgeCount > 0 ? `(${badgeCount})` : ''}
        </Chip>
        <Chip active={tab === 'taxonomy'} onClick={() => setTab('taxonomy')}>
          Türler & Şirketler ({data.genres.length})
        </Chip>
        <Chip active={tab === 'featured'} onClick={() => setTab('featured')}>
          Vitrin & Editör
        </Chip>
        <Chip active={tab === 'radio'} onClick={() => setTab('radio')}>
          Canlı Radyolar ({data.stations.length})
        </Chip>
        <Chip active={tab === 'plans'} onClick={() => setTab('plans')}>
          Planlar & Reklamlar ({data.plans.length})
        </Chip>
        <Chip active={tab === 'users'} onClick={() => setTab('users')}>
          Kullanıcılar & Sanatçılar
        </Chip>
      </div>

      <div className="mt-8">
        {/* 1. ÖZET VE AYARLAR */}
        {tab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
              {[
                ['Hesap / Karakter', `${data.counts.accounts} / ${data.counts.characters}`],
                ['Sanatçı', fmtNumber(data.counts.artists)],
                ['Yayın / Parça', `${data.counts.releases} / ${data.counts.tracks}`],
                ['Toplam Dinlenme', fmtNumber(data.counts.plays)],
              ].map(([label, val]) => (
                <div key={label} className="sl-surface-card rounded-[20px] p-5">
                  <div className="text-[12.5px] text-fog">{label}</div>
                  <div className="mt-1.5 font-display text-[28px] font-medium tabular-nums">{val}</div>
                </div>
              ))}
            </div>

            {/* Hızlı Kurulum Rehberi */}
            <div className="sl-surface-card rounded-[24px] p-6">
              <h2 className="font-display text-[19px] font-medium tracking-[-0.02em]">Sıfırdan Kurulum Adımları</h2>
              <p className="mt-1 text-[13.5px] text-fog">Veritabanı %100 temiz başlatıldı. Platformu dakikalar içinde doldurmak için:</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button size="sm" variant={data.genres.length > 0 ? 'secondary' : 'primary'} onClick={() => setTab('taxonomy')}>
                  {data.genres.length > 0 ? `✓ ${data.genres.length} Tür Eklendi` : '1. Müzik Türlerini Ekle'}
                </Button>
                <Button size="sm" variant={data.plans.length > 0 ? 'secondary' : 'primary'} onClick={() => setTab('plans')}>
                  {data.plans.length > 0 ? `✓ ${data.plans.length} Plan Eklendi` : '2. Abonelik Planlarını Oluştur'}
                </Button>
                <Link to="/sanatci-paneli">
                  <Button size="sm" variant="secondary">
                    3. Sanatçı Stüdyosundan İlk Şarkıyı Yükle
                  </Button>
                </Link>
                <Button size="sm" variant="secondary" onClick={() => setTab('radio')}>
                  4. Canlı FM Radyo İstasyonu Kur
                </Button>
              </div>
            </div>

            {/* Platform Ayarları */}
            <div className="sl-surface-card max-w-2xl space-y-5 rounded-[24px] p-6">
              <h2 className="font-display text-[19px] font-medium tracking-[-0.02em]">Genel Kurallar & Ekonomi</h2>
              <Toggle
                checked={data.settings.requireReleaseReview}
                onChange={async (v) => {
                  await api.adminUpdateSettings({ requireReleaseReview: v })
                  await refreshAll()
                  toast('Moderasyon ayarı kaydedildi')
                }}
                label="Yeni sanatçı yayınlarında yönetici onayı zorunlu olsun"
                description="Açıksa sanatçıların yüklediği yayınlar önce Onay Kuyruğu sekmesine düşer; kapalıysa doğrudan yayımlanır."
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Yeni karakter başlangıç bakiyesi ($)" htmlFor="set-bal">
                  <TextInput
                    id="set-bal"
                    type="number"
                    defaultValue={data.settings.startingBalance}
                    onBlur={async (e) => {
                      await api.adminUpdateSettings({ startingBalance: Number(e.target.value) })
                      await refreshAll()
                    }}
                  />
                </Field>
                <Field label="Ücretsiz planda reklam sıklığı (şarkı)" htmlFor="set-ads">
                  <TextInput
                    id="set-ads"
                    type="number"
                    min={1}
                    defaultValue={data.settings.adsEvery}
                    onBlur={async (e) => {
                      await api.adminUpdateSettings({ adsEvery: Number(e.target.value) })
                      await refreshAll()
                    }}
                  />
                </Field>
              </div>
            </div>
          </div>
        )}

        {/* 2. ONAY KUYRUĞU VE TÜM YAYINLAR */}
        {tab === 'moderation' && (
          <div className="space-y-10">
            <section>
              <SectionTitle>Sanatçı Başvuruları ({pendingApps.length} bekleyen)</SectionTitle>
              {data.applications.length === 0 ? (
                <EmptyState title="Henüz sanatçı başvurusu yok" />
              ) : (
                <div className="space-y-3">
                  {data.applications.map((ap) => (
                    <div key={ap.id} className="sl-surface-card flex flex-wrap items-center justify-between gap-4 rounded-[20px] p-5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-[18px] font-medium">{ap.stageName}</span>
                          <span className="rounded-full bg-[var(--sl-surface-2)] px-2.5 py-0.5 text-[11.5px] font-semibold text-fog">
                            Karakter: {ap.characterName}
                          </span>
                          <span
                            className={cn(
                              'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                              ap.status === 'pending' ? 'bg-gold/15 text-gold' : ap.status === 'approved' ? 'bg-brand/15 text-brand' : 'bg-live/15 text-live',
                            )}
                          >
                            {ap.status === 'pending' ? 'Bekliyor' : ap.status === 'approved' ? 'Onaylandı' : 'Reddedildi'}
                          </span>
                        </div>
                        {ap.bio && <p className="mt-1.5 text-[13.5px] text-fog">{ap.bio}</p>}
                        {ap.sampleUrl && (
                          <div className="mt-2">
                            {ap.sampleUrl.startsWith('/uploads/') ? (
                              <audio controls src={ap.sampleUrl} className="h-8 max-w-xs" />
                            ) : (
                              <a href={ap.sampleUrl} target="_blank" rel="noreferrer" className="text-[12.5px] font-semibold text-brand hover:underline">
                                Örnek bağlantıyı aç →
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                      {ap.status === 'pending' && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="primary"
                            icon={<Check className="h-4 w-4" />}
                            onClick={async () => {
                              await api.adminReviewApplication(ap.id, 'approve')
                              await refreshAll()
                              toast(`${ap.stageName} sanatçı başvurusu onaylandı`)
                            }}
                          >
                            Onayla
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            icon={<X className="h-4 w-4" />}
                            onClick={async () => {
                              await api.adminReviewApplication(ap.id, 'reject')
                              await refreshAll()
                              toast('Başvuru reddedildi')
                            }}
                          >
                            Reddet
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <SectionTitle>Yüklenen Tüm Yayınlar ({data.releases.length})</SectionTitle>
              {data.releases.length === 0 ? (
                <EmptyState title="Henüz yüklenmiş yayın yok" />
              ) : (
                <div className="space-y-3">
                  {data.releases.map((r) => (
                    <div key={r.id} className="sl-surface-card rounded-[20px] p-5">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <Cover spec={r.cover} className="h-14 w-14 rounded-[12px]" />
                          <div>
                            <Link to={`/yayin/${r.id}`} className="font-display text-[17px] font-medium hover:underline">
                              {r.title}
                            </Link>
                            <p className="text-[13px] text-fog">
                              {r.artist.name} · {r.trackCount} parça · Durum: <strong>{r.status}</strong>
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {r.rawStatus === 'review' && (
                            <>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={async () => {
                                  await api.adminReviewRelease(r.id, 'approve')
                                  await refreshAll()
                                  toast(`'${r.title}' yayımlandı`)
                                }}
                              >
                                Yayına Al
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={async () => {
                                  const reason = window.prompt('Reddetme nedeni:') ?? 'Yayın kurallarına uygun değil'
                                  await api.adminReviewRelease(r.id, 'reject', reason)
                                  await refreshAll()
                                }}
                              >
                                Reddet
                              </Button>
                            </>
                          )}
                          <Button
                            size="sm"
                            variant="danger"
                            icon={<Trash2 className="h-4 w-4" />}
                            onClick={async () => {
                              if (!window.confirm(`'${r.title}' kalıcı olarak silinsin mi?`)) return
                              await api.adminDeleteRelease(r.id)
                              await refreshAll()
                              toast('Yayın silindi')
                            }}
                          >
                            Sil
                          </Button>
                        </div>
                      </div>
                      {r.tracks.length > 0 && (
                        <div className="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-2">
                          {r.tracks.map((t) => (
                            <div key={t.id} className="flex items-center justify-between gap-2 rounded-[10px] bg-[var(--sl-surface-1)] px-3 py-1.5 text-[12.5px]">
                              <span className="truncate font-semibold">{t.title}</span>
                              <audio controls preload="none" src={t.audioUrl} className="h-7 w-40 shrink-0" />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* 3. TÜRLER VE PLAK ŞİRKETLERİ */}
        {tab === 'taxonomy' && (
          <div className="grid gap-8 @4xl:grid-cols-2">
            {/* Türler */}
            <section className="space-y-5">
              <SectionTitle
                aside={
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Sparkles className="h-3.5 w-3.5 text-brand" />}
                    onClick={async () => {
                      await api.adminCreateStarterGenres()
                      await refreshAll()
                      toast('12 standart müzik türü eklendi')
                    }}
                  >
                    12 Standart Türü Tek Tıkla Ekle
                  </Button>
                }
              >
                Müzik Türleri
              </SectionTitle>

              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault()
                  if (!genreName.trim()) return
                  await api.adminCreateGenre({
                    name: genreName,
                    blurb: genreBlurb,
                    palette: [genreColorA, genreColorB, genreColorC],
                  })
                  setGenreName('')
                  setGenreBlurb('')
                  await refreshAll()
                  toast('Tür eklendi')
                }}
                className="sl-surface-card space-y-4 rounded-[22px] p-5"
              >
                <Field label="Yeni tür adı" htmlFor="gn-name">
                  <TextInput id="gn-name" required value={genreName} onChange={(e) => setGenreName(e.target.value)} placeholder="Örn. Synthwave, Drill, Caz" />
                </Field>
                <Field label="Kısa açıklama" htmlFor="gn-blurb">
                  <TextInput id="gn-blurb" value={genreBlurb} onChange={(e) => setGenreBlurb(e.target.value)} placeholder="Tür sayfasında görünecek alt metin" />
                </Field>
                <div className="flex items-center gap-3 text-[12.5px] text-fog">
                  <span>Kart renkleri:</span>
                  <input type="color" value={genreColorA} onChange={(e) => setGenreColorA(e.target.value)} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent" />
                  <input type="color" value={genreColorB} onChange={(e) => setGenreColorB(e.target.value)} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent" />
                  <input type="color" value={genreColorC} onChange={(e) => setGenreColorC(e.target.value)} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent" />
                </div>
                <Button type="submit" variant="primary" size="sm" icon={<Plus className="h-4 w-4" />}>
                  Tür Ekle
                </Button>
              </form>

              <div className="grid grid-cols-2 gap-2.5">
                {data.genres.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between rounded-[14px] border border-white/10 p-3 text-white"
                    style={{ backgroundColor: g.palette[2] }}
                  >
                    <span className="truncate font-display text-[14px] font-medium">{g.name}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.adminDeleteGenre(g.id)
                        await refreshAll()
                      }}
                      className="rounded-full p-1 text-white/70 hover:bg-black/40 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Plak Şirketleri */}
            <section className="space-y-5">
              <SectionTitle>Plak Şirketleri (Labels)</SectionTitle>
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault()
                  if (!labelName.trim()) return
                  await api.adminCreateLabel({
                    name: labelName,
                    city: labelCity,
                    founded: Number(labelFounded) || 2026,
                    blurb: labelBlurb,
                  })
                  setLabelName('')
                  setLabelBlurb('')
                  await refreshAll()
                  toast('Plak şirketi eklendi')
                }}
                className="sl-surface-card space-y-4 rounded-[22px] p-5"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Şirket adı" htmlFor="lb-name">
                    <TextInput id="lb-name" required value={labelName} onChange={(e) => setLabelName(e.target.value)} placeholder="Örn. Vinewood Records" />
                  </Field>
                  <Field label="Şehir / Bölge" htmlFor="lb-city">
                    <TextInput id="lb-city" value={labelCity} onChange={(e) => setLabelCity(e.target.value)} />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Kuruluş yılı" htmlFor="lb-yr">
                    <TextInput id="lb-yr" type="number" value={labelFounded} onChange={(e) => setLabelFounded(e.target.value)} />
                  </Field>
                  <Field label="Tanıtım" htmlFor="lb-blurb">
                    <TextInput id="lb-blurb" value={labelBlurb} onChange={(e) => setLabelBlurb(e.target.value)} />
                  </Field>
                </div>
                <Button type="submit" variant="primary" size="sm" icon={<Plus className="h-4 w-4" />}>
                  Plak Şirketi Ekle
                </Button>
              </form>

              <div className="space-y-2">
                {data.labels.map((l) => (
                  <div key={l.id} className="sl-surface-card flex items-center justify-between rounded-[14px] px-4 py-3">
                    <div>
                      <div className="font-semibold">{l.name}</div>
                      <div className="text-[12.5px] text-fog">
                        {l.city} · {l.founded}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.adminDeleteLabel(l.id)
                        await refreshAll()
                      }}
                      className="text-fog hover:text-live"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 4. VİTRİN (ÖNE ÇIKANLAR) VE EDİTÖR LİSTELERİ */}
        {tab === 'featured' && (
          <div className="grid gap-8 @4xl:grid-cols-2">
            <section className="space-y-5">
              <SectionTitle>Ana Sayfa Vitrin (Billboard)</SectionTitle>
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault()
                  if (!featReleaseId) return
                  await api.adminAddFeatured({ releaseId: featReleaseId, headline: featHeadline, blurb: featBlurb })
                  setFeatBlurb('')
                  await refreshAll()
                  toast('Vitrine eklendi')
                }}
                className="sl-surface-card space-y-4 rounded-[22px] p-5"
              >
                <Field label="Yayın seç" htmlFor="ft-rel">
                  <Select id="ft-rel" required value={featReleaseId} onChange={(e) => setFeatReleaseId(e.target.value)}>
                    <option value="">Yayın seç…</option>
                    {data.releases
                      .filter((r) => r.status === 'published')
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title} — {r.artist.name}
                        </option>
                      ))}
                  </Select>
                </Field>
                <Field label="Etiket başlığı" htmlFor="ft-head">
                  <TextInput id="ft-head" value={featHeadline} onChange={(e) => setFeatHeadline(e.target.value)} placeholder="Örn. Haftanın Albümü" />
                </Field>
                <Field label="Vitrin alt metni" htmlFor="ft-blurb">
                  <TextArea id="ft-blurb" value={featBlurb} onChange={(e) => setFeatBlurb(e.target.value)} className="min-h-20" />
                </Field>
                <Button type="submit" variant="primary" size="sm" disabled={!featReleaseId}>
                  Ana Sayfa Vitrinine Sabitle
                </Button>
              </form>

              <div className="space-y-2">
                {data.featured.map((f) => (
                  <div key={f.id} className="sl-surface-card flex items-center justify-between rounded-[14px] px-4 py-3">
                    <div>
                      <span className="text-[11.5px] font-bold text-brand">{f.headline}</span>
                      <div className="font-semibold">{f.release?.title ?? f.releaseId}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.adminRemoveFeatured(f.id)
                        await refreshAll()
                      }}
                      className="text-fog hover:text-live"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-5">
              <SectionTitle>Editör Listesi Oluştur</SectionTitle>
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault()
                  if (!edName.trim()) return
                  await api.adminCreateEditorialPlaylist({ name: edName, description: edDesc, trackIds: edTrackIds })
                  setEdName('')
                  setEdDesc('')
                  setEdTrackIds([])
                  await refreshAll()
                  toast('Editör listesi yayımlandı')
                }}
                className="sl-surface-card space-y-4 rounded-[22px] p-5"
              >
                <Field label="Liste adı" htmlFor="ed-pl-name">
                  <TextInput id="ed-pl-name" required value={edName} onChange={(e) => setEdName(e.target.value)} placeholder="Örn. Gece Sürüşü Seçkisi" />
                </Field>
                <Field label="Açıklama" htmlFor="ed-pl-desc">
                  <TextInput id="ed-pl-desc" value={edDesc} onChange={(e) => setEdDesc(e.target.value)} />
                </Field>
                {data.tracks.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[12.5px] font-semibold text-fog">Başlangıç şarkıları ({edTrackIds.length} seçili)</p>
                    <div className="max-h-40 space-y-1 overflow-y-auto rounded-[12px] border border-line p-2">
                      {data.tracks.map((t) => {
                        const sel = edTrackIds.includes(t.id)
                        return (
                          <label key={t.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-[13px] hover:bg-[var(--am-hover-tint)]">
                            <input
                              type="checkbox"
                              checked={sel}
                              onChange={() => setEdTrackIds(sel ? edTrackIds.filter((x) => x !== t.id) : [...edTrackIds, t.id])}
                              className="accent-[var(--color-brand)]"
                            />
                            <span className="truncate">{t.title} — {t.artists.map((a) => a.name).join(', ')}</span>
                          </label>
                        )
                      })}
                    </div>
                  </div>
                )}
                <Button type="submit" variant="primary" size="sm">
                  Editör Listesini Yayımla
                </Button>
              </form>

              <div className="space-y-2">
                {data.editorialPlaylists.map((p) => (
                  <div key={p.id} className="sl-surface-card flex items-center justify-between rounded-[14px] px-4 py-3">
                    <Link to={`/liste/${p.id}`} className="font-semibold hover:underline">
                      {p.name} ({p.trackCount} şarkı)
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deletePlaylist(p.id)
                        await refreshAll()
                      }}
                      className="text-fog hover:text-live"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 5. CANLI RADYO İSTASYONLARI */}
        {tab === 'radio' && (
          <div className="grid gap-8 @4xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <form
              onSubmit={async (e: FormEvent) => {
                e.preventDefault()
                if (!stName.trim() || !stFreq.trim()) return
                await api.adminCreateStation({
                  name: stName,
                  frequency: stFreq,
                  tagline: stTagline,
                  streamUrl: stStreamUrl || undefined,
                  rotation: stRotation,
                  schedule: parseSchedule(stScheduleText),
                })
                setStName('')
                setStTagline('')
                setStStreamUrl('')
                setStRotation([])
                await refreshAll()
                toast('Radyo istasyonu açıldı')
              }}
              className="sl-surface-card space-y-4 rounded-[24px] p-6"
            >
              <h2 className="font-display text-[19px] font-medium">Yeni FM Radyo İstasyonu Kur</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="İstasyon adı" htmlFor="st-name">
                  <TextInput id="st-name" required value={stName} onChange={(e) => setStName(e.target.value)} placeholder="Örn. LS Merkez FM" />
                </Field>
                <Field label="FM Frekansı (87.5 – 108.0)" htmlFor="st-freq">
                  <TextInput id="st-freq" required value={stFreq} onChange={(e) => setStFreq(e.target.value)} placeholder="98.4" />
                </Field>
              </div>
              <Field label="Slogan / Açıklama" htmlFor="st-tag">
                <TextInput id="st-tag" value={stTagline} onChange={(e) => setStTagline(e.target.value)} placeholder="Şehrin kesintisiz hit radyosu" />
              </Field>
              <Field
                label="Canlı Yayın Stream URL (İsteğe bağlı — Icecast / AzuraCast / MP3)"
                htmlFor="st-stream"
                hint="Boş bırakılırsa seçilen parçalardan senkronize AutoDJ yayını yapılır."
              >
                <TextInput id="st-stream" value={stStreamUrl} onChange={(e) => setStStreamUrl(e.target.value)} placeholder="https://radyo.ornek.com/listen.mp3" />
              </Field>
              <Field label="Günlük Yayın Akışı (Saat | Program | Sunucu)" htmlFor="st-sched">
                <TextArea id="st-sched" value={stScheduleText} onChange={(e) => setStScheduleText(e.target.value)} className="min-h-24 font-mono text-[12.5px]" />
              </Field>

              {data.tracks.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[12.5px] font-semibold text-fog">AutoDJ Rotasyon Parçaları ({stRotation.length} seçili)</p>
                  <div className="max-h-40 space-y-1 overflow-y-auto rounded-[12px] border border-line p-2">
                    {data.tracks.map((t) => {
                      const sel = stRotation.includes(t.id)
                      return (
                        <label key={t.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-[13px] hover:bg-[var(--am-hover-tint)]">
                          <input
                            type="checkbox"
                            checked={sel}
                            onChange={() => setStRotation(sel ? stRotation.filter((x) => x !== t.id) : [...stRotation, t.id])}
                            className="accent-[var(--color-brand)]"
                          />
                          <span className="truncate">{t.title} — {t.artists.map((a) => a.name).join(', ')}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}

              <Button type="submit" variant="primary" size="lg">
                İstasyonu Yayına Al
              </Button>
            </form>

            <div className="space-y-3">
              <SectionTitle>Aktif İstasyonlar ({data.stations.length})</SectionTitle>
              {data.stations.length === 0 ? (
                <EmptyState title="Henüz radyo istasyonu yok" body="Soldaki formdan ilk FM istasyonunu oluştur." />
              ) : (
                data.stations.map((s) => (
                  <div key={s.id} className="sl-surface-card flex items-center justify-between rounded-[18px] p-4">
                    <div>
                      <div className="font-display text-[17px] font-medium">
                        {s.frequency} FM · {s.name}
                      </div>
                      <p className="text-[13px] text-fog">
                        {s.streamUrl ? `Harici Canlı Stream: ${s.streamUrl}` : `AutoDJ (${s.rotation.length || 'otomatik'} parça)`}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        await api.adminDeleteStation(s.id)
                        await refreshAll()
                      }}
                    >
                      Sil
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 6. ABONELİK PLANLARI VE SESLİ REKLAMLAR */}
        {tab === 'plans' && (
          <div className="grid gap-8 @4xl:grid-cols-2">
            <section className="space-y-5">
              <SectionTitle
                aside={
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Sparkles className="h-3.5 w-3.5 text-brand" />}
                    onClick={async () => {
                      await api.adminCreateStarterPlans()
                      await refreshAll()
                      toast('Ücretsiz, Premium ve Öğrenci planları eklendi')
                    }}
                  >
                    3 Standart Planı Tek Tıkla Ekle
                  </Button>
                }
              >
                Abonelik Planları
              </SectionTitle>

              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault()
                  if (!plName.trim()) return
                  await api.adminCreatePlan({
                    name: plName,
                    priceMonthly: Number(plPrice) || 0,
                    playlistLimit: Number(plLimit) || 10,
                    tagline: plTagline,
                    ads: plAds,
                    eq: plEq,
                    isDefault: plDefault,
                    highlights: plHighlights.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                  setPlName('')
                  setPlTagline('')
                  await refreshAll()
                  toast('Plan oluşturuldu')
                }}
                className="sl-surface-card space-y-4 rounded-[22px] p-5"
              >
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Plan adı" htmlFor="pl-nm">
                    <TextInput id="pl-nm" required value={plName} onChange={(e) => setPlName(e.target.value)} placeholder="Premium" />
                  </Field>
                  <Field label="Aylık fiyat ($)" htmlFor="pl-pr">
                    <TextInput id="pl-pr" type="number" value={plPrice} onChange={(e) => setPlPrice(e.target.value)} />
                  </Field>
                  <Field label="Liste sınırı" htmlFor="pl-lm">
                    <TextInput id="pl-lm" type="number" value={plLimit} onChange={(e) => setPlLimit(e.target.value)} />
                  </Field>
                </div>
                <Field label="Alt başlık" htmlFor="pl-tg">
                  <TextInput id="pl-tg" value={plTagline} onChange={(e) => setPlTagline(e.target.value)} />
                </Field>
                <Field label="Öne çıkan maddeler (virgülle)" htmlFor="pl-hl">
                  <TextInput id="pl-hl" value={plHighlights} onChange={(e) => setPlHighlights(e.target.value)} />
                </Field>
                <div className="space-y-2.5">
                  <Toggle checked={plEq} onChange={setPlEq} label="16 EQ ve özel ekolayzır açık" />
                  <Toggle checked={plAds} onChange={setPlAds} label="Şarkı aralarında reklam çalsın" />
                  <Toggle checked={plDefault} onChange={setPlDefault} label="Varsayılan başlangıç planı" />
                </div>
                <Button type="submit" variant="primary" size="sm">
                  Plan Ekle
                </Button>
              </form>

              <div className="space-y-2">
                {data.plans.map((p) => (
                  <div key={p.id} className="sl-surface-card flex items-center justify-between rounded-[14px] px-4 py-3">
                    <div>
                      <span className="font-semibold">{p.name}</span> · {fmtMoney(p.priceMonthly)}/ay · {p.playlistLimit} liste
                      {p.isDefault && <span className="ml-2 rounded-full bg-brand/15 px-2 py-0.5 text-[11px] font-bold text-brand">Varsayılan</span>}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.adminDeletePlan(p.id)
                        await refreshAll()
                      }}
                      className="text-fog hover:text-live"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-5">
              <SectionTitle>Sesli Sponsor Reklamları ({data.ads.length})</SectionTitle>
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault()
                  if (!adSponsor.trim()) return
                  await api.adminCreateAd({
                    sponsor: adSponsor,
                    line: adLine,
                    durationSec: Number(adDuration) || 12,
                    audioUrl: adAudioUrl || undefined,
                  })
                  setAdSponsor('')
                  setAdLine('')
                  setAdAudioUrl('')
                  await refreshAll()
                  toast('Reklam spotu eklendi')
                }}
                className="sl-surface-card space-y-4 rounded-[22px] p-5"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Sponsor / İşletme adı" htmlFor="ad-sp">
                    <TextInput id="ad-sp" required value={adSponsor} onChange={(e) => setAdSponsor(e.target.value)} placeholder="Vespucci Cafe" />
                  </Field>
                  <Field label="Süre (sn)" htmlFor="ad-dur">
                    <TextInput id="ad-dur" type="number" value={adDuration} onChange={(e) => setAdDuration(e.target.value)} />
                  </Field>
                </div>
                <Field label="Reklam metni" htmlFor="ad-ln">
                  <TextInput id="ad-ln" value={adLine} onChange={(e) => setAdLine(e.target.value)} />
                </Field>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-[var(--sl-surface-2)] px-4 py-2 text-[13px] font-semibold hover:bg-[var(--sl-surface-3)]">
                    <Upload className="h-4 w-4 text-brand" />
                    {adUploading ? 'Yükleniyor…' : adAudioUrl ? '✓ Ses Yüklendi' : 'Reklam Ses Dosyası Yükle'}
                    <input
                      type="file"
                      accept="audio/*"
                      className="sr-only"
                      onChange={async (e) => {
                        const f = e.target.files?.[0]
                        if (!f) return
                        setAdUploading(true)
                        try {
                          const up = await api.uploadAudio(f)
                          setAdAudioUrl(up.url)
                        } finally {
                          setAdUploading(false)
                        }
                      }}
                    />
                  </label>
                </div>
                <Button type="submit" variant="primary" size="sm">
                  Reklam Spotu Ekle
                </Button>
              </form>

              <div className="space-y-2">
                {data.ads.map((ad) => (
                  <div key={ad.id} className="sl-surface-card flex items-center justify-between rounded-[14px] px-4 py-3">
                    <div>
                      <div className="font-semibold">{ad.sponsor}</div>
                      <div className="text-[12.5px] text-fog">{ad.line}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.adminDeleteAd(ad.id)
                        await refreshAll()
                      }}
                      className="text-fog hover:text-live"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 7. KULLANICILAR, KARAKTERLER VE SANATÇILAR */}
        {tab === 'users' && (
          <div className="space-y-10">
            {/* Doğrudan Sanatçı Ekle */}
            <section className="sl-surface-card rounded-[24px] p-6">
              <h2 className="font-display text-[19px] font-medium">Doğrudan Sanatçı Oluştur</h2>
              <form
                onSubmit={async (e: FormEvent) => {
                  e.preventDefault()
                  if (!newArtName.trim()) return
                  await api.adminCreateArtist({
                    name: newArtName,
                    district: newArtDist,
                    ownerCharacterId: newArtOwner || null,
                    verified: true,
                  })
                  setNewArtName('')
                  setNewArtDist('')
                  setNewArtOwner('')
                  await refreshAll()
                  toast('Sanatçı oluşturuldu')
                }}
                className="mt-4 grid gap-4 sm:grid-cols-4"
              >
                <TextInput required value={newArtName} onChange={(e) => setNewArtName(e.target.value)} placeholder="Sahne adı" />
                <TextInput value={newArtDist} onChange={(e) => setNewArtDist(e.target.value)} placeholder="Bölge (Örn. Davis)" />
                <Select value={newArtOwner} onChange={(e) => setNewArtOwner(e.target.value)}>
                  <option value="">Karaktere bağlama (genel)</option>
                  {allCharacters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (@{c.username})
                    </option>
                  ))}
                </Select>
                <Button type="submit" variant="primary">
                  Sanatçıyı Aç
                </Button>
              </form>

              {data.artists.length > 0 && (
                <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {data.artists.map((art) => (
                    <div key={art.id} className="flex items-center justify-between rounded-[14px] border border-line bg-[var(--sl-surface-1)] px-3.5 py-2.5">
                      <div className="min-w-0">
                        <Link to={`/sanatci/${art.id}`} className="flex items-center gap-1.5 truncate font-semibold hover:underline">
                          {art.name}
                          {art.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-brand" />}
                        </Link>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.adminUpdateArtist(art.id, { verified: !art.verified })
                            await refreshAll()
                          }}
                          className="rounded-full bg-[var(--sl-surface-2)] px-2.5 py-1 text-[11px] font-semibold"
                        >
                          {art.verified ? 'Rozeti Kaldır' : 'Onayla'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`${art.name} sanatçısını ve yayınlarını silmek istediğine emin misin?`)) return
                            await api.adminDeleteArtist(art.id)
                            await refreshAll()
                          }}
                          className="p-1 text-fog hover:text-live"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Hesaplar ve Karakter Bakiyeleri */}
            <section>
              <SectionTitle>Kayıtlı Hesaplar ve Karakterler</SectionTitle>
              <div className="space-y-3">
                {users?.map((u) => (
                  <div key={u.id} className="sl-surface-card rounded-[20px] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="font-display text-[17px] font-medium">@{u.username}</span>
                        {u.email && <span className="ml-2 text-[13px] text-fog">{u.email}</span>}
                        <span
                          className={cn(
                            'ml-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                            u.role === 'admin' ? 'bg-brand/15 text-brand' : 'bg-[var(--sl-surface-2)] text-fog',
                          )}
                        >
                          {u.role === 'admin' ? 'Yönetici (Admin)' : 'Kullanıcı'}
                        </span>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          try {
                            await api.adminUpdateAccountRole(u.id, u.role === 'admin' ? 'user' : 'admin')
                            await refreshAll()
                            toast('Rol güncellendi')
                          } catch (err) {
                            toast(err instanceof Error ? err.message : 'Güncellenemedi', { tone: 'error' })
                          }
                        }}
                      >
                        {u.role === 'admin' ? 'Kullanıcı Yap' : 'Admin Yap'}
                      </Button>
                    </div>

                    {u.characters.length > 0 && (
                      <div className="mt-4 grid gap-2.5 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-3">
                        {u.characters.map((c) => (
                          <div key={c.id} className="flex items-center justify-between gap-2 rounded-[14px] bg-[var(--sl-surface-1)] px-3.5 py-2.5 text-[13.5px]">
                            <div className="min-w-0">
                              <Link to={`/profil/${c.id}`} className="block truncate font-semibold hover:underline">
                                {c.name}
                              </Link>
                              <span className="text-[12px] text-fog">{c.district || 'Los Santos'}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[12px] text-fog">$</span>
                              <input
                                type="number"
                                defaultValue={c.balance}
                                onBlur={async (e) => {
                                  await api.adminUpdateCharacter(c.id, { balance: Number(e.target.value) })
                                  await refreshAll()
                                  toast(`${c.name} bakiyesi güncellendi`)
                                }}
                                className="w-24 rounded-[8px] border border-line bg-night px-2 py-1 text-right text-[13px] font-semibold tabular-nums"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
