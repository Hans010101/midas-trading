import type {
  ChainCompany,
  ChainCompanyDetail,
  ChainDetail,
  ChainMap,
  ChainMarket,
  ChainName,
  ChainPart,
  ChainReturns,
  ChainSearchHit,
  ChainStage,
  ChainSummary,
} from '../../../packages/shared/src'
import { fetchDailyCloses, isUnadjusted } from './daily-closes'
import { HttpError, jsonResponse } from './http'
import { fillLatestClose, yahooSymbol, type YahooSession } from './market'
import type { BoardSnapshot } from './market-home'

/** 导入脚本写入 D1 的结构；公司 id = 市场 + 代码，如 cn300750。 */
export type ChainSnapshot = Readonly<{
  groups: ChainName[]
  chains: (ChainName & {
    key: string
    group: number
    outlook: string | null
    segments: {
      name: string
      stage: ChainStage
      score: number | null
      concentration: string | null
      companies: string[]
    }[]
  })[]
  companies: Record<string, string>
  links: { from: string; to: string; label: string }[]
  /** 拆解图：产业 key → 零件指向的环节（按名称，导入时校验存在）。旧版快照没有这一项。 */
  teardowns?: Record<string, { part: string; chain: string; segment: string }[]>
}>

export type Company = ChainReturns & {
  id: string
  market: ChainMarket
  symbol: string
  name: string
  lastPrice: number | null
}
export type Loaded = Readonly<{
  signature: string
  snapshot: ChainSnapshot
  companies: Map<string, Company>
  summaries: Map<string, ChainSummary>
}>

const DAY = 86_400_000
const BOTTLENECK_SCORE = 20
const RETURNS_BATCH = 20
const RETURNS_PER_RUN = 100
const DAILY_CONCURRENCY = 4
const RETURNS_KEEP = 7 * DAY
const SEARCH_LIMIT = 30

let cached: Loaded | null = null

export function average(values: (number | null)[]): number | null {
  const known = values.filter((value) => value !== null)
  return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null
}

/** 三地交易时段不同，涨跌只按 A 股平均；没有 A 股才用全部公司。 */
export function comparable(ids: string[], companies: Map<string, Company>) {
  const members = [...new Set(ids)].flatMap((id) => companies.get(id) ?? [])
  const mainland = members.filter((company) => company.market === 'cn')
  return { members, basis: mainland.length ? mainland : members }
}

function summarize(
  chain: ChainSnapshot['chains'][number],
  companies: Map<string, Company>,
): ChainSummary {
  const { members, basis } = comparable(chain.segments.flatMap((segment) => segment.companies), companies)
  return {
    key: chain.key,
    name: chain.name,
    nameEn: chain.nameEn,
    group: chain.group,
    today: average(basis.map((company) => company.today)),
    month: average(basis.map((company) => company.month)),
    year: average(basis.map((company) => company.year)),
    segmentCount: chain.segments.length,
    companyCount: members.length,
    bottleneckCount: chain.segments.filter((segment) => (segment.score ?? 0) >= BOTTLENECK_SCORE).length,
  }
}

