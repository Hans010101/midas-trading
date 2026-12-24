import { fillLatestClose, yahooSymbol, type YahooSession } from './market'

export type DailyCloses = Readonly<{ times: number[]; closes: (number | null)[] }>
type Split = { date: number; numerator: number; denominator: number }

/** 单日涨跌达到 3 倍视为行情源没有还原拆合股。 */
export const MAX_DAILY_RATIO = 3

const HEADERS = { accept: '*/*', 'user-agent': 'Mozilla/5.0 Midas-Trading-Cloudflare/1.0' }
const SINA_KLINE_URL =
  'https://vip.stock.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData'
const SINA_FACTOR_URL = 'https://finance.sina.com.cn/realstock/company'

async function request(url: URL | string): Promise<Response> {
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15_000) })
  if (!response.ok) throw new Error(`daily closes HTTP ${response.status}`)
  return response
}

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
  const payload = await (await request(url)).json<{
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

/** 雅虎不收录北交所，换过代码的 A 股历史也不全；新浪日线不复权，另取前复权因子折算。 */
async function fetchSinaCloses(symbol: string): Promise<DailyCloses> {
  const code = `${symbol.startsWith('6') ? 'sh' : symbol.startsWith('92') ? 'bj' : 'sz'}${symbol}`
  const url = new URL(SINA_KLINE_URL)
  url.search = new URLSearchParams({ symbol: code, scale: '240', ma: 'no', datalen: '420' }).toString()
  const [bars, factorText] = await Promise.all([
    request(url).then((response) => response.json<{ day: string; close: string }[] | null>()),
    request(`${SINA_FACTOR_URL}/${code}/qfq.js`).then((response) => response.text()),
  ])
  // 由近到远排列：每个因子适用于该日及以后，直到上一条的日期。
  const factors = [...factorText.matchAll(/"d":\s*"([\d-]{10})",\s*"f":\s*"([\d.]+)"/gu)]
    .map((match) => ({ date: match[1] ?? '', value: Number(match[2]) }))
  if (!bars?.length || factors.length === 0) throw new Error('daily closes empty')
  return {
    times: bars.map((bar) => Date.parse(`${bar.day}T15:00:00+08:00`) / 1_000),
    closes: bars.map((bar) => {
      const factor = factors.find((item) => item.date <= bar.day)?.value ?? factors.at(-1)?.value ?? 1
      return Number(bar.close) / factor || null
    }),
  }
}

/** 单只股票近两年的日收盘价，已还原拆合股。请求较密时行情源偶尔返回空内容，重试一次。 */
export function fetchDailyCloses(symbol: string, market: string): Promise<DailyCloses> {
  const load = () => market === 'cn' ? fetchSinaCloses(symbol) : fetchYahooCloses(symbol, market)
  return load().catch(load)
}
