/**
 * Orijinal soundloop.app tanıtım ve açılış sayfası.
 * Oturum açık değilken "/" adresinde, oturum açıkken "/tanitim" adresinde gösterilir.
 */
import { useState } from 'react'
import { Link } from 'react-router'
import { ChevronDown, Disc3, Headphones, MicVocal, MonitorSmartphone, Pause, Play, Radio, SlidersHorizontal, Sparkles } from 'lucide-react'
import type { CoverPattern, Palette } from '../api/types'
import { useSession } from '../auth/useSession'
import { APP_NAME } from '../config'
import { usePublicLanding } from '../hooks/queries'
import { cn } from '../lib/cn'
import { fmtCompact } from '../lib/format'
import { parseLrc } from '../player/lrc'
import { Cover, Logo } from '../ui/art'
import { EqBars, ThemeToggle } from '../ui/controls'
import { useDocumentTitle } from '../ui/page'

const ABSTRACT_COVERS: Array<{ pattern: CoverPattern; palette: Palette; seed: string }> = [
  { pattern: 'sun', palette: ['#22c55e', '#0ea5e9', '#091510'], seed: 'sl-1' },
  { pattern: 'rings', palette: ['#a855f7', '#ec4899', '#160b24'], seed: 'sl-2' },
  { pattern: 'wave', palette: ['#38bdf8', '#22c55e', '#0a1622'], seed: 'sl-3' },
  { pattern: 'blob', palette: ['#f43f5e', '#fb923c', '#210c14'], seed: 'sl-4' },
  { pattern: 'grid', palette: ['#2dd4bf', '#6366f1', '#0c1326'], seed: 'sl-5' },
  { pattern: 'arch', palette: ['#facc15', '#22c55e', '#17190c'], seed: 'sl-6' },
  { pattern: 'palms', palette: ['#fb7185', '#c084fc', '#1a0e24'], seed: 'sl-7' },
  { pattern: 'dots', palette: ['#4ade80', '#14b8a6', '#071712'], seed: 'sl-8' },
  { pattern: 'split', palette: ['#60a5fa', '#f472b6', '#111326'], seed: 'sl-9' },
]

const DEMO_LYRICS = [
  'Gece indi bulvara, neonlar ıslak asfaltta',
  'Radyoda tanıdık bir frekans, sesini aç biraz daha',
  'Şehrin her köşesinde aynı ritim yankılanır',
  'Kaldığın saniyeden, tek bir akışta devam eder',
  'Kulaklıkta derin bas, dostlarınla aynı Jam odasında',
]

const FAQS = [
  {
    q: 'Soundloop nedir ve nasıl çalışır?',
    a: 'Soundloop; sanatçıların kendi MP3/WAV/FLAC parçalarını, albüm kapaklarını ve zaman damgalı LRC sözlerini doğrudan yükleyebildiği; dinleyicilerin ise 16 EQ ses ön ayarı, canlı FM radyolar ve gerçek zamanlı Jam odalarıyla müzik dinleyebildiği tam kapsamlı müzik platformudur.',
  },
  {
    q: 'Kendi şarkılarımı ve senkron sözlerimi nasıl yüklerim?',
    a: 'Karakterinle giriş yaptıktan sonra Sanatçı Stüdyosu üzerinden sanatçı profilini oluşturabilir; tekli, EP veya albüm olarak ses dosyalarını, kapak görselini ve canlı zamanlayıcı aracıyla senkronize şarkı sözlerini saniyeler içinde yayımlayabilirsin.',
  },
  {
    q: 'Jam oturumu (Birlikte Dinle) nasıl çalışır?',
    a: 'Tek tıkla bir Jam odası başlattığında sana özel bir SLP-XXXX davet kodu üretilir. Kodu paylaştığın herkes aynı anda aynı şarkının aynı saniyesini dinler, ortak sıraya şarkı ekler ve canlı sohbette buluşur.',
  },
  {
    q: '16 EQ ekolayzır ve canlı radyo herkese açık mı?',
    a: 'Canlı FM radyolar, senkronize şarkı sözleri ve Jam odaları tüm kullanıcılara açıktır. Yönetici panelinden yapılandırılan abonelik planlarına göre 16 hazır frekans ön ayarı ve 5 bant özel ekolayzır kullanılabilir.',
  },
]

