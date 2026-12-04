/** Mağaza / Premium: plan kartları, karşılaştırma ve karakter bakiyesiyle abonelik yönetimi. */
import { useState } from 'react'
import { Link } from 'react-router'
import { Check, Minus, Radio, Shield, Sparkles } from 'lucide-react'
import type { Plan } from '../api/types'
import { useCancelSubscription, useSubscribe } from '../hooks/actions'
import { useMe, usePlans } from '../hooks/queries'
import { APP_NAME } from '../config'
import { cn } from '../lib/cn'
import { fmtMoney } from '../lib/format'
import { Button } from '../ui/controls'
import { Modal } from '../ui/overlay'
import { EmptyState, PageSkeleton, useDocumentTitle } from '../ui/page'

function Confirm({ plan, balance, onClose }: { plan: Plan; balance: number; onClose: () => void }) {
  const subscribe = useSubscribe()
  const cancel = useCancelSubscription()
  const toFree = plan.id === 'free' || plan.priceMonthly === 0
  const enough = balance >= plan.priceMonthly
  const busy = subscribe.isPending || cancel.isPending
  return (
    <Modal
      title={toFree ? `${plan.name} planına geç` : `${plan.name} planını etkinleştir`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button
            variant={toFree ? 'secondary' : 'gold'}
            disabled={busy || (!toFree && !enough)}
            onClick={() =>
              plan.id === 'free'
                ? cancel.mutate(undefined, { onSettled: onClose })
                : subscribe.mutate(plan.id, { onSuccess: onClose })
            }
          >
            {busy ? 'İşleniyor…' : toFree ? 'Planı değiştir' : `Onayla, ${fmtMoney(plan.priceMonthly)} öde`}
          </Button>
        </>
      }
    >
      {toFree ? (
        <p className="text-[15px] text-paper/85">
          Plan sınırların {plan.name} planına ({plan.playlistLimit >= 999 ? 'Sınırsız' : plan.playlistLimit} çalma listesi) göre güncellenir. Mevcut listelerin silinmez.
        </p>
      ) : (
        <>
          <p className="text-[15px] text-paper/85">
            {fmtMoney(plan.priceMonthly)} tutarındaki abonelik ücreti karakterinin oyun içi bakiyesinden düşülür ve plan ayrıcalıkların anında aktif olur.
          </p>
          <dl className="sl-surface-card mt-5 grid grid-cols-2 gap-3 rounded-[16px] p-4 text-[14.5px]">
            <dt className="text-fog">Şu anki bakiye</dt>
            <dd className="text-right font-semibold tabular-nums">{fmtMoney(balance)}</dd>
            <dt className="text-fog">Ödenecek tutar</dt>
            <dd className="text-right font-semibold tabular-nums">−{fmtMoney(plan.priceMonthly)}</dd>
            <dt className="border-t border-line pt-3 font-semibold">Kalan bakiye</dt>
            <dd className={cn('border-t border-line pt-3 text-right font-bold tabular-nums', !enough && 'text-live')}>{fmtMoney(balance - plan.priceMonthly)}</dd>
          </dl>
          {!enough && <p className="mt-3 text-[13.5px] text-live">Karakter bakiyen bu plan için yeterli değil.</p>}
          {plan.requirement && <p className="mt-3 text-[13.5px] text-fog">Koşul: {plan.requirement}</p>}
        </>
      )}
    </Modal>
  )
}

