'use client'

/** 财报:公司列表与单家详情。 */

import type { EarningsDetail, EarningsGrade, EarningsRow } from '@midas/shared'
import Link from 'next/link'
import { useState } from 'react'

import { useRuntimeDocumentTitle } from '@/hooks/use-runtime-document-title'
import { nameOf, yoyTone, yoyValue } from '@/lib/industry-chain'
import { cn } from '@/lib/utils'

import { Breadcrumb, CompanyButton, Conclusion, Filter, GRADES, GradeTag, Heading, PANEL, Rich, gradeText, useText } from './parts'

type Sort = 'filed' | 'revenue' | 'profit'

function Yoy({ text }: { text: string }) {
  if (text === '—') return null
  const tone = yoyTone(text)
  return <b className={cn('ml-1.5 font-semibold', tone === 'up' && 'text-up', tone === 'down' && 'text-down')}>{text}</b>
}

export function EarningsList({ rows, initialGrade }: { rows: EarningsRow[]; initialGrade: EarningsGrade | null }) {
  const { locale, t } = useText()
  useRuntimeDocumentTitle({ locale, english: 'Earnings', chinese: '财报解读' })
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('all')
  const [grade, setGrade] = useState<EarningsGrade | 'all'>(initialGrade ?? 'all')
  const [sort, setSort] = useState<Sort>('filed')
  const all = { value: 'all' as const, label: t('全部', 'All') }
  const count = (name: string) => rows.filter((row) => row.grp === name).length
  const groups = [...new Set(rows.map((row) => row.grp))].sort((left, right) => count(right) - count(left))
  const text = query.trim().toLowerCase()
  const shown = rows
    .filter((row) => (group === 'all' || row.grp === group) && (grade === 'all' || row.sig === grade) && `${row.name}${row.code}`.toLowerCase().includes(text))
    .sort((left, right) => sort === 'filed' ? right.filed.localeCompare(left.filed)
      : sort === 'revenue' ? compare(yoyValue(left.revYoy), yoyValue(right.revYoy)) : compare(yoyValue(left.profitYoy), yoyValue(right.profitYoy)))
  return (
    <>
      <Breadcrumb items={[{ label: t('财报', 'Earnings') }]} />
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto font-serif text-2xl font-bold sm:text-3xl">{t('财报', 'Earnings')}</h1>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={t('搜索公司', 'Search companies')}
          placeholder={t('搜索公司', 'Search companies')}
          className="h-11 w-full rounded-lg border border-border bg-surface-card px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-midas-red sm:w-72"
        />
      </div>
      <div className="mt-4 space-y-2">
        <Filter label={t('行业', 'Sector')} value={group} onChange={setGroup} options={[all, ...groups.map((value) => ({ value, label: value }))]} />
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Filter label={t('强弱', 'Grade')} value={grade} onChange={setGrade} options={[all, ...GRADES.map((value) => ({ value, label: gradeText(value, locale) }))]} />
          <Filter
            label={t('排序', 'Sort')}
            value={sort}
            onChange={setSort}
            options={[{ value: 'filed', label: t('最新', 'Latest') }, { value: 'revenue', label: t('收入增速', 'Revenue growth') }, { value: 'profit', label: t('净利增速', 'Profit growth') }]}
          />
        </div>
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((row) => (
          <li key={row.code}>
            <Link href={`/chain/earnings/${row.code}`} prefetch={false} className={cn(PANEL, 'block h-full px-4 py-3 hover:border-midas-red')}>
              <span className="flex items-center gap-2">
                <b className="text-base font-semibold">{row.name}</b>
                <span className="font-mono text-[13px] text-muted-foreground">{row.code}</span>
                <GradeTag grade={row.sig} />
                <span className="ml-auto font-mono text-[13px] text-muted-foreground">{row.filed.slice(2)}</span>
              </span>
              <span className="mt-1.5 block text-[15px] leading-relaxed">{row.line}</span>
              <span className="mt-1.5 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                <span>{t('收入', 'Revenue')} {row.rev}<Yoy text={row.revYoy} /></span>
                <span>{t('净利', 'Profit')} {row.profit}<Yoy text={row.profitYoy} /></span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p role="status" className="mt-8 text-center text-muted-foreground">{t('没有符合条件的公司', 'No matching companies')}</p>}
    </>
  )
}

/** 从大到小;两个都没有数时不能相减(无穷减无穷)。 */
function compare(left: number, right: number): number {
  return left === right ? 0 : right > left ? 1 : -1
}

function Bars({ chart }: { chart: EarningsDetail['charts'][number] }) {
  const width = 340
  const height = 156
  const many = chart.s.length
  const values = chart.s.flatMap((series) => series.v).filter((value): value is number => value !== null)
  const top = Math.max(0, ...values)
  const bottom = Math.min(0, ...values)
  const foot = bottom < 0 ? 34 : 20
  const y = (value: number) => 18 + (top - value) / (top - bottom || 1) * (height - 18 - foot)
  const slot = width / chart.l.length
  const bar = Math.min(26, (slot - 8 - 2 * (many - 1)) / many)
  const format = (value: number) => value.toLocaleString('en', { minimumFractionDigits: chart.d, maximumFractionDigits: chart.d }).replace('-', '−')
  return (
    <figure className={cn(PANEL, 'px-3 pb-2 pt-2.5')}>
      <figcaption className="flex flex-wrap items-center gap-x-3 text-sm font-semibold">
        {chart.t}
        {many > 1 && chart.s.map((series, index) => (
          <span key={series.n} className="inline-flex items-center gap-1 text-[13px] font-normal text-muted-foreground">
            <i className={cn('h-2.5 w-2.5 rounded-sm', index === many - 1 ? 'bg-midas-red' : 'bg-foreground/25')} />{series.n}
          </span>
        ))}
      </figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={chart.t} className="mt-1 block w-full">
        {chart.l.map((label, index) => (
          <g key={index}>
            {chart.s.map((series, position) => {
              const value = series.v[index]
              if (value == null) return null
              const x = slot * index + (slot - bar * many - 2 * (many - 1)) / 2 + position * (bar + 2)
              const start = Math.min(y(value), y(0))
              const size = Math.max(1, Math.abs(y(value) - y(0)))
              const strong = many > 1 ? position === many - 1 : index === chart.l.length - 1
              return (
                <g key={position}>
                  <rect x={x} y={start} width={bar} height={size} rx={2} className={strong ? 'fill-midas-red' : 'fill-foreground/25'} />
                  <text x={x + bar / 2} y={value >= 0 ? start - 4 : start + size + 11} textAnchor="middle" fontSize={many > 1 ? 9 : 10} fontWeight={index === chart.l.length - 1 ? 700 : 400} className="fill-foreground">{format(value)}</text>
                </g>
              )
            })}
            <text x={slot * index + slot / 2} y={height - 4} textAnchor="middle" fontSize={10} className="fill-muted-foreground">{label}</text>
          </g>
        ))}
      </svg>
    </figure>
  )
}

function Architecture({ data }: { data: EarningsDetail['arch'] }) {
  if (data.t === 'panels') {
    return (
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {data.i.map((panel, index) => (
          <div key={index} className={cn(PANEL, 'px-4 py-3 text-[15px]')}>
            <b className="font-semibold"><Rich text={panel.a} /></b>
            {(panel.r ?? []).map((row, position) => (
              <p key={position} className="mt-1 leading-relaxed">{row[0] && <span className="mr-2 text-muted-foreground">{row[0]}</span>}<Rich text={row[1] ?? ''} /></p>
            ))}
          </div>
        ))}
      </div>
    )
  }
  const root = Array.isArray(data.r) ? data.r.join(' ') : data.r
  return (
    <>
      {root && <p className={cn(PANEL, 'mb-2 px-4 py-2.5 text-center font-semibold')}><Rich text={root} /></p>}
      <ol className="flex flex-col gap-2 md:flex-row">
        {data.i.map((item, index) => (
          <li key={index} className="flex min-w-0 flex-1 flex-col gap-2 md:flex-row">
            {data.t === 'flow' && index > 0 && <span aria-hidden="true" className="hidden shrink-0 self-center text-gold md:block">→</span>}
            <div className={cn(PANEL, 'flex-1 px-2.5 py-3 text-center')}>
              {item.g && <span className="block text-[13px] text-muted-foreground"><Rich text={item.g} /></span>}
              <b className="block font-semibold"><Rich text={item.a} /></b>
              <span className="block text-sm leading-relaxed text-muted-foreground"><Rich text={item.b ?? ''} /></span>
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}

export function EarningsCompany({ data }: { data: EarningsDetail }) {
  const { locale, t } = useText()
  useRuntimeDocumentTitle({ locale, english: `${data.code} Earnings`, chinese: `${data.name}财报解读` })
  const judge = [[t('强', 'Strength'), 'text-up'], [t('弱', 'Weakness'), 'text-down'], [t('变化', 'Change'), '']] as const
  return (
    <>
      <Breadcrumb items={[{ label: t('财报', 'Earnings'), href: '/chain/earnings' }, { label: data.grp }]} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="font-serif text-2xl font-bold sm:text-3xl">{data.name}</h1>
        <span className="font-mono text-muted-foreground">{data.code}</span>
        <GradeTag grade={data.sig} />
        <span className="text-[15px] text-muted-foreground">{data.period}</span>
      </div>
      <p className="mt-2 text-base font-semibold">{data.sub}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        <li><CompanyButton id={data.id} className="flex min-h-9 items-center rounded-full border border-border px-3.5 py-1 text-sm hover:border-midas-red hover:no-underline">{t('公司与行情', 'Company and quote')}</CompanyButton></li>
        {data.chains.map((chain) => (
          <li key={chain.key}>
            <Link href={`/chain/${chain.key}`} prefetch={false} className="flex min-h-9 items-center rounded-full border border-border px-3.5 py-1 text-sm hover:border-midas-red">{nameOf(chain, locale)}</Link>
          </li>
        ))}
      </ul>
      <div className="[&_p]:font-normal [&_b]:font-semibold"><Conclusion><Rich text={data.core} /></Conclusion></div>
      <ul className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {data.tiles.map((tile) => (
          <li key={tile.k} className={cn(PANEL, 'px-3.5 py-2.5')}>
            <span className="block text-[13px] text-muted-foreground">{tile.k}</span>
            <b className={cn('block whitespace-nowrap font-mono font-semibold tabular-nums', (tile.v + tile.u).length > 12 ? 'text-base' : 'text-xl')}>{tile.v}<small className="ml-1 text-[13px] font-normal">{tile.u}</small></b>
            {tile.s.map((note, index) => <span key={index} className="block text-[13px] leading-relaxed text-muted-foreground"><Rich text={note} /></span>)}
          </li>
        ))}
      </ul>
      <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">{data.charts.map((chart) => <Bars key={chart.t} chart={chart} />)}</div>

      <Heading>{data.archTitle}</Heading>
      <Architecture data={data.arch} />

      <Heading>{t('要读懂的数字', 'Numbers to understand')}</Heading>
      <dl className={cn(PANEL, 'divide-y divide-border text-[15px]')}>
        {data.nums.map((row, index) => (
          <div key={index} className="grid grid-cols-1 gap-x-5 gap-y-0.5 px-4 py-3 md:grid-cols-[18%_32%_1fr]">
            <dt className="font-semibold"><Rich text={row[0] ?? ''} /></dt>
            <dd className="text-muted-foreground"><Rich text={row[1] ?? ''} /></dd>
            <dd><Rich text={row[2] ?? ''} /></dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
        <section>
          <Heading>{t('核心判断', 'Our read')}</Heading>
          <dl className={cn(PANEL, 'divide-y divide-border text-[15px]')}>
            {judge.map(([label, tone], index) => data.judge[index] && (
              <div key={label} className="flex gap-4 px-4 py-3"><dt className={cn('w-10 shrink-0 font-semibold', locale === 'en' && 'w-20', tone)}>{label}</dt><dd><Rich text={data.judge[index]} /></dd></div>
            ))}
          </dl>
        </section>
        <section>
          <Heading>{t('下季看什么', 'Next quarter')}</Heading>
          <dl className={cn(PANEL, 'divide-y divide-border text-[15px]')}>
            {data.next.map((row, index) => <div key={index} className="px-4 py-2.5"><dt className="font-semibold"><Rich text={row[0] ?? ''} /></dt><dd className="text-muted-foreground"><Rich text={row[1] ?? ''} /></dd></div>)}
          </dl>
        </section>
      </div>
    </>
  )
}
