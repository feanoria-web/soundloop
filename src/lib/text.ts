/**
 * Arama için Türkçe duyarlı sadeleştirme: "Şarkı" ve "sarki" aynı sonucu verir,
 * "İSTANBUL" doğru küçülür ("ı/i" sorunu yaşanmaz).
 */
export function normalize(input: string): string {
  return input
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/**
 * Basit eşleşme puanı: tam eşleşme > baştan eşleşme > kelime başı > içinde geçme.
 * 0 = eşleşme yok. Sorgunun her kelimesi metinde bulunmalı.
 */
export function matchScore(query: string, text: string): number {
  const q = normalize(query)
  const t = normalize(text)
  if (!q || !t) return 0
  if (t === q) return 100
  if (t.startsWith(q)) return 80
  const words = t.split(' ')
  const tokens = q.split(' ')
  let score = 0
  for (const token of tokens) {
    if (words.some((w) => w.startsWith(token))) score += 50 / tokens.length
    else if (t.includes(token)) score += 25 / tokens.length
    else return 0
  }
  return score
}
