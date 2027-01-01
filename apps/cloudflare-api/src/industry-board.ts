import type {
  BoardBrowse, BoardCompanyDetail, BoardHome, BoardNodes, BoardPanorama, BoardResearch, BoardSearchHit, BoardSearchIndex,
} from '../../../packages/shared/src'
import { HttpError, jsonResponse } from './http'
import { fetchCloses, load, type Loaded } from './industry-chain'
import { fetchDailyCloses, isUnadjusted } from './daily-closes'

/** 看板代码 → [站内公司 id, 数据包整理时的股价]；市值和市盈率按股价变化换算。 */
type Quotes = Record<string, [id: string, price: number | null]>
type Live = { ratio: number; price: number | null; today: number | null; month: number | null; year: number | null }
/** 行业和主题的近 1 月、近 1 年涨跌，由 refreshBoardIndices 每个交易日收盘后更新。 */
export type BoardIndices = { asOf: string; items: Record<string, { month: number; year: number; date: string }> }

const DAY = 86_400_000
const SEARCH_LIMIT = 30
const SERIES_POINTS = 60
const SERIES_TTL = 3_600_000
const INDICES_KEY = 'live:indices'

// ---------- 读取 ----------

/** 超过单条语句上限的内容导入时切成几段，按编号拼回。 */
export async function readBoard<T>(env: Env, name: string): Promise<T | null> {
  const rows = await env.DB
    .prepare("SELECT data_json FROM industry_research WHERE key >= ? AND key < ? ORDER BY key")
    .bind(`board:${name}#`, `board:${name}$`)
    .all<{ data_json: string }>()
  return rows.results.length ? JSON.parse(rows.results.map((row) => JSON.parse(row.data_json) as string).join('')) as T : null
}

async function readIndices(env: Env): Promise<BoardIndices | null> {
  const row = await env.DB.prepare('SELECT data_json FROM industry_research WHERE key = ?').bind(INDICES_KEY)
    .first<{ data_json: string }>()
  return row ? JSON.parse(row.data_json) as BoardIndices : null
}

// ---------- 换成最新行情 ----------

const signed = (value: number) => `${value < 0 ? '' : '+'}${value.toFixed(1)}%`

function liveQuotes({ companies }: Loaded, quotes: Quotes): (code: string) => Live | null {
  return (code) => {
    const [id, base] = quotes[code] ?? []
    const company = id ? companies.get(id) : undefined
    if (!company) return null
    const { lastPrice: price, today, month, year } = company
    // 基准价之后拆合股的，没法按股价换算，保留原来的市值。
    const ratio = price && base && !isUnadjusted(base, price) ? price / base : 1
    return { ratio, price, today, month, year }
  }
}

/** 「约11.5亿美元」按股价变化换算成「11.1亿美元」；只动第一个数字。 */
export function scaled(text: string | null, ratio: number): string | null {
  if (!text || ratio === 1) return text
  return text.replace(/^约\s*/u, '').replace(/[\d,]+(?:\.\d+)?/u, (raw) => {
    const value = Number(raw.replaceAll(',', '')) * ratio
    return value >= 100 ? String(Math.round(value)) : value.toFixed(raw.split('.')[1]?.length === 2 ? 2 : 1)
  })
}

function median(values: (number | null | undefined)[]): number | null {
  const known = values.filter((value): value is number => value != null).sort((left, right) => left - right)
  const middle = known.length >> 1
  if (!known.length) return null
  return known.length % 2 ? known[middle]! : (known[middle - 1]! + known[middle]!) / 2
}

type Change = { month: number | null; year: number | null }

/** 有对应指数的用指数，没有的（数字资产、AI 生物制药）用所含公司的中位数。 */
function itemChanges(
  keys: string[],
  companies: { code: string; chainKey: string }[],
  quote: (code: string) => Live | null,
  indices: BoardIndices | null,
): Map<string, Change> {
  return new Map(keys.map((key) => {
    const index = indices?.items[key]
    if (index) return [key, index]
    const own = companies.filter((company) => company.chainKey === key).map((company) => quote(company.code))
    return [key, { month: median(own.map((item) => item?.month)), year: median(own.map((item) => item?.year)) }]
  }))
}

