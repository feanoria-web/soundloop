import { httpAuth } from './httpAuth'
import type { AuthProvider } from './types'

export const auth: AuthProvider = httpAuth

export type { AuthProvider, Session, CharacterSummary, CharacterInput, Account, AuthStatus } from './types'
