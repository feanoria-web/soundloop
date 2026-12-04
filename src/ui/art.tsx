/**
 * Üretilen görseller: kapaklar, sanatçı ve karakter avatarları, sanatçı başlık görseli,
 * istasyon kartları ve Soundloop birleşik wordmark logosu. Hiçbir dış görsel indirilmez; her şey SVG.
 */
import { useId, type ReactNode } from 'react'
import { ListMusic } from 'lucide-react'
import type { CoverSpec, Palette, PlaylistDTO } from '../api/types'
import { APP_NAME } from '../config'
import { cn } from '../lib/cn'
import { hash, rng } from '../lib/seed'

type R = () => number

function useUid() {
  return useId().replace(/[^a-zA-Z0-9_-]/g, '')
}

function hasRadiusClass(cls?: string) {
  return cls ? /\brounded(-|\b)/.test(cls) : false
}

/* ---------- Kapak desenleri ---------- */

function Sun({ p, r, uid, grid }: { p: Palette; r: R; uid: string; grid?: boolean }) {
  const [a, b, c] = p
  const cy = grid ? 44 : 54 + r() * 6
  const rad = grid ? 20 : 24 + r() * 6
  const horizon = grid ? 58 : 72
  return (
    <>
      <defs>
        <linearGradient id={`${uid}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
        <linearGradient id={`${uid}o`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
        <mask id={`${uid}m`}>
          <rect width="100" height="100" fill="white" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x="0" y={cy + 1 + i * 4.4} width="100" height={0.7 + i * 0.75} fill="black" />
          ))}
        </mask>
      </defs>
      <rect width="100" height="100" fill={`url(#${uid}s)`} />
      <circle cx="50" cy={cy} r={rad} fill={`url(#${uid}o)`} mask={`url(#${uid}m)`} />
      <rect y={horizon} width="100" height={100 - horizon} fill={c} />
      {grid ? (
        <g stroke={a} strokeWidth="0.45" opacity="0.85">
          {Array.from({ length: 9 }, (_, i) => {
            const y = horizon + Math.pow(i / 8, 1.9) * (100 - horizon)
            return <line key={`h${i}`} x1="0" x2="100" y1={y} y2={y} />
          })}
          {Array.from({ length: 13 }, (_, i) => {
            const x = -40 + i * 15
            return <line key={`v${i}`} x1="50" y1={horizon} x2={x} y2="100" />
          })}
        </g>
      ) : (
        <g fill={a} opacity="0.75">
          {[0, 1, 2, 3, 4].map((i) => {
            const w = rad * 1.6 - i * 7
            return <rect key={i} x={50 - w / 2} y={horizon + 4 + i * 5} width={Math.max(4, w)} height="1.4" rx="0.7" />
          })}
        </g>
      )}
    </>
  )
}

function Rings({ p, r }: { p: Palette; r: R }) {
  const [a, b, c] = p
  const cx = 25 + r() * 50
  const cy = 25 + r() * 50
  return (
    <>
      <rect width="100" height="100" fill={c} />
      {Array.from({ length: 20 }, (_, i) => (
        <circle key={i} cx={cx} cy={cy} r={6 + i * 7} fill="none" stroke={i % 2 ? b : a} strokeWidth={i % 3 === 0 ? 3.2 : 1.6} opacity={1 - i * 0.03} />
      ))}
      <circle cx={cx} cy={cy} r="4" fill={a} />
    </>
  )
}

function Blob({ p, r, uid }: { p: Palette; r: R; uid: string }) {
  const [a, b, c] = p
  const blobs = [a, b, a, b].map((fill, i) => ({ fill, x: 10 + r() * 80, y: 10 + r() * 80, rad: 22 + r() * 22 - i * 2 }))
  return (
    <>
      <defs>
        <filter id={`${uid}b`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
      </defs>
      <rect width="100" height="100" fill={c} />
      <g filter={`url(#${uid}b)`}>
        {blobs.map((bl, i) => (
          <circle key={i} cx={bl.x} cy={bl.y} r={bl.rad} fill={bl.fill} opacity={0.9} />
        ))}
      </g>
    </>
  )
}

function Stripes({ p, r }: { p: Palette; r: R }) {
  const [a, b, c] = p
  const angle = -35 + r() * 70
  const w = 5 + r() * 6
  return (
    <>
      <rect width="100" height="100" fill={c} />
      <g transform={`rotate(${angle} 50 50)`}>
        {Array.from({ length: 22 }, (_, i) => (
          <rect key={i} x={-60 + i * w * 2} y="-60" width={w} height="220" fill={i % 3 === 0 ? b : a} />
        ))}
      </g>
      <circle cx={30 + r() * 40} cy={30 + r() * 40} r={16 + r() * 8} fill={c} stroke={a} strokeWidth="2" />
    </>
  )
}

function Wave({ p, r }: { p: Palette; r: R }) {
  const [a, b, c] = p
  const layers = [0, 1, 2, 3].map((i) => {
    const base = 38 + i * 15
    const amp = 4 + r() * 5
    const freq = 0.05 + r() * 0.05
    const phase = r() * 6
    let d = `M0 ${base}`
    for (let x = 0; x <= 100; x += 4) d += ` L${x} ${(base + amp * Math.sin(x * freq + phase)).toFixed(2)}`
    d += ' L100 100 L0 100 Z'
    return <path key={i} d={d} fill={i % 2 ? b : a} opacity={0.55 + i * 0.15} />
  })
  return (
    <>
      <rect width="100" height="100" fill={c} />
      <circle cx={20 + r() * 60} cy={20 + r() * 10} r={8 + r() * 6} fill={a} opacity="0.9" />
      {layers}
    </>
  )
}

function TypeCover({ p, text }: { p: Palette; text?: string }) {
  const [a, b, c] = p
  const words = (text ?? '').toLocaleUpperCase('tr-TR').split(/\s+/).filter(Boolean)
  const longest = Math.max(4, ...words.map((w) => w.length))
  const size = Math.min(28, 84 / (longest * 0.72))
  return (
    <>
      <rect width="100" height="100" fill={a} />
      <rect x="0" y="0" width="100" height="14" fill={b} />
      <text fontFamily="Unbounded Variable, Onest Variable, sans-serif" fontWeight={700} fontSize={size} fill={c} letterSpacing="-0.6">
        {words.map((w, i) => (
          <tspan key={i} x="7" y={91 - (words.length - 1 - i) * size * 1.05}>
            {w}
          </tspan>
        ))}
      </text>
    </>
  )
}

function Split({ p, r }: { p: Palette; r: R }) {
  const [a, b, c] = p
  const k = 20 + r() * 60
  return (
    <>
      <rect width="100" height="100" fill={b} />
      <polygon points={`0,0 100,0 0,${k + 40}`} fill={a} />
      <circle cx={50} cy={50} r={22} fill={c} />
      <circle cx={50} cy={50} r={22} fill="none" stroke={a} strokeWidth="1.2" strokeDasharray="2 2.5" />
      <circle cx={50 + 22 * Math.cos(r() * 6)} cy={50 + 22 * Math.sin(r() * 6)} r={3} fill={b} />
    </>
  )
}

function Dots({ p, r }: { p: Palette; r: R }) {
  const [a, b, c] = p
  const fx = r() * 100
  const fy = r() * 100
  const dots: ReactNode[] = []
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 11; j++) {
      const x = 4.5 + i * 9.1
      const y = 4.5 + j * 9.1
      const d = Math.hypot(x - fx, y - fy)
      const rad = Math.max(0.4, 4.2 - d / 26)
      dots.push(<circle key={`${i}-${j}`} cx={x} cy={y} r={rad} fill={a} />)
    }
  return (
    <>
      <rect width="100" height="100" fill={c} />
      <rect x="0" y={60 + r() * 20} width="100" height="9" fill={b} />
      {dots}
    </>
  )
}

function Arch({ p, r }: { p: Palette; r: R }) {
  const [a, b, c] = p
  const cx = 30 + r() * 40
  return (
    <>
      <rect width="100" height="100" fill={b} />
      <circle cx={80 - cx / 3} cy={22} r={9} fill={a} />
      {[52, 41, 30, 19, 8].map((rad, i) => (
        <path key={i} d={`M${cx - rad} 100 A${rad} ${rad} 0 0 1 ${cx + rad} 100 Z`} fill={i % 2 ? c : a} />
      ))}
    </>
  )
}

function Palm({ x, h, lean, color }: { x: number; h: number; lean: number; color: string }) {
  const topX = x + lean
  const topY = 100 - h
  const fronds = [-150, -120, -80, -50, -20, 15, 40].map((deg, i) => {
    const rad = (deg * Math.PI) / 180
    const len = 13 + (i % 3) * 3
    const ex = topX + Math.cos(rad) * len
    const ey = topY + Math.sin(rad) * len * 0.55 + 6
    const cxp = topX + Math.cos(rad) * len * 0.55
    const cyp = topY + Math.sin(rad) * len * 0.6 - 4
    return <path key={i} d={`M${topX} ${topY} Q${cxp} ${cyp} ${ex} ${ey}`} stroke={color} strokeWidth="1.7" fill="none" strokeLinecap="round" />
  })
  return (
    <g>
      <path d={`M${x} 100 Q${x + lean * 0.2} ${100 - h * 0.5} ${topX} ${topY}`} stroke={color} strokeWidth="1.8" fill="none" />
      {fronds}
    </g>
  )
}

function Palms({ p, r, uid }: { p: Palette; r: R; uid: string }) {
  const [a, b, c] = p
  return (
    <>
      <defs>
        <linearGradient id={`${uid}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={b} />
          <stop offset="0.75" stopColor={a} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${uid}p)`} />
      <circle cx={35 + r() * 30} cy={62} r={20} fill={a} opacity="0.9" />
      <rect y="84" width="100" height="16" fill={c} />
      <Palm x={18 + r() * 8} h={62 + r() * 10} lean={6} color={c} />
      <Palm x={70 + r() * 8} h={50 + r() * 10} lean={-5} color={c} />
      <Palm x={84} h={36} lean={-2} color={c} />
    </>
  )
}

function Dial({ p, text }: { p: Palette; text?: string }) {
  const [a, b, c] = p
  return (
    <>
      <rect width="100" height="100" fill={c} />
      <rect x="0" y="58" width="100" height="22" fill={b} opacity="0.25" />
      {Array.from({ length: 41 }, (_, i) => (
        <line key={i} x1={5 + i * 2.25} x2={5 + i * 2.25} y1={i % 5 === 0 ? 60 : 64} y2="72" stroke={a} strokeWidth={i % 5 === 0 ? 0.7 : 0.4} opacity="0.8" />
      ))}
      <rect x={30 + ((Number(text ?? 0) * 7) % 40)} y="55" width="1.6" height="27" fill={b} />
      <text x="8" y="42" fontFamily="Unbounded Variable, Onest Variable, sans-serif" fontWeight={600} fontSize="22" fill={a} letterSpacing="-0.6">
        {text}
      </text>
      <text x="8" y="90" fontFamily="Onest Variable, sans-serif" fontWeight={600} fontSize="6.5" fill={a} opacity="0.8">
        FM
      </text>
    </>
  )
}

export function CoverArt({ spec }: { spec: CoverSpec }) {
  const uid = useUid()
  const r = rng(hash(spec.seed))
  const p = spec.palette
  switch (spec.pattern) {
    case 'sun':
      return <Sun p={p} r={r} uid={uid} />
    case 'grid':
      return <Sun p={p} r={r} uid={uid} grid />
    case 'rings':
      return <Rings p={p} r={r} />
    case 'blob':
      return <Blob p={p} r={r} uid={uid} />
    case 'stripes':
      return <Stripes p={p} r={r} />
    case 'wave':
      return <Wave p={p} r={r} />
    case 'type':
      return <TypeCover p={p} text={spec.text} />
    case 'split':
      return <Split p={p} r={r} />
    case 'dots':
      return <Dots p={p} r={r} />
    case 'arch':
      return <Arch p={p} r={r} />
    case 'palms':
      return <Palms p={p} r={r} uid={uid} />
    case 'dial':
      return <Dial p={p} text={spec.text} />
  }
}

function luminance(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16)
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}

/** Kapak üzerine basılan küçük yazı (sanatçı adı gibi). Sol üst köşenin zeminine göre renk seçilir. */
function CoverCaption({ spec }: { spec: CoverSpec }) {
  if (!spec.text || spec.pattern === 'type' || spec.pattern === 'dial') return null
  const [a, b, c] = spec.palette
  const ground = spec.pattern === 'split' ? a : spec.pattern === 'arch' || spec.pattern === 'palms' ? b : c
  const contrast = (x: string) => {
    const l1 = luminance(x)
    const l2 = luminance(ground)
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
  }
  const best = [a, b, c].sort((x, y) => contrast(y) - contrast(x))[0]
  const fill = contrast(best) >= 3.2 ? best : contrast('#f4f4f6') > contrast('#07080a') ? '#f4f4f6' : '#07080a'
  return (
    <text x="7" y="12.5" fontFamily="Onest Variable, sans-serif" fontWeight={700} fontSize="6.5" fill={fill} letterSpacing="0.2">
      {spec.text.toLocaleUpperCase('tr-TR')}
    </text>
  )
}

export function Cover({ spec, className, title }: { spec: CoverSpec; className?: string; title?: string }) {
  return (
    <div
      className={cn(
        'relative aspect-square overflow-hidden bg-tide ring-1 ring-inset ring-white/[0.08]',
        !hasRadiusClass(className) && 'rounded-[14px]',
        className,
      )}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {spec.imageUrl ? (
        <img src={spec.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
          <CoverArt spec={spec} />
          <CoverCaption spec={spec} />
        </svg>
      )}
      <div className="grain" />
    </div>
  )
}

/** Çalma listesi: kendi kapağı yoksa ilk şarkıların kapaklarından mozaik. */
export function PlaylistCover({ playlist, className }: { playlist: Pick<PlaylistDTO, 'cover' | 'mosaic' | 'name'>; className?: string }) {
  if (playlist.cover) return <Cover spec={playlist.cover} className={className} />
  const m = playlist.mosaic
  const radius = !hasRadiusClass(className) && 'rounded-[14px]'
  if (m.length === 0)
    return (
      <div className={cn('grid aspect-square place-items-center bg-tide text-mist ring-1 ring-inset ring-white/[0.08]', radius, className)} aria-hidden>
        <ListMusic className="h-1/3 w-1/3" strokeWidth={1.5} />
      </div>
    )
  if (m.length < 4) return <Cover spec={m[0]} className={className} />
  return (
    <div className={cn('grid aspect-square grid-cols-2 overflow-hidden ring-1 ring-inset ring-white/[0.08]', radius, className)} aria-hidden>
      {m.map((c) => (
        <Cover key={c.seed} spec={c} className="rounded-none ring-0" />
      ))}
    </div>
  )
}

/* ---------- Avatarlar ---------- */

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? '?'
  const second = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (first + second).toLocaleUpperCase('tr-TR')
}

export function Avatar({
  name,
  palette,
  seed,
  imageUrl,
  className,
  square,
}: {
  name: string
  palette: Palette
  seed: string
  imageUrl?: string
  className?: string
  square?: boolean
}) {
  const uid = useUid()
  const r = rng(hash(seed))
  const [a, b, c] = palette
  const cx = 20 + r() * 60
  const cy = 20 + r() * 60
  const radius = !hasRadiusClass(className) && (square ? 'rounded-[12px]' : 'rounded-full')
  return (
    <div className={cn('relative aspect-square overflow-hidden bg-tide ring-1 ring-inset ring-white/[0.08]', radius, className)} aria-hidden>
      {imageUrl ? (
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
          <defs>
            <radialGradient id={`${uid}a`} cx={cx / 100} cy={cy / 100} r="0.9">
              <stop offset="0" stopColor={a} />
              <stop offset="0.55" stopColor={b} />
              <stop offset="1" stopColor={c} />
            </radialGradient>
          </defs>
          <rect width="100" height="100" fill={`url(#${uid}a)`} />
          {[0, 1, 2, 3].map((i) => (
            <circle key={i} cx={cx} cy={cy} r={18 + i * 16} fill="none" stroke={c} strokeOpacity="0.18" strokeWidth="1.2" />
          ))}
          <text x="50" y="50" dy="0.34em" textAnchor="middle" fontFamily="Unbounded Variable, Onest Variable, sans-serif" fontWeight={700} fontSize="32" fill={c} fillOpacity="0.9">
            {initials(name)}
          </text>
        </svg>
      )}
      <div className="grain" />
    </div>
  )
}

/** Sanatçı sayfasının geniş başlık görseli. */
export function Banner({ palette, seed, imageUrl, className }: { palette: Palette; seed: string; imageUrl?: string; className?: string }) {
  const uid = useUid()
  const r = rng(hash(seed + ':banner'))
  const [a, b, c] = palette
  return (
    <div className={cn('absolute inset-0 overflow-hidden', className)} aria-hidden>
      {imageUrl ? (
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
          <defs>
            <filter id={`${uid}f`} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="28" />
            </filter>
          </defs>
          <rect width="400" height="160" fill={c} />
          <g filter={`url(#${uid}f)`}>
            <circle cx={60 + r() * 120} cy={40 + r() * 60} r={92} fill={a} opacity="0.82" />
            <circle cx={220 + r() * 140} cy={30 + r() * 60} r={112} fill={b} opacity="0.78" />
            <circle cx={150 + r() * 100} cy={150} r={72} fill={a} opacity="0.48" />
          </g>
        </svg>
      )}
      <div className="grain" />
    </div>
  )
}

/* ---------- Soundloop Logo & Wordmark ---------- */

/**
 * Soundloop sonsuzluk ve ses dalgası amblemi (`oo` halkası + her halkada beş dalga çubuğu).
 */
const LOGO_STROKE = 'M383.5 401.8 C386.9 405.1 397.6 416.6 404.2 422.0 C410.8 427.4 415.5 430.8 423.2 434.1 C430.8 437.4 441.6 440.5 449.9 441.9 C458.2 443.3 464.7 443.5 473.0 442.4 C481.4 441.3 491.7 439.2 500.1 435.4 C508.6 431.7 517.4 425.5 523.7 419.9 C530.0 414.3 534.0 409.2 538.0 401.9 C542.0 394.6 545.7 384.1 547.6 375.9 C549.5 367.8 550.0 361.4 549.3 352.9 C548.6 344.5 546.2 333.2 543.4 325.4 C540.5 317.6 537.7 312.5 532.3 306.0 C526.9 299.5 518.9 291.7 511.1 286.7 C503.4 281.7 493.6 278.2 485.6 276.0 C477.5 273.8 471.3 273.1 462.9 273.5 C454.4 273.9 442.9 275.7 434.9 278.1 C427.0 280.5 422.0 283.1 415.1 288.1 C408.2 293.2 400.5 301.2 393.8 308.2 C387.1 315.2 380.5 323.6 374.9 330.2 C369.3 336.8 365.6 341.2 360.0 347.8 C354.3 354.4 346.6 363.3 340.8 369.8 C335.0 376.3 331.1 380.7 325.0 387.0 C318.9 393.3 311.3 401.2 304.1 407.8 C297.0 414.3 289.0 421.5 282.1 426.3 C275.1 431.1 270.3 434.1 262.4 436.7 C254.5 439.4 243.1 441.6 234.7 442.2 C226.3 442.8 220.0 442.4 211.9 440.4 C203.8 438.3 194.0 434.9 186.2 430.0 C178.3 425.1 170.2 417.3 164.7 410.9 C159.3 404.5 156.3 399.4 153.4 391.6 C150.5 383.8 148.0 372.5 147.2 364.1 C146.5 355.7 146.8 349.3 148.7 341.1 C150.5 333.0 154.3 322.4 158.3 315.1 C162.3 307.8 166.3 302.8 172.6 297.2 C178.9 291.7 187.7 285.3 196.1 281.6 C204.5 277.8 214.9 275.8 223.3 274.7 C231.6 273.7 238.0 273.8 246.2 275.4 C254.4 276.9 265.1 280.4 272.7 283.8 C280.3 287.2 284.9 290.7 291.6 296.0 C298.4 301.2 309.4 312.0 313.0 315.2'
const LOGO_BARS = 'M181.5 352.5a5.6 5.6 0 0 1 11.2 0v11.8a5.6 5.6 0 0 1 -11.2 0zM203.8 336.0a5.6 5.6 0 0 1 11.2 0v44.8a5.6 5.6 0 0 1 -11.2 0zM226.1 318.5a5.6 5.6 0 0 1 11.2 0v79.8a5.6 5.6 0 0 1 -11.2 0zM248.4 336.0a5.6 5.6 0 0 1 11.2 0v44.8a5.6 5.6 0 0 1 -11.2 0zM270.7 352.5a5.6 5.6 0 0 1 11.2 0v11.8a5.6 5.6 0 0 1 -11.2 0zM413.1 352.5a5.6 5.6 0 0 1 11.2 0v11.8a5.6 5.6 0 0 1 -11.2 0zM435.4 336.0a5.6 5.6 0 0 1 11.2 0v44.8a5.6 5.6 0 0 1 -11.2 0zM457.7 318.5a5.6 5.6 0 0 1 11.2 0v79.8a5.6 5.6 0 0 1 -11.2 0zM480.0 336.0a5.6 5.6 0 0 1 11.2 0v44.8a5.6 5.6 0 0 1 -11.2 0zM502.3 352.5a5.6 5.6 0 0 1 11.2 0v11.8a5.6 5.6 0 0 1 -11.2 0z'

export function LogoMark({ className, glow }: { className?: string; glow?: boolean }) {
  const uid = useUid()
  return (
    <svg viewBox="131 257 435 202" className={className} overflow="visible" aria-hidden>
      <defs>
        <linearGradient id={`${uid}g`} gradientUnits="userSpaceOnUse" x1="132" y1="459" x2="565" y2="257">
          <stop offset="0" stopColor="#16a34a" />
          <stop offset="1" stopColor="#22c55e" />
        </linearGradient>
        {glow && (
          <filter id={`${uid}f`} x="-25%" y="-45%" width="150%" height="190%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="14" result="b" />
            <feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.42 0" result="g" />
            <feMerge>
              <feMergeNode in="g" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>
      <g filter={glow ? `url(#${uid}f)` : undefined}>
        <path d={LOGO_STROKE} fill="none" stroke={`url(#${uid}g)`} strokeWidth="32" strokeLinecap="round" strokeLinejoin="round" />
        <path d={LOGO_BARS} fill={`url(#${uid}g)`} />
      </g>
    </svg>
  )
}

/**
 * Soundloop.app birleşik wordmark logosu (`soundl` + sonsuzluk dalgası `oo` + `p`).
 * APP_NAME farklı bir isme değiştirilirse amblem + metin düzenine otomatik döner.
 */
export function Logo({ className, size = 'md', glow }: { className?: string; size?: 'sm' | 'md' | 'lg'; glow?: boolean }) {
  const isSoundloop = APP_NAME.toLowerCase() === 'soundloop'
  const textCls =
    size === 'lg'
      ? 'text-[38px] md:text-[42px]'
      : size === 'sm'
        ? 'text-[22px]'
        : 'text-[26px]'

  if (isSoundloop) {
    return (
      <span
        role="img"
        aria-label={APP_NAME}
        className={cn(
          'inline-flex select-none items-baseline font-sans font-extrabold leading-none tracking-[-0.04em] text-[#22c55e]',
          glow && 'drop-shadow-[0_4px_16px_rgba(34,197,94,0.28)]',
          textCls,
          className,
        )}
      >
        <span>soundl</span>
        <LogoMark className="ml-[0.015em] mr-[0.05em] h-[0.55em] w-auto shrink-0 translate-y-[0.03em]" />
        <span>p</span>
      </span>
    )
  }

  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark className="h-[22px] w-auto shrink-0" glow={glow} />
      <span className="font-display text-[22px] font-semibold leading-none tracking-[-0.025em]">{APP_NAME}</span>
    </span>
  )
}
