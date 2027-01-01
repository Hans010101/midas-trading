import { afterEach, describe, expect, it, vi } from 'vitest'

import { refreshMarketBoard } from '../src/market-home'

afterEach(() => vi.unstubAllGlobals())

describe('market home full-universe sources', () => {
  it('stores every valid Nasdaq screener row in one U.S. snapshot', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({
      data: {
        rows: [
          { symbol: 'AAA', name: 'Alpha', lastsale: '$10', netchange: '1', pctchange: '11.11%', volume: '1,000', sector: 'Technology' },
          { symbol: 'BBB', name: 'Beta', lastsale: '$20', netchange: '-1', pctchange: '-4.76%', volume: '2,000', sector: 'Finance' },
          { symbol: 'HALT', name: 'Halted', lastsale: 'N/A', netchange: '0', pctchange: '0%', volume: '0', sector: 'Other' },
        ],
      },
    })))
    const run = vi.fn(async () => ({ success: true }))
    const bind = vi.fn((..._values: unknown[]) => ({ run }))
    const env = { DB: { prepare: vi.fn(() => ({ bind })) } } as unknown as Env

    const snapshot = await refreshMarketBoard(env, 'us')

    expect(snapshot.rows).toHaveLength(2)
    expect(snapshot.rows[0]).toMatchObject({ symbol: 'AAA', sector: 'Technology', amount: 10_000 })
    expect(JSON.parse(String(bind.mock.calls[0]?.[1]))).toMatchObject({ market: 'us' })
  })

  const usRow = (symbol: string, extra = {}) => ({
    symbol, name: `${symbol} Inc.`, sector: 'Technology', last_price: 10, prev_close: 9,
    change_amount: 1, change_pct: 11.1, amount: 1_000, volume: 100, ...extra,
  })
  const sinaLine = (code: string, price: string, pct: string, diff: string, traded: string) => {
    const f = Array.from({ length: 38 }, () => '0')
    Object.assign(f, { 0: 'x', 1: price, 2: pct, 4: diff, 10: '1000', 25: traded, 26: '100', 29: '2026', 30: '123456' })
    return `var hq_str_${code}="${f.join(',')}";`
  }
  const boardEnv = (rows: unknown[]) => {
    const run = vi.fn(async () => ({ success: true }))
    const first = vi.fn(async () => ({ payload_json: JSON.stringify({ market: 'us', rows, quoted_at: 1 }) }))
    const bind = vi.fn((..._values: unknown[]) => ({ run, first }))
    return { run, env: { DB: { prepare: vi.fn(() => ({ bind })) } } as unknown as Env }
  }

  it('refreshes the stored U.S. universe from Sina when Nasdaq is down', async () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: URL | string) => {
      const url = String(input)
      if (url.includes('nasdaq')) return new Response('', { status: 520 })
      urls.push(url)
      return new Response([
        sinaLine('gb_aaa', '110', '10.00', '10', 'Dec 22 04:00PM EST'),
        sinaLine('gb_brk$b', '99', '-1.00', '-1', 'Dec 22 04:00PM EST'),
        sinaLine('gb_halt', '5', '-31.00', '-2', 'Dec 10 03:59PM EST'),
        'var hq_str_gb_pfd$a="";',
      ].join('\n'))
    }))
    const { env, run } = boardEnv([usRow('AAA'), usRow('BRK/B '), usRow('HALT'), usRow('PFD^A')])

    const { rows } = await refreshMarketBoard(env, 'us')

    expect(urls).toEqual(['https://hq.sinajs.cn/list=gb_aaa,gb_brk$b,gb_halt,gb_pfd$a'])
    expect(run).toHaveBeenCalledOnce()
    expect(rows[0]).toMatchObject({
      symbol: 'AAA', name: 'AAA Inc.', sector: 'Technology',
      last_price: 110, prev_close: 100, change_pct: 10, amount: 123_456, volume: 1_000,
    })
    expect(rows[1]).toMatchObject({ last_price: 99, change_pct: -1 })
    expect(rows[2]).toMatchObject({ last_price: 5, change_pct: 0, amount: 0 })
    expect(rows[3]).toMatchObject({ last_price: 10, change_pct: 0, amount: 0 })
  })

  it('keeps the previous U.S. snapshot when Sina quotes are incomplete', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: URL | string) =>
      String(input).includes('nasdaq')
        ? new Response('', { status: 520 })
        : new Response('var hq_str_gb_aaa="";')))
    const { env, run } = boardEnv([usRow('AAA'), usRow('BBB')])
    await expect(refreshMarketBoard(env, 'us')).rejects.toThrow('incomplete')
    expect(run).not.toHaveBeenCalled()
  })

  const hkRows = Array.from({ length: 450 }, (_, index) => ({
    symbol: index ? String(80_000 + index) : '00700', name: index ? `Stock ${index}` : '腾讯控股',
    lasttrade: '360', prevclose: '350', pricechange: '10', changepercent: '2.857', volume: '100', amount: '36000',
  }))
  const gbk = (bytes: string) => Uint8Array.from(bytes, (char) => char.charCodeAt(0))
  const hkEnv = (ids: string[]) => {
    const run = vi.fn(async () => ({ success: true }))
    const all = vi.fn(async () => ({ results: ids.map((id) => ({ id })) }))
    return { run, env: { DB: { prepare: vi.fn(() => ({ all, bind: vi.fn(() => ({ run })) })) } } as unknown as Env }
  }
  const hkFetch = (quotes: () => Response, ranking = hkRows) => {
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (input: URL | string) => {
      const url = new URL(String(input))
      if (url.hostname === 'hq.sinajs.cn') {
        urls.push(url.href)
        return quotes()
      }
      return Response.json(url.searchParams.get('page') === '1' ? ranking : [])
    }))
    return urls
  }

  it('adds quotes for chain companies outside the most traded Hong Kong stocks', async () => {
    const urls = hkFetch(() => new Response(gbk([
      // 新浪返回 GBK，名称里的「－Ｗ」是全角。
      'var hq_str_rt_hk09991="BAOZUN-W,Baozun\xa3\xad\xa3\xd7,8.5,8.600,8.7,8.0,8.170,-0.430,-5.000,8.16,8.17,81700,10000,0,0,9.84,5.62,2026/12/24,10:15:00";',
      'var hq_str_rt_hk03331="";',
    ].join('\n'))))
    const { env, run } = hkEnv(['hk00700', 'hk09991', 'hk03331'])

    const { rows } = await refreshMarketBoard(env, 'hk')

    expect(urls).toEqual(['https://hq.sinajs.cn/list=rt_hk09991,rt_hk03331'])
    expect(rows).toHaveLength(451)
    expect(rows[0]?.symbol).toBe('00700')
    expect(rows[450]).toMatchObject({
      symbol: '09991', name: 'Baozun-W', last_price: 8.17, prev_close: 8.6, change_amount: -0.43,
      change_pct: -5, amount: 81_700, volume: 10_000,
    })
    expect(run).toHaveBeenCalledOnce()
  })

  it('still stores the Hong Kong snapshot when the extra quotes fail', async () => {
    hkFetch(() => new Response('', { status: 503 }))
    const { env, run } = hkEnv(['hk09991'])
    const { rows } = await refreshMarketBoard(env, 'hk')
    expect(rows).toHaveLength(450)
    expect(run).toHaveBeenCalledOnce()
  })

  it.each([
    ['empty', []],
    ['cut short', hkRows.slice(0, 60)],
    ['without turnover', hkRows.map((row) => ({ ...row, amount: '0' }))],
  ])('keeps the previous Hong Kong snapshot when the ranking is %s', async (_name, ranking) => {
    hkFetch(() => new Response(gbk('var hq_str_rt_hk09991="BAOZUN-W,Baozun,8.5,8.600,8.7,8.0,8.170,-0.430,-5.000,8.16,8.17,81700,10000";')), ranking)
    const { env, run } = hkEnv(['hk09991'])
    await expect(refreshMarketBoard(env, 'hk')).rejects.toThrow('incomplete')
    expect(run).not.toHaveBeenCalled()
  })

  it.each([
    ['keeps the previous A-share snapshot during the call auction', ['0.000', '0.000', '18.05'], false],
    ['stores the A-share snapshot when only a few stocks are suspended', ['17.90', '0.000', '18.05'], true],
  ])('%s', async (_name, prices, stored) => {
    vi.stubGlobal('fetch', vi.fn(async (input: URL | string) =>
      String(input).includes('getHQNodeDataSimple')
        ? Response.json(prices.map((trade, index) => ({
          code: `60000${index}`, name: `Stock ${index}`, trade, settlement: '17.81',
          pricechange: '0.000', changepercent: '0.000', volume: 0, amount: 0,
        })))
        : new Response('')))
    const run = vi.fn(async () => ({ success: true }))
    const env = { DB: { prepare: vi.fn(() => ({ bind: vi.fn(() => ({ run })) })) } } as unknown as Env

    if (stored) expect((await refreshMarketBoard(env, 'cn')).rows).toHaveLength(2)
    else await expect(refreshMarketBoard(env, 'cn')).rejects.toThrow('incomplete')
    expect(run).toHaveBeenCalledTimes(stored ? 1 : 0)
  })
})
