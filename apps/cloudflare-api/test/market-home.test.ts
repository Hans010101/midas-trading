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
})
