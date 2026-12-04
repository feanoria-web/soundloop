/**
 * Soundloop.app 2 adımlı gerçek kimlik doğrulama:
 * 1 / 2 adım: Giriş Yap / Kayıt Ol + GTA World UCP OAuth (ilk kayıt olan hesap otomatik Admin olur)
 * 2 / 2 adım: Karakter Seçimi, Yeni Karakter Oluşturma (avatar yükleme + palet) ve Karakter Düzenleme
 */
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Disc3, ImagePlus, LoaderCircle, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { api } from '../api'
import type { CoverPattern, Palette } from '../api/types'
import { auth, type CharacterSummary } from '../auth'
import { useSession } from '../auth/useSession'
import { APP_NAME } from '../config'
import { cn } from '../lib/cn'
import { fmtMoney } from '../lib/format'
import { Avatar, Cover, Logo } from '../ui/art'
import { Button, Field, TextArea, TextInput, ThemeToggle } from '../ui/controls'
import { useDocumentTitle } from '../ui/page'
import { toast } from '../ui/uiStore'

const FALLBACK_COVERS: Array<{ pattern: CoverPattern; palette: Palette; seed: string }> = [
  { pattern: 'sun', palette: ['#22c55e', '#0ea5e9', '#091510'], seed: 'w-1' },
  { pattern: 'rings', palette: ['#a855f7', '#ec4899', '#160b24'], seed: 'w-2' },
  { pattern: 'wave', palette: ['#38bdf8', '#22c55e', '#0a1622'], seed: 'w-3' },
  { pattern: 'blob', palette: ['#f43f5e', '#fb923c', '#210c14'], seed: 'w-4' },
  { pattern: 'grid', palette: ['#2dd4bf', '#6366f1', '#0c1326'], seed: 'w-5' },
  { pattern: 'arch', palette: ['#facc15', '#22c55e', '#17190c'], seed: 'w-6' },
]

const CHAR_PALETTES: Palette[] = [
  ['#22c55e', '#16a34a', '#07140c'],
  ['#38bdf8', '#6366f1', '#0c1326'],
  ['#f43f5e', '#fb923c', '#220c12'],
  ['#a855f7', '#ec4899', '#190d24'],
  ['#eab308', '#14b8a6', '#181a0e'],
  ['#f97316', '#ef4444', '#21100b'],
]

