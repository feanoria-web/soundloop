/** LRC biçimindeki senkron sözleri satırlara ayırır: "[01:23.45]Söz satırı". */
export interface LyricLine {
  time: number
  text: string
}

export function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = []
  for (const raw of lrc.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\]/g)]
    if (stamps.length === 0) continue
    const text = raw.replace(/\[[^\]]*\]/g, '').trim()
    for (const m of stamps) lines.push({ time: Number(m[1]) * 60 + Number(m[2]), text })
  }
  return lines.sort((a, b) => a.time - b.time)
}

/** `time` anında söylenen satırın indeksi (henüz başlamadıysa -1). */
export function activeLine(lines: LyricLine[], time: number): number {
  let lo = 0
  let hi = lines.length - 1
  let found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lines[mid].time <= time + 0.15) {
      found = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return found
}

/** Zaman damgalarını atıp düz metin döndürür (şarkı sayfasındaki sözler için). */
export function plainLyrics(lrc: string): string[][] {
  const blocks: string[][] = [[]]
  for (const line of parseLrc(lrc)) {
    if (!line.text) {
      if (blocks[blocks.length - 1].length) blocks.push([])
    } else blocks[blocks.length - 1].push(line.text)
  }
  return blocks.filter((b) => b.length)
}
