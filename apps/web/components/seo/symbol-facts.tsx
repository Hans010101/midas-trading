/**
 * Server-rendered facts for a quote page (SEO/GEO phase 2): a dated summary of the
 * latest daily bars, trading hours, related symbols and structured data. Crawlers
 * and AI search engines read this without running JavaScript.
 *
 * Content rule: numbers and dates only, no direction calls or trading advice.
 */
import Link from 'next/link'

import { JsonLd } from '@/components/seo/json-ld'
import { midasTradingApiFetch } from '@/lib/server/midas-trading-api'
import { DETAIL_SYMBOLS, type DetailMarket } from '@/lib/seo/detail-symbols'
import {
  MARKET_HOME_PATH,
  MARKET_LABEL,
  PRICE_UNIT,
  TRADING_HOURS,
  barTradingDay,
  computeSymbolFacts,
  formatPct,
  formatPrice,
  type DailyBar,
} from '@/lib/seo/market-facts'
import { ORG_ID } from '@/lib/seo/schema'
import { PRODUCTION_WEB_URL } from '@/lib/site'

type KlinePayload = { items?: DailyBar[]; data_as_of?: string | null }

async function loadDailyBars(market: DetailMarket, symbol: string): Promise<KlinePayload | null> {
  const params = new URLSearchParams({ symbol, market, period: '1d', limit: '370' })
  if (market === 'crypto') params.set('instrument', 'perp')
  try {
    const response = await midasTradingApiFetch(`/api/v1/market/kline?${params}`, {
      signal: AbortSignal.timeout(3500),
    })
    if (!response.ok) return null
    return (await response.json()) as KlinePayload
  } catch {
    return null
  }
}

export async function SymbolFacts({
  market,
  symbol,
  name,
}: {
  market: DetailMarket
  symbol: string
  name: string
}) {
  const payload = await loadDailyBars(market, symbol)
  const bars = payload?.items ?? []
  const facts = computeSymbolFacts(bars, market)
  const day = barTradingDay(bars.at(-1)?.ts, market)
  const unit = PRICE_UNIT[market]
  const label = MARKET_LABEL[market]
  const crypto = market === 'crypto'
  const dayWord = crypto ? '日' : '个交易日'
  const pagePath = `/${market}/${symbol}`
  const peers = DETAIL_SYMBOLS[market].filter((s) => s.symbol !== symbol).slice(0, 12)

  const summary = facts
    ? [
        day
          ? crypto
            ? `按 UTC ${day} 日线（当日尚未收盘），`
            : `按 ${day} 交易日日线，`
          : '',
        `${name}（${symbol}）最新价 ${formatPrice(facts.close)} ${unit}`,
        facts.changePct === null
          ? ''
          : `，较前一${crypto ? '日（UTC）' : '交易日'}收盘 ${formatPct(facts.changePct)}`,
        `；当日区间 ${formatPrice(facts.dayLow)} – ${formatPrice(facts.dayHigh)}。`,
        facts.change20Pct === null ? '' : `近 20 ${dayWord}累计 ${formatPct(facts.change20Pct)}，`,
        `近一年区间 ${formatPrice(facts.yearLow)} – ${formatPrice(facts.yearHigh)}`,
        facts.yearPosition === null
          ? '。'
          : `，最新价位于该区间的 ${facts.yearPosition.toFixed(0)}% 位置。`,
      ].join('')
    : null

  const stats = facts
    ? [
        ['最新价', `${formatPrice(facts.close)} ${unit}`],
        [crypto ? '较前一日' : '较前一交易日', formatPct(facts.changePct)],
        ['当日区间', `${formatPrice(facts.dayLow)} – ${formatPrice(facts.dayHigh)}`],
        [`近 20 ${dayWord}`, formatPct(facts.change20Pct)],
        ['近一年区间', `${formatPrice(facts.yearLow)} – ${formatPrice(facts.yearHigh)}`],
        ['一年区间位置', facts.yearPosition === null ? '—' : `${facts.yearPosition.toFixed(0)}%`],
      ]
    : []

  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: '点金 Midas', item: PRODUCTION_WEB_URL },
        {
          '@type': 'ListItem',
          position: 2,
          name: `${label}行情`,
          item: `${PRODUCTION_WEB_URL}${MARKET_HOME_PATH[market]}`,
        },
        { '@type': 'ListItem', position: 3, name, item: `${PRODUCTION_WEB_URL}${pagePath}` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      url: `${PRODUCTION_WEB_URL}${pagePath}`,
      name: `${name}（${symbol}）· ${label}行情与技术分析`,
      inLanguage: 'zh-CN',
      isPartOf: { '@id': `${PRODUCTION_WEB_URL}/#website` },
      publisher: { '@id': ORG_ID },
      ...(payload?.data_as_of ? { dateModified: payload.data_as_of } : {}),
      ...(summary ? { description: summary } : {}),
      about: crypto
        ? { '@type': 'Thing', name, alternateName: symbol }
        : { '@type': 'Corporation', name, tickerSymbol: symbol },
    },
  ]

  return (
    <section aria-labelledby="symbol-facts-title" className="border-t border-border bg-background">
      <JsonLd data={schema} />
      <div className="mx-auto max-w-[1600px] px-4 py-8 sm:px-6">
        <h2 id="symbol-facts-title" className="font-serif text-xl font-semibold text-foreground">
          {name}（{symbol}）行情要点
        </h2>
        {summary ? (
          <>
            <p className="mt-3 max-w-4xl leading-[1.85] text-foreground/85">{summary}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {stats.map(([term, value]) => (
                <div key={term} className="rounded-lg border border-border bg-card px-3 py-2">
                  <dt className="text-xs text-muted-foreground">{term}</dt>
                  <dd className="mt-1 font-mono text-sm tabular-nums text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="mt-3 text-muted-foreground">行情数据暂未取到，页面上方图表会实时加载。</p>
        )}

        <div className="mt-6 grid max-w-4xl gap-4">
          <div>
            <h3 className="font-medium text-foreground">{name} 的交易时间是？</h3>
            <p className="mt-1 leading-[1.8] text-foreground/80">{TRADING_HOURS[market]}</p>
          </div>
          <div>
            <h3 className="font-medium text-foreground">在点金 Midas 能看到 {name} 的哪些分析？</h3>
            <p className="mt-1 leading-[1.8] text-foreground/80">
              多周期 K 线、均线 / MACD / RSI / 布林带等技术指标、缠论结构标注与 AI 结构诊断
              {crypto ? '，以及资金费率、持仓量、多空比等合约数据' : ''}
              ，并可用虚拟资金模拟交易。所有分析都是对市场结构的描述性参考，不构成投资建议。
            </p>
          </div>
        </div>

        {peers.length > 0 && (
          <nav aria-label={`${label}其他品种`} className="mt-6">
            <h3 className="text-sm font-medium text-muted-foreground">{label}其他品种</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {peers.map((peer) => (
                <li key={peer.symbol}>
                  <Link
                    href={`/${market}/${peer.symbol}`}
                    prefetch={false}
                    className="inline-block rounded-full border border-border px-3 py-1 text-sm text-foreground/80 hover:border-midas-red hover:text-midas-red"
                  >
                    {peer.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href={MARKET_HOME_PATH[market]}
                  prefetch={false}
                  className="inline-block rounded-full border border-border px-3 py-1 text-sm text-foreground/80 hover:border-midas-red hover:text-midas-red"
                >
                  全部{label}行情
                </Link>
              </li>
            </ul>
          </nav>
        )}
      </div>
    </section>
  )
}
