import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useMe } from '../hooks/queries'
import { PlayerController } from '../player/PlayerController'
import { usePlayer } from '../player/store'
import { ToastHost } from '../ui/overlay'
import { useUi } from '../ui/uiStore'
import { MobileNav, Sidebar, TopBar } from './Chrome'
import { FullscreenPlayer } from './FullscreenPlayer'
import { ModalHost } from './Modals'
import { PlayerBar } from './PlayerBar'

export function AppShell() {
  const main = useRef<HTMLElement>(null)
  const [solid, setSolid] = useState(false)
  const { pathname } = useLocation()
  const pageTitle = useUi((s) => s.pageTitle)
  const { data: me } = useMe()
  const setAdsEnabled = usePlayer((s) => s.setAdsEnabled)

  useEffect(() => {
    main.current?.scrollTo({ top: 0 })
    setSolid(false)
  }, [pathname])

  useEffect(() => {
    if (me) setAdsEnabled(me.plan.ads)
  }, [me, setAdsEnabled])

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-night">
      <PlayerController />
      <div className="flex min-h-0 flex-1 gap-2.5 md:p-2.5">
        <Sidebar />
        <main
          ref={main}
          id="icerik"
          onScroll={(e) => setSolid(e.currentTarget.scrollTop > 120)}
          className="@container relative min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-deck md:rounded-[22px] md:border md:border-line"
        >
          <TopBar solid={solid} title={pageTitle} />
          <div className="-mt-[68px] pb-32 md:pb-36">
            <Outlet />
          </div>
        </main>
      </div>
      <PlayerBar />
      <MobileNav />
      <FullscreenPlayer />
      <ModalHost />
      <ToastHost />
    </div>
  )
}
