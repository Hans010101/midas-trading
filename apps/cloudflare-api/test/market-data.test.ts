import { afterEach, describe, expect, it, vi } from 'vitest'

import { handleMarketRoute, mergeCurrentWeek } from '../src/market'

afterEach(() => {
  vi.unstubAllGlobals()
})

const okxCandle = {
  code: '0',
  msg: '',
  data: [
    ['1785225600000', '0.1461', '0.1471', '0.1458', '0.147', '158240', '158240', '23159.3986', '0'],
    ['1785222000000', '0.1462', '0.1467', '0.1445', '0.1461', '870273', '870273', '126693.8023', '1'],
  ],
}

const bybitCandle = {
  retCode: 0,
  result: {
    list: [
      ['1785225600000', '0.1461', '0.1471', '0.1458', '0.147', '158240', '23159.3986'],
      ['1785222000000', '0.1462', '0.1467', '0.1445', '0.1461', '870273', '126693.8023'],
    ],
  },
}

describe('multi-source market klines', () => {
  it('normalizes Binance-style symbols before requesting OKX candles', async () => {
    const upstream = vi.fn(async (_input: RequestInfo | URL) => Response.json(okxCandle))
    vi.stubGlobal('fetch', upstream)

    const response = await handleMarketRoute(
      new Request(
        'https://api.example.test/api/v1/market/kline?symbol=BTCUSDT&market=crypto&period=1d&instrument=spot&limit=100',
      ),
      {} as Env,
      'market-compact-symbol',
    )

    expect(response?.status).toBe(200)
    expect(String(upstream.mock.calls[0]?.[0])).toContain('instId=BTC-USDT')
  })

  it('uses Bybit perpetual candles for the full linear contract universe', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(bybitCandle)))

    const response = await handleMarketRoute(
      new Request(
        'https://api.example.test/api/v1/market/kline?symbol=AGLD%2FUSDT&market=crypto&period=1h&instrument=perp&limit=100',
      ),
      {} as Env,
      'market-bybit',
    )

    expect(response?.status).toBe(200)
    await expect(response?.json()).resolves.toMatchObject({
      symbol: 'AGLD/USDT',
      instrument: 'perp',
      source: 'Bybit public linear candles',
      fallback_used: false,
      items: [
        { ts: '2026-07-28T07:00:00.000Z', close: 0.1461 },
        { ts: '2026-07-28T08:00:00.000Z', close: 0.147 },
      ],
    })
  })

  it('falls back from Bybit and OKX to Kraken Futures without returning an empty chart', async () => {
    const upstream = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('bybit.com') || url.includes('okx.com')) {
        return new Response('unavailable', { status: 503 })
      }
      return Response.json({
        candles: [{
          time: 1785225600000,
          open: '0.1517',
          high: '0.1520',
          low: '0.1510',
          close: '0.1518',
          volume: '1200',
        }],
        more_candles: false,
      })
    })
    vi.stubGlobal('fetch', upstream)

    const response = await handleMarketRoute(
      new Request(
        'https://api.example.test/api/v1/market/kline?symbol=AGLD%2FUSDT&market=crypto&period=1h&instrument=perp&limit=100',
      ),
      {} as Env,
      'market-kraken-fallback',
    )

    expect(response?.status).toBe(200)
    await expect(response?.json()).resolves.toMatchObject({
      source: 'Kraken Futures public candles',
      fallback_used: true,
      items: [{ close: 0.1518 }],
    })
    expect(upstream).toHaveBeenCalledTimes(3)
  })

  it('falls back to Yahoo query2 for stock markets', async () => {
    const upstream = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('query1.finance.yahoo.com')) {
        return new Response('rate limited', { status: 429 })
      }
      return Response.json({
        chart: {
          error: null,
          result: [{
            timestamp: [1785196800],
            indicators: {
              quote: [{
                open: [330],
                high: [340],
                low: [329],
                close: [336],
                volume: [10_000],
              }],
            },
          }],
        },
      })
    })
    vi.stubGlobal('fetch', upstream)

    const response = await handleMarketRoute(
      new Request(
        'https://api.example.test/api/v1/market/kline?symbol=AAPL&market=us&period=1d&limit=10',
      ),
      {} as Env,
      'market-yahoo-fallback',
    )

    expect(response?.status).toBe(200)
    await expect(response?.json()).resolves.toMatchObject({
      source: 'Yahoo Finance query2',
      fallback_used: true,
      items: [{ close: 336 }],
    })
  })

  it('uses an independent A-share backup when Yahoo is rate limited', async () => {
    const upstream = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('query1.finance.yahoo.com')) {
        return new Response('rate limited', { status: 429 })
      }
      if (url.includes('push2his.eastmoney.com')) {
        return Response.json({
          data: {
            klines: ['2026-08-31,1500,1510,1520,1490,1000,1510000'],
          },
        })
      }
      return new Response('unexpected request', { status: 500 })
    })
    vi.stubGlobal('fetch', upstream)

    const response = await handleMarketRoute(
      new Request(
        'https://api.example.test/api/v1/market/kline?symbol=600519&market=cn&period=1d&limit=10',
      ),
      {} as Env,
      'market-cn-fallback',
    )

    expect(response?.status).toBe(200)
    await expect(response?.json()).resolves.toMatchObject({
      source: 'Eastmoney public market data',
      fallback_used: true,
      items: [{ close: 1510, amount: 1_510_000 }],
    })
    expect(upstream).toHaveBeenCalledTimes(2)
  })

  describe('Beijing-listed stocks', () => {
    const bar = (day: string, open: number, high: number, low: number, close: number, volume = 100) => ({
      day, open: String(open), high: String(high), low: String(low), close: String(close), volume: String(volume),
    })
    // 12-23 是周三；12-24 尚未收盘，只有分钟线
    const series: Record<string, unknown[]> = {
      240: [bar('2026-12-18', 40, 44, 38, 42), bar('2026-12-21', 20, 22, 19, 21), bar('2026-12-23', 21, 24, 20, 23)],
      5: [bar('2026-12-23 15:00:00', 23, 23, 23, 23), bar('2026-12-24 09:35:00', 23, 25, 22, 24), bar('2026-12-24 09:40:00', 24, 26, 24, 25)],
      60: [bar('2026-12-24 10:30:00', 23, 26, 22, 25), bar('2026-12-24 14:00:00', 25, 27, 25, 26)],
    }
    const load = async (period: string, symbol = '920185') => {
      const response = await handleMarketRoute(
        new Request(`https://api.example.test/api/v1/market/kline?symbol=${symbol}&market=cn&period=${period}&limit=10`),
        {} as Env, 'market-bj',
      )
      return await response!.json() as { source: string; items: Record<string, unknown>[] }
    }
    const stub = (rows = series) => {
      const upstream = vi.fn(async (input: RequestInfo | URL) => {
        const url = new URL(String(input))
        if (!url.hostname.includes('sina')) return new Response('', { status: 404 })
        return url.pathname.endsWith('/qfq.js')
          ? new Response('var x={"data":[{"d":"2026-12-21", "f":"1.0"},{"d":"1900-01-01", "f":"2.0"}]}')
          : Response.json(rows[url.searchParams.get('scale') ?? ''] ?? null)
      })
      vi.stubGlobal('fetch', upstream)
      return upstream
    }

    it('serves adjusted daily bars and builds the current day from minutes', async () => {
      const upstream = stub()
      const { source, items } = await load('1d')
      expect(source).toBe('Sina public market data')
      expect(items).toHaveLength(4)
      expect(items[0]).toMatchObject({ ts: '2026-12-18T01:30:00.000Z', open: 20, high: 22, low: 19, close: 21 })
      expect(items[3]).toMatchObject({ ts: '2026-12-24T01:30:00.000Z', open: 23, high: 26, low: 22, close: 25, volume: 200 })
      expect(upstream.mock.calls.some(([url]) => String(url).includes('yahoo'))).toBe(false)
    })

    it('groups weekly bars by Monday and stamps minute bars with their start', async () => {
      stub()
      expect((await load('1w')).items).toMatchObject([
        { ts: '2026-12-13T16:00:00.000Z', close: 21 },
        { ts: '2026-12-20T16:00:00.000Z', open: 20, high: 26, low: 19, close: 25, volume: 400 },
      ])
      expect((await load('1h')).items.map((item) => item.ts))
        .toEqual(['2026-12-24T01:30:00.000Z', '2026-12-24T05:00:00.000Z'])
      expect((await load('4h')).items).toMatchObject([{ ts: '2026-12-24T01:30:00.000Z', open: 23, high: 27, low: 22, close: 26 }])
    })

    it('replaces the flat bars Yahoo fills in for a re-coded A share', async () => {
      const upstream = stub()
      const sina = upstream.getMockImplementation()!
      let volume = 0
      let sinaDown = false
      upstream.mockImplementation(async (input) => {
        if (!String(input).includes('yahoo')) return sinaDown ? new Response('') : sina(input)
        const flat = [72, 72, 53]
        return Response.json({ chart: { result: [{ timestamp: [1, 2, 3].map((day) => day * 86_400),
          indicators: { quote: [{ open: flat, high: flat, low: flat, close: flat, volume: [volume, volume, 9] }] } }] } })
      })
      expect(await load('1d', '302132')).toMatchObject({ source: 'Sina public market data', fallback_used: true })
      expect(await load('15m', '302132')).toMatchObject({ source: 'Yahoo Finance query1' })
      sinaDown = true
      expect(await load('1d', '302132')).toMatchObject({ source: 'Yahoo Finance query1' })
      // 有成交的一字板是真实行情
      sinaDown = false
      volume = 5
      expect(await load('1d', '302132')).toMatchObject({ source: 'Yahoo Finance query1' })
    })

    it('reports unknown codes and the missing one-minute period', async () => {
      stub({})
      await expect(load('1d')).rejects.toMatchObject({ status: 404 })
      await expect(load('1m')).rejects.toMatchObject({ status: 404 })
    })
  })

  it('drops the flat bars Yahoo adds during the A-share lunch break', async () => {
    const at = (time: string) => Date.parse(`2026-12-23T${time}:00+08:00`) / 1_000
    // 11:15 起依次：正常、11:30 有成交、两根午休横线、13:00 开盘、盘中零成交横线（真实停滞）
    const times = ['11:15', '11:30', '11:45', '12:45', '13:00', '13:15'].map(at)
    const flat = [10, 11, 11, 11, 12, 12]
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ chart: { result: [{ timestamp: times,
      indicators: { quote: [{ open: flat, high: flat, low: flat, close: flat, volume: [5, 5, 0, 0, 5, 0] }] } }] } })))
    const count = async (market: string, symbol: string) => {
      const response = await handleMarketRoute(new Request(
        `https://api.example.test/api/v1/market/kline?symbol=${symbol}&market=${market}&period=15m&limit=10`,
      ), {} as Env, 'market-lunch')
      return ((await response!.json()) as { items: { ts: string }[] }).items.map((item) => Date.parse(item.ts) / 1_000)
    }
    expect(await count('cn', '300750')).toEqual([times[0], times[1], times[4], times[5]])
    expect(await count('hk', '00700')).toEqual(times)
  })

  it('completes the latest daily bar after the close, only from the same session', async () => {
    const at = (value: string) => Date.parse(value) / 1_000
    let quotedAt = at('2026-12-22T16:00:00-05:00')
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({
      chart: {
        error: null,
        result: [{
          // 收在当日最高价：high 是单精度，直接用 136.45 会高于 high 而被当成无效 K 线
          meta: { regularMarketPrice: 136.45, regularMarketTime: quotedAt, gmtoffset: -18_000 },
          timestamp: [at('2026-12-18T09:30:00-05:00'), at('2026-12-21T09:30:00-05:00'), at('2026-12-22T09:30:00-05:00')],
          indicators: { quote: [{
            open: [138, 145, 134.91],
            high: [142, 146, Math.fround(136.45)],
            low: [137, 140, 133.89],
            close: [null, 141.44, null],
            volume: [1, 2, 3],
          }] },
        }],
      },
    })))
    const closes = async (period: string) => {
      const response = await handleMarketRoute(
        new Request(`https://api.example.test/api/v1/market/kline?symbol=NVDA&market=us&period=${period}&limit=10`),
        {} as Env,
        'market-latest-daily',
      )
      const { items } = await response!.json() as { items: { ts: string; close: number }[] }
      return items.map((item) => [item.ts.slice(0, 10), item.close])
    }

    expect(await closes('1d')).toEqual([['2026-12-21', 141.44], ['2026-12-22', Math.fround(136.45)]])
    // 分钟、小时线的空值是没有成交，不补
    expect(await closes('1h')).toEqual([['2026-12-21', 141.44]])
    // 盘前：最新价还是上一交易日的
    quotedAt = at('2026-12-21T16:00:00-05:00')
    expect(await closes('1d')).toEqual([['2026-12-21', 141.44]])
  })

  it('merges the live day into the current week, and leaves finished weeks alone', () => {
    const bar = (ts: string, open: number, high: number, low: number, close: number, volume: number) =>
      ({ ts: new Date(ts).toISOString(), open, high, low, close, volume, amount: null })
    const session = { gmtoffset: -18_000 }
    const before = bar('2026-12-14T00:00:00-05:00', 120, 143, 118, 141, 9)
    const week = bar('2026-12-21T00:00:00-05:00', 145, 146, 140, 141, 5)

    expect(mergeCurrentWeek([before, week, bar('2026-12-22T16:00:00-05:00', 135, 136, 134, 135, 3)], session))
      .toEqual([before, { ...week, low: 134, close: 135, volume: 8 }])
    expect(mergeCurrentWeek([before, week, bar('2026-12-21T16:00:00-05:00', 145, 147, 140, 142, 6)], session))
      .toEqual([before, { ...week, high: 147, close: 142, volume: 6 }])
    // 周末只有完整的周线；周日晚和下周一不是同一周
    expect(mergeCurrentWeek([before, week], session)).toEqual([before, week])
    expect(mergeCurrentWeek([week], session)).toEqual([week])
  })

  it('never combines four-hour candles across trading days', async () => {
    const timestamps = [
      '2026-08-28T14:30:00-04:00',
      '2026-08-28T15:30:00-04:00',
      '2026-08-31T09:30:00-04:00',
      '2026-08-31T10:30:00-04:00',
    ].map((value) => Date.parse(value) / 1_000)
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({
      chart: {
        error: null,
        result: [{
          timestamp: timestamps,
          indicators: {
            quote: [{
              open: [10, 11, 20, 21],
              high: [11, 12, 21, 22],
              low: [9, 10, 19, 20],
              close: [11, 12, 21, 22],
              volume: [1, 1, 1, 1],
            }],
          },
        }],
      },
    })))

    const response = await handleMarketRoute(
      new Request(
        'https://api.example.test/api/v1/market/kline?symbol=AAPL&market=us&period=4h&limit=10',
      ),
      {} as Env,
      'market-session-bars',
    )

    expect(response?.status).toBe(200)
    await expect(response?.json()).resolves.toMatchObject({
      items: [
        { open: 10, close: 12, volume: 2 },
        { open: 20, close: 22, volume: 2 },
      ],
    })
  })

  it('discovers live OKX perpetual instruments beyond the local seed list', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({
        code: '0',
        data: [
          { instId: 'AGLD-USDT-SWAP', baseCcy: 'AGLD', state: 'live' },
          { instId: 'AGLD-USD-SWAP', baseCcy: 'AGLD', state: 'live' },
          { instId: 'OLD-USDT-SWAP', baseCcy: 'OLD', state: 'suspend' },
        ],
      })),
    )

    const response = await handleMarketRoute(
      new Request(
        'https://api.example.test/api/v1/market/symbols?q=AGLD&market=crypto&limit=20',
      ),
      {} as Env,
      'market-symbol-search',
    )

    expect(response?.status).toBe(200)
    await expect(response?.json()).resolves.toEqual([
      expect.objectContaining({
        symbol: 'AGLD/USDT',
        market: 'crypto',
        is_active: true,
      }),
    ])
  })
})
