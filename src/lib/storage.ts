import { STORAGE_PREFIX } from '../config'

/**
 * localStorage sarmalayıcı. Tarayıcı depolamayı engellerse (gizli mod, gömülü çerçeve)
 * hata fırlatmaz; uygulama bellekte çalışmaya devam eder.
 */
const memory = new Map<string, string>()

function key(name: string) {
  return `${STORAGE_PREFIX}:${name}`
}

export function readJSON<T>(name: string): T | null {
  try {
    const raw = window.localStorage.getItem(key(name))
    if (raw != null) return JSON.parse(raw) as T
  } catch {
    /* depolama kapalı */
  }
  const fallback = memory.get(key(name))
  return fallback ? (JSON.parse(fallback) as T) : null
}

export function writeJSON(name: string, value: unknown): void {
  const raw = JSON.stringify(value)
  memory.set(key(name), raw)
  try {
    window.localStorage.setItem(key(name), raw)
  } catch {
    /* depolama dolu ya da kapalı: bellekteki kopya yeterli */
  }
}

export function removeKey(name: string): void {
  memory.delete(key(name))
  try {
    window.localStorage.removeItem(key(name))
  } catch {
    /* yok say */
  }
}

/** Prototipin tüm yerel verisini siler (demo sıfırlama). */
export function clearAll(): void {
  for (const k of [...memory.keys()]) if (k.startsWith(STORAGE_PREFIX)) memory.delete(k)
  try {
    const keys: string[] = []
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (k?.startsWith(STORAGE_PREFIX)) keys.push(k)
    }
    keys.forEach((k) => window.localStorage.removeItem(k))
  } catch {
    /* yok say */
  }
}
