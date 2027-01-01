'use client'

import type { IndustrySignals, SignalDirection, SignalLevel } from '@midas/shared'
import { X } from 'lucide-react'
import { useState } from 'react'

import { useRuntimeDocumentTitle } from '@/hooks/use-runtime-document-title'
import { nameOf } from '@/lib/industry-chain'
import { cn } from '@/lib/utils'

import { Breadcrumb, Filter, PANEL, SignalItem, directionText, useText } from './parts'

export function SignalsPage({ data, initialDate }: { data: IndustrySignals; initialDate: string | null }) {
  const { locale, t } = useText()
  useRuntimeDocumentTitle({ locale, english: 'Industry Signals', chinese: '产业链信号' })
  const [level, setLevel] = useState<SignalLevel | 'all'>('all')
  const [dir, setDir] = useState<SignalDirection | 'all'>('all')
  const [chain, setChain] = useState('all')
  const [date, setDate] = useState(initialDate)
  const names = new Map(data.chains.map((item) => [item.key, nameOf(item, locale)]))
  const shown = data.signals.filter((signal) =>
    (level === 'all' || signal.level === level) && (dir === 'all' || signal.dir === dir)
    && (chain === 'all' || signal.chain === chain) && (!date || signal.date === date))
  const days = [...new Set(shown.map((signal) => signal.date))]
  const all = { value: 'all' as const, label: t('全部', 'All') }
  return (
    <>
      <Breadcrumb items={[{ label: t('信号', 'Signals') }]} />
      <h1 className="font-serif text-2xl font-bold sm:text-3xl">{t('产业链信号', 'Industry signals')}</h1>
      <div className="mt-4 space-y-2">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Filter label={t('级别', 'Level')} value={level} onChange={setLevel} options={[all, ...(['P1', 'P2', 'P3'] as const).map((value) => ({ value, label: value }))]} />
          <Filter label={t('方向', 'Direction')} value={dir} onChange={setDir} options={[all, ...(['good', 'bad', 'neutral'] as const).map((value) => ({ value, label: directionText(value, locale) }))]} />
        </div>
        <Filter label={t('产业', 'Industry')} value={chain} onChange={setChain} options={[all, ...data.chains.map((item) => ({ value: item.key, label: nameOf(item, locale) }))]} />
        {date && (
          <button type="button" onClick={() => setDate(null)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-midas-red px-3.5 py-1 font-mono text-sm text-midas-red dark:text-midas-red-soft">
            {date}<X aria-label={t('清除日期', 'Clear date')} className="h-4 w-4" />
          </button>
        )}
      </div>
      {days.map((day) => (
        <section key={day}>
          <h2 className="mb-2 mt-6 font-mono text-[15px] font-semibold">{day}</h2>
          <div className={cn(PANEL, 'divide-y divide-border')}>
            {shown.filter((signal) => signal.date === day).map((signal, index) => <SignalItem key={index} signal={signal} chain={names.get(signal.chain)} date={false} />)}
          </div>
        </section>
      ))}
      {shown.length === 0 && <p role="status" className="mt-8 text-center text-muted-foreground">{t('没有符合条件的信号', 'No matching signals')}</p>}
    </>
  )
}
