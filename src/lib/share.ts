/**
 * Paylaşılabilir bağlantı. Bellek içi yönlendirmede (önizleme derlemesi) sayfa adresi
 * değişmediği için bağlantı üretilemez; o durumda null döner.
 */
export function shareUrl(path: string): string | null {
  const mode = import.meta.env.VITE_ROUTER ?? 'browser'
  if (mode === 'memory') return null
  if (mode === 'hash') return `${location.origin}${location.pathname}#${path}`
  return `${location.origin}${path}`
}

export async function copyLink(path: string, fallbackText: string): Promise<'link' | 'text'> {
  const url = shareUrl(path)
  await navigator.clipboard.writeText(url ?? fallbackText)
  return url ? 'link' : 'text'
}
