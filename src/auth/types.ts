import type { ID, Palette } from '../api/types'

export interface Account {
  id: ID
  username: string
  email?: string | null
  role: 'admin' | 'user'
}

export interface CharacterSummary {
  id: ID
  name: string
  district: string
  bio?: string
  avatarUrl?: string
  palette: Palette
  planName: string
  isPremium: boolean
  artistName: string | null
  balance?: number
}

export interface Session {
  account: Account
  /** null → hesap açık ama karakter seçilmedi. */
  characterId: ID | null
}

export interface AuthStatus {
  hasAnyAccount: boolean
  gtawEnabled: boolean
  session: Session | null
}

export interface CharacterInput {
  name: string
  district?: string
  bio?: string
  avatarUrl?: string | null
  palette?: Palette
}

export interface AuthProvider {
  readonly name: string
  getToken(): string | null
  getSession(): Session | null
  subscribe(listener: () => void): () => void
  fetchStatus(): Promise<AuthStatus>
  register(input: { username: string; email?: string; password: string }): Promise<Session>
  login(input: { username: string; password: string }): Promise<Session>
  startGtawOAuth(): void
  consumeOAuthToken(token: string): Promise<Session | null>
  listCharacters(): Promise<CharacterSummary[]>
  createCharacter(input: CharacterInput): Promise<CharacterSummary>
  updateCharacter(id: ID, patch: Partial<CharacterInput>): Promise<CharacterSummary>
  deleteCharacter(id: ID): Promise<void>
  selectCharacter(characterId: ID): Promise<Session>
  clearCharacter(): Promise<Session | null>
  logout(): Promise<void>
}
