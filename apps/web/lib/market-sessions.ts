/**
 * 全球主要股指的交易时段（交易所当地时间）。
 *
 * - regular  = 常规交易时段（指数本身在此时段计算）
 * - extended = 延长交易时段（美股 23/5 夜盘 / 盘前 / 盘后、韩国盘后等），仍可交易
 * 只按时钟判断，不含各地节假日；午休、每日停盘与周末视为休市。
 *
 * 规则来源（2026-12 核对）：
 * - 美股：纳斯达克与 NYSE Arca 自 2026-12-06 起 23/5 交易 —— 美东周日 21:00 至周五 20:00，
 *   每日 20:00–21:00 停盘；常规时段 09:30–16:00 不变。
 * - 韩国 KRX：2026-09-14 起新增 16:00–20:00 连续竞价盘后。
 * - 港股、伦敦、东京仍为原时段（港交所延长交易时段尚在征询）。
 */
export type SessionKind = 'regular' | 'extended'
type Session = readonly [open: string, close: string, kind?: SessionKind, label?: string]
type Schedule = Readonly<{
  timeZone: string
  /** 周一至周五默认时段 */
  sessions: readonly Session[]
  /** 按星期覆盖（0=周日..6=周六）；未覆盖的周末视为休市 */
  byWeekday?: Readonly<Partial<Record<number, readonly Session[]>>>
}>

export type MarketSession =
  | Readonly<{ status: 'closed' }>
  | Readonly<{ status: SessionKind; label?: string }>

const US_WEEKDAY: readonly Session[] = [
  ['00:00', '04:00', 'extended', '夜盘'],
  ['04:00', '09:30', 'extended', '盘前'],
  ['09:30', '16:00', 'regular'],
  ['16:00', '20:00', 'extended', '盘后'],
  ['21:00', '24:00', 'extended', '夜盘'],
]
const US: Schedule = {
  timeZone: 'America/New_York',
  sessions: US_WEEKDAY,
  byWeekday: {
    0: [['21:00', '24:00', 'extended', '夜盘']],
    5: US_WEEKDAY.slice(0, 4),
  },
}
const EU_CONTINENT = (timeZone: string): Schedule => ({
  timeZone,
  sessions: [['09:00', '17:30']],
})
const SHANGHAI: Schedule = {
  timeZone: 'Asia/Shanghai',
  sessions: [['09:30', '11:30'], ['13:00', '15:00']],
}

const HONG_KONG: Schedule = {
  timeZone: 'Asia/Hong_Kong',
  sessions: [['09:30', '12:00'], ['13:00', '16:00']],
}

export const MARKET_SCHEDULES: Readonly<Record<string, Schedule>> = {
  '^GSPC': US,
  '^DJI': US,
  '^IXIC': US,
  '^RUT': US,
  '^GSPTSE': { timeZone: 'America/Toronto', sessions: [['09:30', '16:00']] },
  '^BVSP': { timeZone: 'America/Sao_Paulo', sessions: [['10:00', '17:00']] },
  '^FTSE': { timeZone: 'Europe/London', sessions: [['08:00', '16:30']] },
  '^FCHI': EU_CONTINENT('Europe/Paris'),
  '^GDAXI': EU_CONTINENT('Europe/Berlin'),
  '^SSMI': EU_CONTINENT('Europe/Zurich'),
  '^STOXX50E': EU_CONTINENT('Europe/Berlin'),
  '^NSEI': { timeZone: 'Asia/Kolkata', sessions: [['09:15', '15:30']] },
  '^N225': { timeZone: 'Asia/Tokyo', sessions: [['09:00', '11:30'], ['12:30', '15:30']] },
  '^KS11': {
    timeZone: 'Asia/Seoul',
    sessions: [['09:00', '15:30'], ['16:00', '20:00', 'extended', '盘后']],
  },
  '000001.SS': SHANGHAI,
  '000300.SS': SHANGHAI,
  '399001.SZ': SHANGHAI,
  '^TWII': { timeZone: 'Asia/Taipei', sessions: [['09:00', '13:30']] },
  '^HSI': HONG_KONG,
  '^HSCE': HONG_KONG,
  '^STI': { timeZone: 'Asia/Singapore', sessions: [['09:00', '12:00'], ['13:00', '17:00']] },
  '^JKSE': {
    timeZone: 'Asia/Jakarta',
    sessions: [['09:00', '12:00'], ['13:30', '15:50']],
    byWeekday: { 5: [['09:00', '11:30'], ['14:00', '15:50']] },
  },
  '^AXJO': { timeZone: 'Australia/Sydney', sessions: [['10:00', '16:00']] },
}

const WEEKDAY: Readonly<Record<string, number>> = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
}

function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

function localClock(timeZone: string, at: Date): { weekday: number; minute: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return {
    weekday: WEEKDAY[get('weekday')] ?? 0,
    minute: Number(get('hour')) * 60 + Number(get('minute')),
  }
}

/** 该指数此刻所处的交易时段；未配置的标的视为休市。 */
export function getMarketSession(symbol: string, at: Date = new Date()): MarketSession {
  const schedule = MARKET_SCHEDULES[symbol]
  if (!schedule) return { status: 'closed' }
  const { weekday, minute } = localClock(schedule.timeZone, at)
  const override = schedule.byWeekday?.[weekday]
  const sessions = override ?? (weekday === 0 || weekday === 6 ? [] : schedule.sessions)
  const hit = sessions.find(([open, close]) => minute >= minutes(open) && minute < minutes(close))
  if (!hit) return { status: 'closed' }
  const [, , kind = 'regular', label] = hit
  return label ? { status: kind, label } : { status: kind }
}

/** 此刻是否可交易（常规或延长时段）。 */
/** Chinese status word for a market: 交易中, 夜盘 / 盘前 / 盘后, 休市; null when the hours are unknown. */
export function marketSessionLabel(symbol: string, at: Date = new Date()): string | null {
  if (!MARKET_SCHEDULES[symbol]) return null
  const session = getMarketSession(symbol, at)
  if (session.status === 'closed') return '休市'
  return session.status === 'extended' ? (session.label ?? '延长时段') : '交易中'
}

export function isMarketOpen(symbol: string, at: Date = new Date()): boolean {
  return getMarketSession(symbol, at).status !== 'closed'
}
