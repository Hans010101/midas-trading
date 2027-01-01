import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type {
  BoardBrowse, BoardCompanyDetail, BoardHome, BoardResearch, BoardSearchHit,
} from '../../../packages/shared/src'
import { BOARD_INDICES, handleIndustryBoardRoute, indexChange, monthsBefore, refreshBoardIndices, scaled } from '../src/industry-board'

const HOUR = 3_600_000
// 北京时间 2026-12-31(周四)17:00,当天已收盘。
const NOW = Date.UTC(2026, 11, 31, 9)

const item = (key: string) => ({ id: 1, key, name: key, change1mNum: 1, change1mText: '+1.0%', change1yNum: 2, change1yText: '+2.0%', poolCount: 0 })
const board: Record<string, unknown> = {
  home: {
    dataAsOf: '2026-12-29 收盘', stats: { signalsCount: 99 }, items: [item('cpo'), item('digital-assets'), item('bank')],
    companies: [{ code: '600001', chainKey: 'digital-assets' }, { code: '000660', chainKey: 'digital-assets' }],
    signals: [{ date: '2026-12-31' }, { date: '2026-12-28' }, { date: '2026-12-27' }], weekly: { newPool: [], core: [] },
  },
  browse: {
    dataAsOf: '2026-12-29 收盘', chains: [{ key: 'cpo', name: '光模块' }],
    companies: [
      { code: '600001', name: '甲矿', marketCap: '约1,200亿元', change1yNum: 1, change1yText: '+1.0%' },
      { code: '000660', name: '海外厂', marketCap: '90.5亿美元', change1yNum: 3, change1yText: '+3.0%' },
    ],
    segments: [{ id: 7, chainKey: 'cpo', name: '矿用光芯片' }],
  },
  panorama: { items: [item('cpo')] },
  quotes: { 600001: ['cn600001', 20], '000660': ['gl000660.KS', null] },
  sectors: { 资源: '只有采选紧。' },
  'company:600001': {
    company: { code: '600001', marketCap: '约1,200亿元', pe: '约30倍', ps: null, price: 20, dayChangeNum: 0, change1yNum: 1, change1yText: '+1.0%' },
    series: { points: [1, 2], change1yNum: 1, asOf: null },
  },
  'research:cpo': { key: 'cpo', m1: 1, y1: 2, cos: [{ code: '600001', y1: 1, pe: '30' }] },
  'firm:未上市-某 厂': { name: '某 厂', card: null },
}

function rows(name: string, doc: unknown): [string, string][] {
  const text = JSON.stringify(doc)
  const half = Math.ceil(text.length / 2)
  return [text.slice(0, half), text.slice(half)].map((part, index) => [`board:${name}#${index}`, JSON.stringify(part)])
}

async function get<T>(path: string): Promise<T> {
  const response = await handleIndustryBoardRoute(new Request(`https://api.test/api/v1/industry/board/${path}`), env, 'test')
  expect(response?.status).toBe(200)
  return await response!.json() as T
}

const store = (key: string, json: string) =>
  env.DB.prepare('INSERT OR REPLACE INTO industry_research (key, data_json, updated_at) VALUES (?, ?, ?)').bind(key, json, NOW)

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  // 走势取不到时用数据包里的。
  vi.stubGlobal('fetch', async () => new Response('', { status: 503 }))
  const quote = { symbol: '600001', name: '甲矿', sector: '', last_price: 22, prev_close: 20, change_amount: 2, change_pct: 10, amount: 1, volume: 1 }
  await env.DB.batch([
    ...['industry_research', 'industry_chain_snapshots', 'industry_chain_returns', 'market_home_boards'].map((table) => env.DB.prepare(`DELETE FROM ${table}`)),
    env.DB.prepare('INSERT INTO industry_chain_snapshots (version, active, payload_json) VALUES (?, 1, ?)')
      .bind(NOW, JSON.stringify({ groups: [], chains: [], companies: {}, links: [] })),
    env.DB.prepare("INSERT INTO industry_chain_returns (company_id, month_pct, year_pct, updated_at) VALUES ('cn600001', 4, 40, 1), ('gl000660.KS', 8, 90, 1)"),
    env.DB.prepare("INSERT INTO market_home_boards (market, payload_json, quoted_at, updated_at) VALUES ('cn', ?, ?, 1)")
      .bind(JSON.stringify({ market: 'cn', quoted_at: NOW, rows: [quote] }), NOW),
    store('companies', JSON.stringify({ cn600001: '甲矿', 'gl000660.KS': '海外厂' })),
    store('live:indices', JSON.stringify({ asOf: '2026-12-30', items: { cpo: { month: -0.44, year: -29.61, date: '2026-12-30' } } })),
    ...Object.entries(board).flatMap(([name, doc]) => rows(name, doc).map(([key, json]) => store(key, json))),
  ])
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

