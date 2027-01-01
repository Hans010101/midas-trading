import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { dueForNews, isNewsNoise, isScanTime, itemId, keepNotice, matchTitle, mentions, parseVerdicts, runBoardSignals, type ScanState } from '../src/board-signals'

const HOUR = 3_600_000
const NOW = Date.UTC(2026, 11, 31, 2)
const board: Record<string, unknown> = {
  browse: { companies: [
    { code: '600001', name: '甲矿', status: '池内' }, { code: 'ACME', name: 'Acme', status: '观察' }, { code: '600009', name: '旧厂', status: '剔除' },
  ] },
  nodes: { nodes: [{ heads: [], coreTargets: [], leaderTracking: [] }] },
  quotes: { 600001: ['cn600001', 20], ACME: ['usACME', 5], 600009: ['cn600009', 1] },
  'company:600001': { company: { code: '600001', status: '池内', segment: '锗', hypothesis: '锗涨价', invalidation: '锗价跌回' } },
}
const rss = (title: string) => `<rss><channel><item><title>${title}</title><link>https://news.google.com/a</link><guid>1</guid><pubDate>Thu, 31 Dec 2026 01:00:00 GMT</pubDate></item></channel></rss>`

let urls: string[] = []
let prompts: { model: string; text: string }[] = []
let newsStatus = 200
const run = vi.fn(async (model: string, input: { messages: { content: string }[] }) => {
  prompts.push({ model, text: input.messages[1]!.content })
  const signals = input.messages[1]!.content.includes('大订单')
    ? [{ index: Number(/(\d+)\. .*大订单/u.exec(input.messages[1]!.content)![1]), category: '订单', direction: '利好', importance: 'P2', event: '甲矿签 5 亿元大订单' }] : []
  return { response: JSON.stringify({ signals }) }
})
const testEnv = () => ({ ...env, AI: { run } }) as unknown as Env
const rows = async () => (await env.DB.prepare('SELECT code, source, title, stage, attempts, event FROM board_signal_items ORDER BY code, title').all<Record<string, unknown>>()).results

