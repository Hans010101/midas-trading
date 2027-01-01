'use client'

import type { ChainMap as ChainMapData, IndustryHome, SectorSummary } from '@midas/shared'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'

import { useRuntimeDocumentTitle } from '@/hooks/use-runtime-document-title'
import { nameOf } from '@/lib/industry-chain'
import { cn } from '@/lib/utils'

import { Change } from './change'
import { ChainMap } from './chain-map'
import { ChainSearch } from './chain-search'
import { ChainUnavailable } from './chain-shell'
import { CompanyButton, GRADES, GradeTag, Heading, LevelTag, PANEL, ROW_LINK, gradeText, useText } from './parts'

const MORE = 'inline-flex min-h-9 items-center hover:text-midas-red'

function Counts({ data, home }: { data: ChainMapData; home: IndustryHome }) {
  const { t } = useText()
  const segments = data.chains.reduce((sum, chain) => sum + chain.segmentCount, 0)
  const items = [
    { label: t('本周信号', 'Signals this week'), value: home.counts.weekSignals, href: '/chain/signals' },
    { label: t('财报', 'Earnings'), value: home.counts.earnings, href: '/chain/earnings' },
    { label: t('关键节点', 'Key nodes'), value: home.counts.nodes, href: '/chain/nodes' },
    { label: t('产业', 'Industries'), value: data.chains.length, href: '#map' },
    { label: t('环节', 'Segments'), value: segments, href: '#map' },
    { label: t('公司', 'Companies'), value: home.counts.companies, href: '#map' },
  ]
  return (
    <ul className="grid grid-cols-3 gap-2 lg:grid-cols-6">
      {items.map((item) => (
        <li key={item.label}>
          <Link href={item.href} className={cn(PANEL, 'block px-3.5 py-2.5 hover:border-midas-red')}>
            <span className="block truncate text-[13px] text-muted-foreground">{item.label}</span>
            <b className="block font-mono text-2xl font-semibold tabular-nums">{item.value.toLocaleString('en')}</b>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function SignalChart({ days }: { days: IndustryHome['days'] }) {
  const { t } = useText()
  const top = Math.max(1, ...days.map((day) => day.good + day.bad + day.neutral))
  return (
    <ol className="flex h-52 min-w-0 flex-1 gap-0.5 sm:gap-1">
      {days.map((day, index) => {
        const total = day.good + day.bad + day.neutral
        const label = `${day.date} ${t('利好', 'positive')} ${day.good} · ${t('利空', 'negative')} ${day.bad}${day.neutral ? ` · ${t('中性', 'neutral')} ${day.neutral}` : ''}`
        return (
          <li key={day.date} className="min-w-0 flex-1">
            <Link href={`/chain/signals?date=${day.date}`} prefetch={false} title={label} aria-label={label} className="flex h-full flex-col items-center rounded hover:bg-surface-subtle">
              <span className="flex w-full flex-1 flex-col items-center justify-end">
                {total > 0 && <span className="mb-1 font-mono text-[13px] leading-none text-muted-foreground">{total}</span>}
                {total > 0 ? (
                  <span className="flex w-3/5 flex-col overflow-hidden rounded-t" style={{ height: `${(total / top) * 80}%` }}>
                    <span className="bg-down" style={{ flexGrow: day.bad }} />
                    <span className="bg-foreground/30" style={{ flexGrow: day.neutral }} />
                    <span className="bg-up" style={{ flexGrow: day.good }} />
                  </span>
                ) : <span className="h-0.5 w-3/5 rounded-full bg-foreground/15" />}
              </span>
              <span className={cn('h-6 whitespace-nowrap pt-1.5 font-mono text-xs text-muted-foreground', index % 3 !== 2 && 'invisible')}>{day.date.slice(5)}</span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

function Signals({ home }: { home: IndustryHome }) {
  const { t } = useText()
  const sum = (key: 'good' | 'bad') => home.days.reduce((total, day) => total + day[key], 0)
  if (home.days.every((day) => day.good + day.bad + day.neutral === 0)) return null
  return (
    <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
      <section className="flex min-w-0 flex-col">
        <Heading extra={<Link href="/chain/signals" className={MORE}>{t('全部信号', 'All signals')} →</Link>}>{t('本周核心', 'This week')}</Heading>
        <ul className={cn(PANEL, 'flex-1 divide-y divide-border')}>
          {home.core.map((signal, index) => (
            <li key={index} className="flex min-h-11 items-center gap-2.5 px-3.5 py-2">
              <LevelTag level={signal.level} />
              <span className="line-clamp-2 min-w-0 text-[15px]">
                {signal.companyId
                  ? <CompanyButton id={signal.companyId} className="font-semibold">{signal.company}</CompanyButton>
                  : <b className="font-semibold">{signal.company}</b>}{' '}
                <Link href={`/chain/${signal.chain}`} prefetch={false} className="hover:text-midas-red">{signal.event}</Link>
              </span>
            </li>
          ))}
          {home.core.length === 0 && <li className="px-3.5 py-3 text-sm text-muted-foreground">{t('本周没有新信号', 'No new signals this week')}</li>}
        </ul>
      </section>
      <section className="flex min-w-0 flex-col">
        <Heading extra={<><span className="text-up">{t('利好', 'Positive')} {sum('good')}</span> · <span className="text-down">{t('利空', 'Negative')} {sum('bad')}</span></>}>
          {t('近 15 日信号', 'Signals, last 15 days')}
        </Heading>
        <div className={cn(PANEL, 'flex flex-1 px-3 pb-1 pt-3')}><SignalChart days={home.days} /></div>
      </section>
    </div>
  )
}

function Earnings({ home }: { home: IndustryHome }) {
  const { locale, t } = useText()
  if (!home.counts.earnings) return null
  return (
    <section>
      <Heading extra={<Link href="/chain/earnings" className={MORE}>{t(`全部 ${home.counts.earnings} 家`, `All ${home.counts.earnings}`)} →</Link>}>{t('财报', 'Earnings')}</Heading>
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-[2fr_3fr]">
        <ul className="grid grid-cols-4 gap-2 lg:grid-cols-2">
          {GRADES.map((grade) => (
            <li key={grade}>
              <Link href={`/chain/earnings?grade=${encodeURIComponent(grade)}`} prefetch={false} className={cn(PANEL, 'block h-full px-3.5 py-2.5 hover:border-midas-red')}>
                <span className="block text-[13px] text-muted-foreground">{gradeText(grade, locale)}</span>
                <b className="block font-mono text-2xl font-semibold tabular-nums">{home.earnings.counts[grade]}</b>
              </Link>
            </li>
          ))}
        </ul>
        <ul className={cn(PANEL, 'divide-y divide-border overflow-hidden')}>
          {home.earnings.latest.map((row) => (
            <li key={row.code}>
              <Link href={`/chain/earnings/${row.code}`} prefetch={false} className={cn(ROW_LINK, 'h-full')}>
                <span className="shrink-0 font-mono text-[13px] text-muted-foreground">{row.filed.slice(5)}</span>
                <b className="shrink-0 font-semibold">{row.name}</b>
                <GradeTag grade={row.sig} />
                <span className="min-w-0 truncate text-[15px]">{row.line}</span>
                <ChevronRight aria-hidden="true" className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function SectorCard({ sector }: { sector: SectorSummary }) {
  const { locale, t } = useText()
  return (
    <Link href={`/chain/sector/${sector.id}`} prefetch={false} className={cn(PANEL, 'flex h-full flex-col px-4 py-3.5 hover:border-midas-red')}>
      <span className="flex items-baseline justify-between gap-2">
        <b className="text-base font-semibold leading-snug">{nameOf(sector, locale)}</b>
        <Change value={sector.today} className="text-[15px] font-semibold" />
      </span>
      <dl className="mt-2.5 space-y-1 text-sm">
        {([[t('近1月', '1M'), sector.month], [t('近1年', '1Y'), sector.year]] as const).map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2"><dt className="text-muted-foreground">{label}</dt><dd><Change value={value} /></dd></div>
        ))}
        {sector.choke && (
          <div className="flex justify-between gap-2">
            <dt className="shrink-0 text-muted-foreground">{t('最硬卡点', 'Tightest')}</dt>
            <dd className="truncate">{sector.choke.name} <span className="font-mono text-muted-foreground">{sector.choke.score}</span></dd>
          </div>
        )}
        {sector.good + sector.bad > 0 && (
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">{t('近 15 日信号', 'Signals, 15d')}</dt>
            <dd className="font-mono tabular-nums"><span className="text-up">{sector.good}</span><span className="text-muted-foreground"> / </span><span className="text-down">{sector.bad}</span></dd>
          </div>
        )}
      </dl>
    </Link>
  )
}

export function ChainHome({ data, home }: { data: ChainMapData | null; home: IndustryHome | null }) {
  const { locale, t } = useText()
  useRuntimeDocumentTitle({ locale, english: 'Industry Tracker', chinese: '产业链追踪' })
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="w-full font-serif text-2xl font-bold sm:mr-auto sm:w-auto sm:text-3xl">{t('产业链追踪', 'Industry tracker')}</h1>
        <ChainSearch />
      </div>
      {!data ? <ChainUnavailable /> : (
        <>
          {home && (
            <>
              <Counts data={data} home={home} />
              <Signals home={home} />
              <Earnings home={home} />
              <section>
                <Heading>{t('板块', 'Sectors')}</Heading>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {home.sectors.map((sector) => <li key={sector.id}><SectorCard sector={sector} /></li>)}
                </ul>
              </section>
            </>
          )}
          <ChainMap data={data} />
        </>
      )}
    </>
  )
}
