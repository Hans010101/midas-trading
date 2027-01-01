'use client'

/** 公司侧栏里的研究内容:最新财报、最近信号、公司名片。 */

import type { CompanyProfile } from '@midas/shared'
import Link from 'next/link'

import { useRuntimeLocale } from '@/components/i18n/locale-runtime-provider'
import { cn } from '@/lib/utils'

import { Direction, GradeTag } from './parts'

const TITLE = 'mt-6 font-serif text-lg font-bold'

export function CompanyProfileView({ profile: { card, earnings, signals } }: { profile: CompanyProfile }) {
  const { locale } = useRuntimeLocale()
  const t = (zh: string, en: string) => locale === 'en' ? en : zh
  const facts: [string, string | number | null][] = card ? [
    [t('竞争', 'Competition'), card.competition], [t('客户', 'Customers'), card.customers],
    [t('成立', 'Founded'), card.founded], [t('总部', 'Headquarters'), card.hq],
    [t('员工', 'Employees'), typeof card.employees === 'number' ? card.employees.toLocaleString('en') : card.employees],
  ] : []
  const number = (value: number | null) => value === null ? '—' : value.toLocaleString('en', { maximumFractionDigits: 2 })
  return (
    <div className="text-[15px] leading-relaxed">
      {earnings && (
        <Link href={`/chain/earnings/${earnings.code}`} className="mt-4 block rounded-lg border border-border bg-surface-card px-3.5 py-2.5 hover:border-midas-red">
          <span className="flex items-center gap-2 text-sm text-muted-foreground">{t('财报', 'Earnings')} {earnings.period}<GradeTag grade={earnings.sig} /></span>
          <span className="mt-0.5 block font-medium">{earnings.line}</span>
        </Link>
      )}
      {card?.positioning && <p className="mt-4">{card.positioning}</p>}
      {signals.length > 0 && (
        <>
          <h3 className={TITLE}>{t('最近信号', 'Recent signals')}</h3>
          <ul className="mt-1 divide-y divide-border">
            {signals.map((signal, index) => (
              <li key={index} className="py-2"><span className="font-mono text-sm text-muted-foreground">{signal.date.slice(5)}</span> <Direction dir={signal.dir} /> {signal.event}</li>
            ))}
          </ul>
        </>
      )}
      {card && (
        <>
          {([[t('产品', 'Products'), card.products], [t('护城河', 'Moat'), card.moat]] as const).map(([label, items]) => items.length > 0 && (
            <section key={label}>
              <h3 className={TITLE}>{label}</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5 marker:text-midas-red">{items.map((item) => <li key={item}>{item}</li>)}</ul>
            </section>
          ))}
          {card.mix.length > 0 && (
            <section>
              <h3 className={TITLE}>{t('收入构成', 'Revenue mix')}</h3>
              <ul className="mt-2 space-y-2">
                {card.mix.map((item) => (
                  <li key={item.label}>
                    <span className="flex justify-between gap-3"><span>{item.label}</span><span className="font-mono">{item.pct}%</span></span>
                    <span aria-hidden="true" className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-foreground/10"><span className="block h-full rounded-full bg-midas-red" style={{ width: `${Math.max(0, Math.min(100, item.pct))}%` }} /></span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {card.history.length > 0 && (
            <section>
              <h3 className={TITLE}>{t('近三年', 'Last three years')}</h3>
              <table className="mt-1 w-full text-right font-mono text-sm tabular-nums">
                <thead><tr className="font-sans text-muted-foreground"><th scope="col" className="py-1 text-left font-normal">{card.history[0]!.unit}</th><th scope="col" className="font-normal">{t('收入', 'Revenue')}</th><th scope="col" className="font-normal">{t('净利', 'Net profit')}</th></tr></thead>
                <tbody>
                  {card.history.map((year) => (
                    <tr key={year.year} className="border-t border-border"><td className="py-1.5 text-left">{year.year}</td><td>{number(year.revenue)}</td><td className={cn((year.profit ?? 0) < 0 && 'text-down')}>{number(year.profit)}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
          {facts.some(([, value]) => value !== null) && (
            <dl className="mt-5 space-y-2 border-t border-border pt-4">
              {facts.map(([label, value]) => value !== null && <div key={label} className="flex gap-4"><dt className="w-12 shrink-0 text-muted-foreground">{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
        </>
      )}
    </div>
  )
}
