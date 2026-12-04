import { readJSON, removeKey, writeJSON } from '../lib/storage'
import { characterState, findArtist } from '../api/mock/db'
import { ACCOUNT, CHARACTERS, PLANS } from '../api/mock/data/world'
import type { AuthProvider, CharacterSummary, Session } from './types'

const SESSION_KEY = 'session'
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Geliştirme için sahte giriş. "GTA World ile giriş yap" anında demo hesabını açar.
 * Oturum localStorage'da tutulur.
 */
class MockAuthProvider implements AuthProvider {
  readonly name = 'mock'
  private session: Session | null = readJSON<Session>(SESSION_KEY)
  private listeners = new Set<() => void>()

  getSession = (): Session | null => this.session

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private set(next: Session | null) {
    this.session = next
    if (next) writeJSON(SESSION_KEY, next)
    else removeKey(SESSION_KEY)
    this.listeners.forEach((l) => l())
  }

  async login(): Promise<Session> {
    // Gerçekte: UCP yetkilendirme sayfasına yönlendirme ve geri dönüş.
    await wait(700)
    const next: Session = { account: { id: ACCOUNT.id, username: ACCOUNT.username }, characterId: null }
    this.set(next)
    return next
  }

  async listCharacters(): Promise<CharacterSummary[]> {
    await wait(150)
    const accountId = this.session?.account.id
    return CHARACTERS.filter((c) => c.accountId === accountId).map((c) => {
      const st = characterState(c.id)
      const plan = PLANS.find((p) => p.id === st.plan) ?? PLANS[0]
      const artist = st.artistId ? findArtist(st.artistId) : undefined
      return {
        id: c.id,
        name: c.name,
        district: c.district,
        palette: c.palette,
        planName: plan.name,
        isPremium: plan.id !== 'free',
        artistName: artist?.name ?? null,
      }
    })
  }

  async selectCharacter(characterId: string): Promise<Session> {
    if (!this.session) throw new Error('Önce giriş yapılmalı')
    await wait(250)
    const next = { ...this.session, characterId }
    this.set(next)
    return next
  }

  async clearCharacter(): Promise<Session | null> {
    if (!this.session) return null
    const next = { ...this.session, characterId: null }
    this.set(next)
    return next
  }

  async logout(): Promise<void> {
    this.set(null)
  }
}

export const mockAuth = new MockAuthProvider()