function AlbumWall() {
  const { data } = useQuery({ queryKey: ['showcase'], queryFn: () => api.getShowcase(), staleTime: 60_000 })
  const covers = data && data.length >= 5 ? data.map((r) => r.cover) : [...(data?.map((r) => r.cover) ?? []), ...FALLBACK_COVERS]
  const columns = [0, 1, 2, 3, 4].map((c) => covers.filter((_, i) => i % 5 === c))
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden bg-[#07080a]" aria-hidden>
      <style>{`
        @keyframes sl-wall-up { from { transform: translate3d(0, 0, 0) } to { transform: translate3d(0, -50%, 0) } }
        @keyframes sl-wall-down { from { transform: translate3d(0, -50%, 0) } to { transform: translate3d(0, 0, 0) } }
        .sl-wall-up { animation: sl-wall-up 54s linear infinite }
        .sl-wall-down { animation: sl-wall-down 62s linear infinite }
      `}</style>
      <div className="absolute -inset-24 flex rotate-[-6deg] scale-[1.18] gap-[14px] opacity-[0.28] blur-[2.5px]">
        {columns.map((col, ci) => {
          const doubled = col.length > 0 ? [...col, ...col, ...col, ...col] : FALLBACK_COVERS
          return (
            <div key={ci} className={cn('min-w-0 flex-1', ci % 2 === 1 && '-mt-24')}>
              <div className={cn('flex flex-col gap-[14px]', ci % 2 === 0 ? 'sl-wall-up' : 'sl-wall-down')}>
                {doubled.map((cov, i) => (
                  <Cover key={`${cov.seed}-${ci}-${i}`} spec={cov} className="w-full rounded-[18px]" />
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(65% 65% at 50% 50%, rgba(7, 8, 10, 0.35) 0%, rgba(7, 8, 10, 0.84) 100%), radial-gradient(50% 60% at 68% 0%, rgba(34, 197, 94, 0.14), transparent 70%)',
        }}
      />
    </div>
  )
}

export function LoginPage() {
  useDocumentTitle('Giriş')
  const session = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { data: status } = useQuery({ queryKey: ['authStatus'], queryFn: () => auth.fetchStatus() })

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (status && !status.hasAnyAccount) {
      setMode('register')
    }
  }, [status])

  useEffect(() => {
    const oauthToken = params.get('oauth_token')
    const oauthErr = params.get('error')
    if (oauthErr) {
      setError('GTA World bağlantısı tamamlanamadı. Lütfen tekrar dene.')
    }
    if (oauthToken) {
      setBusy(true)
      auth
        .consumeOAuthToken(oauthToken)
        .then((sess) => {
          if (sess?.characterId) navigate('/', { replace: true })
          else if (sess) navigate('/giris/karakter', { replace: true })
        })
        .catch((e) => setError(e instanceof Error ? e.message : 'Oturum doğrulanamadı'))
        .finally(() => setBusy(false))
    }
  }, [params, navigate])

  if (session?.characterId) return <Navigate to="/" replace />
  if (session) return <Navigate to="/giris/karakter" replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const sess =
        mode === 'register'
          ? await auth.register({ username, email: email || undefined, password })
          : await auth.login({ username, password })
      if (sess.characterId) navigate('/', { replace: true })
      else navigate('/giris/karakter', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş yapılamadı.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative flex h-dvh flex-col items-center justify-center overflow-y-auto bg-[#07080a] px-4 py-10 text-[#f4f4f6]">
      <AlbumWall />

      <div className="fixed top-5 right-5 z-20 flex items-center gap-2.5">
        <Link to="/tanitim" className="rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[12.5px] font-semibold text-white/85 backdrop-blur-md hover:bg-white/16">
          Tanıtım
        </Link>
        <ThemeToggle className="border-white/15 bg-white/10 text-white/80 hover:border-white/25 hover:bg-white/16 hover:text-white" />
      </div>

      <div className="am-rise relative z-10 w-full max-w-[430px] overflow-hidden rounded-[22px] border border-white/[0.08] bg-[#141519]/80 px-7 pt-8 pb-7 text-center shadow-[0_30px_80px_rgba(0,0,0,0.65)] backdrop-blur-[28px] backdrop-saturate-150 sm:px-8">
        <div className="flex justify-center">
          <Link to="/tanitim" aria-label={APP_NAME}>
            <Logo size="lg" glow />
          </Link>
        </div>

        <div className="mt-4">
          <span className="inline-flex items-center rounded-full border border-white/20 bg-white/12 px-3 py-1 text-[11px] font-bold tracking-[0.01em] text-white/85">
            1 / 2 adım
          </span>
        </div>

        <h1 className="mt-3.5 font-display text-[24px] leading-[1.12] font-medium tracking-[-0.025em] text-white">
          {mode === 'register' ? 'Hesabını oluştur' : 'Tekrar hoş geldin'}
        </h1>
        <p className="mx-auto mt-2 max-w-[330px] text-[13px] leading-[1.5] text-white/68">
          Müzik kütüphanene devam etmek için {APP_NAME} hesabınla giriş yap veya yeni hesap aç.
        </p>

        {status && !status.hasAnyAccount && (
          <div className="mt-4 flex items-start gap-2.5 rounded-[14px] border border-[#22c55e]/35 bg-[#22c55e]/12 px-3.5 py-2.5 text-left text-[12px] leading-snug text-[#86efac]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#22c55e]" />
            <span>
              <strong>İlk kurulum:</strong> Oluşturacağın bu ilk hesap otomatik olarak <strong>Yönetici (Admin)</strong> yetkisi alır.
            </span>
          </div>
        )}

        {/* Giriş / Kayıt Sekmesi */}
        <div className="mt-5 grid grid-cols-2 rounded-[12px] border border-white/10 bg-white/[0.05] p-1 text-[13px] font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError(null)
            }}
            className={cn('rounded-[9px] py-2 transition-colors', mode === 'login' ? 'bg-white text-[#07080a]' : 'text-white/70 hover:text-white')}
          >
            Giriş Yap
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError(null)
            }}
            className={cn('rounded-[9px] py-2 transition-colors', mode === 'register' ? 'bg-white text-[#07080a]' : 'text-white/70 hover:text-white')}
          >
            Kayıt Ol
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3 text-left">
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-white/80" htmlFor="auth-user">
              {mode === 'login' ? 'Kullanıcı adı veya e-posta' : 'Kullanıcı adı'}
            </label>
            <input
              id="auth-user"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={mode === 'login' ? 'kullanici_adi' : 'En az 3 karakter'}
              className="h-[44px] w-full rounded-[12px] border border-white/12 bg-white/[0.06] px-3.5 text-[14px] text-white placeholder:text-white/35 outline-none focus:border-[#22c55e] focus:ring-2 focus:ring-[#22c55e]/25"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-white/80" htmlFor="auth-email">
                E-posta <span className="font-normal text-white/45">(isteğe bağlı)</span>
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@alanadi.com"
                className="h-[44px] w-full rounded-[12px] border border-white/12 bg-white/[0.06] px-3.5 text-[14px] text-white placeholder:text-white/35 outline-none focus:border-[#22c55e] focus:ring-2 focus:ring-[#22c55e]/25"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-[12px] font-semibold text-white/80" htmlFor="auth-pass">
              Şifre
            </label>
            <input
              id="auth-pass"
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="En az 6 karakter"
              className="h-[44px] w-full rounded-[12px] border border-white/12 bg-white/[0.06] px-3.5 text-[14px] text-white placeholder:text-white/35 outline-none focus:border-[#22c55e] focus:ring-2 focus:ring-[#22c55e]/25"
            />
          </div>

          {error && <p className="rounded-[10px] bg-live/15 px-3 py-2 text-[12.5px] font-medium text-[#ff8078]">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="mt-1 inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#22c55e] px-5 text-[14.5px] font-bold tracking-[-0.01em] text-[#03140a] shadow-[0_10px_30px_rgba(34,197,94,0.35),inset_0_1px_0_rgba(255,255,255,0.32)] transition-[transform,background-color,filter] duration-150 hover:bg-[#2fd26b] hover:brightness-[1.03] active:scale-[0.98] disabled:opacity-70"
          >
            {busy && <LoaderCircle className="h-4.5 w-4.5 animate-spin" />}
            {mode === 'register' ? 'Kayıt Ol ve Devam Et' : 'Giriş Yap'}
          </button>
        </form>

        {status?.gtawEnabled && (
          <>
            <div className="my-4 flex items-center gap-3 text-[11.5px] text-white/40">
              <span className="h-px flex-1 bg-white/10" />
              veya
              <span className="h-px flex-1 bg-white/10" />
            </div>
            <button
              type="button"
              onClick={() => auth.startGtawOAuth()}
              className="inline-flex h-[44px] w-full items-center justify-center gap-2.5 rounded-[12px] border border-white/15 bg-white/[0.07] px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-white/[0.12]"
            >
              <Disc3 className="h-4.5 w-4.5 text-[#22c55e]" />
              GTA World ile Devam Et
            </button>
          </>
        )}

        <p className="mt-4 text-[11px] leading-[1.5] text-white/50">
          Her hesabın altında birden fazla karakter oluşturabilirsin; kütüphane ve sanatçı profili karaktere özeldir.
        </p>
      </div>

      <p className="relative z-10 mt-5 text-[11px] font-medium tracking-[0.04em] text-white/50">{APP_NAME}</p>
    </div>
  )
}

export function CharacterSelectPage() {
  useDocumentTitle('Karakter seç')
  const session = useSession()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [picking, setPicking] = useState<string | null>(null)
  const [editing, setEditing] = useState<CharacterSummary | 'new' | null>(null)

  const [name, setName] = useState('')
  const [district, setDistrict] = useState('')
  const [bio, setBio] = useState('')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [palette, setPalette] = useState<Palette>(CHAR_PALETTES[0])
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  const { data: characters, isLoading } = useQuery({
    queryKey: ['characters', session?.account.id],
    queryFn: () => auth.listCharacters(),
    enabled: !!session,
  })

  useEffect(() => {
    if (characters && characters.length === 0 && editing === null) {
      setEditing('new')
    }
  }, [characters, editing])

  if (!session) return <Navigate to="/giris" replace />

  const openEditor = (target: CharacterSummary | 'new') => {
    if (target === 'new') {
      setName('')
      setDistrict('Vinewood')
      setBio('')
      setAvatarUrl(null)
      setPalette(CHAR_PALETTES[0])
    } else {
      setName(target.name)
      setDistrict(target.district)
      setBio(target.bio ?? '')
      setAvatarUrl(target.avatarUrl ?? null)
      setPalette(target.palette)
    }
    setEditing(target)
  }

  const pick = async (id: string) => {
    setPicking(id)
    try {
      await auth.selectCharacter(id)
      navigate('/', { replace: true })
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Karakter seçilemedi', { tone: 'error' })
      setPicking(null)
    }
  }

  const saveCharacter = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    try {
      if (editing === 'new') {
        const created = await auth.createCharacter({ name, district, bio, avatarUrl, palette })
        await qc.invalidateQueries({ queryKey: ['characters'] })
        setEditing(null)
        await pick(created.id)
      } else if (editing) {
        await auth.updateCharacter(editing.id, { name, district, bio, avatarUrl, palette })
        await qc.invalidateQueries({ queryKey: ['characters'] })
        setEditing(null)
        toast('Karakter güncellendi')
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Karakter kaydedilemedi', { tone: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const removeCharacter = async (c: CharacterSummary) => {
    if (!window.confirm(`${c.name} karakterini kalıcı olarak silmek istediğine emin misin?`)) return
    try {
      await auth.deleteCharacter(c.id)
      await qc.invalidateQueries({ queryKey: ['characters'] })
      toast('Karakter silindi')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Silinemedi', { tone: 'error' })
    }
  }

  return (
    <div className="relative flex h-dvh flex-col items-center justify-center overflow-y-auto bg-[#07080a] px-4 py-10 text-[#f4f4f6]">
      <AlbumWall />

      <div className="fixed top-5 right-5 z-20">
        <ThemeToggle className="border-white/15 bg-white/10 text-white/80 hover:border-white/25 hover:bg-white/16 hover:text-white" />
      </div>

      <div className="am-rise relative z-10 my-auto w-full max-w-4xl rounded-[26px] border border-white/[0.08] bg-[#141519]/82 p-6 shadow-[0_30px_80px_rgba(0,0,0,0.65)] backdrop-blur-[28px] backdrop-saturate-150 md:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Logo glow />
          <div className="flex items-center gap-2">
            {session.account.role === 'admin' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#22c55e]/18 px-3 py-1 text-[11px] font-bold text-[#4ade80]">
                <ShieldCheck className="h-3.5 w-3.5" /> Yönetici Hesabı
              </span>
            )}
            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/12 px-3 py-1 text-[11px] font-bold text-white/85">
              2 / 2 adım
            </span>
          </div>
        </div>

        {editing ? (
          <form onSubmit={saveCharacter} className="mt-7">
            <h1 className="font-display text-[24px] leading-[1.08] font-medium tracking-[-0.025em] text-white md:text-[32px]">
              {editing === 'new' ? 'Yeni karakter oluştur' : `${editing.name} karakterini düzenle`}
            </h1>
            <p className="mt-2 text-[14px] text-white/65">
              Çalma listelerin, takip ettiklerin ve sanatçı stüdyosu profilin bu karaktere bağlanır.
            </p>

            <div className="mt-6 grid gap-6 md:grid-cols-[180px_minmax(0,1fr)]">
              <div className="flex flex-col items-center gap-3">
                <Avatar name={name || 'SL'} palette={palette} seed={name || 'yeni'} imageUrl={avatarUrl ?? undefined} className="h-36 w-36 shadow-xl" />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[12.5px] font-semibold text-white hover:bg-white/16">
                  <ImagePlus className="h-4 w-4 text-[#22c55e]" />
                  {uploading ? 'Yükleniyor…' : 'Fotoğraf Yükle'}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      if (!f) return
                      setUploading(true)
                      try {
                        const up = await api.uploadImage(f)
                        setAvatarUrl(up.url)
                      } catch (err) {
                        toast(err instanceof Error ? err.message : 'Görsel yüklenemedi', { tone: 'error' })
                      } finally {
                        setUploading(false)
                      }
                    }}
                  />
                </label>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {CHAR_PALETTES.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setPalette(p)
                        setAvatarUrl(null)
                      }}
                      aria-label={`Renk paleti ${idx + 1}`}
                      className={cn('h-6 w-6 rounded-full ring-offset-2 ring-offset-[#141519]', palette === p && !avatarUrl ? 'ring-2 ring-[#22c55e]' : '')}
                      style={{ background: `linear-gradient(135deg, ${p[0]}, ${p[1]})` }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Karakter adı" htmlFor="ch-name">
                    <TextInput id="ch-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn. Deniz Arslan" maxLength={48} />
                  </Field>
                  <Field label="Bölge / Semt" htmlFor="ch-dist">
                    <TextInput id="ch-dist" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Örn. Vinewood, Davis" maxLength={48} />
                  </Field>
                </div>
                <Field label="Kısa biyografi" htmlFor="ch-bio">
                  <TextArea id="ch-bio" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Profilinde görünecek kısa tanıtım…" maxLength={280} />
                </Field>
                <div className="mt-2 flex flex-wrap gap-3">
                  <Button variant="primary" size="lg" type="submit" disabled={saving || uploading}>
                    {saving ? 'Kaydediliyor…' : editing === 'new' ? 'Karakteri Oluştur ve Başla' : 'Değişiklikleri Kaydet'}
                  </Button>
                  {characters && characters.length > 0 && (
                    <Button variant="ghost" type="button" onClick={() => setEditing(null)}>
                      Vazgeç
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </form>
        ) : (
          <>
            <div className="mt-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-[26px] leading-[1.08] font-medium tracking-[-0.025em] text-white md:text-[34px]">
                  Hangi karakterle dinliyorsun?
                </h1>
                <p className="mt-2 text-[14.5px] text-white/65">
                  <span className="font-semibold text-white">{session.account.username}</span> hesabındaki karakterler.
                </p>
              </div>
              <Button variant="primary" size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => openEditor('new')}>
                Yeni karakter ekle
              </Button>
            </div>

            <ul className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {isLoading && [0, 1, 2].map((i) => <li key={i} className="skeleton h-[116px] rounded-[20px]" />)}
              {characters?.map((c) => (
                <li key={c.id} className="group relative">
                  <button
                    onClick={() => pick(c.id)}
                    disabled={!!picking}
                    className="flex h-full w-full items-center gap-3.5 rounded-[20px] border border-white/[0.08] bg-white/[0.045] p-4 text-left transition-[background-color,border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-[#22c55e]/50 hover:bg-white/[0.08] hover:shadow-[0_0_0_1px_rgba(34,197,94,0.22),0_12px_30px_rgba(0,0,0,0.4)] disabled:opacity-60"
                  >
                    <Avatar name={c.name} palette={c.palette} seed={c.id} imageUrl={c.avatarUrl} className="h-[66px] w-[66px] shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-[16.5px] leading-tight font-medium tracking-[-0.02em] text-white">{c.name}</span>
                      <span className="mt-0.5 block truncate text-[12.5px] text-white/60">
                        {c.district || 'Los Santos'} {c.balance !== undefined ? `· ${fmtMoney(c.balance)}` : ''}
                      </span>
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-bold', c.isPremium ? 'bg-gold/20 text-gold ring-1 ring-inset ring-gold/35' : 'bg-white/10 text-white/70')}>
                          {c.planName}
                        </span>
                        {c.artistName && <span className="rounded-full bg-[#22c55e]/18 px-2.5 py-0.5 text-[11px] font-bold text-[#4ade80]">Sanatçı: {c.artistName}</span>}
                      </span>
                    </span>
                    {picking === c.id ? (
                      <LoaderCircle className="h-5 w-5 shrink-0 animate-spin text-[#22c55e]" />
                    ) : (
                      <ArrowRight className="h-5 w-5 shrink-0 text-white/40 transition-transform group-hover:translate-x-0.5 group-hover:text-[#22c55e]" />
                    )}
                  </button>
                  <div className="absolute top-2.5 right-2.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        openEditor(c)
                      }}
                      title="Karakteri düzenle"
                      className="grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white/75 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        void removeCharacter(c)
                      }}
                      title="Karakteri sil"
                      className="grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white/75 hover:text-live"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="mt-8 flex items-center justify-between border-t border-white/[0.08] pt-5">
          <button
            type="button"
            onClick={async () => {
              await auth.logout()
              navigate('/giris', { replace: true })
            }}
            className="text-[13.5px] font-semibold text-white/65 underline-offset-4 transition-colors hover:text-white hover:underline"
          >
            Oturumu kapat / Başka hesaba geç
          </button>
          <span className="text-[11.5px] text-white/40">{APP_NAME}</span>
        </div>
      </div>
    </div>
  )
}