function withChange<T extends BoardHome['items'][number]>(item: T, changes: Map<string, Change>): T {
  const { month = null, year = null } = changes.get(item.key) ?? {}
  return {
    ...item,
    change1mNum: month ?? item.change1mNum,
    change1mText: month === null ? item.change1mText : signed(month),
    change1yNum: year ?? item.change1yNum,
    change1yText: year === null ? item.change1yText : signed(year),
  }
}

/** 北京时间本周一的日期。 */
function monday(now: number): string {
  const local = new Date(now + 8 * 3_600_000)
  return new Date(local.getTime() - ((local.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10)
}

async function context(env: Env) {
  const [loaded, quotes, indices] = await Promise.all([load(env), readBoard<Quotes>(env, 'quotes'), readIndices(env)])
  return { quote: liveQuotes(loaded, quotes ?? {}), indices }
}

async function home(env: Env, now: number): Promise<BoardHome | null> {
  const [data, { quote, indices }] = await Promise.all([readBoard<BoardHome>(env, 'home'), context(env)])
  if (!data) return null
  const changes = itemChanges(data.items.map((item) => item.key), data.companies, quote, indices)
  const start = monday(now)
  return {
    ...data,
    dataAsOf: indices ? `${indices.asOf} 收盘` : data.dataAsOf,
    stats: { ...data.stats, signalsCount: data.signals.filter((signal) => signal.date >= start).length },
    items: data.items.map((item) => withChange(item, changes)),
  }
}

async function panorama(env: Env): Promise<BoardPanorama | null> {
  const [data, base, { quote, indices }] = await Promise.all([
    readBoard<BoardPanorama>(env, 'panorama'), readBoard<BoardHome>(env, 'home'), context(env),
  ])
  if (!data) return null
  const changes = itemChanges(data.items.map((item) => item.key), base?.companies ?? [], quote, indices)
  return { ...data, items: data.items.map((item) => withChange(item, changes)) }
}

async function browse(env: Env): Promise<BoardBrowse | null> {
  const [data, { quote, indices }] = await Promise.all([readBoard<BoardBrowse>(env, 'browse'), context(env)])
  if (!data) return null
  return {
    ...data,
    dataAsOf: indices ? `${indices.asOf} 收盘` : data.dataAsOf,
    companies: data.companies.map((company) => {
      const live = quote(company.code)
      return {
        ...company,
        marketCap: scaled(company.marketCap, live?.ratio ?? 1),
        change1yNum: live?.year ?? company.change1yNum,
        change1yText: live?.year == null ? company.change1yText : signed(live.year),
      }
    }),
  }
}

const seriesCache = new Map<string, { at: number; points: number[] }>()

/** 近一年走势，按周取点；行情源一时取不到就用数据包里的旧走势。 */
async function yearSeries(id: string, now: number): Promise<number[] | null> {
  const kept = seriesCache.get(id)
  if (kept && now - kept.at < SERIES_TTL) return kept.points
  const { times, closes } = id.startsWith('gl')
    ? await fetchCloses(id.slice(2))
    : await fetchDailyCloses(id.slice(2), id.slice(0, 2))
  const bars = closes.filter((close, index): close is number => !!close && times[index]! * 1_000 >= now - 365 * DAY)
  if (bars.length < 2 || bars.some((bar, index) => index > 0 && isUnadjusted(bars[index - 1]!, bar))) return null
  const step = Math.max(1, Math.ceil(bars.length / SERIES_POINTS))
  // 从最新一天往回取，保证最后一点是最新收盘价。
  const points = bars.filter((_, index) => (bars.length - 1 - index) % step === 0)
  seriesCache.set(id, { at: now, points })
  return points
}

async function company(env: Env, key: string, now: number): Promise<BoardCompanyDetail | null> {
  const [loaded, quotes] = await Promise.all([load(env), readBoard<Quotes>(env, 'quotes')])
  // 站内其他页面只知道公司 id（如 cn300750），两种写法都认。
  const code = quotes?.[key] ? key : Object.keys(quotes ?? {}).find((item) => quotes![item]![0] === key)
  const data = code ? await readBoard<BoardCompanyDetail>(env, `company:${code}`) : null
  if (!data?.company) return null
  const live = liveQuotes(loaded, quotes!)(code!)
  const ratio = live?.ratio ?? 1
  const points = await Promise.race([
    yearSeries(quotes![code!]![0], now).catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 4_000)),
  ])
  return {
    ...data,
    company: {
      ...data.company,
      marketCap: scaled(data.company.marketCap, ratio),
      pe: scaled(data.company.pe, ratio),
      ps: scaled(data.company.ps, ratio),
      price: live?.price ?? data.company.price,
      dayChangeNum: live?.today ?? data.company.dayChangeNum,
      change1yNum: live?.year ?? data.company.change1yNum,
      change1yText: live?.year == null ? data.company.change1yText : signed(live.year),
    },
    series: points
      ? { points, change1yNum: live?.year ?? null, asOf: null }
      : data.series && { ...data.series, change1yNum: live?.year ?? data.series.change1yNum },
  }
}

