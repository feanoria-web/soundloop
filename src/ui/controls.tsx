/** Düğmeler, giriş alanları, kaydırıcılar, tema değiştirici ve küçük göstergeler. */
import { forwardRef, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Moon, Pause, Play, Sun } from 'lucide-react'
import { cn } from '../lib/cn'
import { useUi } from './uiStore'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'gold' | 'danger'

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: 'sm' | 'md' | 'lg'; icon?: ReactNode }>(
  function Button({ variant = 'secondary', size = 'md', icon, className, children, ...rest }, ref) {
    const hasDisplay = className ? /\b(hidden|flex|inline-flex|grid|inline-grid|block)\b/.test(className) : false
    return (
      <button
        ref={ref}
        className={cn(
          !hasDisplay && 'inline-flex',
          'items-center justify-center gap-2 font-semibold tracking-[-0.01em] whitespace-nowrap transition-[background-color,color,transform,box-shadow,filter] duration-150 hover:brightness-[1.035] active:scale-[0.97] disabled:opacity-45 disabled:hover:brightness-100 disabled:active:scale-100',
          size === 'sm' && 'h-[36px] rounded-full px-4 text-[13px]',
          size === 'md' && 'h-[42px] rounded-full px-5 text-[14px]',
          size === 'lg' && 'h-[48px] rounded-[14px] px-7 text-[15px]',
          variant === 'primary' && 'sl-cta-glow bg-brand text-brand-ink hover:bg-brand-hi',
          variant === 'secondary' && 'border border-line bg-[var(--sl-surface-1)] text-paper backdrop-blur-md hover:border-[var(--am-hover-stroke)] hover:bg-[var(--sl-surface-2)]',
          variant === 'ghost' && 'text-fog hover:bg-[var(--am-hover-tint)] hover:text-paper',
          variant === 'gold' && 'bg-gold text-gold-ink shadow-[0_10px_28px_rgba(255,209,46,0.24),inset_0_1px_0_rgba(255,255,255,0.3)] hover:brightness-105',
          variant === 'danger' && 'bg-live text-white shadow-[0_10px_24px_rgba(255,90,78,0.28)] hover:brightness-105',
          className,
        )}
        {...rest}
      >
        {icon}
        {children}
      </button>
    )
  },
)

export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean; size?: 'sm' | 'md' | 'lg' }>(
  function IconButton({ label, active, size = 'md', className, children, ...rest }, ref) {
    const hasDisplay = className ? /\b(hidden|flex|inline-flex|grid|inline-grid|block)\b/.test(className) : false
    return (
      <button
        ref={ref}
        aria-label={label}
        title={label}
        className={cn(
          'relative shrink-0 place-items-center rounded-full transition-[color,background-color,transform] duration-150 hover:bg-[var(--am-hover-tint)] active:scale-95 disabled:opacity-35 disabled:hover:bg-transparent',
          !hasDisplay && 'inline-grid',
          size === 'sm' && 'h-9 w-9',
          size === 'md' && 'h-10 w-10',
          size === 'lg' && 'h-11 w-11',
          active ? 'text-brand' : 'text-fog hover:text-paper',
          className,
        )}
        {...rest}
      >
        {children}
      </button>
    )
  },
)

/** Soundloop.app üst bar / giriş ekranı yuvarlak koyu-açık mod düğmesi. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useUi((s) => s.theme)
  const toggleTheme = useUi((s) => s.toggleTheme)
  const isDark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Açık moda geç' : 'Koyu moda geç'}
      title={isDark ? 'Açık mod' : 'Koyu mod'}
      className={cn(
        'inline-grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line bg-[var(--sl-surface-1)] text-fog backdrop-blur-md transition-[color,background-color,transform,border-color] duration-150 hover:border-[var(--am-hover-stroke)] hover:bg-[var(--sl-surface-2)] hover:text-paper active:scale-95',
        className,
      )}
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  )
}

/** Yuvarlak vurgu çal/duraklat düğmesi (.sl-tile-play / .sl-play-xl). */
export function PlayButton({
  playing,
  onClick,
  label,
  size = 'lg',
  tone = 'brand',
  className,
}: {
  playing: boolean
  onClick: () => void
  label?: string
  size?: 'md' | 'lg' | 'xl'
  tone?: 'brand' | 'night'
  className?: string
}) {
  const text = label ?? (playing ? 'Duraklat' : 'Çal')
  return (
    <button
      aria-label={text}
      title={text}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onClick()
      }}
      className={cn(
        'grid shrink-0 place-items-center rounded-full transition-[transform,background-color,box-shadow,filter] duration-150 hover:scale-[1.04] hover:brightness-105 active:scale-95',
        tone === 'brand'
          ? 'sl-cta-glow bg-brand text-brand-ink hover:bg-brand-hi'
          : 'bg-paper text-night shadow-[0_12px_28px_-8px_rgba(0,0,0,0.5)]',
        size === 'md' && 'h-[46px] w-[46px]',
        size === 'lg' && 'h-14 w-14',
        size === 'xl' && 'h-[60px] w-[60px]',
        className,
      )}
    >
      {playing ? <Pause className="h-[42%] w-[42%]" fill="currentColor" strokeWidth={0} /> : <Play className="ml-[5%] h-[42%] w-[42%]" fill="currentColor" strokeWidth={0} />}
    </button>
  )
}

/** Çalıyor animasyonu (Soundloop 4 çubuklu ekolayzır). */
export function EqBars({ playing = true, className }: { playing?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex h-3.5 items-end gap-[2px]', className)} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className={cn('w-[2.5px] rounded-full bg-brand', playing ? 'eq-bar' : 'h-[38%]')}
          style={playing ? { height: '100%', animationDelay: `${i * -0.22}s`, animationDuration: `${0.78 + (i % 3) * 0.14}s` } : undefined}
        />
      ))}
    </span>
  )
}