it('joins stored parts and shows the latest index changes on the home page', async () => {
  const home = await get<BoardHome>('home')
  expect(home.dataAsOf).toBe('2026-12-30 收盘')
  // 本周从周一 12-28 算起。
  expect(home.stats.signalsCount).toBe(2)
  expect(home.items.map((entry) => [entry.key, entry.change1mText, entry.change1yText])).toEqual([
    ['cpo', '-0.4%', '-29.6%'], ['digital-assets', '+6.0%', '+65.0%'], ['bank', '+1.0%', '+2.0%'],
  ])
})

it('rescales market cap and multiples with the live price', async () => {
  const [first, second] = (await get<BoardBrowse>('browse')).companies
  expect(first).toMatchObject({ marketCap: '1320亿元', change1yNum: 40, change1yText: '+40.0%' })
  expect(second).toMatchObject({ marketCap: '90.5亿美元', change1yText: '+90.0%' })
  const detail = await get<BoardCompanyDetail>('company/600001')
  expect(detail.company).toMatchObject({ marketCap: '1320亿元', pe: '33.0倍', price: 22, dayChangeNum: 10 })
  expect(detail.series).toMatchObject({ points: [1, 2], change1yNum: 40 })
  expect((await get<BoardCompanyDetail>('company/cn600001')).company?.code).toBe('600001')
  expect((await get<BoardResearch>('research?items=cpo&sector=资源'))).toMatchObject({
    sectorCon: '只有采选紧。', themes: [{ m1: -0.44, y1: -29.61, cos: [{ y1: 40, pe: '33.0' }] }],
  })
})

it('keeps the original cap when the base price predates a split', () => {
  expect(scaled('约1,200亿元', 1)).toBe('约1,200亿元')
  expect(scaled('11.52亿美元', 0.5)).toBe('5.76亿美元')
  expect(scaled(null, 2)).toBeNull()
})

it('finds items, segments and companies with exact matches first', async () => {
  const find = (query: string) => get<BoardSearchHit[]>(`find?q=${encodeURIComponent(query)}`)
  expect((await find('矿')).map((hit) => hit.type)).toEqual(['segment', 'company'])
  expect(await find('600001')).toEqual([{ type: 'company', code: '600001', name: '甲矿' }])
  expect(await find('不存在')).toEqual([])
})

it('rejects writes, unknown content and malformed input', async () => {
  const call = (path: string, method = 'GET') => handleIndustryBoardRoute(new Request(`https://api.test/api/v1/industry/${path}`, { method }), env, 'test')
  expect(await call('chains/company/cn/600001')).toBeNull()
  expect((await call('board/home', 'POST'))?.status).toBe(405)
  expect((await get<{ name: string }>(`firm/${encodeURIComponent('未上市-某 厂')}`)).name).toBe('某 厂')
  for (const path of ['board/quotes', 'board/other', 'board/company/999999', 'board/node/1', 'board/research?items=none']) {
    await expect(call(path)).rejects.toMatchObject({ status: 404 })
  }
  for (const path of ['board/research?items=../x', 'board/firm/a%23', 'board/find?q=']) await expect(call(path)).rejects.toMatchObject({ status: 422 })
})

it('measures calendar-month changes', () => {
  expect([monthsBefore('2026-12-31', 1), monthsBefore('2027-01-15', 1), monthsBefore('2027-03-31', 1), monthsBefore('2024-02-29', 12)])
    .toEqual(['2026-11-30', '2026-12-15', '2027-02-28', '2023-02-28'])
  const change = indexChange([['2025-12-31', 50], ['2026-11-27', 80], ['2026-12-01', 90], ['2026-12-31', 100]])
  expect(change).toMatchObject({ month: 25, year: 100, date: '2026-12-31' })
  expect(indexChange([['2026-12-01', 90], ['2026-12-31', 100]])).toBeNull()
})

it('refreshes indices after the close in batches and keeps old values on failure', async () => {
  const bars = [['2025-12-31', 50], ['2026-11-30', 80], ['2026-12-31', 100]] as const
  const calls: string[] = []
  vi.stubGlobal('fetch', async (input: URL | string) => {
    const url = String(input)
    calls.push(url)
    if (url.includes('swsresearch')) {
      if (url.includes('801010')) return new Response('', { status: 508 })
      return new Response(`{"data": [${bars.map(([date, close]) => `{"swindexcode": "x", "bargaindate": "${date}", "closeindex": ${close}}`).join(', ')}]}`)
    }
    if (url.includes('csindex')) return Response.json({ data: bars.map(([date, close]) => ({ tradeDate: date.replaceAll('-', ''), close })) })
    return Response.json(bars.map(([day, close]) => ({ day, close: String(close) })))
  })
  await refreshBoardIndices(env, NOW - 2 * HOUR)
  expect(calls).toEqual([])
  const total = Object.keys(BOARD_INDICES).length
  for (let run = 0; run < 12; run += 1) await refreshBoardIndices(env, NOW + run * 600_000)
  const row = await env.DB.prepare("SELECT data_json FROM industry_research WHERE key = 'live:indices'").first<{ data_json: string }>()
  const stored = JSON.parse(row!.data_json)
  expect(stored.asOf).toBe('2026-12-31')
  expect(Object.keys(stored.items)).toHaveLength(total - 1)
  expect(stored.items.cpo).toEqual({ month: 25, year: 100, date: '2026-12-31' })
})
