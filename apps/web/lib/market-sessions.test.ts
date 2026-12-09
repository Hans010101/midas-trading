import { describe, expect, it } from 'vitest'

import { isMarketOpen } from './market-sessions'

describe('isMarketOpen', () => {
  it('opens Shanghai in the morning and afternoon but not over lunch (Beijing time)', () => {
    expect(isMarketOpen('000001.SS', new Date('2026-12-09T10:00:00+08:00'))).toBe(true)
    expect(isMarketOpen('000001.SS', new Date('2026-12-09T12:00:00+08:00'))).toBe(false)
    expect(isMarketOpen('000001.SS', new Date('2026-12-09T14:59:00+08:00'))).toBe(true)
    expect(isMarketOpen('000001.SS', new Date('2026-12-09T15:00:00+08:00'))).toBe(false)
  })

  it('follows New York daylight saving for US indices', () => {
    // 冬令时 EST：北京 22:30 开盘
    expect(isMarketOpen('^DJI', new Date('2026-12-09T22:31:00+08:00'))).toBe(true)
    expect(isMarketOpen('^IXIC', new Date('2026-12-09T22:29:00+08:00'))).toBe(false)
    // 夏令时 EDT：北京 21:30 开盘
    expect(isMarketOpen('^GSPC', new Date('2026-07-08T21:31:00+08:00'))).toBe(true)
  })

  it('treats weekends as closed', () => {
    expect(isMarketOpen('^HSI', new Date('2026-12-12T10:00:00+08:00'))).toBe(false)
    // 纽约周五 15:00 = 北京周六 04:00 · 仍在交易
    expect(isMarketOpen('^GSPC', new Date('2026-12-12T04:00:00+08:00'))).toBe(true)
  })

  it('uses the shorter Friday session in Jakarta', () => {
    expect(isMarketOpen('^JKSE', new Date('2026-12-10T13:45:00+07:00'))).toBe(true)
    expect(isMarketOpen('^JKSE', new Date('2026-12-11T13:45:00+07:00'))).toBe(false)
  })

  it('returns false for symbols without a schedule', () => {
    expect(isMarketOpen('BTC/USDT', new Date('2026-12-09T10:00:00+08:00'))).toBe(false)
  })
})
