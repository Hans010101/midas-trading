import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type {
  ChainCompanyDetail, ChainResearch, CompanyProfile, EarningsDetail, IndustryHome, IndustryNode, IndustrySignals, SectorDetail,
} from '../../../packages/shared/src'
import { handleIndustryChainRoute, refreshChainReturns, type ChainSnapshot } from '../src/industry-chain'
import { handleIndustryResearchRoute } from '../src/industry-research'

// 北京时间 2026-12-31 01:00，UTC 还在前一天。
const NOW = Date.UTC(2026, 11, 30, 17)

const snapshot: ChainSnapshot = {
  groups: [{ name: '资源', nameEn: 'Resources' }],
  chains: [
    { key: 'ore', name: '矿业', nameEn: 'Ore', group: 0, outlook: null, segments: [{ name: '采选', stage: 'up', score: 21, concentration: null, companies: ['cn600001'] }] },
    { key: 'car', name: '整车', nameEn: 'Car', group: 0, outlook: null, segments: [{ name: '总装', stage: 'down', score: null, concentration: null, companies: ['cn600002'] }] },
  ],
  companies: { cn600001: '甲矿', cn600002: '乙车' },
  links: [],
}
const segment = (name: string, score: number) => ({ name, stage: 'up', score, con: null, makers: null, leader: null, evidence: null })
const company = (id: string, growth: number) => ({ id, seg: 0, segName: '采选', fin: { r: '1 亿元', p: '前三季度', g: growth, n: 5, m: null }, sig: null, next: null })
const signal = (date: string, chain: string, level: string, dir: string, companyId: string | null = null) =>
  ({ date, chain, company: '某公司', companyId, level, dir, category: '订单', event: `${date} ${level}`, url: null })
const row = { code: 'JIA', id: 'cn600001', name: '甲矿', grp: '资源', sig: '强劲', line: '利润翻倍', rev: '1 亿', revYoy: '+10%', profit: '1 亿', profitYoy: '+100%', period: '26 年 9 月季', filed: '2026-11-01' }

const docs: Record<string, unknown> = {
  companies: { cn600001: '甲矿旧名', 'gl000660.KS': '海外厂' },
  sectors: [{ id: 'resources', name: '资源', nameEn: 'Resources', con: '只有采选紧。', chains: ['ore', 'car'] }],
  signals: [
    signal('2026-12-31', 'ore', 'P3', 'good', 'cn600001'), signal('2026-12-26', 'car', 'P1', 'bad'),
    signal('2026-12-17', 'ore', 'P2', 'neutral'), signal('2026-12-16', 'ore', 'P1', 'good'),
  ],
  earnings: [row],
  'earnings:JIA': { sub: '好', core: '好', tiles: [], charts: [], archTitle: '', arch: { t: 'flow', i: [] }, nums: [], judge: [], next: [] },
  'theme:ore': {
    con: '采选最紧', pros: ['矿价', '100'], take: [], map: [], segs: [segment('采选', 22), segment('选矿药剂', 12)],
    cos: [company('cn600001', 10), company('gl000660.KS', 30), company('cn699999', 99)],
    nodes: [{ name: '采选', seg: 0, score: 22, why: '', barrier: '', demand: '', local: '', sub: '', ti: [] }],
  },
  'theme:car': { con: null, pros: null, take: [], map: [], segs: [segment('采选', 15)], cos: [company('cn600001', 10)], nodes: [] },
  'card:cn600001': { positioning: '国内矿企', products: [], moat: [], competition: null, customers: null, founded: null, hq: null, employees: null, mix: [], history: [] },
}

async function get<T>(path: string): Promise<T> {
  const response = await handleIndustryResearchRoute(new Request(`https://api.test/api/v1/industry/research/${path}`), env, 'test')
  expect(response?.status).toBe(200)
  return await response!.json() as T
}

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  await env.DB.batch([
    ...['industry_research', 'industry_chain_snapshots', 'industry_chain_returns', 'market_home_boards'].map((table) => env.DB.prepare(`DELETE FROM ${table}`)),
    env.DB.prepare('INSERT INTO industry_chain_snapshots (version, active, payload_json) VALUES (?, 1, ?)').bind(NOW, JSON.stringify(snapshot)),
    env.DB.prepare("INSERT INTO industry_chain_returns (company_id, month_pct, year_pct, updated_at) VALUES ('cn600001', 4, 40, 1), ('gl000660.KS', 1, 90, 1)"),
    ...Object.entries(docs).map(([key, doc]) =>
      env.DB.prepare('INSERT INTO industry_research (key, data_json, updated_at) VALUES (?, ?, ?)').bind(key, JSON.stringify(doc), NOW)),
  ])
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

