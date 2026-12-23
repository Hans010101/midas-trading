'use client'

import type { ChainSearchHit } from '@midas/shared'
import { Search } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'

import { useRuntimeLocale } from '@/components/i18n/locale-runtime-provider'
import { useChainSearch } from '@/hooks/use-chain-search'
import { nameOf, searchHitHref, stageLabel, type ChainLocale } from '@/lib/industry-chain'

import { openCompany } from './company-panel'

const MARKET = { cn: { zh: 'A股', en: 'A-share' }, hk: { zh: '港股', en: 'HK' }, us: { zh: '美股', en: 'US' } }

function describe(hit: ChainSearchHit, locale: ChainLocale): [title: string, code: string, kind: string] {
  if (hit.type === 'company') return [hit.name, hit.symbol, MARKET[hit.market][locale]]
  if (hit.type === 'chain') return [nameOf(hit, locale), '', locale === 'en' ? 'Industry' : '产业']
  return [hit.segment, '', `${nameOf(hit, locale)} · ${stageLabel(hit.stage, locale)}`]
}

export function ChainSearch() {
  const { locale } = useRuntimeLocale()
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const { data: hits, isError } = useChainSearch(query, 30)
  const label = locale === 'en' ? 'Company, ticker, segment' : '公司、代码、环节、材料'

  function select(hit: ChainSearchHit) {
    setOpen(false)
    if (hit.type === 'company') openCompany(hit)
    else router.push(searchHitHref(hit))
  }

  /** 上下键在输入框与结果之间移动。 */
  function move(event: React.KeyboardEvent) {
    if (event.key === 'Escape') return setOpen(false)
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const items = [...(box.current?.querySelectorAll<HTMLElement>('input, li button') ?? [])]
    const next = items[items.indexOf(document.activeElement as HTMLElement) + (event.key === 'ArrowDown' ? 1 : -1)]
    if (next) {
      event.preventDefault()
      next.focus()
    }
  }

  return (
    <div
      ref={box}
      className="relative min-w-0 flex-[1_1_280px] sm:max-w-[420px]"
      onKeyDown={move}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
    >
      <form onSubmit={(event) => { event.preventDefault(); if (hits?.[0]) select(hits[0]) }}>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
        <input
          type="search"
          value={query}
          maxLength={32}
          autoComplete="off"
          aria-label={label}
          placeholder={label}
          onFocus={() => setOpen(true)}
          onChange={(event) => { setQuery(event.target.value); setOpen(true) }}
          className="h-11 w-full rounded-lg border border-border bg-surface-card pl-9 pr-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-midas-red"
        />
      </form>
      {open && query.trim() && (hits || isError) && (
        <ul className="absolute inset-x-0 top-12 z-40 max-h-96 overflow-y-auto rounded-lg border border-border bg-background py-1 shadow-xl">
          {hits?.map((hit) => {
            const [title, code, kind] = describe(hit, locale)
            return (
              <li key={searchHitHref(hit)}>
                <button
                  type="button"
                  onClick={() => select(hit)}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-surface-subtle focus-visible:bg-surface-subtle focus-visible:outline-none"
                >
                  <span className="min-w-0">{title}{code && <span className="ml-2 font-mono text-sm text-muted-foreground">{code}</span>}</span>
                  <span className="shrink-0 text-right text-sm text-muted-foreground">{kind}</span>
                </button>
              </li>
            )
          })}
          {!hits?.length && (
            <li role="status" className="px-3 py-3 text-sm text-muted-foreground">
              {isError
                ? (locale === 'en' ? 'Search is temporarily unavailable.' : '搜索暂时不可用。')
                : (locale === 'en' ? 'No matches.' : '没有匹配。')}
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
