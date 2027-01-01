'use client'

/** 公司侧栏:公司出现在哪些产业链。开关写在 ?company= 上,可分享、可用返回键关闭。 */

import * as Dialog from '@radix-ui/react-dialog'
import { useQuery } from '@tanstack/react-query'
import { X } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

import { useRuntimeLocale } from '@/components/i18n/locale-runtime-provider'
import { fetchChainCompany, fetchCompanyProfile } from '@/lib/api/industry-chain'
import {
  HEAT_MODES, MARKET_NAME, nameOf, parseCompanyParam, segmentHref, stageLabel,
} from '@/lib/industry-chain'
import { detailHref } from '@/lib/seo/detail-symbols'

import { Change } from './change'
import { CompanyProfileView } from './company-profile'

function closeCompany(): void {
  const url = new URL(window.location.href)
  url.searchParams.delete('company')
  window.history.pushState(null, '', url)
}

export function CompanyPanel() {
  const { locale } = useRuntimeLocale()
  const english = locale === 'en'
  const target = parseCompanyParam(useSearchParams().get('company'))
  const { data: company, isPending, isError } = useQuery({
    queryKey: ['chain-company', target?.market, target?.symbol],
    queryFn: ({ signal }) => fetchChainCompany(target!.market, target!.symbol, signal),
    enabled: target !== null,
    staleTime: 60_000,
    retry: 0,
  })

  const { data: profile } = useQuery({
    queryKey: ['chain-company-profile', target?.market, target?.symbol],
    queryFn: ({ signal }) => fetchCompanyProfile(target!.market, target!.symbol, signal),
    enabled: target !== null,
    staleTime: 60_000,
    retry: 0,
  })

  return (
    <Dialog.Root open={target !== null} onOpenChange={(open) => { if (!open) closeCompany() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 w-full max-w-[480px] overflow-y-auto border-l border-border bg-background p-5 shadow-xl focus:outline-none"
        >
          <Dialog.Close
            aria-label={english ? 'Close' : '关闭'}
            className="float-right -mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </Dialog.Close>
          <Dialog.Title className="font-serif text-2xl font-bold">{company?.name ?? target?.symbol}</Dialog.Title>
          {target && (
            <p className="mt-1 font-mono text-sm text-muted-foreground">
              {target.symbol} · {MARKET_NAME[target.market][locale]}
            </p>
          )}
          {company ? (
            <>
              {company.lastPrice !== null && <div className="mt-4 font-mono text-3xl font-medium tabular-nums">{company.lastPrice}</div>}
              <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                {HEAT_MODES.flatMap((mode) => mode.id === 'bottleneck' || (mode.id === 'today' && company.market === 'gl') ? [] : [
                  <div key={mode.id}>
                    <dt className="text-muted-foreground">{mode[locale]}</dt>
                    <dd><Change value={company[mode.id]} className="text-base" /></dd>
                  </div>,
                ])}
              </dl>
              {company.market !== 'gl' && (
                <Link
                  href={detailHref({ symbol: company.symbol, market: company.market, name: company.name })}
                  className="mt-5 flex h-11 items-center justify-center rounded-md bg-midas-red font-medium text-white hover:bg-midas-red/90"
                >
                  {english ? 'View quote' : '看行情'}
                </Link>
              )}
              {profile && <CompanyProfileView profile={profile} />}
              {company.positions.length > 0 && <h3 className="mt-6 font-serif text-lg font-bold">{english ? 'Industries' : '所在产业链'}</h3>}
              <ul className="mt-1">
                {company.positions.map((position) => (
                  <li key={`${position.key}-${position.index}`} className="border-b border-border">
                    <Link
                      href={segmentHref(position.key, position.index)}
                      className="flex min-h-11 items-center justify-between gap-3 py-2 text-[15px] hover:text-midas-red"
                    >
                      <b className="shrink-0 font-semibold">{nameOf(position, locale)}</b>
                      <span className="text-right text-sm text-muted-foreground">
                        {stageLabel(position.stage, locale)} · {position.segment}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p role="status" className="mt-6 text-sm text-muted-foreground">
              {isError
                ? (english ? 'Unable to load this company. Please try again shortly.' : '公司信息加载失败，请稍后再试。')
                : isPending
                  ? (english ? 'Loading…' : '加载中…')
                  : (english ? 'This company is not on the industry map.' : '该公司不在产业链中。')}
            </p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