beforeEach(async () => {
  urls = []; prompts = []; newsStatus = 200; run.mockClear()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.stubGlobal('fetch', async (input: string) => {
    urls.push(String(input))
    if (input.includes('np-anotice')) return Response.json({ data: { total_hits: 2, list: [
      { art_code: 'AN1', title: '甲矿:关于签订重大合同（大订单）的公告', display_time: '2026-12-31 08:00:00:000', codes: [{ stock_code: '600001' }] },
      { art_code: 'AN2', title: '甲矿:股东大会法律意见书', display_time: '2026-12-31 08:00:00:000', codes: [{ stock_code: '600001' }] },
    ] } })
    if (input.includes('hkexnews')) return new Response('', { status: 403 })
    if (/trendforce|digitimes|koreaherald|businesskorea/u.test(input)) return new Response('', { status: 404 })
    if (newsStatus !== 200) return new Response('', { status: newsStatus })
    if (input.includes('np-listapi')) return Response.json({ code: 1, data: { list: [
      { Art_Title: '甲矿主力资金净流入1亿元', Art_Url: 'http://finance.eastmoney.com/a/1.html', Art_ShowTime: '2026-12-31 08:30:00' },
      { Art_Title: '有色板块走强', Art_Url: 'http://finance.eastmoney.com/a/2.html', Art_ShowTime: '2026-12-31 08:30:00' },
    ] } })
    return new Response(rss('Acme opens new plant'))
  })
  await env.DB.batch([
    env.DB.prepare('DELETE FROM industry_research'), env.DB.prepare('DELETE FROM board_signal_items'), env.DB.prepare('DELETE FROM industry_feed_snapshots'),
    ...Object.entries(board).map(([name, doc]) => env.DB.prepare('INSERT INTO industry_research (key, data_json, updated_at) VALUES (?, ?, ?)')
      .bind(`board:${name}#000`, JSON.stringify(JSON.stringify(doc)), NOW)),
    env.DB.prepare('INSERT INTO industry_feed_snapshots (feed, checked_at, items_json) VALUES (?, ?, ?)')
      .bind('cn', NOW, JSON.stringify([{ title: '甲矿停产检修', link: 'https://wallstreetcn.com/1', occurredAt: NOW - HOUR }, { title: '旧厂停产', link: 'https://wallstreetcn.com/2', occurredAt: NOW - HOUR }])),
  ])
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('collects, filters and judges once, and never repeats a recorded title', async () => {
  await runBoardSignals(testEnv(), NOW)
  expect(await rows()).toEqual([
    { code: '600001', source: '公告', title: '甲矿:关于签订重大合同（大订单）的公告', stage: 'signal', attempts: 0, event: '甲矿签 5 亿元大订单' },
    { code: '600001', source: '快讯', title: '甲矿停产检修', stage: 'skipped', attempts: 0, event: null },
    { code: 'ACME', source: '新闻', title: 'Acme opens new plant', stage: 'skipped', attempts: 0, event: null },
  ])
  const review = prompts.find(({ model }) => model.includes('qwen'))!
  expect(review.text).toContain('甲矿 600001（重点标的）')
  expect(review.text).toContain('关键假设：锗涨价')
  expect(prompts.every(({ text }) => text.includes('今天：2026-12-31'))).toBe(true)
  const state = JSON.parse((await env.DB.prepare("SELECT data_json FROM industry_research WHERE key = 'live:signal_scan'").first<{ data_json: string }>())!.data_json) as ScanState
  expect(state.sources).toMatchObject({ a_notices: { ok: true, found: 1 }, hk_notices: { ok: false, error: 'HTTP 403' }, wires: { ok: true, found: 1 }, news: { ok: true, found: 1 }, trade: { ok: false, error: 'HTTP 404' } })

  const calls = prompts.length
  urls = []
  await runBoardSignals(testEnv(), NOW + HOUR / 4)
  expect(urls).toEqual([])
  await runBoardSignals(testEnv(), NOW + HOUR)
  expect(prompts.length).toBe(calls)
  expect(urls.some((url) => url.includes('np-anotice'))).toBe(true)
  expect(urls.some((url) => /np-listapi|yahoo/u.test(url))).toBe(false)
})

it('stops asking for news when refused and retries a failed judgement a limited number of times', async () => {
  newsStatus = 429
  run.mockRejectedValue(new Error('busy'))
  for (let turn = 0; turn < 3; turn += 1) {
    urls = []
    await runBoardSignals(testEnv(), NOW + turn * HOUR)
    expect(urls.filter((url) => /np-listapi|yahoo/u.test(url))).toHaveLength(1)
  }
  expect((await rows()).map(({ stage, attempts }) => [stage, attempts])).toEqual([['failed', 3], ['failed', 3]])
})

it('drops market noise and routine filings but keeps business events', () => {
  expect(['甲矿主力资金净流出1亿元', 'Acme price target raised', '甲矿龙虎榜'].every(isNewsNoise)).toBe(true)
  expect(isNewsNoise('甲矿签订10亿元订单，股价涨停')).toBe(false)
  expect(['关于签订日常经营重大合同的公告', '2026年年度业绩预告', '自願公告 新藥獲批臨床'].every(keepNotice)).toBe(true)
  expect(['2026年第三次临时股东会决议公告', '关于为子公司提供担保的公告', '收购事项之法律意见书'].some(keepNotice)).toBe(false)
  expect(mentions('三星向苹果提价三成', '三星电子')).toBe(true)
  expect(mentions('英伟达拟向三星电机投资', '三星电子')).toBe(false)
  expect(mentions('ICE农产品期货多数下跌', '农产品')).toBe(false)
  expect(mentions('农产品：签订重大合同', '农产品')).toBe(true)
  expect(mentions('BlockFi news', 'Block')).toBe(false)
  expect(itemId('A', '甲矿：签订 合同！')).toBe(itemId('A', '甲矿:签订合同'))
})

it('scans hourly by day and three times at night, Singapore time', () => {
  const midnight = Date.UTC(2026, 11, 31, 16, 2)
  const ticks = Array.from({ length: 96 }, (_, index) => midnight + index * HOUR / 4)
  expect(ticks.filter(isScanTime).map((time) => new Date(time + 8 * HOUR).getUTCHours()))
    .toEqual([0, 3, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21])
})

it('checks key companies more often and takes the most overdue first', () => {
  const company = (code: string, key: boolean) => ({ code, name: code, listing: 'usX', key })
  const list = [company('rest', false), company('key', true), company('fresh', true)]
  expect(dueForNews(list, { rest: NOW - 25 * HOUR, key: NOW - 5 * HOUR, fresh: NOW - HOUR }, NOW).map(({ code }) => code)).toEqual(['key', 'rest'])
  expect(dueForNews(list, { rest: NOW - 23 * HOUR, key: NOW, fresh: NOW }, NOW)).toEqual([])
})

it('finds the right title when the model reports the wrong number', () => {
  const titles = ['甲矿：为子公司提供8000万元担保', '甲矿及子公司新增债务逾期约28.15亿元', 'Acme wins $6.9 billion order']
  expect(matchTitle('甲矿及子公司新增债务逾期约28.15亿元，占净资产454%', 1, titles)).toBe(2)
  expect(matchTitle('甲矿及子公司新增债务逾期约28.15亿元', 2, titles)).toBe(2)
  expect(matchTitle('Acme 拿下 69 亿美元订单', 3, titles)).toBe(3)
})

it('ignores malformed verdicts', () => {
  const ok = { index: 1, category: '没见过', direction: '利好', importance: 'P1', event: '甲' }
  expect(parseVerdicts(JSON.stringify({ signals: [ok, ok, { ...ok, index: 9 }, { ...ok, index: 2, direction: '看多' }, null] }), 2))
    .toEqual([{ ...ok, category: '其他' }])
  expect(() => parseVerdicts('{"list":[]}', 1)).toThrow()
})
