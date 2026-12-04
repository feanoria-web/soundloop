import { ApiError, type ApiErrorCode } from '../api/errors'
import { readJSON, removeKey, writeJSON } from '../lib/storage'
import type { AuthProvider, AuthStatus, CharacterInput, CharacterSummary, Session } from './types'

const AUTH_STORAGE_KEY = 'auth-session'
const API_BASE = import.meta.env.VITE_API_URL ?? '/api'

interface StoredAuth {
  token: string
  session: Session
}

class HttpAuthProvider implements AuthProvider {
  readonly name = 'http'
  private stored: StoredAuth | null = readJSON<StoredAuth>(AUTH_STORAGE_KEY)
  private listeners = new Set<() => void>()

  constructor() {
    // Arka planda oturumun geçerliliğini doğrula
    if (this.stored?.token) {
      void this.verifyStoredSession()
    }
  }

  getToken = (): string | null => this.stored?.token ?? null

  getSession = (): Session | null => this.stored?.session ?? null

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private save(next: StoredAuth | null) {
    this.stored = next
    if (next) writeJSON(AUTH_STORAGE_KEY, next)
    else removeKey(AUTH_STORAGE_KEY)
    this.listeners.forEach((l) => l())
  }

  private async request<T>(method: string, path: string, body?: unknown, tokenOverride?: string | null): Promise<T> {
    const token = tokenOverride !== undefined ? tokenOverride : this.getToken()
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include',
    })
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { code?: ApiErrorCode; message?: string; meta?: Record<string, unknown> }
      if (res.status === 401 && path !== '/auth/login' && path !== '/auth/register') {
        this.save(null)
      }
      throw new ApiError(payload.code ?? 'VALIDATION', payload.message ?? `İstek başarısız (${res.status})`, payload.meta)
    }
    return (res.status === 204 ? undefined : await res.json()) as T
  }

  private async verifyStoredSession() {
    try {
      const status = await this.fetchStatus()
      if (!status.session && this.stored) {
        this.save(null)
      } else if (status.session && this.stored) {
        this.save({ token: this.stored.token, session: status.session })
      }
    } catch {
      // Çevrimdışıysa yerel oturumu koru
    }
  }

  async fetchStatus(): Promise<AuthStatus> {
    return this.request<AuthStatus>('GET', '/auth/status')
  }

  async register(input: { username: string; email?: string; password: string }): Promise<Session> {
    const res = await this.request<{ token: string; session: Session }>('POST', '/auth/register', input, null)
    this.save({ token: res.token, session: res.session })
    return res.session
  }

  async login(input: { username: string; password: string }): Promise<Session> {
    const res = await this.request<{ token: string; session: Session }>('POST', '/auth/login', input, null)
    this.save({ token: res.token, session: res.session })
    return res.session
  }

  startGtawOAuth(): void {
    window.location.href = `${API_BASE}/auth/gtaw/start`
  }

  async consumeOAuthToken(token: string): Promise<Session | null> {
    const status = await this.request<AuthStatus>('GET', '/auth/status', undefined, token)
    if (status.session) {
      this.save({ token, session: status.session })
      return status.session
    }
    return null
  }

  async listCharacters(): Promise<CharacterSummary[]> {
    return this.request<CharacterSummary[]>('GET', '/auth/characters')
  }

  async createCharacter(input: CharacterInput): Promise<CharacterSummary> {
    return this.request<CharacterSummary>('POST', '/auth/characters', input)
  }

  async updateCharacter(id: string, patch: Partial<CharacterInput>): Promise<CharacterSummary> {
    return this.request<CharacterSummary>('PATCH', `/auth/characters/${encodeURIComponent(id)}`, patch)
  }

  async deleteCharacter(id: string): Promise<void> {
    await this.request<void>('DELETE', `/auth/characters/${encodeURIComponent(id)}`)
    if (this.stored?.session.characterId === id) {
      this.save({ token: this.stored.token, session: { ...this.stored.session, characterId: null } })
    }
  }

  async selectCharacter(characterId: string): Promise<Session> {
    if (!this.stored) throw new Error('Önce giriş yapılmalı.')
    const session = await this.request<Session>('POST', '/auth/select-character', { characterId })
    this.save({ token: this.stored.token, session })
    return session
  }

  async clearCharacter(): Promise<Session | null> {
    if (!this.stored) return null
    const session = await this.request<Session>('POST', '/auth/clear-character', {})
    this.save({ token: this.stored.token, session })
    return session
  }

  async logout(): Promise<void> {
    const token = this.stored?.token
    this.save(null)
    if (token) {
      try {
        await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          keepalive: true,
        })
      } catch {
        // ignore
      }
    }
  }
}

export const httpAuth = new HttpAuthProvider()
