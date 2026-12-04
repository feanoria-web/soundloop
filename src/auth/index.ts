import { mockAuth } from './mockAuth'
import type { AuthProvider } from './types'

/**
 * Uygulamanın kullandığı tek kimlik sağlayıcı. GTA World OAuth hazır olunca
 * burada gerçek sağlayıcıya geçilecek; arayüzün geri kalanı değişmeyecek.
 */
export const auth: AuthProvider = mockAuth

export type { AuthProvider, Session, CharacterSummary, Account } from './types'