/** Sürüklenebilir yatay kaydırıcı (.sl-slide: üzerine gelince 4px -> 6px büyür). */
export function Slider({
  value,
  max,
  onChange,
  onCommit,
  label,
  disabled,
  className,
  format,
}: {
  value: number
  max: number
  onChange?: (v: number) => void
  onCommit?: (v: number) => void
  label: string
  disabled?: boolean
  className?: string
  format?: (v: number) => string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const shown = drag ?? value
  const pct = max > 0 ? Math.min(100, Math.max(0, (shown / max) * 100)) : 0

  const valueAt = (clientX: number) => {
    const rect = ref.current!.getBoundingClientRect()
    return (Math.min(Math.max(clientX - rect.left, 0), rect.width) / rect.width) * max
  }

  return (
    <div
      ref={ref}
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(shown)}
      aria-valuetext={format ? format(shown) : undefined}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      className={cn('group relative flex h-5 cursor-pointer touch-none items-center', disabled && 'pointer-events-none opacity-45', className)}
      onPointerDown={(e) => {
        if (disabled) return
        e.currentTarget.setPointerCapture(e.pointerId)
        const v = valueAt(e.clientX)
        setDrag(v)
        onChange?.(v)
      }}
      onPointerMove={(e) => {
        if (drag === null) return
        const v = valueAt(e.clientX)
        setDrag(v)
        onChange?.(v)
      }}
      onPointerUp={(e) => {
        if (drag === null) return
        const v = valueAt(e.clientX)
        setDrag(null)
        onCommit?.(v)
      }}
      onKeyDown={(e) => {
        const step = max / 20
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault()
          onCommit?.(Math.min(max, value + step))
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault()
          onCommit?.(Math.max(0, value - step))
        }
      }}
    >
      <div className="relative h-1 w-full overflow-hidden rounded-full bg-[var(--sl-surface-2)] transition-[height] duration-150 group-hover:h-1.5">
        <div className={cn('absolute inset-y-0 left-0 rounded-full transition-colors', drag !== null ? 'bg-brand' : 'bg-paper group-hover:bg-brand')} style={{ width: `${pct}%` }} />
      </div>
      <div
        className={cn('absolute h-3 w-3 -translate-x-1/2 rounded-full bg-paper shadow transition-opacity', drag !== null ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100')}
        style={{ left: `${pct}%` }}
      />
    </div>
  )
}

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13.5px] font-semibold text-paper">
        {label}
      </label>
      {children}
      {error ? <p className="text-[12.5px] text-live">{error}</p> : hint ? <p className="text-[12.5px] text-mist">{hint}</p> : null}
    </div>
  )
}

const inputCls =
  'w-full rounded-[14px] border border-line bg-[var(--sl-surface-1)] px-3.5 py-2.5 text-[14.5px] text-paper placeholder:text-mist outline-none transition-[border-color,box-shadow,background-color] focus:border-brand focus:bg-[var(--sl-surface-2)] focus:shadow-[0_0_0_3px_rgba(var(--sl-accent-rgb),0.20)]'

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function TextInput({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(inputCls, 'min-h-[46px]', className)} {...rest} />
})

export function TextArea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(inputCls, 'min-h-24 resize-y', className)} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(inputCls, 'min-h-[46px] appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-10', className)}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238c909c' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
      }}
      {...rest}
    >
      {children}
    </select>
  )
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-[14px] font-semibold">{label}</span>
        {description && <span className="block text-[13px] text-mist">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn('relative mt-0.5 h-6 w-11 shrink-0 rounded-full border border-line transition-colors', checked ? 'border-transparent bg-brand' : 'bg-[var(--sl-surface-2)]')}
      >
        <span className={cn('absolute top-0.5 left-0.5 h-4.5 w-4.5 rounded-full bg-white shadow transition-transform', checked && 'translate-x-5')} />
      </button>
    </label>
  )
}

export function Chip({ active, onClick, children }: { active?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'h-[36px] shrink-0 rounded-full px-4 text-[13.5px] font-semibold tracking-[-0.01em] transition-[background-color,color,border-color,transform] duration-150 active:scale-[0.97]',
        active ? 'bg-paper text-night shadow-xs' : 'border border-line bg-[var(--sl-surface-1)] text-fog hover:bg-[var(--sl-surface-2)] hover:text-paper',
      )}
    >
      {children}
    </button>
  )
}

export function PremiumBadge({ className }: { className?: string }) {
  return <span className={cn('inline-flex h-5 items-center rounded-full bg-gold/18 px-2.5 text-[11.5px] font-bold text-gold ring-1 ring-inset ring-gold/30', className)}>Premium</span>
}

export function LiveBadge({ live, className }: { live: boolean; className?: string }) {
  return live ? (
    <span className={cn('inline-flex h-6 items-center gap-1.5 rounded-full bg-live/15 px-2.5 text-[12px] font-semibold text-live ring-1 ring-inset ring-live/25', className)}>
      <span className="live-dot h-1.5 w-1.5 rounded-full bg-live" />
      Canlı yayın
    </span>
  ) : (
    <span className={cn('inline-flex h-6 items-center rounded-full border border-line bg-[var(--sl-surface-2)] px-2.5 text-[12px] font-semibold text-fog', className)}>Otomatik yayın</span>
  )
}

export function Explicit() {
  return (
    <span title="Müstehcen içerik" className="inline-grid h-4 w-4 shrink-0 place-items-center rounded-[4px] bg-[var(--sl-surface-3)] text-[10px] font-bold leading-none text-fog">
      E
    </span>
  )
}
