'use client'

/** 个股页「所在产业链」:从个股回到它所在的环节。不在产业链中的个股不显示。 */

import type { ChainMarket } from '@midas/shared'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'

import { useRuntimeLocale } from '@/components/i18n/locale-runtime-provider'
import { fetchChainCompany } from '@/lib/api/industry-chain'
import { nameOf, positionsByChain, segmentHref, stageLabel } from '@/lib/industry-chain'

export function StockChains({ market, symbol }: { market: ChainMarket; symbol: string }) {
  const { locale } = useRuntimeLocale()
  const { data: company } = useQuery({
    queryKey: ['chain-company', market, symbol],
    queryFn: ({ signal }) => fetchChainCompany(market, symbol, signal),
    staleTime: 60_000,
    retry: 0,
  })
  if (!company) return null
  return (
    <section aria-labelledby="stock-chains" className="rounded-lg border border-paper bg-surface-card p-3">
      <h2 id="stock-chains" className="font-serif text-sm font-bold">{locale === 'en' ? 'Industries' : '所在产业链'}</h2>
      <ul className="mt-1 divide-y divide-paper">
        {positionsByChain(company.positions).map((chain) => (
          <li key={chain.key} className="flex flex-col gap-x-4 gap-y-1 py-2 sm:flex-row sm:items-center">
            <Link href={`/chain/${chain.key}`} className="flex min-h-9 shrink-0 items-center text-[15px] font-semibold hover:text-midas-red sm:w-40">
              {nameOf(chain, locale)}
            </Link>
            <span className="flex flex-wrap gap-1.5">
              {chain.positions.map((position) => (
                <Link
                  key={position.index}
                  href={segmentHref(chain.key, position.index)}
                  className="flex min-h-9 items-center rounded-md border border-border bg-background px-2.5 py-1 text-sm hover:border-midas-red"
                >
                  <span className="mr-1.5 text-muted-foreground">{stageLabel(position.stage, locale)}</span>{position.segment}
                </Link>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
