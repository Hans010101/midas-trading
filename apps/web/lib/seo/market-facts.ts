/**
 * Server-rendered market facts for crawlers and AI search (SEO/GEO phase 2).
 *
 * Content rule (docs/seo/batch7-detail-longtail-plan.md, hard constraint ③): numbers
 * and dates only. No direction calls, no predictions, no buy/sell wording.
 */
import type { DetailMarket } from '@/lib/seo/detail-symbols'

export type DailyBar = Readonly<{
  ts: string
  open: number
  high: number
  low: number
  close: number
  volume: number | null
  amount: number | null
}>

export type SymbolFacts = Readonly<{
  close: number
  prevClose: number | null
  changePct: number | null
  dayHigh: number
  dayLow: number
  change20Pct: number | null
  yearHigh: number
  yearLow: number
  /** Where the latest close sits in the one-year range, 0–100. */
  yearPosition: number | null
  yearBars: number
}>

const YEAR_BARS: Record<DetailMarket, number> = { crypto: 365, us: 252, cn: 243, hk: 246 }

const pct = (from: number, to: number): number | null =>
  Number.isFinite(from) && from !== 0 ? ((to - from) / from) * 100 : null

export function computeSymbolFacts(
  bars: readonly DailyBar[],
  market: DetailMarket,
): SymbolFacts | null {
  const valid = bars.filter(
    (b) => [b.open, b.high, b.low, b.close].every(Number.isFinite) && b.close > 0,
  )
  const last = valid.at(-1)
  if (!last) return null
  const prev = valid.at(-2) ?? null
  const year = valid.slice(-YEAR_BARS[market])
  const yearHigh = Math.max(...year.map((b) => b.high))
  const yearLow = Math.min(...year.map((b) => b.low))
  const base20 = valid.length > 20 ? valid[valid.length - 21] : null
  return {
    close: last.close,
    prevClose: prev?.close ?? null,
    changePct: prev ? pct(prev.close, last.close) : null,
    dayHigh: last.high,
    dayLow: last.low,
    change20Pct: base20 ? pct(base20.close, last.close) : null,
    yearHigh,
    yearLow,
    yearPosition: yearHigh > yearLow ? ((last.close - yearLow) / (yearHigh - yearLow)) * 100 : null,
    yearBars: year.length,
  }
}

/** Price with grouping; small prices keep enough significant digits. */
export function formatPrice(value: number): string {
  const abs = Math.abs(value)
  const digits = abs >= 1 ? 2 : abs >= 0.01 ? 4 : 6
  return value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function formatPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`
}

/** "2026-12-09 13:05" in Beijing time. */
export function formatBeijingTime(iso: string | null | undefined): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`
}

export const PRICE_UNIT: Record<DetailMarket, string> = {
  crypto: 'USDT',
  us: '美元',
  cn: '元',
  hk: '港元',
}

export const MARKET_LABEL: Record<DetailMarket, string> = {
  crypto: '加密货币',
  us: '美股',
  cn: 'A股',
  hk: '港股',
}

export const MARKET_HOME_PATH: Record<DetailMarket, string> = {
  crypto: '/crypto-market',
  us: '/us-market',
  cn: '/cn-market',
  hk: '/hk-market',
}

/** Trading-hours answer per market (rules checked 2026-12, see lib/market-sessions.ts). */
export const TRADING_HOURS: Record<DetailMarket, string> = {
  crypto:
    '加密货币永续合约 7×24 小时连续交易，没有收盘时间；日线按 UTC 0 点（北京时间 08:00）切分。',
  us:
    '美股常规交易时段为美东时间 09:30–16:00（北京时间 22:30–次日 05:00，夏令时提前一小时）。自 2026 年 12 月起，纳斯达克等交易所的交易时间扩展为每周 5 天、每天 23 小时：美东时间周日 21:00 至周五 20:00 连续交易，每天 20:00–21:00 暂停。',
  cn:
    'A 股交易时间为北京时间周一至周五 09:30–11:30、13:00–15:00，09:15–09:25 为开盘集合竞价，法定节假日休市。',
  hk:
    '港股交易时间为北京时间周一至周五 09:30–12:00、13:00–16:00，09:00–09:30 为开市前时段，16:00–16:10 为收市竞价，香港公众假期休市。',
}

const BAR_TIME_ZONE: Record<DetailMarket, string> = {
  crypto: 'UTC',
  us: 'America/New_York',
  cn: 'Asia/Shanghai',
  hk: 'Asia/Hong_Kong',
}

/** Trading day a daily bar belongs to, as YYYY-MM-DD in the market's own calendar. */
export function barTradingDay(ts: string | null | undefined, market: DetailMarket): string | null {
  if (!ts) return null
  const date = new Date(ts)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BAR_TIME_ZONE[market],
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}
