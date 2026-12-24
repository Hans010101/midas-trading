import { afterEach, describe, expect, it, vi } from 'vitest'

import { quote } from '../src/telegram-bot'

afterEach(() => vi.unstubAllGlobals())

describe('Telegram quote', () => {
  const stubDaily = (closes: number[]) => vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    expect(new URL(String(input)).searchParams.get('interval')).toBe('1d')
    return Response.json({ chart: { result: [{
      timestamp: closes.map((_, index) => (index + 1) * 86_400),
      indicators: { quote: [{
        open: closes, close: closes, volume: closes.map(() => 100),
        high: closes.map((close) => close + 5), low: closes.map((close) => close - 5),
      }] },
    }] } })
  }))

  it('compares a stock with its previous close and shows that day only', async () => {
    stubDaily([50, 100, 98])
    expect(await quote('hk', '700')).toMatchObject({
      symbol: '00700', span: '日', price: 98, change: -2, high: 103, low: 93,
    })
  })

  it('leaves the change empty on a listing day', async () => {
    stubDaily([10])
    expect(await quote('us', 'NEW')).toMatchObject({ price: 10, change: null })
  })

  it('keeps the rolling 24 hours for crypto', async () => {
    // Bybit 按时间倒序返回；最早一根在 24 小时之外，不应参与计算
    const rows = Array.from({ length: 289 }, (_, index) => {
      const close = index === 288 ? 1 : index === 0 ? 110 : 100
      return [String((289 - index) * 300_000), String(close), String(close + 1), String(close - 1), String(close), '5', '500']
    })
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ retCode: 0, result: { list: rows } })))
    const item = await quote('crypto', 'BTC')
    expect(item).toMatchObject({ symbol: 'BTC/USDT', span: '24H', price: 110, high: 111, low: 99 })
    expect(item.change).toBeCloseTo(10)
  })
})
