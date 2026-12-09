import { describe, expect, it } from 'vitest'

import {
  barTradingDay,
  computeSymbolFacts, formatBeijingTime, formatPct, formatPrice, type DailyBar } from './market-facts'

const bar = (close: number, i: number): DailyBar => ({
  ts: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
  open: close,
  high: close + 1,
  low: close - 1,
  close,
  volume: 100,
  amount: null,
})

describe('computeSymbolFacts', () => {
  it('derives day, 20-day and one-year facts from daily bars', () => {
    const bars = Array.from({ length: 30 }, (_, i) => bar(100 + i, i))
    const facts = computeSymbolFacts(bars, 'us')!
    expect(facts.close).toBe(129)
    expect(facts.prevClose).toBe(128)
    expect(facts.changePct).toBeCloseTo((1 / 128) * 100)
    expect(facts.change20Pct).toBeCloseTo(((129 - 109) / 109) * 100)
    expect(facts.yearHigh).toBe(130)
    expect(facts.yearLow).toBe(99)
    expect(facts.yearPosition).toBeCloseTo((30 / 31) * 100)
    expect(facts.yearBars).toBe(30)
  })

  it('handles short histories and bad rows', () => {
    expect(computeSymbolFacts([], 'cn')).toBeNull()
    const one = computeSymbolFacts([bar(10, 0)], 'hk')!
    expect(one.changePct).toBeNull()
    expect(one.change20Pct).toBeNull()
    const withBad = computeSymbolFacts([bar(10, 0), { ...bar(0, 1), close: Number.NaN }], 'crypto')!
    expect(withBad.close).toBe(10)
  })
})

describe('formatting', () => {
  it('formats prices, percentages and Beijing time', () => {
    expect(formatPrice(47305.8)).toBe('47,305.80')
    expect(formatPrice(0.09785)).toBe('0.0979')
    expect(formatPrice(0.0001234)).toBe('0.000123')
    expect(formatPct(1.234)).toBe('+1.23%')
    expect(formatPct(-3.1)).toBe('-3.10%')
    expect(formatPct(null)).toBe('—')
    expect(formatBeijingTime('2026-12-08T21:30:00Z')).toBe('2026-12-09 05:30')
    expect(formatBeijingTime('bad')).toBeNull()
  })
})

describe('barTradingDay', () => {
  it('dates a daily bar in the market calendar', () => {
    expect(barTradingDay('2026-12-08T14:30:00.000Z', 'us')).toBe('2026-12-08')
    expect(barTradingDay('2026-12-09T00:00:00.000Z', 'crypto')).toBe('2026-12-09')
    expect(barTradingDay('2026-12-09T01:30:00.000Z', 'hk')).toBe('2026-12-09')
    expect(barTradingDay(null, 'cn')).toBeNull()
  })
})