it('summarises the last 15 Beijing days on the home page', async () => {
  const home = await get<IndustryHome>('home')
  expect(home.days).toHaveLength(15)
  expect(home.days[0]).toEqual({ date: '2026-12-17', good: 0, bad: 0, neutral: 1 })
  expect(home.days.at(-1)).toEqual({ date: '2026-12-31', good: 1, bad: 0, neutral: 0 })
  expect(home.core.map((item) => item.level)).toEqual(['P1', 'P3'])
  expect(home.counts).toEqual({ weekSignals: 2, nodes: 1, companies: 3, earnings: 1 })
  expect(home.earnings).toMatchObject({ counts: { 强劲: 1, 承压: 0 }, latest: [{ code: 'JIA' }] })
  expect(home.sectors).toMatchObject([{ id: 'resources', month: 4, chainCount: 2, choke: { name: '采选', score: 22 }, good: 1, bad: 1 }])
})

it('joins live names and returns into themes and drops unknown companies', async () => {
  const theme = await get<ChainResearch>('theme/ore')
  expect(theme.cos.map(({ id, name, year }) => ({ id, name, year }))).toEqual([
    { id: 'cn600001', name: '甲矿', year: 40 }, { id: 'gl000660.KS', name: '海外厂', year: 90 },
  ])
  expect(theme.signals).toHaveLength(3)
})

it('compares the chains of a sector without repeating companies or segments', async () => {
  const sector = await get<SectorDetail>('sector/resources')
  expect(sector.con).toBe('只有采选紧。')
  expect(sector.chains.map(({ key, growth }) => ({ key, growth }))).toEqual([{ key: 'ore', growth: 30 }, { key: 'car', growth: 10 }])
  expect(sector.chokes.map(({ segment: name, score, key }) => ({ name, score, key }))).toEqual([
    { name: '采选', score: 22, key: 'ore' }, { name: '选矿药剂', score: 12, key: 'ore' },
  ])
  expect(sector.cos).toHaveLength(2)
})

it('serves signals, nodes, earnings and company profiles', async () => {
  expect((await get<IndustrySignals>('signals')).chains.map((chain) => chain.key)).toEqual(['ore', 'car'])
  expect(await get<IndustryNode[]>('nodes')).toMatchObject([{ node: '采选', key: 'ore', name: '矿业', score: 22 }])
  expect(await get<EarningsDetail>('earnings/JIA')).toMatchObject({ name: '甲矿', sub: '好', chains: [{ key: 'ore' }] })
  expect(await get<CompanyProfile>('company/cn600001')).toMatchObject({
    card: { positioning: '国内矿企' }, earnings: { code: 'JIA' }, signals: [{ date: '2026-12-31' }],
  })
  expect(await get<CompanyProfile>('company/cn600002')).toEqual({ card: null, earnings: null, signals: [] })
})

it('reports missing content as 404', async () => {
  await env.DB.prepare('DELETE FROM industry_research').run()
  for (const path of ['home', 'signals', 'theme/ore', 'sector/resources', 'earnings/JIA']) {
    await expect(get(path)).rejects.toMatchObject({ status: 404 })
  }
})

it('covers research-only companies in the company panel and the return refresh', async () => {
  const response = await handleIndustryChainRoute(new Request('https://api.test/api/v1/industry/chains/company/gl/000660.KS'), env, 'test')
  expect(await response!.json() as ChainCompanyDetail).toMatchObject({ market: 'gl', name: '海外厂', year: 90, positions: [] })
  await env.DB.prepare("DELETE FROM industry_chain_returns WHERE company_id = 'gl000660.KS'").run()
  const urls: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: URL) => { urls.push(String(input)); return new Response('{}', { status: 500 }) }))
  await refreshChainReturns(env, NOW)
  expect(decodeURIComponent(urls[0] ?? '')).toContain('000660.KS')
})