async function research(env: Env, items: string[], sector: string | null): Promise<BoardResearch | null> {
  const [themes, sectors, base, { quote, indices }] = await Promise.all([
    Promise.all(items.map((key) => readBoard<BoardResearch['themes'][number]>(env, `research:${key}`))),
    sector ? readBoard<Record<string, string>>(env, 'sectors') : null,
    readBoard<BoardHome>(env, 'home'),
    context(env),
  ])
  const changes = itemChanges(items, base?.companies ?? [], quote, indices)
  const found = themes.flatMap((theme) => theme ? [{
    ...theme,
    m1: changes.get(theme.key)?.month ?? theme.m1,
    y1: changes.get(theme.key)?.year ?? theme.y1,
    cos: theme.cos.map((item) => {
      const live = quote(item.code)
      return { ...item, y1: live?.year ?? item.y1, pe: scaled(item.pe, live?.ratio ?? 1) }
    }),
  }] : [])
  return found.length ? { sectorCon: (sector && sectors?.[sector]) || null, themes: found } : null
}

async function searchIndex(env: Env): Promise<BoardSearchIndex | null> {
  const [data, base, { quote, indices }] = await Promise.all([
    readBoard<BoardSearchIndex>(env, 'search'), readBoard<BoardHome>(env, 'home'), context(env),
  ])
  if (!data) return null
  const changes = itemChanges(data.themes.map((theme) => theme.key), base?.companies ?? [], quote, indices)
  return {
    ...data,
    themes: data.themes.map((theme) => ({
      ...theme,
      m1: changes.get(theme.key)?.month ?? theme.m1,
      y1: changes.get(theme.key)?.year ?? theme.y1,
      cos: theme.cos.map((item) => {
        const live = quote(item.code)
        return { ...item, y1: live?.year ?? item.y1, cap: scaled(item.cap, live?.ratio ?? 1) }
      }),
    })),
  }
}

/** 站内搜索用：行业和主题、环节、公司，按全等、开头、包含排序。 */
async function find(env: Env, query: string, limit: number): Promise<BoardSearchHit[]> {
  const [data, pano] = await Promise.all([readBoard<BoardBrowse>(env, 'browse'), readBoard<BoardPanorama>(env, 'panorama')])
  if (!data || !pano) return []
  const text = query.toLowerCase()
  const ranked: [rank: number, hit: BoardSearchHit][] = []
  const add = (hit: BoardSearchHit, ...names: string[]) => {
    const lower = names.map((name) => name.toLowerCase())
    if (lower.includes(text)) ranked.push([0, hit])
    else if (lower.some((name) => name.startsWith(text))) ranked.push([1, hit])
    else if (lower.some((name) => name.includes(text))) ranked.push([2, hit])
  }
  for (const { key, name } of pano.items) add({ type: 'item', key, name }, name)
  for (const { code, name } of data.companies) add({ type: 'company', code, name }, name, code)
  const names = new Map(data.chains.map((chain) => [chain.key, chain.name]))
  for (const { id, name, chainKey } of data.segments) {
    add({ type: 'segment', id, name, item: names.get(chainKey) ?? '' }, name)
  }
  return ranked.sort((left, right) => left[0] - right[0]).slice(0, limit).map(([, hit]) => hit)
}

