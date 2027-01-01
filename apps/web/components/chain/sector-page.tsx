'use client'

import type { SectorDetail } from '@midas/shared'
import Link from 'next/link'

import { useRuntimeDocumentTitle } from '@/hooks/use-runtime-document-title'
import { HEAT_MODES, divergence, nameOf } from '@/lib/industry-chain'
import { cn } from '@/lib/utils'

import { Change } from './change'
import {
  Breadcrumb, CompanyButton, Conclusion, DataTable, GRADES, GradeTag, Heading, PANEL, Percent, SignalItem, useText,
} from './parts'
import { Scatter } from './scatter'
import { SegmentTable } from './segment-table'

export function SectorPage({ data }: { data: SectorDetail }) {
  const { locale, t } = useText()
  useRuntimeDocumentTitle({ locale, english: `${data.nameEn} Sector`, chinese: `${data.name}板块` })
  const { lag, hot } = divergence(data.cos)
  const names = new Map(data.chains.map((chain) => [chain.key, nameOf(chain, locale)]))
  const graded = GRADES.map((grade) => ({ grade, companies: data.cos.filter((company) => company.sig === grade) }))
  return (
    <>
      <Breadcrumb items={[{ label: t('板块', 'Sectors') }]} />
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <h1 className="w-full font-serif text-2xl font-bold sm:w-auto sm:text-3xl">{nameOf(data, locale)}</h1>
        {HEAT_MODES.flatMap((mode) => mode.id === 'bottleneck' ? [] : [
          <span key={mode.id} className="text-[15px]">{mode[locale]} <Change value={data[mode.id]} /></span>,
        ])}
      </div>
      {data.con && <Conclusion>{data.con}</Conclusion>}

      <Heading>{t('产业对比', 'Industries compared')}</Heading>
      <DataTable
        columns={[
          { label: t('产业', 'Industry') }, { label: t('景气', 'Outlook') }, { label: t('收入增速', 'Revenue growth'), right: true },
          { label: t('今日', 'Today'), right: true }, { label: t('近1月', '1M'), right: true }, { label: t('近1年', '1Y'), right: true },
          { label: t('最硬的卡点', 'Tightest segment') },
        ]}
        rows={data.chains.map((chain) => ({
          key: chain.key,
          cells: [
            <Link key="name" href={`/chain/${chain.key}`} prefetch={false} className="inline-flex min-h-7 items-center hover:text-midas-red hover:underline">{nameOf(chain, locale)}</Link>,
            chain.pros ? chain.pros.join(' ') : '—', <Percent key="growth" value={chain.growth} />, <Change key="today" value={chain.today} />,
            <Change key="month" value={chain.month} />, <Change key="year" value={chain.year} />,
            chain.choke ? <span key="choke">{chain.choke.name} <span className="font-mono text-muted-foreground">{chain.choke.score}</span></span> : '—',
          ],
        }))}
      />

      <Scatter title={t('业绩涨了，股价跟上没有', 'Has the share price kept up?')} companies={data.cos} y={(company) => company.year} yLabel={t('近1年股价', '1Y return')} />
      {lag.length + hot.length > 0 && (
        <div className="mt-2 grid grid-cols-1 items-start gap-2 md:grid-cols-2">
          {([[t('业绩涨、股价没涨', 'Growing, price down'), lag], [t('股价先跑、业绩没跟上', 'Price ahead of results'), hot]] as const).map(([label, companies]) => companies.length > 0 && (
            <div key={label} className={cn(PANEL, 'px-4 py-3')}>
              <h3 className="font-semibold">{label}</h3>
              <ul className="mt-1.5 space-y-1 text-[15px]">
                {companies.map((company) => (
                  <li key={company.id} className="grid grid-cols-[1fr_auto_auto] gap-x-4">
                    <CompanyButton id={company.id}>{company.name}</CompanyButton>
                    <span><span className="text-sm text-muted-foreground">{t('收入', 'Revenue')}</span> <Percent value={company.fin?.g} /></span>
                    <span><span className="text-sm text-muted-foreground">{t('股价', 'Price')}</span> <Percent value={company.year} /></span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {data.chokes.length > 0 && (
        <>
          <Heading>{t('板块里最硬的卡点', 'Tightest segments')}</Heading>
          <SegmentTable
            lastLabel={t('产业', 'Industry')}
            rows={data.chokes.map((choke) => ({
              key: `${choke.key}-${choke.segment}`,
              segment: { ...choke, name: choke.segment },
              companies: [],
              last: <Link href={`/chain/${choke.key}`} prefetch={false} onClick={(event) => event.stopPropagation()} className="hover:text-midas-red hover:underline">{nameOf(choke, locale)}</Link>,
            }))}
          />
        </>
      )}

      {graded.some((group) => group.companies.length > 0) && (
        <>
          <Heading extra={<Link href="/chain/earnings" className="hover:text-midas-red">{t('全部财报', 'All earnings')} →</Link>}>{t('最近财报', 'Latest earnings')}</Heading>
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {graded.map(({ grade, companies }) => (
              <li key={grade} className={cn(PANEL, 'px-4 py-3')}>
                <GradeTag grade={grade} /> <b className="ml-1 font-mono text-lg">{companies.length}</b>
                <p className="mt-1 text-[15px] leading-relaxed">
                  {companies.slice(0, 6).map((company, index) => <span key={company.id}>{index > 0 && '、'}<CompanyButton id={company.id}>{company.name}</CompanyButton></span>)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}

      {data.signals.length > 0 && (
        <>
          <Heading extra={<Link href="/chain/signals" className="hover:text-midas-red">{t('全部信号', 'All signals')} →</Link>}>{t('最近信号', 'Recent signals')}</Heading>
          <div className={cn(PANEL, 'divide-y divide-border')}>{data.signals.map((signal, index) => <SignalItem key={index} signal={signal} chain={names.get(signal.chain)} />)}</div>
        </>
      )}
    </>
  )
}