/** 结构、行情、区间涨跌任一更新才重新读取整份数据，其余请求只查三个版本号。 */
export async function load(env: Env): Promise<Loaded> {
  const [active, boards, returns, research] = await env.DB.batch<Record<string, number | string | null>>([
    env.DB.prepare('SELECT version FROM industry_chain_snapshots WHERE active = 1'),
    env.DB.prepare('SELECT market, quoted_at FROM market_home_boards ORDER BY market'),
    env.DB.prepare('SELECT COUNT(*) AS stored, MAX(updated_at) AS updated_at FROM industry_chain_returns'),
    env.DB.prepare("SELECT updated_at FROM industry_research WHERE key = 'companies'"),
  ])
  if (!active?.results.length) throw new HttpError(503, '产业链数据暂不可用')
  const signature = JSON.stringify([active.results, boards?.results, returns?.results, research?.results])
  if (cached?.signature === signature) return cached

  const [stored, quotes, changes, extra] = await Promise.all([
    env.DB.prepare('SELECT payload_json FROM industry_chain_snapshots WHERE active = 1')
      .first<{ payload_json: string }>(),
    env.DB.prepare('SELECT payload_json FROM market_home_boards').all<{ payload_json: string }>(),
    env.DB.prepare('SELECT company_id, month_pct, year_pct FROM industry_chain_returns')
      .all<{ company_id: string; month_pct: number | null; year_pct: number | null }>(),
    env.DB.prepare("SELECT data_json FROM industry_research WHERE key = 'companies'").first<{ data_json: string }>(),
  ])
  if (!stored) throw new HttpError(503, '产业链数据暂不可用')
  const snapshot = JSON.parse(stored.payload_json) as ChainSnapshot
  const companies = new Map<string, Company>()
  // 研究内容里的公司不一定在全景图的环节里，也要有名称和涨跌。
  const names = { ...(extra ? JSON.parse(extra.data_json) as Record<string, string> : {}), ...snapshot.companies }
  for (const [id, name] of Object.entries(names)) {
    companies.set(id, {
      id, market: id.slice(0, 2) as ChainMarket, symbol: id.slice(2), name,
      lastPrice: null, today: null, month: null, year: null,
    })
  }
  for (const row of quotes.results) {
    const board = JSON.parse(row.payload_json) as BoardSnapshot
    for (const quote of board.rows) {
      const company = companies.get(board.market + quote.symbol)
      if (!company) continue
      company.lastPrice = quote.last_price
      company.today = quote.change_pct
      // A 股简称会变更（如加 ST），以行情源为准；港美股沿用整理过的中文名。
      if (board.market === 'cn') company.name = quote.name
    }
  }
  for (const row of changes.results) {
    const company = companies.get(row.company_id)
    if (company) Object.assign(company, { month: row.month_pct, year: row.year_pct })
  }
  const summaries = new Map(snapshot.chains.map((chain) => [chain.key, summarize(chain, companies)]))
  cached = { signature, snapshot, companies, summaries }
  return cached
}

function chainMap({ snapshot, summaries }: Loaded): ChainMap {
  return {
    groups: snapshot.groups,
    chains: [...summaries.values()],
    links: snapshot.links.map(({ from, to }) => ({ from, to })),
    teardowns: Object.keys(snapshot.teardowns ?? {}),
  }
}

function chainDetail({ snapshot, companies, summaries }: Loaded, key: string): ChainDetail | null {
  const chain = snapshot.chains.find((item) => item.key === key)
  const summary = summaries.get(key)
  const groupName = snapshot.groups[chain?.group ?? -1]
  if (!chain || !summary || !groupName) return null
  return {
    ...summary,
    groupName,
    outlook: chain.outlook,
    segments: chain.segments.map((segment) => ({
      ...segment,
      companies: segment.companies.flatMap((id): ChainCompany[] => {
        const company = companies.get(id)
        return company
          ? [{ market: company.market, symbol: company.symbol, name: company.name, today: company.today }]
          : []
      }),
    })),
    related: snapshot.links.flatMap(({ from, to, label }) => {
      const other = summaries.get(from === key ? to : to === key ? from : '')
      return other ? [{ key: other.key, name: other.name, nameEn: other.nameEn, label }] : []
    }),
    teardown: (snapshot.teardowns?.[key] ?? []).flatMap(({ part, chain: target, segment: name }): ChainPart[] => {
      const owner = snapshot.chains.find((item) => item.key === target)
      const index = owner?.segments.findIndex((segment) => segment.name === name) ?? -1
      const segment = owner?.segments[index]
      if (!owner || !segment) return []
      const { basis } = comparable(segment.companies, companies)
      return [{
        part, key: owner.key, name: owner.name, nameEn: owner.nameEn, segment: name, index,
        today: average(basis.map((company) => company.today)),
      }]
    }),
  }
}

function companyDetail({ snapshot, companies }: Loaded, id: string): ChainCompanyDetail | null {
  const company = companies.get(id)
  if (!company) return null
  const { id: _id, ...quote } = company
  return {
    ...quote,
    positions: snapshot.chains.flatMap((chain) =>
      chain.segments.flatMap((segment, index) => segment.companies.includes(id)
        ? [{ key: chain.key, name: chain.name, nameEn: chain.nameEn, stage: segment.stage, segment: segment.name, index }]
        : [])),
  }
}

