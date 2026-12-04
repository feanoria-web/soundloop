import { create } from 'zustand'
import type { ID, PlaylistDTO, TrackDTO } from '../api/types'
import { readJSON, writeJSON } from '../lib/storage'

export type ThemeMode = 'dark' | 'light'

export type ModalState =
  | { type: 'createPlaylist'; trackIds?: ID[] }
  | { type: 'editPlaylist'; playlist: PlaylistDTO }
  | { type: 'deletePlaylist'; playlist: PlaylistDTO }
  | { type: 'addToPlaylist'; tracks: TrackDTO[] }
  | { type: 'upsell'; reason: 'playlist' | 'eq' | 'ads' }
  | { type: 'eq' }

export interface Toast {
  id: number
  message: string
  tone: 'default' | 'error'
  action?: { label: string; href: string }
}

function applyThemeToDom(theme: ThemeMode) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.dataset.theme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#07080a' : '#f7f8fa')
}

const initialTheme: ThemeMode = readJSON<ThemeMode>('theme') === 'light' ? 'light' : 'dark'
applyThemeToDom(initialTheme)

interface UiState {
  theme: ThemeMode
  modal: ModalState | null
  toasts: Toast[]
  fullscreen: 'cover' | 'lyrics' | null
  pageTitle: string
  setTheme(theme: ThemeMode): void
  toggleTheme(): void
  setPageTitle(title: string): void
  openModal(modal: ModalState): void
  closeModal(): void
  toast(message: string, opts?: Partial<Omit<Toast, 'id' | 'message'>>): void
  dismiss(id: number): void
  setFullscreen(view: 'cover' | 'lyrics' | null): void
}

let toastId = 0

export const useUi = create<UiState>()((set, get) => ({
  theme: initialTheme,
  modal: null,
  toasts: [],
  fullscreen: null,
  pageTitle: '',
  setTheme: (theme) => {
    writeJSON('theme', theme)
    applyThemeToDom(theme)
    set({ theme })
  },
  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark'
    writeJSON('theme', next)
    applyThemeToDom(next)
    set({ theme: next })
  },
  setPageTitle: (pageTitle) => set({ pageTitle }),
  openModal: (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),
  toast: (message, opts) => {
    const id = ++toastId
    set({ toasts: [...get().toasts.slice(-2), { id, message, tone: opts?.tone ?? 'default', action: opts?.action }] })
    window.setTimeout(() => get().dismiss(id), opts?.tone === 'error' ? 5000 : 3200)
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  setFullscreen: (fullscreen) => set({ fullscreen }),
}))

export const toast = (message: string, opts?: Partial<Omit<Toast, 'id' | 'message'>>) => useUi.getState().toast(message, opts)
