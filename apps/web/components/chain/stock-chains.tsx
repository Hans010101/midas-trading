'use client'

/** 个股页「所在产业链」:个股所在的产业和环节。不在产业链中的个股不显示。 */

import type { ChainMarket } from '@midas/shared'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'

import { useRuntimeLocale } from '@/components/i18n/locale-runtime-provider'
import { fetchChainCompany } from '@/lib/api/industry-chain'
import { boardHref, nameOf, positionsByChain, stageLabel } from '@/lib/industry-chain'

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
            <ChainName href={boardHref(chain.key)}>{nameOf(chain, locale)}</ChainName>
            <span className="flex flex-wrap gap-1.5">
              {chain.positions.map((position) => (
                <span key={position.index} className="flex items-center rounded-md border border-border bg-background px-2.5 py-1 text-sm">
                  <span className="mr-1.5 text-muted-foreground">{stageLabel(position.stage, locale)}</span>{position.segment}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ChainName({ href, children }: { href: string | null; children: string }) {
  const className = 'flex min-h-9 shrink-0 items-center text-[15px] font-semibold sm:w-40'
  return href ? <Link href={href} className={`${className} hover:text-midas-red`}>{children}</Link> : <span className={className}>{children}</span>
}