function search({ snapshot, companies }: Loaded, query: string, limit: number): ChainSearchHit[] {
  const text = query.toLowerCase()
  const ranked: [rank: number, hit: ChainSearchHit][] = []
  const rank = (...names: string[]) => {
    const lower = names.map((name) => name.toLowerCase())
    if (lower.includes(text)) return 0
    if (lower.some((name) => name.startsWith(text))) return 1
    return lower.some((name) => name.includes(text)) ? 2 : null
  }
  for (const chain of snapshot.chains) {
    const { key, name, nameEn } = chain
    const found = rank(name, nameEn)
    if (found !== null) ranked.push([found, { type: 'chain', key, name, nameEn }])
  }
  for (const { market, symbol, name } of companies.values()) {
    const code = symbol.toLowerCase()
    const found = code === text ? 0 : code.startsWith(text) ? 1 : rank(name)
    if (found !== null) ranked.push([found, { type: 'company', market, symbol, name }])
  }
  for (const chain of snapshot.chains) {
    const { key, name, nameEn } = chain
    chain.segments.forEach((segment, index) => {
      const found = rank(segment.name)
      if (found !== null) {
        ranked.push([found, { type: 'segment', key, name, nameEn, stage: segment.stage, segment: segment.name, index }])
      }
    })
  }
  return ranked.sort((left, right) => left[0] - right[0]).slice(0, limit).map(([, hit]) => hit)
}

export async function handleIndustryChainRoute(
  request: Request,
  env: Env,
  requestId: string,
): Promise<Response | null> {
  const url = new URL(request.url)
  const route = /^\/api\/v1\/industry\/chains(?:\/(search|company\/(cn|hk|us|gl)\/([A-Za-z0-9.-]{1,12})|[a-z0-9-]{1,40}))?$/u
    .exec(url.pathname)
  if (!route) return null
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ detail: 'Method not allowed' }, 405, requestId)
  }
  const [, target, market, symbol] = route
  const respond = (body: unknown) => {
    const response = jsonResponse(body, 200, requestId, request.method)
    response.headers.set('cache-control', 'public, max-age=30, s-maxage=120')
    return response
  }
  if (target === 'search') {
    const query = (url.searchParams.get('q') ?? '').trim()
    const limit = Number(url.searchParams.get('limit') ?? SEARCH_LIMIT)
    if (!query || query.length > 32) throw new HttpError(422, 'q 格式无效')
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > SEARCH_LIMIT) throw new HttpError(422, 'limit 格式无效')
    return respond(search(await load(env), query, limit))
  }
  const loaded = await load(env)
  if (!target) return respond(chainMap(loaded))
  const body = symbol
    ? companyDetail(loaded, `${market}${symbol.toUpperCase()}`)
    : chainDetail(loaded, target)
  if (!body) throw new HttpError(404, symbol ? '该公司不在产业链中' : '产业链不存在')
  return respond(body)
}

type SparkResponse = {
  meta?: YahooSession
  timestamp?: number[]
  indicators?: { quote?: { close?: (number | null)[] }[] }
}
type SparkSeries = { symbol?: string; response?: SparkResponse[] }

/**
 * 最新收盘价相对 days 天前最后一个收盘价的涨跌幅。以下情况没有可比价格，返回 null：
 * 上市不足该时长；基准日前半个月没有成交（停牌、换代码）；区间内单日跳变 3 倍以上（行情源未复权的拆合股）。
 */
export function changeSince(timestamps: number[], closes: (number | null)[], days: number): number | null {
  const bars = timestamps.flatMap((time, index) => {
    const close = closes[index]
    return close && close > 0 ? [{ time: time * 1_000, close }] : []
  })
  const last = bars.at(-1)
  if (!last) return null
  const target = last.time - days * DAY
  const window = bars.slice(bars.filter((bar) => bar.time <= target).length - 1)
  const base = window[0]
  if (!base || base.time > target || base.time < target - 15 * DAY) return null
  const jumped = window.some((bar, index) => isUnadjusted(window[index - 1]?.close ?? bar.close, bar.close))
  return jumped ? null : (last.close / base.close - 1) * 100
}

