import { describe, expect, it } from 'vitest'

import { getMarketSession, isMarketOpen, marketSessionLabel } from './market-sessions'

const at = (iso: string) => new Date(iso)

describe('getMarketSession', () => {
  it('opens Shanghai in the morning and afternoon but not over lunch (Beijing time)', () => {
    expect(isMarketOpen('000001.SS', at('2026-12-09T10:00:00+08:00'))).toBe(true)
    expect(isMarketOpen('000001.SS', at('2026-12-09T12:00:00+08:00'))).toBe(false)
    expect(isMarketOpen('000001.SS', at('2026-12-09T14:59:00+08:00'))).toBe(true)
    expect(isMarketOpen('000001.SS', at('2026-12-09T15:00:00+08:00'))).toBe(false)
  })

  it('follows the US 23/5 schedule in New York time', () => {
    // 北京周三 11:00 = 美东周二 22:00 → 夜盘
    expect(getMarketSession('^IXIC', at('2026-12-09T11:00:00+08:00'))).toEqual({
      status: 'extended',
      label: '夜盘',
    })
    // 美东 05:00 → 盘前
    expect(getMarketSession('^GSPC', at('2026-12-09T05:00:00-05:00'))).toEqual({
      status: 'extended',
      label: '盘前',
    })
    // 冬令时 EST：北京 22:31 = 美东 09:31 → 常规时段
    expect(getMarketSession('^DJI', at('2026-12-09T22:31:00+08:00'))).toEqual({ status: 'regular' })
    // 美东 17:00 → 盘后
    expect(getMarketSession('^DJI', at('2026-12-09T17:00:00-05:00'))).toEqual({
      status: 'extended',
      label: '盘后',
    })
    // 每日 20:00–21:00 停盘
    expect(isMarketOpen('^GSPC', at('2026-12-09T20:30:00-05:00'))).toBe(false)
    // 夏令时 EDT 也按纽约当地时间
    expect(getMarketSession('^GSPC', at('2026-07-08T21:31:00+08:00'))).toEqual({ status: 'regular' })
  })

  it('runs US trading from Sunday 21:00 to Friday 20:00 New York time', () => {
    expect(isMarketOpen('^IXIC', at('2026-12-13T20:59:00-05:00'))).toBe(false) // 周日开盘前
    expect(isMarketOpen('^IXIC', at('2026-12-13T21:00:00-05:00'))).toBe(true) // 周日 21:00 开
    expect(isMarketOpen('^IXIC', at('2026-12-11T19:59:00-05:00'))).toBe(true) // 周五盘后
    expect(isMarketOpen('^IXIC', at('2026-12-11T21:30:00-05:00'))).toBe(false) // 周五晚无夜盘
    expect(isMarketOpen('^IXIC', at('2026-12-12T12:00:00-05:00'))).toBe(false) // 周六
  })

  it('includes the Korea after-market session', () => {
    expect(getMarketSession('^KS11', at('2026-12-09T10:00:00+09:00'))).toEqual({ status: 'regular' })
    expect(isMarketOpen('^KS11', at('2026-12-09T15:45:00+09:00'))).toBe(false)
    expect(getMarketSession('^KS11', at('2026-12-09T19:00:00+09:00'))).toEqual({
      status: 'extended',
      label: '盘后',
    })
    expect(isMarketOpen('^KS11', at('2026-12-09T20:00:00+09:00'))).toBe(false)
  })

  it('treats weekends as closed for exchanges without weekend sessions', () => {
    expect(isMarketOpen('^HSI', at('2026-12-12T10:00:00+08:00'))).toBe(false)
  })

  it('uses the shorter Friday session in Jakarta', () => {
    expect(isMarketOpen('^JKSE', at('2026-12-10T13:45:00+07:00'))).toBe(true)
    expect(isMarketOpen('^JKSE', at('2026-12-11T13:45:00+07:00'))).toBe(false)
  })

  it('returns closed for symbols without a schedule', () => {
    expect(getMarketSession('BTC/USDT', at('2026-12-09T10:00:00+08:00'))).toEqual({ status: 'closed' })
  })
})

describe('marketSessionLabel', () => {
  it('names the session in Chinese and covers the index aliases', () => {
    const usNight = new Date('2026-12-09T03:00:00Z') // 22:00 ET Tuesday
    expect(marketSessionLabel('^RUT', usNight)).toBe('夜盘')
    const hkNoon = new Date('2026-12-09T02:00:00Z') // 10:00 HKT
    expect(marketSessionLabel('^HSCE', hkNoon)).toBe('交易中')
    expect(marketSessionLabel('399001.SZ', hkNoon)).toBe('交易中')
    expect(marketSessionLabel('^STOXX50E', hkNoon)).toBe('休市')
    expect(marketSessionLabel('GC=F', hkNoon)).toBeNull()
  })
})
