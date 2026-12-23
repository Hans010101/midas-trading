'use client'

import type { ChainDetail as ChainDetailData, ChainSegment } from '@midas/shared'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'

import { useRuntimeLocale } from '@/components/i18n/locale-runtime-provider'
import { useRuntimeDocumentTitle } from '@/hooks/use-runtime-document-title'
import { HEAT_MODES, HOT_SCORE, STAGES, nameOf } from '@/lib/industry-chain'
import { cn } from '@/lib/utils'

import { Change } from './change'
import { openCompany } from './company-panel'
import { Teardown } from './teardown'

const STAGE_COLOR = { up: 'bg-midas-red', mid: 'bg-midas-red-deep', down: 'bg-[#6F0B19]' }

function Segment({ segment, id, focused, english }: { segment: ChainSegment; id: string; focused: boolean; english: boolean }) {
  const hot = (segment.score ?? 0) >= HOT_SCORE
  return (
    <article id={id} className={cn('rounded-lg border bg-surface-card px-3.5 py-3', hot ? 'border-gold' : 'border-border', focused && 'ring-2 ring-midas-red')}>
      <h3 className="flex items-baseline justify-between gap-3 text-base font-semibold">
        {segment.name}
        {segment.score !== null && (
          <span className="shrink-0 font-mono text-[13px] font-medium text-[#8F680A] dark:text-gold-soft">
            {english ? 'Bottleneck' : '瓶颈'} {segment.score}
          </span>
        )}
      </h3>
      {segment.concentration && <p className="mt-1 text-[13px] text-muted-foreground">{segment.concentration}</p>}
      {segment.companies.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {segment.companies.map((company) => (
            <li key={company.market + company.symbol}>
              <button
                type="button"
                onClick={() => openCompany(company)}
                className="min-h-9 rounded-md border border-border bg-background px-2.5 py-1 text-left text-sm hover:border-midas-red focus-visible:outline-midas-red"
              >
                {company.name} <Change value={company.today} className="text-[13px]" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

export function ChainDetail({ data }: { data: ChainDetailData }) {
  const { locale } = useRuntimeLocale()
  const english = locale === 'en'
  useRuntimeDocumentTitle({ locale, english: `${data.nameEn} Industry Chain`, chinese: `${data.name}产业链` })
  // 站内跨页跳转走 pushState，不更新 CSS :target，也常在环节渲染出来之前就滚动完了，所以自己记录并滚动。
  const params = useParams()
  const [hash, setHash] = useState('')
  useEffect(() => {
    const sync = () => setHash(window.location.hash)
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [params])
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])
  const stages = STAGES.map((stage) => ({
    ...stage,
    segments: data.segments.flatMap((segment, index) => segment.stage === stage.id ? [{ segment, index }] : []),
  })).filter((stage) => stage.segments.length > 0)

  return (
    <>
      <nav aria-label={english ? 'Breadcrumb' : '位置'} className="mb-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/chain" className="py-1.5 text-midas-red hover:underline dark:text-midas-red-soft">{english ? 'Industry map' : '全景图'}</Link>
        <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
        <span>{nameOf(data.groupName, locale)}</span>
      </nav>
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <h1 className="w-full font-serif text-2xl font-bold sm:w-auto sm:text-3xl">{nameOf(data, locale)}</h1>
        {HEAT_MODES.flatMap((mode) => mode.id === 'bottleneck' ? [] : [
          <span key={mode.id} className="text-[15px]">{mode[locale]} <Change value={data[mode.id]} /></span>,
        ])}
      </div>
      {data.outlook && <p className="mt-2 text-base">{data.outlook}</p>}
      {data.related.length > 0 && (
        <ul aria-label={english ? 'Related industries' : '关联产业'} className="mt-3 flex flex-wrap gap-2">
          {data.related.map((item) => (
            <li key={item.key}>
              <Link href={`/chain/${item.key}`} prefetch={false} className="flex min-h-9 items-center rounded-full border border-border px-3.5 py-1 text-sm hover:border-midas-red">
                <span><b className="font-semibold">{nameOf(item, locale)}</b> · {item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Teardown data={data} />
      <div className="mt-5 grid gap-6 lg:auto-cols-fr lg:grid-flow-col">
        {stages.map((stage, position) => (
          <section key={stage.id} className="relative min-w-0">
            <h2 className={cn('mb-3 rounded-md px-3.5 py-2 font-serif text-lg font-bold text-white', STAGE_COLOR[stage.id])}>{stage[locale]}</h2>
            {position < stages.length - 1 && (
              <ChevronRight aria-hidden="true" className="absolute -right-[22px] top-3 hidden h-5 w-5 text-gold lg:block" />
            )}
            <div className="space-y-2.5">
              {stage.segments.map(({ segment, index }) => (
                <Segment key={index} segment={segment} id={`segment-${index}`} focused={hash === `#segment-${index}`} english={english} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  )
}
