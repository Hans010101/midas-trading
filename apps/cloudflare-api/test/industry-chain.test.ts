import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { ChainCompanyDetail } from '../../../packages/shared/src'
import { changeSince, handleIndustryChainRoute, refreshChainReturns, type ChainSnapshot } from '../src/industry-chain'
import { refreshMarketBoard } from '../src/market-home'

const DAY = 86_400_000
// 2026-12-22 22:00 UTC = 北京时间次日 06:00，三地均已收盘。
const QUIET = Date.UTC(2026, 11, 22, 22)

const snapshot: ChainSnapshot = {
  groups: [{ name: '资源', nameEn: 'Resources' }, { name: '整机', nameEn: 'Systems' }],
  chains: [
    {
      key: 'ore', name: '示例矿业', nameEn: 'Sample Ore', group: 0, outlook: null,
      segments: [{ name: '采选', stage: 'up', score: 21, concentration: '前三约60%', companies: ['cn600001', 'cn600002', 'us1ORE'] }],
    },
    {
      key: 'car', name: '示例整车', nameEn: 'Sample Car', group: 1, outlook: '销量 +5%',
      segments: [
        { name: '矿石加工', stage: 'up', score: 19, concentration: null, companies: ['cn600002'] },
        { name: '总装', stage: 'down', score: null, concentration: null, companies: ['cn600002', 'hk01234'] },
      ],
    },
    {
      key: 'coin', name: '示例海外', nameEn: 'Sample Offshore', group: 1, outlook: null,
      segments: [{ name: '海外平台', stage: 'mid', score: null, concentration: null, companies: ['us1ORE'] }],
    },
  ],
  companies: { cn600001: '甲矿', cn600002: '乙车旧名', hk01234: '丙港', us1ORE: '丁美' },
  links: [{ from: 'ore', to: 'car', label: '钢材' }],
}

async function storeSnapshot(version: number, data: ChainSnapshot): Promise<void> {
  await env.DB.batch([
    env.DB.prepare('UPDATE industry_chain_snapshots SET active = 0'),
    env.DB.prepare('INSERT INTO industry_chain_snapshots (version, active, payload_json) VALUES (?, 1, ?)')
      .bind(version, JSON.stringify(data)),
  ])
}

async function storeBoard(market: string, rows: [symbol: string, name: string, pct: number][], quotedAt = 1): Promise<void> {
  const payload = {
    market, quoted_at: quotedAt,
    rows: rows.map(([symbol, name, pct]) => ({ symbol, name, sector: '', last_price: 10, prev_close: 10, change_amount: 0, change_pct: pct, amount: 1, volume: 1 })),
  }
  await env.DB.prepare('INSERT OR REPLACE INTO market_home_boards (market, payload_json, quoted_at, updated_at) VALUES (?, ?, ?, ?)')
    .bind(market, JSON.stringify(payload), quotedAt, quotedAt).run()
}

async function get<T>(path: string): Promise<T> {
  const response = await handleIndustryChainRoute(new Request(`https://api.test/api/v1/industry/chains${path}`), env, 'test')
  expect(response?.status).toBe(200)
  return await response!.json() as T
}

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM industry_chain_snapshots'),
    env.DB.prepare('DELETE FROM industry_chain_returns'),
    env.DB.prepare('DELETE FROM market_home_boards'),
  ])
})
afterEach(() => vi.unstubAllGlobals())

it('reports the feature as unavailable until a snapshot is imported', async () => {
  await expect(get('/company/cn/600002')).rejects.toMatchObject({ status: 503 })
})

it('serves company details, and picks up new quotes and versions', async () => {
  await storeSnapshot(1, snapshot)
  await storeBoard('cn', [['600002', '乙车', -1]])
  const company = await get<ChainCompanyDetail>('/company/cn/600002')
  expect(company).toMatchObject({ name: '乙车', lastPrice: 10, today: -1 })
  expect(company.positions.map(({ key, segment, index }) => [key, segment, index]))
    .toEqual([['ore', '采选', 0], ['car', '矿石加工', 0], ['car', '总装', 1]])

  await storeBoard('cn', [['600002', '乙车', 4]], 2)
  expect((await get<ChainCompanyDetail>('/company/cn/600002')).today).toBe(4)
  await storeSnapshot(2, { ...snapshot, chains: snapshot.chains.slice(0, 1), links: [] })
  expect((await get<ChainCompanyDetail>('/company/cn/600002')).positions).toHaveLength(1)
  await expect(get('/company/cn/999999')).rejects.toMatchObject({ status: 404 })
})

