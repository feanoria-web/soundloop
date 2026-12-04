/** Pencere (modal), açılır menü ve bildirimler. */
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { X } from 'lucide-react'
import { cn } from '../lib/cn'
import { IconButton } from './controls'
import { useUi } from './uiStore'

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const first = panel.current?.querySelector<HTMLElement>('input, textarea, select, button:not([data-close])')
    first?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      prev?.focus?.()
    }
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/65 p-4 backdrop-blur-md" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn('sl-modal sheet-up max-h-[90dvh] w-full overflow-y-auto', wide ? 'max-w-2xl' : 'max-w-md')}
      >
        <div className="flex items-center justify-between gap-4 px-6 pt-6">
          <h2 className="font-display text-[21px] leading-[1.15] font-medium tracking-[-0.025em]">{title}</h2>
          <IconButton label="Kapat" onClick={onClose} data-close size="sm">
            <X className="h-5 w-5" />
          </IconButton>
        </div>
        <div className="px-6 pt-4 pb-6">{children}</div>
        {footer && <div className="flex justify-end gap-3 border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export interface MenuItem {
  label: string
  icon?: ReactNode
  onSelect?: () => void
  href?: string
  danger?: boolean
  disabled?: boolean
}

/** Tetikleyicinin altında açılan menü (.sl-popover); ekran kenarına yakınsa yukarı açılır. */
export function Menu({
  trigger,
  items,
  align = 'end',
}: {
  trigger: (props: { onClick: (e: ReactMouseEvent) => void; 'aria-expanded': boolean; 'aria-haspopup': 'menu' }) => ReactNode
  items: Array<MenuItem | 'divider'>
  align?: 'start' | 'end'
}) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  useLayoutEffect(() => {
    if (!anchor || !menu.current) return
    const m = menu.current.getBoundingClientRect()
    let top = anchor.bottom + 8
    if (top + m.height > window.innerHeight - 8) top = Math.max(8, anchor.top - m.height - 8)
    let left = align === 'end' ? anchor.right - m.width : anchor.left
    left = Math.min(Math.max(8, left), window.innerWidth - m.width - 8)
    setPos({ top, left })
  }, [anchor, align])

  useEffect(() => {
    if (!anchor) return
    const close = () => setAnchor(null)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    const onDown = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node)) close()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mousedown', onDown)
    window.addEventListener('resize', close)
    document.addEventListener('scroll', close, true)
    menu.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('resize', close)
      document.removeEventListener('scroll', close, true)
    }
  }, [anchor])

  const close = () => {
    setAnchor(null)
    setPos(null)
  }

  return (
    <>
      {trigger({
        onClick: (e) => {
          e.preventDefault()
          e.stopPropagation()
          setPos(null)
          setAnchor(anchor ? null : (e.currentTarget as HTMLElement).getBoundingClientRect())
        },
        'aria-expanded': !!anchor,
        'aria-haspopup': 'menu',
      })}
      {anchor &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            className="sl-popover fixed z-[80] min-w-56 p-1.5"
            style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
              e.preventDefault()
              const nodes = [...(menu.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])]
              const i = nodes.indexOf(document.activeElement as HTMLElement)
              nodes[(i + (e.key === 'ArrowDown' ? 1 : -1) + nodes.length) % nodes.length]?.focus()
            }}
          >
            {items.map((item, i) =>
              item === 'divider' ? (
                <div key={`d${i}`} className="my-1.5 h-px bg-line" />
              ) : item.href ? (
                <Link
                  key={item.label}
                  role="menuitem"
                  to={item.href}
                  onClick={close}
                  className="flex h-10 items-center gap-3 rounded-[12px] px-3 text-[13.5px] font-medium text-paper outline-none transition-colors hover:bg-[var(--sl-surface-2)] focus:bg-[var(--sl-surface-2)]"
                >
                  <span className="text-fog">{item.icon}</span>
                  {item.label}
                </Link>
              ) : (
                <button
                  key={item.label}
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={(e) => {
                    e.stopPropagation()
                    close()
                    item.onSelect?.()
                  }}
                  className={cn(
                    'flex h-10 w-full items-center gap-3 rounded-[12px] px-3 text-left text-[13.5px] font-medium outline-none transition-colors hover:bg-[var(--sl-surface-2)] focus:bg-[var(--sl-surface-2)] disabled:opacity-40',
                    item.danger ? 'text-live' : 'text-paper',
                  )}
                >
                  <span className={item.danger ? 'text-live' : 'text-fog'}>{item.icon}</span>
                  {item.label}
                </button>
              ),
            )}
          </div>,
          document.body,
        )}
    </>
  )
}

export function ToastHost() {
  const toasts = useUi((s) => s.toasts)
  const dismiss = useUi((s) => s.dismiss)
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[154px] z-[90] flex flex-col items-center gap-2 px-4 md:bottom-[112px]" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'toast-in pointer-events-auto flex max-w-md items-center gap-4 rounded-full border border-line px-5 py-2.5 text-[13.5px] font-semibold backdrop-blur-2xl',
            t.tone === 'error' ? 'bg-live text-white shadow-[0_14px_40px_-10px_rgba(255,90,78,0.5)]' : 'bg-[var(--sl-glass-strong)] text-paper shadow-[var(--sl-shadow-float)]',
          )}
        >
          <span>{t.message}</span>
          {t.action && (
            <Link to={t.action.href} onClick={() => dismiss(t.id)} className="shrink-0 text-brand underline underline-offset-2">
              {t.action.label}
            </Link>
          )}
        </div>
      ))}
    </div>
  )
}
