/** Soundloop.app tarzı 2 adımlı giriş ("GTA World ile Devam Et") ve karakter seçimi. */
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Disc3, LoaderCircle } from 'lucide-react'
import { api } from '../api'
import { auth } from '../auth'
import { useSession } from '../auth/useSession'
import { APP_NAME, IS_PROTOTYPE } from '../config'
import { cn } from '../lib/cn'
import { Avatar, Cover, Logo } from '../ui/art'
import { ThemeToggle } from '../ui/controls'
import { useDocumentTitle } from '../ui/page'

/** Soundloop.app/login arka planındaki eğik, bulanık ve sonsuz akan albüm kapağı duvarı. */
function AlbumWall() {
  const { data } = useQuery({ queryKey: ['showcase'], queryFn: () => api.getShowcase(), staleTime: Infinity })
  const covers = data ?? []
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
          const doubled = col.length > 0 ? [...col, ...col, ...col, ...col] : []
          return (
            <div key={ci} className={cn('min-w-0 flex-1', ci % 2 === 1 && '-mt-24')}>
              <div className={cn('flex flex-col gap-[14px]', ci % 2 === 0 ? 'sl-wall-up' : 'sl-wall-down')}>
                {doubled.map((r, i) => (
                  <Cover key={`${r.id}-${ci}-${i}`} spec={r.cover} className="w-full rounded-[18px]" />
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
            'radial-gradient(65% 65% at 50% 50%, rgba(7, 8, 10, 0.35) 0%, rgba(7, 8, 10, 0.82) 100%), radial-gradient(50% 60% at 68% 0%, rgba(34, 197, 94, 0.14), transparent 70%)',
        }}
      />
    </div>
  )
}

export function LoginPage() {
  useDocumentTitle('Giriş')
  const session = useSession()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  if (session?.characterId) return <Navigate to="/" replace />
  if (session) return <Navigate to="/giris/karakter" replace />

  const login = async () => {
    setBusy(true)
    await auth.login()
    navigate('/giris/karakter')
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-y-auto bg-[#07080a] px-4 py-12 text-[#f4f4f6]">
      <AlbumWall />

      <div className="fixed top-5 right-5 z-20">
        <ThemeToggle className="border-white/15 bg-white/10 text-white/80 hover:border-white/25 hover:bg-white/16 hover:text-white" />
      </div>

      <div className="am-rise relative z-10 w-full max-w-[420px] overflow-hidden rounded-[22px] border border-white/[0.08] bg-[#141519]/76 px-8 pt-9 pb-7 text-center shadow-[0_30px_80px_rgba(0,0,0,0.65)] backdrop-blur-[28px] backdrop-saturate-150">
        <div className="flex justify-center">
          <Logo size="lg" glow />
        </div>

        <div className="mt-5">
          <span className="inline-flex items-center rounded-full border border-white/20 bg-white/12 px-3 py-1 text-[11px] font-bold tracking-[0.01em] text-white/85">
            1 / 2 adım
          </span>
        </div>

        <h1 className="mt-4 font-display text-[26px] leading-[1.12] font-medium tracking-[-0.025em] text-white">Tekrar hoş geldin</h1>
        <p className="mx-auto mt-2.5 max-w-[320px] text-[13.5px] leading-[1.55] text-white/70">
          Müzik kütüphanene devam etmek için {APP_NAME} hesabınla giriş yap, şehrin sesini tek bir akışta yakala!
        </p>

        <button
          onClick={login}
          disabled={busy}
          className="mt-6 inline-flex h-[48px] w-full items-center justify-center gap-2.5 rounded-[12px] bg-[#22c55e] px-5 text-[14.5px] font-bold tracking-[-0.01em] text-[#03140a] shadow-[0_10px_30px_rgba(34,197,94,0.35),inset_0_1px_0_rgba(255,255,255,0.32)] transition-[transform,background-color,filter] duration-150 hover:bg-[#2fd26b] hover:brightness-[1.03] active:scale-[0.98] disabled:opacity-75"
        >
          {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Disc3 className="h-5 w-5" />}
          {busy ? "GTA World'e bağlanılıyor…" : 'GTA World ile Devam Et'}
        </button>

        <p className="mx-auto mt-4 max-w-[330px] text-[11.5px] leading-[1.5] text-white/55">
          Giriş <span className="font-semibold text-[#4ade80]">GTA World</span> hesabınla yapılır; şifren bu sitede hiç girilmez. Her karakterin kütüphanesi ve aboneliği ayrıdır.
        </p>

        {IS_PROTOTYPE && (
          <p className="mt-3 border-t border-white/[0.08] pt-3 text-[11px] leading-snug text-white/45">
            Tasarım prototipi: giriş sahte çalışır, şarkılar uydurmadır ve sesler tarayıcıda üretilir.
          </p>
        )}
      </div>

      <p className="relative z-10 mt-6 text-[11px] font-medium tracking-[0.04em] text-white/55">{APP_NAME}</p>
    </div>
  )
}

export function CharacterSelectPage() {
  useDocumentTitle('Karakter seç')
  const session = useSession()
  const navigate = useNavigate()
  const [picking, setPicking] = useState<string | null>(null)
  const { data: characters, isLoading } = useQuery({
    queryKey: ['characters', session?.account.id],
    queryFn: () => auth.listCharacters(),
    enabled: !!session,
  })
  if (!session) return <Navigate to="/giris" replace />

  const pick = async (id: string) => {
    setPicking(id)
    await auth.selectCharacter(id)
    navigate('/', { replace: true })
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-y-auto bg-[#07080a] px-4 py-12 text-[#f4f4f6]">
      <AlbumWall />

      <div className="fixed top-5 right-5 z-20">
        <ThemeToggle className="border-white/15 bg-white/10 text-white/80 hover:border-white/25 hover:bg-white/16 hover:text-white" />
      </div>

      <div className="am-rise relative z-10 w-full max-w-4xl rounded-[26px] border border-white/[0.08] bg-[#141519]/78 p-6 shadow-[0_30px_80px_rgba(0,0,0,0.65)] backdrop-blur-[28px] backdrop-saturate-150 md:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Logo glow />
          <span className="inline-flex items-center rounded-full border border-white/20 bg-white/12 px-3 py-1 text-[11px] font-bold text-white/85">
            2 / 2 adım
          </span>
        </div>

        <h1 className="mt-7 font-display text-[26px] leading-[1.08] font-medium tracking-[-0.025em] text-white md:text-[36px]">Hangi karakterle dinliyorsun?</h1>
        <p className="mt-2.5 text-[14.5px] text-white/65">
          <span className="font-semibold text-white">{session.account.username}</span> hesabındaki karakterler. Çalma listeleri, beğeniler ve abonelik karaktere bağlıdır.
        </p>

        <ul className="mt-8 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {isLoading &&
            [0, 1, 2].map((i) => (
              <li key={i} className="skeleton h-[116px] rounded-[20px]" />
            ))}
          {characters?.map((c) => (
            <li key={c.id}>
              <button
                onClick={() => pick(c.id)}
                disabled={!!picking}
                className="group flex h-full w-full items-center gap-3.5 rounded-[20px] border border-white/[0.08] bg-white/[0.045] p-4 text-left transition-[background-color,border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-[#22c55e]/50 hover:bg-white/[0.08] hover:shadow-[0_0_0_1px_rgba(34,197,94,0.22),0_12px_30px_rgba(0,0,0,0.4)] active:scale-[0.99] disabled:opacity-60"
              >
                <Avatar name={c.name} palette={c.palette} seed={c.id} className="h-[68px] w-[68px] shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-[17px] leading-tight font-medium tracking-[-0.02em] text-white">{c.name}</span>
                  <span className="mt-1 block text-[13px] text-white/60">{c.district}</span>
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
            </li>
          ))}
        </ul>

        <div className="mt-8 flex items-center justify-between border-t border-white/[0.08] pt-5">
          <button
            onClick={async () => {
              await auth.logout()
              navigate('/giris', { replace: true })
            }}
            className="text-[13.5px] font-semibold text-white/65 underline-offset-4 transition-colors hover:text-white hover:underline"
          >
            Başka bir GTA World hesabıyla giriş yap
          </button>
          <span className="text-[11.5px] text-white/40">{APP_NAME}</span>
        </div>
      </div>
    </div>
  )
}