it('leaves other routes alone and rejects writes', async () => {
  const call = (path: string, method = 'GET') => handleIndustryChainRoute(new Request(`https://api.test${path}`, { method }), env, 'test')
  expect(await call('/api/v1/industry/news')).toBeNull()
  expect((await call('/api/v1/industry/chains/company/cn/600001', 'POST'))?.status).toBe(405)
})

it('measures a change from the last close on or before the target day', () => {
  const at = (day: number) => Date.UTC(2026, 0, day) / 1_000
  expect(changeSince([at(1), at(2), at(20), at(33)], [100, 110, null, 121], 30)).toBeCloseTo(10)
  expect(changeSince([at(5), at(33)], [100, 121], 30)).toBeNull()
  expect(changeSince([], [], 30)).toBeNull()
  // 停牌:基准日前半个月没有成交
  expect(changeSince([at(1), at(60)], [100, 121], 30)).toBeNull()
  // 未复权的合股只影响跨过它的区间
  expect(changeSince([at(1), at(10), at(40)], [0.1, 0.1, 2], 30)).toBeNull()
  expect(changeSince([at(1), at(9), at(40)], [0.1, 2, 2.2], 30)).toBeCloseTo(10)
})

it('fills new companies at once, then refreshes only after every market has closed', async () => {
  await storeSnapshot(1, snapshot)
  const requested: string[][] = []
  let down = false
  vi.stubGlobal('fetch', vi.fn(async (input: URL) => {
    if (down || !input.pathname?.endsWith('/spark')) return new Response('', { status: 429 })
    const symbols = input.searchParams.get('symbols')!.split(',')
    requested.push(symbols)
    const times = [QUIET - 366 * DAY, QUIET - 31 * DAY, QUIET].map((time) => time / 1_000)
    return Response.json({ spark: { result: symbols.filter((symbol) => symbol !== '1234.HK')
      .map((symbol) => ({ symbol, response: [{ timestamp: times, indicators: { quote: [{ close: [50, 80, 100] }] } }] })) } })
  }))
  const daytime = QUIET - 16 * 3_600_000
  down = true
  await refreshChainReturns(env, daytime)
  expect((await get<ChainCompanyDetail>('/company/cn/600001')).month).toBeNull()
  down = false
  await refreshChainReturns(env, daytime)
  expect(requested[0]?.sort()).toEqual(['1234.HK', '1ORE', '600001.SS', '600002.SS'])
  expect(await get<ChainCompanyDetail>('/company/cn/600001')).toMatchObject({ month: 25, year: 100 })
  expect(await get<ChainCompanyDetail>('/company/hk/01234')).toMatchObject({ month: null, year: null })
  await refreshChainReturns(env, daytime + 13 * 3_600_000 - 1)
  expect(requested).toHaveLength(1)
  await refreshChainReturns(env, QUIET)
  expect(requested).toHaveLength(2)
})

it('keeps stored returns when the source skips a company, and drops them after a week', async () => {
  await storeSnapshot(1, { ...snapshot, companies: { us1ORE: '丁美', hk01234: '丙港' } })
  const requested: string[] = []
  let skipped = false
  vi.stubGlobal('fetch', vi.fn(async (input: URL) => {
    if (!input.pathname.endsWith('/spark')) return new Response('', { status: 429 })
    requested.push(input.searchParams.get('symbols')!)
    return Response.json({ spark: { result: [
      { symbol: 'OTHER', response: [{}] },
      ...(skipped ? [] : [{ symbol: '1ORE', response: [{
        timestamp: [QUIET - 366 * DAY, QUIET - 31 * DAY, QUIET].map((time) => time / 1_000),
        indicators: { quote: [{ close: [50, 80, 100] }] },
      }] }]),
    ] } })
  }))
  const ore = () => get<ChainCompanyDetail>('/company/us/1ORE')
  await refreshChainReturns(env, QUIET)
  skipped = true
  await refreshChainReturns(env, QUIET + DAY)
  expect(await ore()).toMatchObject({ month: 25, year: 100 })
  // 漏掉的下一轮就重取；一直没有数据的当天不再重复请求
  await refreshChainReturns(env, QUIET + DAY + 600_000)
  expect(requested.at(-1)).toBe('1ORE')
  await refreshChainReturns(env, QUIET + 8 * DAY)
  expect(await ore()).toMatchObject({ month: null, year: null })
})