const ITEMS = /^[a-z0-9-]{1,40}(,[a-z0-9-]{1,40}){0,11}$/u
const LISTS = new Set(['skeleton', 'nodes', 'earnings'])
const DETAILS = new Set(['node', 'firm', 'earnings'])

export async function handleIndustryBoardRoute(request: Request, env: Env, requestId: string): Promise<Response | null> {
  const url = new URL(request.url)
  const route = /^\/api\/v1\/industry\/board\/([a-z]{1,20})(?:\/([^/]{1,200}))?$/u.exec(url.pathname)
  if (!route) return null
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ detail: 'Method not allowed' }, 405, requestId)
  }
  const kind = route[1]!
  const id = route[2] ? decodeURIComponent(route[2]) : null
  // 分段读取按前缀匹配，分隔符不允许出现在编号里。
  if (id && /[#$]/u.test(id)) throw new HttpError(422, '编号格式无效')
  const now = Date.now()
  let body: unknown = null
  if (id) {
    if (kind === 'company') body = await company(env, id, now)
    if (DETAILS.has(kind)) body = await readBoard(env, `${kind}:${id}`)
  } else if (kind === 'home') body = await home(env, now)
  else if (kind === 'browse') body = await browse(env)
  else if (kind === 'panorama') body = await panorama(env)
  else if (kind === 'search') body = await searchIndex(env)
  else if (LISTS.has(kind)) body = await readBoard<BoardNodes>(env, kind)
  else if (kind === 'research') {
    const items = url.searchParams.get('items') ?? ''
    const sector = url.searchParams.get('sector')
    if (!ITEMS.test(items) || (sector?.length ?? 0) > 32) throw new HttpError(422, 'items 格式无效')
    body = await research(env, items.split(','), sector)
  } else if (kind === 'find') {
    const query = (url.searchParams.get('q') ?? '').trim()
    const limit = Number(url.searchParams.get('limit') ?? SEARCH_LIMIT)
    if (!query || query.length > 32) throw new HttpError(422, 'q 格式无效')
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > SEARCH_LIMIT) throw new HttpError(422, 'limit 格式无效')
    body = await find(env, query, limit)
  }
  if (!body) throw new HttpError(404, '没有这份内容')
  const response = jsonResponse(body, 200, requestId, request.method)
  response.headers.set('cache-control', 'public, max-age=30, s-maxage=120')
  return response
}

// ---------- 每日更新行业和主题涨跌 ----------

/** 31 个行业用申万一级指数，10 个主题用中证（93 开头）和国证指数。 */
export const BOARD_INDICES: Record<string, string> = {
  agri: '801010', 'basic-chem': '801030', steel: '801040', nonferrous: '801050', electronics: '801080',
  'home-appliance': '801110', 'food-beverage': '801120', textile: '801130', 'light-mfg': '801140', pharma: '801150',
  utilities: '801160', transport: '801170', 'real-estate': '801180', retail: '801200', 'social-service': '801210',
  conglomerate: '801230', 'building-materials': '801710', construction: '801720', 'power-equip': '801730',
  defense: '801740', computer: '801750', media: '801760', telecom: '801770', bank: '801780', nonbank: '801790',
  auto: '801880', machinery: '801890', coal: '801950', petrochem: '801960', env: '801970', beauty: '801980',
  'ai-compute': '930713', cpo: '931271', 'apple-chain': '931494', 'innovative-drug': '931152',
  'pv-storage': '931151', 'low-altitude': '931855', 'grid-power': '931994',
  humanoid: '980022', 'military-aero': '399973', 'nev-battery': '399976',
}
const INDICES_PER_RUN = 12
const INDICES_CONCURRENCY = 4
type Bar = readonly [date: string, close: number]

/** 往前数几个自然月的同一天；没有这一天就取当月最后一天。 */
export function monthsBefore(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  const last = new Date(Date.UTC(year, month - months, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 - months, Math.min(day, last))).toISOString().slice(0, 10)
}

export function indexChange(bars: readonly Bar[]): { month: number; year: number; date: string } | null {
  const last = bars.at(-1)
  if (!last) return null
  const since = (months: number) => {
    const base = bars.filter(([date]) => date <= monthsBefore(last[0], months)).at(-1)
    return base ? (last[1] / base[1] - 1) * 100 : null
  }
  const month = since(1)
  const year = since(12)
  return month === null || year === null ? null : { month, year, date: last[0] }
}

