/**
 * Platformun adı. Arayüzde, sekme başlığında ve editör listelerinde buradan okunur.
 *
 * Not: Metinlerde bu ada Türkçe ek eklenmedi ("X'e", "X'ta" gibi), çünkü ek ünlü
 * uyumuna göre değişir; ad değişince cümleler bozulmasın diye ad hep eksiz geçer.
 */
export const APP_NAME = 'Soundloop'

export const APP_TAGLINE = "Los Santos'un müziği, radyosu ve sahnesi."

/** Kapak ya da renk bilgisi olmayan sayfalarda kullanılan marka paleti [vurgu, yüzey, zemin]. */
export const BRAND_PALETTE: [string, string, string] = ['#22c55e', '#111216', '#07080a']

/** Oyun içi para birimi. */
export const CURRENCY_SYMBOL = '$'

/** localStorage anahtarlarının öneki (sahte veritabanı, oturum, oynatıcı tercihleri). */
export const STORAGE_PREFIX = 'muzik-proto'

/** true iken arayüzde "prototip" uyarıları ve demo kısayolları görünür. */
export const IS_PROTOTYPE = true