it('fills what the batch source lacks from single-stock history, and keeps stored values when that fails', async () => {
  await storeSnapshot(1, { ...snapshot, companies: { cn920185: '戊北', us1ORE: '丁美' } })
  let backup = true
  const day = (time: number) => new Date(time).toISOString().slice(0, 10)
  vi.stubGlobal('fetch', vi.fn(async (input: URL | string) => {
    const url = String(input)
    if (url.includes('/spark')) return Response.json({ spark: { result: [{ symbol: '1ORE', response: [{
      timestamp: [QUIET - 366 * DAY, QUIET - 31 * DAY, QUIET].map((time) => time / 1_000),
      indicators: { quote: [{ close: [200, 80, 100] }] },
    }] }] } })
    if (!backup) return new Response('', { status: 503 })
    if (url.endsWith('/qfq.js')) return new Response('{"d":"1900-01-01", "f":"1.0"}')
    return Response.json([[366, '50'], [31, '80'], [0, '100']]
      .map(([ago, close]) => ({ day: day(QUIET - Number(ago) * DAY), close })))
  }))
  const north = () => get<ChainCompanyDetail>('/company/cn/920185')
  await refreshChainReturns(env, QUIET)
  expect(await north()).toMatchObject({ month: 25, year: 100 })
  expect(await get<ChainCompanyDetail>('/company/us/1ORE')).toMatchObject({ month: 25, year: -50 })
  backup = false
  await refreshChainReturns(env, QUIET + DAY)
  expect(await north()).toMatchObject({ month: 25, year: 100 })
})

it('fills Beijing-listed companies without asking Yahoo', async () => {
  await storeSnapshot(2, { ...snapshot, companies: { cn920185: '戊北' } })
  const urls: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: URL | string) => {
    urls.push(String(input))
    if (String(input).endsWith('/qfq.js')) return new Response('{"d":"1900-01-01", "f":"1.0"}')
    return Response.json([[31, '80'], [0, '100']]
      .map(([ago, close]) => ({ day: new Date(QUIET - Number(ago) * DAY).toISOString().slice(0, 10), close })))
  }))
  await refreshChainReturns(env, QUIET)
  expect(await get<ChainCompanyDetail>('/company/cn/920185')).toMatchObject({ month: 25, year: null })
  expect(urls.some((url) => url.includes('yahoo'))).toBe(false)
})

it('measures returns to the latest session when its close is still missing', async () => {
  await storeSnapshot(1, { ...snapshot, companies: { us1ORE: '丁美' } })
  const times = [QUIET - 366 * DAY, QUIET - 31 * DAY, QUIET - DAY, QUIET].map((time) => time / 1_000)
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ spark: { result: [{ symbol: '1ORE', response: [{
    meta: { regularMarketPrice: 120, regularMarketTime: QUIET / 1_000, gmtoffset: 0 },
    timestamp: times, indicators: { quote: [{ close: [50, 80, 100, null] }] },
  }] }] } })))
  await refreshChainReturns(env, QUIET)
  expect(await get<ChainCompanyDetail>('/company/us/1ORE')).toMatchObject({ month: 50, year: 140 })
})

it('takes Hong Kong quotes by turnover and keeps the last board before the open', async () => {
  let amount = '5000'
  const orders = new Set<string | null>()
  vi.stubGlobal('fetch', vi.fn(async (input: URL) => {
    orders.add(input.searchParams.get('sort'))
    return Response.json(input.searchParams.get('page') === '1'
      ? Array.from({ length: 450 }, (_, index) => ({
        symbol: String(80_000 + index), name: '示例', lasttrade: '80', prevclose: '79', pricechange: '1', changepercent: '1.27', volume: '10', amount,
      }))
      : [])
  }))
  expect((await refreshMarketBoard(env, 'hk')).rows).toHaveLength(450)
  expect([...orders]).toEqual(['amount'])
  amount = '0'
  await expect(refreshMarketBoard(env, 'hk')).rejects.toThrow('turnover has been reset')
})
