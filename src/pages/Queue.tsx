/** Sıra: şu an çalan, sıraya eklenenler ve bağlamdan sıradakiler. */
import { Link } from 'react-router'
import { X } from 'lucide-react'
import { usePlayer } from '../player/store'
import { Cover } from '../ui/art'
import { Button, EqBars, IconButton } from '../ui/controls'
import { EmptyState, SectionTitle, useDocumentTitle } from '../ui/page'
import { MiniTrackRow } from '../ui/TrackList'

export function QueuePage() {
  useDocumentTitle('Sıra')
  const mode = usePlayer((s) => s.mode)
  const current = usePlayer((s) => s.current)
  const station = usePlayer((s) => s.station)
  const isPlaying = usePlayer((s) => s.isPlaying)
  const queue = usePlayer((s) => s.queue)
  const tracks = usePlayer((s) => s.tracks)
  const order = usePlayer((s) => s.order)
  const cursor = usePlayer((s) => s.cursor)
  const context = usePlayer((s) => s.context)
  const repeat = usePlayer((s) => s.repeat)
  const shuffle = usePlayer((s) => s.shuffle)
  const { removeFromQueue, clearQueue, playFromQueue, playFromOrder, toggle } = usePlayer.getState()

  const upcoming = order.slice(cursor + 1, cursor + 41).map((idx, i) => ({ track: tracks[idx], pos: cursor + 1 + i }))

  return (
    <div className="px-2 pt-20 md:px-4">
      <div className="px-3.5">
        <p className="text-[12px] font-semibold text-brand">Çalma akışı</p>
        <h1 className="mt-1 font-display text-[32px] leading-[1.06] font-medium tracking-[-0.025em] md:text-[42px]">Sıra</h1>
      </div>

      {mode === 'radio' && station ? (
        <section className="mt-8 px-3.5">
          <SectionTitle>Şu an dinliyorsun</SectionTitle>
          <div className="sl-surface-card flex items-center gap-4 rounded-[20px] p-4">
            <Cover spec={{ pattern: 'dial', palette: station.palette, seed: station.id, text: station.frequency, imageUrl: station.coverUrl }} className="h-16 w-16 rounded-[12px]" />
            <div className="min-w-0 flex-1">
              <p className="font-display text-[20px] leading-tight font-medium tracking-[-0.02em]">{station.name}</p>
              <p className="mt-1 text-[13.5px] text-fog">Canlı radyoda sıra yoktur; şarkıları istasyon seçer.</p>
            </div>
            <Link to="/radyo">
              <Button size="sm">Radyoya git</Button>
            </Link>
          </div>
        </section>
      ) : !current ? (
        <div className="mt-8 px-3.5">
          <EmptyState
            title="Sıra boş"
            body="Bir albüm ya da liste çalmaya başla; sıradaki şarkılar burada görünür."
            action={
              <Link to="/ara">
                <Button variant="primary">Müzik bul</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <section className="mt-8">
            <h2 className="mb-2 px-3.5 font-display text-[18px] leading-tight font-medium tracking-[-0.02em]">Şu an çalıyor</h2>
            <MiniTrackRow track={current} active onPlay={toggle} trailing={isPlaying ? <EqBars className="mr-2" /> : <span className="w-[22px]" />} />
          </section>

          {queue.length > 0 && (
            <section className="mt-8">
              <div className="mb-2 flex items-end justify-between px-3.5">
                <h2 className="font-display text-[18px] leading-tight font-medium tracking-[-0.02em]">Sıraya eklediklerin</h2>
                <button onClick={clearQueue} className="text-[13.5px] font-semibold text-fog hover:text-paper">
                  Temizle
                </button>
              </div>
              {queue.map((t, i) => (
                <MiniTrackRow
                  key={`${t.id}-${i}`}
                  track={t}
                  onPlay={() => playFromQueue(i)}
                  trailing={
                    <IconButton label="Sıradan çıkar" size="sm" onClick={() => removeFromQueue(i)}>
                      <X className="h-4 w-4" />
                    </IconButton>
                  }
                />
              ))}
            </section>
          )}

          <section className="mt-8">
            <h2 className="mb-1 px-3.5 font-display text-[18px] leading-tight font-medium tracking-[-0.02em]">Sıradakiler</h2>
            <p className="mb-2.5 px-3.5 text-[13px] text-mist">
              Çalınan yer:{' '}
              {context?.href ? (
                <Link to={context.href} className="font-semibold text-fog hover:text-paper hover:underline">
                  {context.name}
                </Link>
              ) : (
                <span className="font-semibold text-fog">{context?.name}</span>
              )}
              {shuffle ? ' · Karıştırma açık' : ''}
              {repeat === 'all' ? ' · Tekrar açık: bitince baştan başlar.' : repeat === 'one' ? ' · Bu şarkı tekrar edilecek.' : ''}
            </p>
            {upcoming.length === 0 ? (
              <p className="px-3.5 py-3 text-fog">Bu bağlamda başka şarkı kalmadı.</p>
            ) : (
              upcoming.map(({ track, pos }) => <MiniTrackRow key={`${track.id}-${pos}`} track={track} onPlay={() => playFromOrder(pos)} trailing={<span className="w-[22px]" />} />)
            )}
          </section>
        </>
      )}
    </div>
  )
}
