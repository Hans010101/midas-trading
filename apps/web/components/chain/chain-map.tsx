'use client'

import type { ChainMap as ChainMapData } from '@midas/shared'
import Link from 'next/link'
import { useMemo, useState } from 'react'

import { useRuntimeLocale } from '@/components/i18n/locale-runtime-provider'
import {
  HEAT_MODES, changeText, heatBackground, heatValue, linkedChains, nameOf, type HeatMode,
} from '@/lib/industry-chain'
import { cn } from '@/lib/utils'

export function ChainMap({ data }: { data: ChainMapData }) {
  const { locale } = useRuntimeLocale()
  const english = locale === 'en'
  const [mode, setMode] = useState<HeatMode>('today')
  const [active, setActive] = useState<string | null>(null)
  const linked = useMemo(() => active ? linkedChains(data.links, active) : new Set<string>(), [active, data])

  return (
    <>
      <div className="mb-4 mt-8 flex flex-wrap items-center gap-3">
        <h2 id="map" className="w-full scroll-mt-20 border-l-4 border-midas-red pl-2.5 font-serif text-lg font-bold leading-tight sm:mr-auto sm:w-auto">
          {english ? 'Industry map' : '全景图'}
        </h2>
        <div role="group" aria-label={english ? 'Colour by' : '颜色依据'} className="flex w-full overflow-hidden rounded-lg border border-border sm:w-auto">
          {HEAT_MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={mode === item.id}
              onClick={() => setMode(item.id)}
              className={cn('h-11 flex-1 whitespace-nowrap px-3.5 text-sm font-medium transition-colors',
                mode === item.id ? 'bg-midas-red text-white' : 'text-muted-foreground hover:bg-surface-subtle hover:text-foreground')}
            >
              {item[locale]}
            </button>
          ))}
        </div>
      </div>
      {data.teardowns.length > 0 && (
        <nav aria-label={english ? 'Product teardowns' : '拆解图'} className="mb-4 flex flex-wrap items-center gap-2">
          <span className="font-serif text-[17px] font-bold">{english ? 'Teardowns' : '拆解图'}</span>
          {data.chains.filter((chain) => data.teardowns.includes(chain.key)).map((chain) => (
            <Link key={chain.key} href={`/chain/${chain.key}#teardown`} prefetch={false} className="flex min-h-9 items-center rounded-full border border-border px-3.5 py-1 text-sm hover:border-midas-red">
              {nameOf(chain, locale)}
            </Link>
          ))}
        </nav>
      )}
      <div
        className="grid grid-cols-2 items-start gap-3 md:grid-cols-3 xl:grid-cols-6"
        onMouseLeave={() => setActive(null)}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setActive(null) }}
      >
        {data.groups.map((group, index) => (
          <section key={group.name} className="min-w-0">
            <h3 className="mb-2.5 border-b-2 border-midas-red pb-1.5 font-serif text-[17px] font-bold leading-snug">{nameOf(group, locale)}</h3>
            <ul className="space-y-1.5">
              {data.chains.filter((chain) => chain.group === index).map((chain) => {
                const value = heatValue(chain, mode)
                return (
                  <li key={chain.key}>
                    <Link
                      href={`/chain/${chain.key}`}
                      prefetch={false}
                      onMouseEnter={() => setActive(chain.key)}
                      onFocus={() => setActive(chain.key)}
                      style={{ background: heatBackground(chain, mode) }}
                      className={cn(
                        'block min-h-11 rounded-md border border-border bg-surface-card px-2.5 py-2 transition-opacity hover:border-midas-red focus-visible:outline-midas-red motion-reduce:transition-none',
                        linked.size > 0 && active !== chain.key && !linked.has(chain.key) && 'opacity-25',
                      )}
                    >
                      <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                        <b className="text-[15px] font-semibold leading-snug">{nameOf(chain, locale)}</b>
                        <span className="font-mono text-[13px] tabular-nums">
                          {mode === 'bottleneck' ? value || '—' : changeText(value)}
                        </span>
                      </span>
                      <span className="mt-0.5 hidden text-[13px] text-foreground/70 sm:block">
                        {english
                          ? `${chain.segmentCount} segments · ${chain.companyCount} companies`
                          : `${chain.segmentCount} 环节 · ${chain.companyCount} 公司`}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
