import { useEffect, useRef } from 'react'
import { BrowserRouter, HashRouter, MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useSession } from './auth/useSession'
import { AppShell } from './layout/AppShell'
import { AdminPage } from './pages/Admin'
import { ArtistPage } from './pages/Artist'
import { ArtistPanelPage } from './pages/ArtistPanel'
import { GenrePage, LabelPage, NotFoundPage } from './pages/Browse'
import { HomePage } from './pages/Home'
import { JamPage } from './pages/Jam'
import { LandingPage } from './pages/Landing'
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
import { ToastHost } from './ui/overlay'

/**
 * Oturum açılmamışsa `/` adresinde orijinal Soundloop tanıtım sayfasını gösterir,
 * diğer sayfalarda `/giris`'e yönlendirir. Karakter seçilmemişse `/giris/karakter`'e alır.
 */
function ShellOrLanding() {
  const session = useSession()
  const { pathname } = useLocation()
  if (!session) {
    return pathname === '/' ? <LandingPage /> : <Navigate to="/giris" replace />
  }
  if (!session.characterId) {
    return <Navigate to="/giris/karakter" replace />
  }
  return <AppShell />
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
        <Route path="/tanitim" element={<LandingPage />} />
        <Route path="/giris" element={<LoginPage />} />
        <Route path="/giris/karakter" element={<CharacterSelectPage />} />
        <Route element={<ShellOrLanding />}>
          <Route index element={<HomePage />} />
          <Route path="ara" element={<SearchPage />} />
          <Route path="jam" element={<JamPage />} />
          <Route path="jam/:code" element={<JamPage />} />
          <Route path="yonetim" element={<AdminPage />} />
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
      <ToastHost />
    </Router>
  )
}
