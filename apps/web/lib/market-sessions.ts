/**
 * 全球主要股指的常规交易时段（交易所当地时间 · 周一至周五）。
 * 只按时钟判断，不含各地节假日；午休时段视为未开盘。
 */
type Session = readonly [open: string, close: string]
type Schedule = Readonly<{
  timeZone: string
  sessions: readonly Session[]
  /** 个别交易日时段不同（如印尼周五午休更长）· key = 0(周日)..6(周六) */
  byWeekday?: Readonly<Partial<Record<number, readonly Session[]>>>
}>

const US: Schedule = { timeZone: 'America/New_York', sessions: [['09:30', '16:00']] }
const EU_CONTINENT = (timeZone: string): Schedule => ({
  timeZone,
  sessions: [['09:00', '17:30']],
})

export const MARKET_SCHEDULES: Readonly<Record<string, Schedule>> = {
  '^GSPC': US,
  '^DJI': US,
  '^IXIC': US,
  '^GSPTSE': { timeZone: 'America/Toronto', sessions: [['09:30', '16:00']] },
  '^BVSP': { timeZone: 'America/Sao_Paulo', sessions: [['10:00', '17:00']] },
  '^FTSE': { timeZone: 'Europe/London', sessions: [['08:00', '16:30']] },
  '^FCHI': EU_CONTINENT('Europe/Paris'),
  '^GDAXI': EU_CONTINENT('Europe/Berlin'),
  '^SSMI': EU_CONTINENT('Europe/Zurich'),
  '^NSEI': { timeZone: 'Asia/Kolkata', sessions: [['09:15', '15:30']] },
  '^N225': { timeZone: 'Asia/Tokyo', sessions: [['09:00', '11:30'], ['12:30', '15:30']] },
  '^KS11': { timeZone: 'Asia/Seoul', sessions: [['09:00', '15:30']] },
  '000001.SS': {
    timeZone: 'Asia/Shanghai',
    sessions: [['09:30', '11:30'], ['13:00', '15:00']],
  },
  '000300.SS': {
    timeZone: 'Asia/Shanghai',
    sessions: [['09:30', '11:30'], ['13:00', '15:00']],
  },
  '^TWII': { timeZone: 'Asia/Taipei', sessions: [['09:00', '13:30']] },
  '^HSI': { timeZone: 'Asia/Hong_Kong', sessions: [['09:30', '12:00'], ['13:00', '16:00']] },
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

/** 该指数此刻是否处于常规交易时段；未配置的标的返回 false。 */
export function isMarketOpen(symbol: string, at: Date = new Date()): boolean {
  const schedule = MARKET_SCHEDULES[symbol]
  if (!schedule) return false
  const { weekday, minute } = localClock(schedule.timeZone, at)
  if (weekday === 0 || weekday === 6) return false
  const sessions = schedule.byWeekday?.[weekday] ?? schedule.sessions
  return sessions.some(([open, close]) => minute >= minutes(open) && minute < minutes(close))
}
