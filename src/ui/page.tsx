/** Sayfa iskeleti: atmosferik başlık alanı, yükleniyor ve hata durumları. */
import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Palette } from '../api/types'
import { isApiError } from '../api'
import { APP_NAME } from '../config'
import { cn } from '../lib/cn'
import { Button } from './controls'
import { useUi } from './uiStore'

/** Sekme başlığını ve kaydırınca üst çubukta görünen başlığı ayarlar. */
export function useDocumentTitle(title?: string) {
  const setPageTitle = useUi((s) => s.setPageTitle)
  useEffect(() => {
    document.title = title ? `${title} – ${APP_NAME}` : APP_NAME
    setPageTitle(title ?? '')
  }, [title, setPageTitle])
}

/**
 * Soundloop atmosferik başlık yıkaması: içeriğin kapağından gelen yumuşak radyal ışık + yüzeye geçiş.
 */
export function Hero({ palette, children, className, tall }: { palette: Palette; children: ReactNode; className?: string; tall?: boolean }) {
  const [a, b] = palette
  return (
    <div className={cn('relative isolate', className)}>
      <div
        className={cn('pointer-events-none absolute inset-x-0 top-0 -z-10', tall ? 'h-[500px]' : 'h-[420px]')}
        style={{
          background: `radial-gradient(78% 92% at 22% 0%, color-mix(in oklab, ${a} 38%, transparent), transparent 72%), linear-gradient(180deg, color-mix(in oklab, ${b} 24%, var(--color-deck)) 0%, var(--color-deck) 100%)`,
        }}
      />
      {children}
    </div>
  )
}

/** Büyük başlık: Unbounded ekran tipografisi, uzunluğa göre dengeli ölçeklenir. */
export function DisplayTitle({ children, length, className }: { children: ReactNode; length: number; className?: string }) {
  const size = length > 28 ? 'text-[28px] md:text-[40px]' : length > 16 ? 'text-[34px] md:text-[48px]' : 'text-[40px] md:text-[58px]'
  return <h1 className={cn('font-display leading-[1.03] font-medium tracking-[-0.025em] text-balance', size, className)}>{children}</h1>
}

export function SectionTitle({ children, className, aside }: { children: ReactNode; className?: string; aside?: ReactNode }) {
  return (
    <div className={cn('mb-4 flex items-end justify-between gap-4', className)}>
      <h2 className="font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">{children}</h2>
      {aside}
    </div>
  )
}

export function PageSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="px-5 pt-20 md:px-8" aria-busy="true" aria-label="Yükleniyor">
      <div className="flex items-end gap-6">
        <div className="skeleton h-44 w-44 shrink-0 rounded-[18px] md:h-56 md:w-56" />
        <div className="flex-1 space-y-3">
          <div className="skeleton h-4 w-24 rounded-full" />
          <div className="skeleton h-12 w-2/3 rounded-[12px]" />
          <div className="skeleton h-4 w-1/3 rounded-full" />
        </div>
      </div>
      <div className="mt-10 space-y-2.5">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="skeleton h-14 rounded-[14px]" style={{ opacity: 1 - i * 0.12 }} />
        ))}
      </div>
    </div>
  )
}

export function ShelfSkeleton() {
  return (
    <div className="mt-10 px-5 md:px-8" aria-hidden>
      <div className="skeleton mb-4 h-7 w-48 rounded-full" />
      <div className="flex gap-5 overflow-hidden">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="w-[152px] shrink-0 sm:w-[172px]">
            <div className="skeleton aspect-square rounded-[14px]" />
            <div className="skeleton mt-3 h-4 w-3/4 rounded-full" />
            <div className="skeleton mt-2 h-3 w-1/2 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const notFound = isApiError(error, 'NOT_FOUND')
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 pt-28 text-center">
      <p className="font-display text-[32px] leading-[1.08] font-medium tracking-[-0.025em]">{notFound ? 'Burada bir şey yok' : 'Yüklenemedi'}</p>
      <p className="mt-3 text-fog">
        {notFound ? 'Aradığın sayfa kaldırılmış ya da hiç olmamış olabilir.' : error instanceof Error ? error.message : 'Bağlantıyı kontrol edip tekrar dene.'}
      </p>
      <div className="mt-6 flex gap-3">
        {retry && !notFound && (
          <Button variant="primary" onClick={retry}>
            Tekrar dene
          </Button>
        )}
        <Link to="/">
          <Button>Ana sayfaya dön</Button>
        </Link>
      </div>
    </div>
  )
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="sl-surface-card flex flex-col items-start gap-3 rounded-[22px] px-6 py-8">
      <p className="font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em]">{title}</p>
      {body && <p className="max-w-prose text-[14.5px] text-fog">{body}</p>}
      {action}
    </div>
  )
}

/** Meta satırı: öğeler arasında küçük ayraç. */
export function Meta({ items, className }: { items: ReactNode[]; className?: string }) {
  const shown = items.filter((x) => x !== null && x !== undefined && x !== false && x !== '')
  return (
    <div className={cn('flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] text-fog', className)}>
      {shown.map((item, i) => (
        <span key={i} className="inline-flex items-center gap-2.5">
          {i > 0 && <span className="h-1 w-1 rounded-full bg-current opacity-45" aria-hidden />}
          {item}
        </span>
      ))}
    </div>
  )
}
