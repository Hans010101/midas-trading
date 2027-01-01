'use client'

/** 产业页的研究内容:结论、供货关系、卡点、三类公司、业绩对比、盯什么、上市地。 */

import type { ChainResearch as Research, ResearchCompany, ResearchNode } from '@midas/shared'
import { Fragment, useState } from 'react'

import { byListing, offCore } from '@/lib/industry-chain'
import { cn } from '@/lib/utils'

import {
  CompanyButton, Conclusion, DataTable, GradeTag, Heading, PANEL, Percent, SignalItem, useText,
} from './parts'
import { Scatter } from './scatter'
import { SegmentTable } from './segment-table'

const LAYER: Record<string, string> = { b: '#D5566A', o: '#C8102E', p: '#9E1024', g: '#6E0E1C' }
const SCORE_ROWS = 10

function median(values: number[]): number | null {
  const sorted = [...values].sort((left, right) => left - right)
  const middle = sorted.length >> 1
  if (!sorted.length) return null
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

function Tiles({ data }: { data: Research }) {
  const { t } = useText()
  const top = data.segs[0]
  const growth = data.cos.flatMap((company) => company.fin?.g ?? [])
  const tiles = [
    { label: data.pros?.[0] ?? t('景气', 'Outlook'), value: data.pros?.[1] ?? '—', note: '' },
    { label: t('最硬的卡点', 'Tightest segment'), value: top?.name ?? '—', note: top?.score ? `${top.score} / 30` : '' },
    {
      label: t('公司收入增速', 'Median revenue growth'), value: <Percent value={median(growth)} />,
      note: growth.length ? t(`${growth.length} 家里 ${growth.filter((value) => value > 0).length} 家在涨`, `${growth.filter((value) => value > 0).length} of ${growth.length} growing`) : '',
    },
    { label: t('跟踪公司', 'Companies tracked'), value: data.cos.length, note: '' },
  ]
  return (
    <ul className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
      {tiles.map((tile) => (
        <li key={tile.label} className={cn(PANEL, 'px-3.5 py-2.5')}>
          <span className="block text-[13px] text-muted-foreground">{tile.label}</span>
          <b className="block text-lg font-semibold leading-snug">{tile.value}</b>
          {tile.note && <span className="block text-[13px] text-muted-foreground">{tile.note}</span>}
        </li>
      ))}
    </ul>
  )
}

function SupplyMap({ data }: { data: Research }) {
  const { t } = useText()
  const [open, setOpen] = useState<string | null>(null)
  if (!data.map.length) return null
  const selected = data.map.flatMap((layer) => layer.b).find((box) => box.t === open)
  return (
    <section>
      <Heading>{t('谁给谁供货', 'Who supplies whom')}</Heading>
      {data.map.map((layer, index) => (
        <Fragment key={index}>
          {index > 0 && (layer.up === '' ? <div className="h-2" /> : <p className="py-1 text-center text-sm text-muted-foreground">↓ {layer.up}</p>)}
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${layer.b.length}, minmax(0, 1fr))` }}>
            {layer.b.map((box) => {
              const color = LAYER[layer.c] ?? LAYER.o!
              const scores = box.s.flatMap((item) => data.segs[item]?.score ?? [])
              return (
                <button
                  key={box.t}
                  type="button"
                  aria-expanded={open === box.t}
                  onClick={() => setOpen(open === box.t ? null : box.t)}
                  className={cn('flex min-w-0 flex-col overflow-hidden rounded-lg border bg-surface-card text-center transition-opacity hover:shadow-md', open && open !== box.t && 'opacity-50')}
                  style={{ borderColor: color, boxShadow: open === box.t ? `0 0 0 2px ${color}` : undefined }}
                >
                  <b className="block w-full px-1.5 py-1.5 text-sm font-semibold text-white sm:text-[15px]" style={{ background: color }}>{box.t}</b>
                  <span className="block w-full px-2 pt-2 text-[13px] leading-relaxed sm:text-sm">{box.l}</span>
                  <span className="mt-auto block w-full px-2 pb-2 font-mono text-[13px] text-muted-foreground">{scores.length ? `${Math.max(...scores)} / 30` : ''}</span>
                </button>
              )
            })}
          </div>
        </Fragment>
      ))}
      {selected && selected.s.length > 0 && <div className="mt-3"><Segments data={data} indexes={selected.s} /></div>}
    </section>
  )
}

function Segments({ data, indexes }: { data: Research; indexes: number[] }) {
  const { t } = useText()
  return (
    <SegmentTable
      lastLabel={t('相关公司', 'Companies')}
      rows={indexes.map((index) => {
        const companies = data.cos.filter((company) => company.seg === index)
        return {
          key: String(index),
          segment: data.segs[index]!,
          companies,
          last: companies.slice(0, 3).map((company, position) => (
            <Fragment key={company.id}>{position > 0 && '、'}<CompanyButton id={company.id}>{company.name}</CompanyButton></Fragment>
          )),
        }
      })}
    />
  )
}

function NodeCard({ node }: { node: ResearchNode }) {
  const { t } = useText()
  const facts = [
    [t('为什么卡', 'Why it is tight'), node.why], [t('扩产有多难', 'Barriers to expansion'), node.barrier],
    [t('需求和价格', 'Demand and price'), node.demand], [t('国产进展', 'Localisation'), node.local], [t('会不会被替代', 'Substitution risk'), node.sub],
  ].filter(([, text]) => text)
  return (
    <details className={cn(PANEL, 'group px-4 py-3')}>
      <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-1 [&::-webkit-details-marker]:hidden">
        <b className="text-base font-semibold">{node.name}</b>
        <span className="font-mono text-sm text-midas-red dark:text-midas-red-soft">{node.score} / 30</span>
        <span aria-hidden="true" className="ml-auto text-muted-foreground group-open:hidden">+</span>
        <span aria-hidden="true" className="ml-auto hidden text-muted-foreground group-open:inline">−</span>
        <span className="line-clamp-2 w-full text-sm leading-relaxed text-muted-foreground group-open:hidden">{node.why}</span>
      </summary>
      <dl className="mt-2.5 space-y-2.5 text-[15px] leading-relaxed">
        {facts.map(([label, text]) => <div key={label}><dt className="text-[13px] text-muted-foreground">{label}</dt><dd>{text}</dd></div>)}
      </dl>
      {node.ti.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {node.ti.map((item) => <li key={item.name} className="rounded-md bg-surface-subtle px-2.5 py-1"><span className="text-muted-foreground">{item.name}</span> <b className="font-semibold">{item.value}</b></li>)}
        </ul>
      )}
    </details>
  )
}

export function ScoreTable({ companies }: { companies: ResearchCompany[] }) {
  const { t } = useText()
  const [all, setAll] = useState(false)
  const sorted = [...companies].sort((left, right) => (right.fin?.g ?? -Infinity) - (left.fin?.g ?? -Infinity) || left.id.localeCompare(right.id))
  const margin = (company: ResearchCompany) => {
    const net = company.fin?.n
    if (net == null) return '—'
    if (offCore(company.fin)) return <span className="text-muted-foreground">{t('非主业', 'Non-core')}</span>
    return net < 0 ? <span className="text-muted-foreground">{t('亏损', 'Loss')}</span> : `${net.toFixed(1)}%`
  }
  return (
    <>
      <DataTable
        columns={[
          { label: t('公司', 'Company') }, { label: t('环节', 'Segment') }, { label: t('收入', 'Revenue'), right: true }, { label: t('增速', 'Growth'), right: true },
          { label: t('期间', 'Period') }, { label: t('毛利率', 'Gross margin'), right: true }, { label: t('净利率', 'Net margin'), right: true },
          { label: t('近1年股价', '1Y return'), right: true },
        ]}
        rows={(all ? sorted : sorted.slice(0, SCORE_ROWS)).map((company) => ({
          key: company.id,
          cells: [
            <span key="name" className="inline-flex items-center gap-1.5"><CompanyButton id={company.id}>{company.name}</CompanyButton>{company.sig && <GradeTag grade={company.sig} />}</span>,
            company.segName, company.fin?.r ?? '—', <Percent key="growth" value={company.fin?.g} />,
            <span key="period" className="whitespace-nowrap text-muted-foreground">{company.fin?.p ?? '—'}</span>,
            company.fin?.m == null ? '—' : `${company.fin.m.toFixed(1)}%`, margin(company), <Percent key="year" value={company.year} />,
          ],
        }))}
      />
      {sorted.length > SCORE_ROWS && (
        <button type="button" onClick={() => setAll(!all)} className="min-h-11 w-full text-center text-sm text-muted-foreground hover:text-midas-red">
          {all ? t('收起 ↑', 'Show less ↑') : t(`全部 ${sorted.length} 家 ↓`, `All ${sorted.length} ↓`)}
        </button>
      )}
    </>
  )
}

function Watch({ data }: { data: Research }) {
  const { t } = useText()
  const today = new Date().toISOString().slice(0, 10)
  const indicators = data.nodes.flatMap((node) => node.ti.slice(0, 2)).slice(0, 6)
  const upcoming = data.cos.flatMap((company) => company.next && company.next.date >= today ? [{ ...company.next, company }] : [])
    .sort((left, right) => left.date.localeCompare(right.date)).slice(0, 6)
  if (!indicators.length && !upcoming.length && !data.signals.length) return null
  return (
    <section>
      <Heading>{t('接下来盯什么', 'What to watch')}</Heading>
      <div className="grid grid-cols-1 items-start gap-2 lg:grid-cols-[1fr_1fr_2fr]">
        {indicators.length > 0 && (
          <div className={cn(PANEL, 'px-4 py-3')}>
            <h3 className="font-semibold">{t('先行指标', 'Leading indicators')}</h3>
            <dl className="mt-1.5 space-y-1.5 text-[15px]">
              {indicators.map((item) => (
                <div key={item.name} className="flex justify-between gap-3"><dt className="text-muted-foreground">{item.name}</dt><dd className="text-right font-medium">{item.value}</dd></div>
              ))}
            </dl>
          </div>
        )}
        {upcoming.length > 0 && (
          <div className={cn(PANEL, 'px-4 py-3')}>
            <h3 className="font-semibold">{t('下次财报', 'Next earnings')}</h3>
            <ul className="mt-1.5 space-y-1.5 text-[15px]">
              {upcoming.map(({ company, date, firm }) => (
                <li key={company.id} className="flex justify-between gap-3">
                  <CompanyButton id={company.id}>{company.name}</CompanyButton>
                  <span className="font-mono text-muted-foreground">{firm ? '' : t('约 ', '~')}{date.slice(5)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {data.signals.length > 0 && (
          <div className={cn(PANEL, 'overflow-hidden')}>
            <h3 className="px-3.5 pt-3 font-semibold">{t('最近信号', 'Recent signals')}</h3>
            <div className="divide-y divide-border">{data.signals.map((signal, index) => <SignalItem key={index} signal={signal} />)}</div>
          </div>
        )}
      </div>
    </section>
  )
}

export function ChainResearch({ data }: { data: Research }) {
  const { locale, t } = useText()
  const takes = [t('最直接受益', 'Most direct beneficiaries'), t('最稳', 'Steadiest'), t('最需要证明', 'Most to prove')]
  // 多数公司有毛利率就比毛利率，否则比净利率。
  const gross = data.cos.filter((company) => company.fin?.m != null).length >= data.cos.length * 0.7
  const listings = byListing(data.cos)
  return (
    <>
      {data.con && <Conclusion>{data.con}</Conclusion>}
      <Tiles data={data} />
      <SupplyMap data={data} />
      {data.segs.length > 0 && (
        <section>
          <Heading>{t('卡在哪里', 'Where the bottlenecks are')}</Heading>
          <Segments data={data} indexes={data.segs.slice(0, 6).map((_, index) => index)} />
        </section>
      )}
      {data.nodes.length > 0 && (
        <section id="nodes" className="scroll-mt-20">
          <Heading>{t('关键节点', 'Key nodes')}</Heading>
          <div className="grid grid-cols-1 items-start gap-2 lg:grid-cols-3">{data.nodes.map((node) => <NodeCard key={node.name} node={node} />)}</div>
        </section>
      )}
      {data.take.length > 0 && (
        <section>
          <Heading>{t('三类公司', 'Three kinds of companies')}</Heading>
          <dl className="grid grid-cols-1 gap-2 lg:grid-cols-3">
            {data.take.map((text, index) => (
              <div key={index} className={cn(PANEL, 'border-t-4 px-4 py-3', ['border-t-midas-red', 'border-t-gold', 'border-t-foreground/40'][index])}>
                <dt className="font-semibold">{takes[index]}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <Scatter
        title={t('谁长得快，谁赚得厚', 'Growth versus margin')}
        companies={data.cos}
        y={(company) => gross ? company.fin?.m : offCore(company.fin) ? null : company.fin?.n}
        yLabel={gross ? t('毛利率', 'Gross margin') : t('净利率', 'Net margin')}
      />
      {data.cos.length > 0 && <section><Heading>{t('成绩单', 'Scorecard')}</Heading><ScoreTable companies={data.cos} /></section>}
      <Watch data={data} />
      {listings.length > 0 && (
        <section>
          <Heading>{t('在哪里上市', 'Where they are listed')}</Heading>
          <dl className={cn(PANEL, 'divide-y divide-border text-[15px]')}>
            {listings.map((group) => (
              <div key={group.zh} className="gap-4 px-4 py-2.5 sm:flex">
                <dt className="shrink-0 font-semibold sm:w-48">{group[locale]}</dt>
                <dd className="leading-relaxed">
                  {group.companies.map((company, index) => <Fragment key={company.id}>{index > 0 && '、'}<CompanyButton id={company.id}>{company.name}</CompanyButton></Fragment>)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </>
  )
}