async function fetchIndexBars(code: string, now: number): Promise<Bar[]> {
  const headers = { accept: 'application/json', 'user-agent': 'Mozilla/5.0 Midas-Trading-Cloudflare/1.0' }
  const signal = AbortSignal.timeout(20_000)
  if (code.startsWith('801')) {
    const response = await fetch(`https://www.swsresearch.com/institute-sw/api/index_publish/trend/?swindexcode=${code}&period=DAY`, { headers, signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    // 一次返回 1999 年以来的全部日线，只解析最近的部分。
    const tail = (await response.text()).slice(-90_000)
    return [...tail.matchAll(/"bargaindate":\s*"(\d{4}-\d\d-\d\d)".*?"closeindex":\s*([\d.]+)/gu)].map((match) => [match[1]!, Number(match[2])])
  }
  if (code.startsWith('93')) {
    const day = (time: number) => new Date(time + 8 * 3_600_000).toISOString().slice(0, 10).replaceAll('-', '')
    const response = await fetch(`https://www.csindex.com.cn/csindex-home/perf/index-perf?indexCode=${code}&startDate=${day(now - 400 * DAY)}&endDate=${day(now)}`, { headers, signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const payload = await response.json<{ data?: { tradeDate: string; close: number }[] | null }>()
    return (payload.data ?? []).map(({ tradeDate, close }) => [tradeDate.replace(/(\d{4})(\d\d)(\d\d)/u, '$1-$2-$3'), close])
  }
  const response = await fetch(`https://vip.stock.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol=sz${code}&scale=240&ma=no&datalen=300`, { headers, signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json<{ day: string; close: string }[] | null>() ?? []).map(({ day, close }) => [day.slice(0, 10), Number(close)])
}

/**
 * 交易日收盘后（北京时间 16 点起）把涨跌更新到当天；每次最多取一批，取不到的保留旧值、下次再取。
 * 展示的日期取各指数的中位日期，不因个别指数先到就提前。
 */
export async function refreshBoardIndices(env: Env, now: number): Promise<void> {
  const local = new Date(now + 8 * 3_600_000)
  const weekday = local.getUTCDay()
  if (weekday === 0 || weekday === 6 || local.getUTCHours() < 16) return
  const items = { ...(await readIndices(env))?.items }
  // 先看一个指数更新到哪天；节假日没有新数据，不必逐个去取。
  const latest = (await fetchIndexBars(BOARD_INDICES['nev-battery']!, now)).at(-1)?.[0] ?? ''
  const stale = Object.keys(BOARD_INDICES).filter((key) => (items[key]?.date ?? '') < latest)
  if (!stale.length) return
  // 每次换一段取，个别来源连续失败时不挡住后面的。
  const start = Math.floor(now / 600_000) * INDICES_PER_RUN % stale.length
  const due = [...stale.slice(start), ...stale.slice(0, start)].slice(0, INDICES_PER_RUN)
  let updated = 0
  let failed = 0
  for (let index = 0; index < due.length; index += INDICES_CONCURRENCY) {
    await Promise.all(due.slice(index, index + INDICES_CONCURRENCY).map(async (key) => {
      try {
        const change = indexChange(await fetchIndexBars(BOARD_INDICES[key]!, now))
        if (!change) throw new Error('no data')
        if (change.date > (items[key]?.date ?? '')) {
          items[key] = change
          updated += 1
        }
      } catch (error) {
        failed += 1
        console.warn(JSON.stringify({ event: 'board_indices.fetch_failed', key, error: error instanceof Error ? error.message : String(error) }))
      }
    }))
  }
  console.log(JSON.stringify({ event: 'board_indices.refresh_complete', due: due.length, updated, failed }))
  if (!updated) return
  const dates = Object.values(items).map((item) => item.date).sort()
  const data: BoardIndices = { asOf: dates[dates.length >> 1]!, items }
  await env.DB.prepare('INSERT OR REPLACE INTO industry_research (key, data_json, updated_at) VALUES (?, ?, ?)')
    .bind(INDICES_KEY, JSON.stringify(data), now).run()
}
