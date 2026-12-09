/**
 * Server-rendered market overview facts (SEO/GEO phase 2) for /global and the four
 * market home pages: a dated summary plus a plain table that crawlers and AI search
 * can quote without running JavaScript. Numbers and dates only.
 */
import { midasTradingApiFetch } from '@/lib/server/midas-trading-api'
import { marketSessionLabel } from '@/lib/market-sessions'
import { formatBeijingTime, formatPct, formatPrice } from '@/lib/seo/market-facts'

type Quote = {
  symbol: string
  name: string
  ts?: string | null
  unit?: string
  last_point: number
  change_pct: number | null
}

type Group = { category: string; label: string; items: Quote[] }

type Scope = 'global' | 'us' | 'cn' | 'hk' | 'crypto'

const TITLE: Record<Scope, string> = {
  global: '全球市场要点',
  us: '美股市场要点',
  cn: 'A股市场要点',
  hk: '港股市场要点',
  crypto: '加密市场要点',
}

const FEAR_GREED: Record<string, string> = {
  'Extreme Fear': '极度恐惧',
  Fear: '恐惧',
  Neutral: '中性',
  Greed: '贪婪',
  'Extreme Greed': '极度贪婪',
}

async function loadJson<T>(path: string): Promise<T | null> {
  try {
    const response = await midasTradingApiFetch(path, { signal: AbortSignal.timeout(3500) })
    return response.ok ? ((await response.json()) as T) : null
  } catch {
    return null
  }
}

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

function formatValue(quote: Quote): string {
  const value = formatPrice(quote.last_point)
  return quote.unit === 'yield_pct' ? `${value}%` : value
}

function latestTs(quotes: readonly Quote[]): string | undefined {
  return quotes
    .map((q) => q.ts)
    .filter((ts): ts is string => Boolean(ts))
    .sort()
    .at(-1)
}

function compactUsd(value: number): string {
  if (value >= 1e12) return `${(value / 1e12).toFixed(2)} 万亿美元`
  if (value >= 1e8) return `${(value / 1e8).toFixed(0)} 亿美元`
  return `${formatPrice(value)} 美元`
}