export function StorePage() {
  useDocumentTitle('Premium')
  const { data: me } = useMe()
  const { data, isLoading } = usePlans()
  const [confirm, setConfirm] = useState<Plan | null>(null)
  if (isLoading || !data || !me) return <PageSkeleton />
  const current = me.plan.id

  return (
    <div>
      <section className="relative isolate overflow-hidden px-5 pt-26 pb-10 md:px-8 md:pt-32">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(85%_85%_at_78%_0%,color-mix(in_oklab,var(--color-gold)_28%,transparent),transparent_65%),radial-gradient(60%_70%_at_15%_0%,color-mix(in_oklab,var(--color-brand)_18%,transparent),transparent_70%)]" />
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-gold/30 bg-gold/12 px-3 text-[12px] font-semibold text-gold">
          <Sparkles className="h-3.5 w-3.5" /> {APP_NAME} Premium
        </span>
        <h1 className="mt-3 max-w-[18ch] font-display text-[36px] leading-[1.02] font-medium tracking-[-0.025em] md:text-[54px]">
          Reklamsız dinle, <span className="text-brand">listeni büyüt.</span>
        </h1>
        <p className="mt-4 max-w-[56ch] text-[15.5px] leading-relaxed text-fog">
          Abonelik karaktere bağlıdır ve oyun içi bakiyeden ödenir. Tüm müzik kataloğu, 16 ön ayarlı ekolayzer, canlı radyo ve senkron sözler seni bekliyor.
        </p>
        <div className="sl-surface-card mt-6 inline-flex flex-wrap items-center gap-x-6 gap-y-2 rounded-[16px] px-4 py-3 text-[13.5px]">
          <span>
            <span className="text-fog">Karakter </span>
            <span className="font-semibold">{me.character.name}</span>
          </span>
          <span>
            <span className="text-fog">Plan </span>
            <span className="font-semibold">{me.plan.name}</span>
          </span>
          <span>
            <span className="text-fog">Oyun içi bakiye </span>
            <span className="font-semibold tabular-nums">{fmtMoney(me.balance)}</span>
          </span>
        </div>
      </section>

      {data.plans.length === 0 ? (
        <section className="px-5 md:px-8">
          <EmptyState
            title="Henüz abonelik planı tanımlanmamış"
            body="Şu anda varsayılan standart erişim (reklamsız, ekolayzer açık) tüm karakterler için etkindir. Yönetim panelinden Ücretsiz, Öğrenci ve Premium gibi planları oluşturabilirsin."
            action={
              me.isAdmin ? (
                <Link to="/yonetim">
                  <Button variant="primary" icon={<Shield className="h-4 w-4" />}>
                    Yönetim Panelinden Plan Ekle
                  </Button>
                </Link>
              ) : undefined
            }
          />
        </section>
      ) : (
        <>
          <section className="grid gap-4 px-5 md:px-8 @3xl:grid-cols-3">
            {data.plans.map((plan) => {
              const isCurrent = plan.id === current
              const featured = plan.id === 'premium' || Boolean(plan.badge)
              return (
                <div
                  key={plan.id}
                  className={cn(
                    'relative flex flex-col rounded-[24px] p-6 transition-transform duration-200',
                    featured
                      ? 'border border-gold/45 bg-linear-to-b from-gold/12 via-[var(--sl-surface-1)] to-[var(--sl-surface-1)] shadow-[0_20px_50px_-20px_rgba(255,209,46,0.22)]'
                      : 'sl-surface-card',
                  )}
                >
                  {isCurrent && (
                    <span className="absolute top-5 right-5 rounded-full bg-paper px-2.5 py-0.5 text-[11.5px] font-bold text-night">Mevcut planın</span>
                  )}
                  <h2 className={cn('font-display text-[22px] leading-tight font-medium tracking-[-0.02em]', featured && 'text-gold')}>{plan.name}</h2>
                  <p className="mt-2 min-h-[42px] text-[14px] leading-relaxed text-fog">{plan.tagline}</p>
                  <p className="mt-4">
                    <span className="font-display text-[36px] leading-none font-medium tracking-[-0.025em] tabular-nums">{plan.priceMonthly === 0 ? '$0' : fmtMoney(plan.priceMonthly)}</span>
                    <span className="text-[14px] text-fog"> / ay</span>
                  </p>
                  {plan.requirement && <p className="mt-1.5 text-[12.5px] text-mist">{plan.requirement}</p>}
                  <ul className="mt-6 flex-1 space-y-2.5 border-t border-line pt-5 text-[14px]">
                    {plan.highlights.map((h) => (
                      <li key={h} className="flex gap-2.5">
                        <Check className={cn('mt-0.5 h-4.5 w-4.5 shrink-0', featured ? 'text-gold' : 'text-brand')} />
                        {h}
                      </li>
                    ))}
                  </ul>
                  <Button
                    className="mt-6 w-full"
                    size="lg"
                    variant={isCurrent ? 'secondary' : featured ? 'gold' : plan.priceMonthly === 0 ? 'ghost' : 'primary'}
                    disabled={isCurrent}
                    onClick={() => setConfirm(plan)}
                  >
                    {isCurrent ? 'Kullanıyorsun' : plan.priceMonthly === 0 ? `${plan.name} planına geç` : `${plan.name} planına geç`}
                  </Button>
                </div>
              )
            })}
          </section>

          <section className="mt-14 px-5 md:px-8">
            <h2 className="mb-4 font-display text-[22px] leading-[1.1] font-medium tracking-[-0.025em] md:text-[25px]">Planları karşılaştır</h2>
            <div className="sl-surface-card overflow-x-auto rounded-[24px]">
              <table className="w-full min-w-[520px] text-left text-[14.5px]">
                <thead>
                  <tr className="border-b border-line text-[13px] text-fog">
                    <th className="px-5 py-3.5 font-semibold">Özellik</th>
                    {data.plans.map((p) => (
                      <th key={p.id} className={cn('px-5 py-3.5 text-center font-semibold', p.id === current && 'text-paper')}>
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.compare.map((row) => (
                    <tr key={row.label} className="border-b border-line last:border-0">
                      <td className="px-5 py-3.5">{row.label}</td>
                      {data.plans.map((p) => {
                        const v = row.values[p.id]
                        return (
                          <td key={p.id} className={cn('px-5 py-3.5 text-center', p.id === current && 'bg-[var(--sl-surface-1)]')}>
                            {v === true ? (
                              <Check className="mx-auto h-4.5 w-4.5 text-brand" aria-label="Var" />
                            ) : v === false ? (
                              <Minus className="mx-auto h-4.5 w-4.5 text-mist" aria-label="Yok" />
                            ) : (
                              <span className="font-semibold">{v}</span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section className="sl-surface-card mx-5 mt-11 flex flex-col gap-4 rounded-[24px] p-6 md:mx-8 md:flex-row md:items-center">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-brand/15 text-brand ring-1 ring-inset ring-brand/25">
          <Radio className="h-6.5 w-6.5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[20px] leading-tight font-medium tracking-[-0.02em]">Canlı Radyo ve Jam Herkese Açık</h2>
          <p className="mt-1.5 max-w-[62ch] text-[14px] leading-relaxed text-fog">
            Hangi planda olursan ol arkadaşlarınla canlı Jam odaları kurabilir, senkron sözleri takip edebilir ve FM istasyonlarını dinleyebilirsin.
          </p>
        </div>
        <Link to="/jam">
          <Button variant="secondary">Jam Odası Aç</Button>
        </Link>
      </section>

      {confirm && <Confirm plan={confirm} balance={me.balance} onClose={() => setConfirm(null)} />}
    </div>
  )
}
