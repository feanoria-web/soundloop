import { useEffect, useRef, type ReactNode } from 'react'
import { BrowserRouter, HashRouter, MemoryRouter, Navigate, Route, Routes } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useSession } from './auth/useSession'
import { AppShell } from './layout/AppShell'
import { ArtistPage } from './pages/Artist'
import { ArtistPanelPage } from './pages/ArtistPanel'
import { GenrePage, LabelPage, NotFoundPage } from './pages/Browse'
import { HomePage } from './pages/Home'
import { LibraryPage } from './pages/Library'
import { CharacterSelectPage, LoginPage } from './pages/Login'
import { LikedPage, PlaylistPage } from './pages/Playlist'
import { ProfilePage } from './pages/Profile'
import { QueuePage } from './pages/Queue'
import { RadioPage } from './pages/Radio'
import { ReleasePage } from './pages/Release'
import { SearchPage } from './pages/Search'
import { StorePage } from './pages/Store'
import { TrackPage } from './pages/Track'
import { usePlayer } from './player/store'

/** Oturum yoksa girişe, karakter seçilmediyse karakter seçimine yönlendirir. */
function RequireCharacter({ children }: { children: ReactNode }) {
  const session = useSession()
  if (!session) return <Navigate to="/giris" replace />
  if (!session.characterId) return <Navigate to="/giris/karakter" replace />
  return <>{children}</>
}

/** Karakter değişince önbelleği ve oynatıcıyı temizler (her karakterin kütüphanesi ayrı). */
function SessionWatcher() {
  const session = useSession()
  const qc = useQueryClient()
  const prev = useRef(session?.characterId)
  useEffect(() => {
    const id = session?.characterId
    if (prev.current !== undefined && prev.current !== id) {
      qc.clear()
      usePlayer.getState().reset()
    }
    prev.current = id
  }, [session?.characterId, qc])
  return null
}

const mode = import.meta.env.VITE_ROUTER ?? 'browser'
const Router = mode === 'memory' ? MemoryRouter : mode === 'hash' ? HashRouter : BrowserRouter

export function App() {
  return (
    <Router>
      <SessionWatcher />
      <Routes>
        <Route path="/giris" element={<LoginPage />} />
        <Route path="/giris/karakter" element={<CharacterSelectPage />} />
        <Route
          element={
            <RequireCharacter>
              <AppShell />
            </RequireCharacter>
          }
        >
          <Route index element={<HomePage />} />
          <Route path="ara" element={<SearchPage />} />
          <Route path="tur/:id" element={<GenrePage />} />
          <Route path="label/:id" element={<LabelPage />} />
          <Route path="sanatci/:id" element={<ArtistPage />} />
          <Route path="yayin/:id" element={<ReleasePage />} />
          <Route path="sarki/:id" element={<TrackPage />} />
          <Route path="liste/:id" element={<PlaylistPage />} />
          <Route path="begenilenler" element={<LikedPage />} />
          <Route path="kutuphane" element={<LibraryPage />} />
          <Route path="radyo" element={<RadioPage />} />
          <Route path="magaza" element={<StorePage />} />
          <Route path="profil/:id" element={<ProfilePage />} />
          <Route path="sanatci-paneli" element={<ArtistPanelPage />} />
          <Route path="sira" element={<QueuePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Router>
  )
}
