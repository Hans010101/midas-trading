import { fillLatestClose, yahooSymbol, type YahooSession } from './market'
import { fetchSinaBars } from './sina-kline'

export type DailyCloses = Readonly<{ times: number[]; closes: (number | null)[] }>
type Split = { date: number; numerator: number; denominator: number }

/** 单日涨跌达到 3 倍视为行情源没有还原拆合股。 */
export const MAX_DAILY_RATIO = 3

export function isUnadjusted(before: number, after: number): boolean {
  return after / before >= MAX_DAILY_RATIO || after / before <= 1 / MAX_DAILY_RATIO
}

/** 行情源偶尔有拆合股记录，却没有还原此前的价格；只在当天确有跳变时还原，避免重复折算。 */
export function restoreSplits({ times, closes }: DailyCloses, splits: Split[]): DailyCloses {
  const restored = [...closes]
  for (const { date, numerator, denominator } of splits) {
    const start = times.findIndex((time) => time >= date)
    const before = restored.slice(0, Math.max(start, 0)).filter(Boolean).at(-1)
    const after = start < 0 ? null : restored.slice(start).find(Boolean)
    if (!before || !after || !(numerator > 0) || !(denominator > 0) || !isUnadjusted(before, after)) continue
    const ratio = denominator / numerator
    if (isUnadjusted(before * ratio, after)) continue
    for (let index = 0; index < start; index += 1) {
      const close = restored[index]
      if (close) restored[index] = close * ratio
    }
  }
  return { times, closes: restored }
}

async function fetchYahooCloses(symbol: string, market: string): Promise<DailyCloses> {
  const url = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol(symbol, market))}`,
  )
  url.search = new URLSearchParams({ range: '2y', interval: '1d', events: 'split' }).toString()
  const response = await fetch(url, {
    headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 Midas-Trading-Cloudflare/1.0' },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`daily closes HTTP ${response.status}`)
  const payload = await response.json<{
    chart?: {
      result?: {
        meta?: YahooSession
        timestamp?: number[]
        indicators?: { quote?: { close?: (number | null)[]; volume?: (number | null)[] }[] }
        events?: { splits?: Record<string, Split> }
      }[]
    }
  }>()
  const result = payload.chart?.result?.[0]
  const times = result?.timestamp ?? []
  const quote = result?.indicators?.quote?.[0]
  // 停牌期间雅虎会用旧价填满每一天，没有成交的日子不算有价格。
  const traded = (quote?.close ?? []).map((close, index) => quote?.volume?.[index] === 0 ? null : close)
  const closes = fillLatestClose(times, traded, result?.meta)
  return restoreSplits({ times, closes }, Object.values(result?.events?.splits ?? {}))
}

/** 雅虎不收录北交所，换过代码的 A 股历史也不全，A 股改用新浪。 */
async function fetchSinaCloses(symbol: string): Promise<DailyCloses> {
  const [bars = []] = await fetchSinaBars(symbol, [240, 420])
  return {
    times: bars.map((bar) => Date.parse(`${bar.day}T15:00:00+08:00`) / 1_000),
    closes: bars.map((bar) => bar.close || null),
  }
}

/** 单只股票近两年的日收盘价，已还原拆合股。 */
export function fetchDailyCloses(symbol: string, market: string): Promise<DailyCloses> {
  const load = () => market === 'cn' ? fetchSinaCloses(symbol) : fetchYahooCloses(symbol, market)
  return load().catch(load)
}