export function LandingPage() {
  useDocumentTitle('Şehrin sesi, tek bir akışta')
  const session = useSession()
  const { data } = usePublicLanding()
  const [activeLyric, setActiveLyric] = useState(2)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const releases = data?.releases ?? []
  const wallSpecs =
    releases.length >= 6
      ? releases.map((r) => r.cover)
      : [...releases.map((r) => r.cover), ...ABSTRACT_COVERS]

  const cols = [0, 1, 2, 3].map((c) => wallSpecs.filter((_, i) => i % 4 === c))
  const ctaHref = session?.characterId ? '/' : session ? '/giris/karakter' : '/giris'
  const ctaLabel = session?.characterId ? 'Oynatıcıya Geç' : 'Dinlemeye Başla'

  const sampleLrcLines = data?.sampleLyrics?.lyricsLrc
    ? parseLrc(data.sampleLyrics.lyricsLrc)
        .map((l) => l.text)
        .filter(Boolean)
        .slice(0, 6)
    : DEMO_LYRICS

  const showcaseRelease = releases[0]

  return (
    <div className="h-dvh overflow-x-hidden overflow-y-auto scroll-smooth bg-night text-paper">
      <style>{`
        @keyframes land-up { from { transform: translate3d(0, 0, 0) } to { transform: translate3d(0, -50%, 0) } }
        @keyframes land-down { from { transform: translate3d(0, -50%, 0) } to { transform: translate3d(0, 0, 0) } }
        .land-col-up { animation: land-up 48s linear infinite }
        .land-col-down { animation: land-down 54s linear infinite }
      `}</style>

      {/* Üst Cam Navigasyon */}
      <header className="sticky top-0 z-30 flex h-[64px] items-center justify-between border-b border-line bg-night/75 px-6 backdrop-blur-xl md:px-14">
        <Link to="/" aria-label={APP_NAME}>
          <Logo />
        </Link>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link
            to={ctaHref}
            className="sl-cta-glow inline-flex h-[38px] items-center rounded-[11px] bg-brand px-4.5 text-[13px] font-semibold tracking-[-0.01em] text-brand-ink transition-transform hover:scale-[1.02] hover:bg-brand-hi active:scale-[0.98]"
          >
            {session?.characterId ? 'Uygulamaya Dön' : 'Giriş Yap'}
          </Link>
        </div>
      </header>

      {/* Hero Bölümü */}
      <section className="relative isolate flex min-h-[calc(100dvh-64px)] items-center overflow-hidden px-6 py-16 md:px-14">
        {/* Eğik Sonsuz Albüm Duvarı */}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-full overflow-hidden lg:w-[62%]" aria-hidden>
          <div className="absolute -inset-24 flex rotate-[-8deg] scale-[1.25] gap-[14px] opacity-40 md:opacity-55">
            {cols.map((col, ci) => {
              const items = [...col, ...col, ...col]
              return (
                <div key={ci} className="min-w-0 flex-1">
                  <div className={cn('flex flex-col gap-[14px]', ci % 2 === 0 ? 'land-col-up' : 'land-col-down')}>
                    {items.map((cov, idx) => (
                      <Cover key={`${cov.seed}-${ci}-${idx}`} spec={cov} className="w-full rounded-[14px] shadow-[0_20px_50px_rgba(0,0,0,0.5)]" />
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
          <div className="absolute inset-0 bg-linear-to-r from-night via-night/85 to-night/25" />
          <div className="absolute inset-x-0 top-0 h-36 bg-linear-to-b from-night to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-night to-transparent" />
          <div
            className="absolute inset-0"
            style={{ background: 'radial-gradient(70% 95% at 68% 0%, rgba(34, 197, 94, 0.22), transparent 72%)' }}
          />
        </div>

        <div className="am-rise relative z-10 mx-auto w-full max-w-[1180px]">
          <span className="inline-flex h-7 items-center gap-2 rounded-full border border-brand/30 bg-brand/12 px-3.5 text-[12.5px] font-semibold text-brand backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5" />
            Yeni Nesil Müzik & Radyo Akışı
          </span>

          <h1 className="mt-5 max-w-[14ch] font-display text-[46px] leading-[0.98] font-normal tracking-[-0.025em] md:text-[78px]">
            Şehrin sesi, <span className="block text-brand">tek bir akışta.</span>
          </h1>

          <p className="mt-6 max-w-[480px] text-[17px] leading-[1.6] text-fog md:text-[19px]">
            Keşfet, kaydet, kendi müziğini yükle ve paylaş. {APP_NAME} ile müzik kütüphanen hep yanında — ve dinlemeye kaldığın yerden devam eder.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-5">
            <Link
              to={ctaHref}
              className="sl-cta-glow inline-flex h-[52px] items-center justify-center rounded-[14px] bg-brand px-8 text-[15px] font-semibold tracking-[-0.01em] text-brand-ink transition-transform hover:scale-[1.02] hover:bg-brand-hi active:scale-[0.98]"
            >
              {ctaLabel}
            </Link>
            <a href="#kesfet" className="text-[15px] font-semibold text-paper/85 transition-colors hover:text-brand">
              Neler var?
            </a>
          </div>
        </div>
      </section>

      {/* İstatistik Şeridi */}
      <section className="border-y border-line px-6 py-14 md:px-14">
        <div className="mx-auto grid max-w-[1180px] grid-cols-2 gap-8 md:grid-cols-4">
          <div>
            <div className="font-display text-[38px] leading-none font-normal tracking-[-0.025em] tabular-nums md:text-[54px]">
              {fmtCompact(data?.stats.totalPlays ?? 0)}
            </div>
            <p className="mt-2 text-[13.5px] text-fog">Toplam dinlenme</p>
          </div>
          <div>
            <div className="font-display text-[38px] leading-none font-normal tracking-[-0.025em] tabular-nums md:text-[54px]">
              {fmtCompact(data?.stats.totalTracks ?? 0)}
            </div>
            <p className="mt-2 text-[13.5px] text-fog">Yüklenen parça</p>
          </div>
          <div>
            <div className="font-display text-[38px] leading-none font-normal tracking-[-0.025em] tabular-nums md:text-[54px]">16</div>
            <p className="mt-2 text-[13.5px] text-fog">Frekans EQ ön ayarı</p>
          </div>
          <div>
            <div className="font-display text-[38px] leading-none font-normal tracking-[-0.025em] text-brand tabular-nums md:text-[54px]">∞</div>
            <p className="mt-2 text-[13.5px] text-fog">Kesintisiz radyo & Jam</p>
          </div>
        </div>
      </section>

      {/* Cihazlar Arası Senkron Vitrin */}
      <section className="px-6 py-20 md:px-14 md:py-26">
        <div className="mx-auto grid max-w-[1180px] items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <div>
            <p className="text-[12px] font-semibold text-brand">Looped · Cihazlar arası senkron</p>
            <h2 className="mt-2.5 font-display text-[32px] leading-[1.06] font-normal tracking-[-0.025em] md:text-[44px]">
              Nerede bırakırsan, tam oradan devam eder.
            </h2>
            <p className="mt-4 max-w-[500px] text-[16px] leading-[1.65] text-fog">
              Çalma sıran, beğendiğin parçalar, ekolayzır profilin ve kaldığın saniye karakterine bağlı olarak anında senkronize edilir.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-6 border-t border-line pt-6">
              <div>
                <div className="font-display text-[26px] font-medium tracking-[-0.02em]">16</div>
                <div className="mt-1 text-[12.5px] text-fog">EQ Ön Ayarı</div>
              </div>
              <div>
                <div className="font-display text-[26px] font-medium tracking-[-0.02em]">∞</div>
                <div className="mt-1 text-[12.5px] text-fog">Kayıpsız Akış</div>
              </div>
              <div>
                <div className="font-display text-[26px] font-medium tracking-[-0.02em]">7/24</div>
                <div className="mt-1 text-[12.5px] text-fog">Canlı Radyo</div>
              </div>
            </div>
          </div>

          <div className="relative flex justify-center">
            <div
              className="pointer-events-none absolute inset-0 m-auto h-64 w-64 rounded-full opacity-30 blur-[64px]"
              style={{ background: 'radial-gradient(circle, var(--sl-accent) 0%, transparent 65%)' }}
            />
            <div className="am-glass-sidebar relative w-full max-w-[360px] rounded-[26px] p-5 shadow-[var(--sl-shadow-float)]">
              <Cover
                spec={showcaseRelease?.cover ?? ABSTRACT_COVERS[0]}
                className="w-full rounded-[16px] shadow-[0_24px_50px_rgba(0,0,0,0.45)]"
              />
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-[16px] font-semibold">
                    {showcaseRelease ? showcaseRelease.title : 'Gece Sürüşü'}
                  </div>
                  <div className="truncate text-[13.5px] text-fog">
                    {showcaseRelease ? showcaseRelease.artist.name : 'Soundloop Stüdyosu'}
                  </div>
                </div>
                <EqBars />
              </div>
              <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-[var(--sl-surface-2)]">
                <div className="h-full w-2/3 rounded-full bg-brand" />
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-[12px] text-mist tabular-nums">02:14 / 03:28</span>
                <Link
                  to={ctaHref}
                  aria-label="Dinlemeye başla"
                  className="sl-cta-glow grid h-[54px] w-[54px] place-items-center rounded-full bg-brand text-brand-ink transition-transform hover:scale-105"
                >
                  <Play className="ml-0.5 h-6 w-6" fill="currentColor" strokeWidth={0} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Özellik Izgarası */}
      <section id="kesfet" className="px-6 py-20 md:px-14">
        <div className="mx-auto max-w-[1180px]">
          <p className="text-[12px] font-semibold text-brand">Özellikler</p>
          <h2 className="mt-2 font-display text-[28px] leading-[1.08] font-normal tracking-[-0.025em] md:text-[40px]">
            Müziğin için tasarlanan her detay.
          </h2>

          <div className="mt-8 grid grid-cols-1 gap-[14px] sm:grid-cols-2 md:grid-cols-4 md:auto-rows-[165px]">
            {/* 2x2 Şimdi Çalıyor */}
            <div className="am-glass-sidebar relative flex flex-col justify-between overflow-hidden rounded-[22px] p-6 sm:col-span-2 md:row-span-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-brand">Sanatçı Stüdyosu & Katalog</span>
                <EqBars />
              </div>
              <div className="mt-8 flex items-end gap-4">
                <Cover spec={showcaseRelease?.cover ?? ABSTRACT_COVERS[2]} className="h-22 w-22 shrink-0 rounded-[14px] shadow-lg" />
                <div className="min-w-0">
                  <div className="font-display text-[20px] leading-tight font-medium tracking-[-0.02em]">
                    Sıfırdan Kendi Kataloğunu Kur
                  </div>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-fog">
                    MP3, WAV veya FLAC parçalarını, yüksek çözünürlüklü kapaklarını ve LRC sözlerini doğrudan yükle.
                  </p>
                </div>
              </div>
            </div>

            {/* 2x1 Cihaz Senkron */}
            <div className="sl-surface-card flex flex-col justify-between rounded-[20px] p-5 sm:col-span-2">
              <MonitorSmartphone className="h-6 w-6 text-brand" />
              <div>
                <div className="text-[17px] font-semibold tracking-[-0.01em]">Canlı FM Radyo & AutoDJ</div>
                <p className="mt-1 text-[13px] text-fog">Harici Icecast/AzuraCast yayınlarını bağla veya platform içi AutoDJ akışı oluştur.</p>
              </div>
            </div>

            {/* 1x1 16 EQ */}
            <div className="sl-surface-card flex flex-col justify-between rounded-[20px] p-5">
              <SlidersHorizontal className="h-6 w-6 text-brand" />
              <div>
                <div className="text-[17px] font-semibold tracking-[-0.01em]">16 EQ + 5 Bant</div>
                <p className="mt-1 text-[12.5px] text-fog">Web Audio tabanlı gerçek frekans şekillendirici.</p>
              </div>
            </div>

            {/* 1x1 Birlikte Dinle */}
            <div className="sl-surface-card flex flex-col justify-between rounded-[20px] p-5">
              <div className="flex -space-x-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-[12px] font-bold text-brand-ink ring-2 ring-deck">S</span>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-sky-500 text-[12px] font-bold text-white ring-2 ring-deck">L</span>
                <span className="grid h-8 w-8 place-items-center rounded-full bg-purple-500 text-[12px] font-bold text-white ring-2 ring-deck">P</span>
              </div>
              <div>
                <div className="text-[17px] font-semibold tracking-[-0.01em]">Birlikte Dinle</div>
                <p className="mt-1 text-[12.5px] text-fog">Anlık WebSocket senkronlu Jam odaları.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Senkronize Sözler Vitrini */}
      <section
        className="px-6 py-20 text-white md:px-14 md:py-26"
        style={{ background: 'linear-gradient(135deg, rgb(12, 18, 48) 0%, rgb(26, 16, 64) 55%, rgb(42, 18, 72) 100%)' }}
      >
        <div className="mx-auto grid max-w-[1180px] items-center gap-12 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-20">
          <div>
            <Cover
              spec={data?.sampleLyrics?.track.release.cover ?? ABSTRACT_COVERS[1]}
              className="w-full rounded-[18px] shadow-[0_30px_70px_rgba(0,0,0,0.55)]"
            />
            <div className="mt-5 h-[5px] w-full overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white transition-all duration-300" style={{ width: `${((activeLyric + 1) / sampleLrcLines.length) * 100}%` }} />
            </div>
            <div className="mt-5 flex items-center justify-center gap-5">
              <MicVocal className="h-5 w-5 text-white/60" />
              <button
                type="button"
                onClick={() => setActiveLyric((activeLyric + 1) % sampleLrcLines.length)}
                aria-label="Sonraki söz satırı"
                className="grid h-[54px] w-[54px] place-items-center rounded-full bg-white text-[#0c1230] shadow-lg transition-transform hover:scale-105"
              >
                <Pause className="h-6 w-6" fill="currentColor" strokeWidth={0} />
              </button>
              <Radio className="h-5 w-5 text-white/60" />
            </div>
          </div>

          <div>
            <p className="text-[12.5px] font-semibold text-[#4ade80]">Sözlerle birlikte · senkron</p>
            <div className="mt-4 space-y-3">
              {sampleLrcLines.map((line, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveLyric(i)}
                  className={cn(
                    'block w-full text-left text-[22px] leading-[1.25] font-semibold tracking-[-0.015em] transition-all duration-300 md:text-[30px]',
                    i === activeLyric ? 'translate-x-1 text-white' : 'text-white/30 hover:text-white/65',
                  )}
                >
                  {line}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Jam Oturumu Bölümü */}
      <section className="px-6 py-20 md:px-14 md:py-26">
        <div className="mx-auto grid max-w-[1180px] items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <div>
            <p className="text-[12px] font-semibold text-brand">Jam oturumu</p>
            <h2 className="mt-2.5 font-display text-[32px] leading-[1.06] font-normal tracking-[-0.025em] md:text-[44px]">
              Arkadaşlarınla aynı saniyede buluş.
            </h2>
            <p className="mt-4 max-w-[480px] text-[16px] leading-[1.65] text-fog">
              Davet kodunu paylaş, odayı aç ve müziği birlikte yönetin. Şarkı değiştiğinde veya ileri sarıldığında odadaki herkes anında senkronize olur.
            </p>
            <Link
              to={session?.characterId ? '/jam' : ctaHref}
              className="sl-cta-glow mt-7 inline-flex h-[48px] items-center gap-2.5 rounded-[13px] bg-brand px-6 text-[14.5px] font-semibold text-brand-ink transition-transform hover:scale-[1.02] hover:bg-brand-hi"
            >
              <Headphones className="h-4.5 w-4.5" />
              Jam Oturumu Başlat
            </Link>
          </div>

          <div className="sl-surface-card rounded-[24px] p-6 md:p-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="grid h-16 w-16 place-items-center rounded-full bg-linear-to-br from-brand to-emerald-700 font-display text-[20px] font-semibold text-brand-ink ring-2 ring-brand ring-offset-2 ring-offset-deck">
                  SL
                </div>
                <div className="grid h-16 w-16 place-items-center rounded-full bg-linear-to-br from-indigo-500 to-purple-700 font-display text-[20px] font-semibold text-white">
                  DJ
                </div>
              </div>
              <EqBars className="h-5" />
            </div>
            <p className="mt-6 text-[12.5px] font-semibold text-fog">Oda davet kodu</p>
            <div className="mt-2 flex h-[52px] items-center justify-between rounded-[12px] border border-line bg-night px-4 font-mono text-[16px] font-bold tracking-[0.18em]">
              <span>
                SLP-7K4M<span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-brand align-middle" />
              </span>
              <span className="font-sans text-[12px] font-semibold tracking-normal text-brand">Canlı Senkron</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Adımda Başlangıç */}
      <section className="border-t border-line px-6 py-20 md:px-14">
        <div className="mx-auto max-w-[1180px]">
          <h2 className="font-display text-[28px] leading-[1.1] font-normal tracking-[-0.025em] md:text-[38px]">Üç adımda akışa katıl.</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
            {[
              { n: '01', t: 'Hesabını ve karakterini aç', d: 'Saniyeler içinde kayıt ol veya GTA World OAuth ile bağlan; karakter profilini oluştur.' },
              { n: '02', t: 'Müziğini yükle ya da keşfet', d: 'Sanatçı Stüdyosu ile albümlerini, kapaklarını ve LRC sözlerini yayımla veya listeleri keşfet.' },
              { n: '03', t: 'Canlı radyo ve Jam ile paylaş', d: 'FM frekanslarına bağlan, 16 EQ ile sesini ayarla ve Jam odalarında birlikte dinle.' },
            ].map((s) => (
              <div key={s.n}>
                <div className="font-display text-[15px] font-medium text-brand">{s.n}</div>
                <div className="my-3 h-px w-full bg-line" />
                <h3 className="text-[19px] font-semibold tracking-[-0.01em]">{s.t}</h3>
                <p className="mt-2 text-[14.5px] leading-[1.6] text-fog">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SSS */}
      <section className="px-6 py-20 md:px-14">
        <div className="mx-auto max-w-[820px]">
          <h2 className="mb-8 font-display text-[28px] leading-[1.08] font-normal tracking-[-0.025em] md:text-[40px]">Sık sorulan sorular</h2>
          <div className="divide-y divide-line border-y border-line">
            {FAQS.map((item, i) => {
              const open = openFaq === i
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : i)}
                    className="flex w-full items-center justify-between gap-4 py-5 text-left text-[16px] font-semibold tracking-[-0.01em] transition-colors hover:text-brand"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={cn('h-5 w-5 shrink-0 text-fog transition-transform duration-300', open && 'rotate-180 text-brand')} />
                  </button>
                  <div className={cn('grid transition-[grid-template-rows] duration-300', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                    <div className="overflow-hidden">
                      <p className="pb-5 text-[14.5px] leading-[1.65] text-fog">{item.a}</p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Son Çağrı Paneli */}
      <section className="px-6 pb-20 md:px-14">
        <div className="am-glass-sidebar relative mx-auto max-w-[1180px] overflow-hidden rounded-[28px] px-6 py-16 text-center md:px-12">
          <div
            className="pointer-events-none absolute inset-0 -z-10 opacity-15"
            style={{ background: 'radial-gradient(circle at 50% 0%, var(--sl-accent), transparent 70%)' }}
          />
          <Disc3 className="mx-auto h-10 w-10 text-brand" />
          <h2 className="mx-auto mt-4 max-w-[18ch] font-display text-[32px] leading-[1.05] font-normal tracking-[-0.025em] md:text-[46px]">
            Müziğin yeni sahnesi hazır.
          </h2>
          <p className="mx-auto mt-3 max-w-[440px] text-[15.5px] text-fog">
            Hemen giriş yap, ilk sanatçı yayınını yükle veya şehrin ritmine katıl.
          </p>
          <Link
            to={ctaHref}
            className="sl-cta-glow mt-8 inline-flex h-[52px] items-center justify-center rounded-[14px] bg-brand px-9 text-[15px] font-semibold text-brand-ink transition-transform hover:scale-[1.02] hover:bg-brand-hi"
          >
            {ctaLabel}
          </Link>
        </div>
      </section>

      {/* Alt Bilgi */}
      <footer className="border-t border-line px-6 py-7 text-[12px] text-mist md:px-14">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4">
          <span>© {new Date().getFullYear()} {APP_NAME}</span>
          <div className="flex items-center gap-5">
            <a href="#kesfet" className="hover:text-paper">Özellikler</a>
            <Link to={ctaHref} className="hover:text-paper">Giriş Yap</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