function QuoteTable({ quotes, withSession }: { quotes: readonly Quote[]; withSession: boolean }) {
  return (
    <table className="mt-2 w-full max-w-4xl text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          <th className="py-1.5 pr-3 font-normal">名称</th>
          <th className="py-1.5 pr-3 text-right font-normal">最新</th>
          <th className="py-1.5 pr-3 text-right font-normal">涨跌幅</th>
          {withSession && <th className="py-1.5 pr-3 text-right font-normal">状态</th>}
          <th className="hidden py-1.5 text-right font-normal sm:table-cell">数据时间（北京）</th>
        </tr>
      </thead>
      <tbody>
        {quotes.map((q) => (
          <tr key={q.symbol} className="border-b border-border/60">
            <td className="py-1.5 pr-3 text-foreground">{q.name}</td>
            <td className="py-1.5 pr-3 text-right font-mono tabular-nums">{formatValue(q)}</td>
            <td className="py-1.5 pr-3 text-right font-mono tabular-nums">{formatPct(q.change_pct)}</td>
            {withSession && (
              <td className="py-1.5 pr-3 text-right text-muted-foreground">
                {marketSessionLabel(q.symbol) ?? '—'}
              </td>
            )}
            <td className="hidden py-1.5 text-right font-mono text-xs text-muted-foreground sm:table-cell">
              {formatBeijingTime(q.ts) ?? '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Shell({ scope, summary, children }: { scope: Scope; summary: string | null; children?: React.ReactNode }) {
  return (
    <section aria-labelledby="market-facts-title" className="border-t border-border bg-background">
      <div className="mx-auto max-w-[1600px] px-3 py-8 sm:px-6">
        <h2 id="market-facts-title" className="font-serif text-xl font-semibold text-foreground">
          {TITLE[scope]}
        </h2>
        {summary ? (
          <p className="mt-3 max-w-4xl leading-[1.85] text-foreground/85">{summary}</p>
        ) : (
          <p className="mt-3 text-muted-foreground">行情数据暂未取到，页面上方会实时加载。</p>
        )}
        {children}
        <p className="mt-4 text-xs text-muted-foreground">以上为公开行情数据的客观整理，仅供学习参考，不构成投资建议。</p>
      </div>
    </section>
  )
}

function describeQuotes(quotes: readonly Quote[]): string {
  return quotes
    .filter((q) => finite(q.last_point))
    .map((q) => `${q.name} ${formatValue(q)}（${formatPct(q.change_pct)}）`)
    .join('，')
}

async function GlobalFacts() {
  const data = await loadJson<{ groups?: Group[]; as_of?: string }>('/api/v1/overview/global')
  const groups = data?.groups?.filter((g) => g.items.length > 0) ?? []
  const indices = groups.find((g) => g.category === 'index')?.items ?? []
  const open = indices.filter((q) => {
    const label = marketSessionLabel(q.symbol)
    return label !== null && label !== '休市'
  })
  const headline = indices.filter((q) => ['^GSPC', '^IXIC', '^DJI', '000001.SS', '^HSI', '^N225'].includes(q.symbol))
  const asOf = formatBeijingTime(data?.as_of ?? latestTs(indices))
  const summary =
    headline.length > 0
      ? `截至北京时间 ${asOf ?? '最近一次更新'}，${describeQuotes(headline)}。` +
        (open.length > 0
          ? `当前处于交易时段的指数：${open.map((q) => `${q.name}（${marketSessionLabel(q.symbol)}）`).join('、')}。`
          : '当前主要指数均处于休市时段。')
      : null
  return (
    <Shell scope="global" summary={summary}>
      {groups.map((group) => (
        <div key={group.category} className="mt-5">
          <h3 className="font-medium text-foreground">{group.label}</h3>
          <QuoteTable quotes={group.items} withSession={group.category === 'index'} />
        </div>
      ))}
    </Shell>
  )
}

async function StockMarketFacts({ market }: { market: 'us' | 'cn' | 'hk' }) {
  const data = await loadJson<{ status?: { label?: string }; indices?: Quote[] }>(`/api/v1/${market}/overview`)
  const indices = data?.indices ?? []
  const asOf = formatBeijingTime(latestTs(indices))
  const sessions = [...new Set(indices.map((q) => marketSessionLabel(q.symbol)).filter(Boolean))]
  const summary =
    indices.length > 0
      ? `截至北京时间 ${asOf ?? '最近一次更新'}，${describeQuotes(indices)}。` +
        (sessions.length > 0 ? `当前状态：${sessions.join('、')}。` : '')
      : null
  return (
    <Shell scope={market} summary={summary}>
      {indices.length > 0 && <QuoteTable quotes={indices} withSession />}
    </Shell>
  )
}

type CryptoTicker = { symbol: string; last_price: number; change_pct_24h: number }

async function CryptoFacts() {
  const data = await loadJson<{
    market_overview?: {
      ts?: string
      total_market_cap_usd?: number
      total_volume_24h_usd?: number
      btc_dominance?: number
      fear_greed_value?: number
      fear_greed_classification?: string
    }
    btc_ticker?: CryptoTicker
    eth_ticker?: CryptoTicker
    top_gainers?: CryptoTicker[]
    top_losers?: CryptoTicker[]
  }>('/api/v1/crypto/overview')
  const overview = data?.market_overview
  const parts: string[] = []
  for (const ticker of [data?.btc_ticker, data?.eth_ticker]) {
    if (ticker && finite(ticker.last_price)) {
      parts.push(`${ticker.symbol} 永续 ${formatPrice(ticker.last_price)} USDT（24 小时 ${formatPct(ticker.change_pct_24h)}）`)
    }
  }
  if (finite(overview?.total_market_cap_usd)) parts.push(`加密市场总市值约 ${compactUsd(overview.total_market_cap_usd)}`)
  if (finite(overview?.total_volume_24h_usd)) parts.push(`24 小时成交额约 ${compactUsd(overview.total_volume_24h_usd)}`)
  if (finite(overview?.btc_dominance)) parts.push(`比特币市值占比 ${overview.btc_dominance.toFixed(1)}%`)
  if (finite(overview?.fear_greed_value)) {
    const word = FEAR_GREED[overview.fear_greed_classification ?? ''] ?? overview.fear_greed_classification ?? ''
    parts.push(`恐惧与贪婪指数 ${overview.fear_greed_value}${word ? `（${word}）` : ''}`)
  }
  const asOf = formatBeijingTime(overview?.ts)
  const summary = parts.length > 0 ? `截至北京时间 ${asOf ?? '最近一次更新'}，${parts.join('；')}。加密市场 7×24 小时交易。` : null
  const movers = [
    ['24 小时涨幅前列', data?.top_gainers ?? []],
    ['24 小时跌幅前列', data?.top_losers ?? []],
  ] as const
  return (
    <Shell scope="crypto" summary={summary}>
      {movers.map(([title, list]) =>
        list.length > 0 ? (
          <p key={title} className="mt-3 max-w-4xl text-sm leading-[1.8] text-foreground/80">
            {title}：
            {list
              .slice(0, 5)
              .map((t) => `${t.symbol}（${formatPct(t.change_pct_24h)}）`)
              .join('、')}
          </p>
        ) : null,
      )}
    </Shell>
  )
}

export async function MarketOverviewFacts({ scope }: { scope: Scope }) {
  if (scope === 'global') return <GlobalFacts />
  if (scope === 'crypto') return <CryptoFacts />
  return <StockMarketFacts market={scope} />
}