/** 雅虎批量日线，一次请求一批；北交所不收录，不放进来（整批都不认识时会报 404）。 */
async function fetchSpark(symbols: string[]) {
  if (symbols.length === 0) return new Map<string | undefined, SparkResponse | undefined>()
  const url = new URL('https://query1.finance.yahoo.com/v7/finance/spark')
  url.search = new URLSearchParams({ symbols: symbols.join(','), range: '2y', interval: '1d' }).toString()
  const response = await fetch(url, {
    headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 Midas-Trading-Cloudflare/1.0' },
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const payload = await response.json<{ spark?: { result?: SparkSeries[] } }>()
  const series = new Map((payload.spark?.result ?? []).map((item) => [item.symbol, item.response?.[0]]))
  if (series.size === 0) throw new Error('empty response')
  return series
}

/** complete 为 false 表示行情源没有给全，调用方应保留已有的值。 */
async function companyReturns(id: string, item: SparkResponse | undefined) {
  const times = item?.timestamp ?? []
  const closes = fillLatestClose(times, item?.indicators?.quote?.[0]?.close ?? [], item?.meta)
  let complete = closes.some(Boolean)
  let month = changeSince(times, closes, 30)
  let year = changeSince(times, closes, 365)
  if ((month === null || year === null) && !id.startsWith('gl')) {
    const daily = await fetchDailyCloses(id.slice(2), id.slice(0, 2)).catch(() => null)
    complete = daily?.closes.some(Boolean) ?? false
    if (daily) {
      month ??= changeSince(daily.times, daily.closes, 30)
      year ??= changeSince(daily.times, daily.closes, 365)
    }
  }
  return { id, complete, month, year }
}

/**
 * 每次更新最久未更新的一批公司，避免集中请求行情源。已有数据的只在北京时间
 * 05:00–08:00（三地均已收盘）更新；新导入、从未取过的公司随时补取。
 * 批量接口算不出的（漏掉、历史不全、拆合股未还原、不收录北交所）再逐只取一次日线。
 * 仍然取不到时：保留原值，下一轮再取；连续缺失超过 RETURNS_KEEP 才清空。
 */
export async function refreshChainReturns(env: Env, now: number): Promise<void> {
  const quiet = new Date(now).getUTCHours() >= 21
  const due = await env.DB
    .prepare(
      `SELECT c.id
       FROM (
         SELECT m.key AS id FROM industry_chain_snapshots s, json_each(s.payload_json, '$.companies') m WHERE s.active = 1
         UNION
         SELECT m.key FROM industry_research d, json_each(d.data_json) m WHERE d.key = 'companies'
       ) c
       LEFT JOIN industry_chain_returns r ON r.company_id = c.id
       WHERE r.company_id IS NULL OR (? AND r.updated_at < ?)
       ORDER BY r.updated_at
       LIMIT ?`,
    )
    .bind(quiet ? 1 : 0, now - DAY / 2, RETURNS_PER_RUN)
    .all<{ id: string }>()
  const ids = due.results.map((row) => row.id)
  let failed = 0
  for (let start = 0; start < ids.length; start += RETURNS_BATCH) {
    const batch = ids.slice(start, start + RETURNS_BATCH)
      .map((id) => ({ id, symbol: id.startsWith('gl') ? id.slice(2) : yahooSymbol(id.slice(2), id.slice(0, 2)) }))
    try {
      const series = await fetchSpark(batch.filter(({ id }) => !id.startsWith('cn92')).map(({ symbol }) => symbol))
      const updates: Awaited<ReturnType<typeof companyReturns>>[] = []
      for (let index = 0; index < batch.length; index += DAILY_CONCURRENCY) {
        updates.push(...await Promise.all(batch.slice(index, index + DAILY_CONCURRENCY)
          .map(({ id, symbol }) => companyReturns(id, series.get(symbol)))))
      }
      await env.DB.batch(updates.map(({ id, complete, month, year }) => {
        if (!complete) {
          return env.DB
            .prepare(
              `INSERT INTO industry_chain_returns (company_id, month_pct, year_pct, updated_at)
               VALUES (?, ?, ?, ?)
               ON CONFLICT (company_id) DO UPDATE SET
                 month_pct = excluded.month_pct, year_pct = excluded.year_pct, updated_at = excluded.updated_at
               WHERE (month_pct IS NULL AND year_pct IS NULL) OR updated_at < ?`,
            )
            .bind(id, month, year, now, now - RETURNS_KEEP)
        }
        return env.DB
          .prepare(
            `INSERT INTO industry_chain_returns (company_id, month_pct, year_pct, updated_at)
             VALUES (?, ?, ?, ?)
             ON CONFLICT (company_id) DO UPDATE SET
               month_pct = excluded.month_pct, year_pct = excluded.year_pct, updated_at = excluded.updated_at`,
          )
          .bind(id, month, year, now)
      }))
    } catch (error) {
      failed += 1
      console.warn(JSON.stringify({
        event: 'chain_returns.batch_failed',
        error: error instanceof Error ? error.message : String(error),
      }))
    }
  }
  if (ids.length) console.log(JSON.stringify({ event: 'chain_returns.refresh_complete', companies: ids.length, failed }))
}
