import type { ID, Palette } from '../api/types'

/** GTA World (UCP) hesabı. Bir hesabın birden çok karakteri olabilir. */
export interface Account {
  id: ID
  username: string
}

export interface CharacterSummary {
  id: ID
  name: string
  district: string
  palette: Palette
  planName: string
  isPremium: boolean
  artistName: string | null
}

export interface Session {
  account: Account
  /** null → hesap açık ama karakter seçilmedi. */
  characterId: ID | null
}

/**
 * Kimlik doğrulama sağlayıcısı. Şu an `MockAuthProvider` kullanılıyor.
 * GTA World OAuth uygulama kaydı onaylanınca `GtaWorldAuthProvider` bu arayüzü
 * uygulayacak (login → UCP'ye yönlendirme, dönüşte kod → token takası arka uçta).
 */
export interface AuthProvider {
  readonly name: string
  getSession(): Session | null
  subscribe(listener: () => void): () => void
  login(): Promise<Session>
  listCharacters(): Promise<CharacterSummary[]>
  selectCharacter(characterId: ID): Promise<Session>
  /** Karakter seçimine geri döner (hesap açık kalır). */
  clearCharacter(): Promise<Session | null>
  logout(): Promise<void>
}
