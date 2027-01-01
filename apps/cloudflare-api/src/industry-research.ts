import type {
  ChainResearch,
  ChainSummary,
  CompanyProfile,
  EarningsDetail,
  EarningsGrade,
  EarningsRow,
  IndustryHome,
  IndustryNode,
  IndustrySignal,
  IndustrySignals,
  ResearchCompany,
  SectorDetail,
  SectorSummary,
} from '../../../packages/shared/src'
import { HttpError, jsonResponse } from './http'
import { average, comparable, load, type Loaded } from './industry-chain'

type Sector = { id: string; name: string; nameEn: string; con: string | null; chains: string[] }
/** 导入时不带名称和涨跌，读取时按公司库补上。 */
type Theme = Omit<ChainResearch, 'cos' | 'signals'> & { cos: Omit<ResearchCompany, 'name' | 'year'>[] }

const DAY = 86_400_000
const CHART_DAYS = 15
const CORE_LIMIT = 5

async function read<T>(env: Env, key: string): Promise<T | null> {
  const row = await env.DB.prepare('SELECT data_json FROM industry_research WHERE key = ?').bind(key).first<{ data_json: string }>()
  return row ? JSON.parse(row.data_json) as T : null
}

async function readThemes(env: Env, keys?: string[]): Promise<Map<string, Theme>> {
  const query = keys
    ? env.DB.prepare(`SELECT key, data_json FROM industry_research WHERE key IN (${keys.map(() => '?').join(', ')})`)
      .bind(...keys.map((key) => `theme:${key}`))
    : env.DB.prepare("SELECT key, data_json FROM industry_research WHERE key LIKE 'theme:%'")
  const rows = await query.all<{ key: string; data_json: string }>()
  return new Map(rows.results.map((row) => [row.key.slice('theme:'.length), JSON.parse(row.data_json) as Theme]))
}

/** 北京时间今天往前数 days 天的日期（含今天），从早到晚。 */
function recentDates(now: number, days: number): string[] {
  return Array.from({ length: days }, (_, index) =>
    new Date(now + 8 * 3_600_000 - (days - 1 - index) * DAY).toISOString().slice(0, 10))
}

function median(values: (number | null | undefined)[]): number | null {
  const known = values.filter((value): value is number => value != null).sort((left, right) => left - right)
  const middle = known.length >> 1
  if (!known.length) return null
  return known.length % 2 ? known[middle]! : (known[middle - 1]! + known[middle]!) / 2
}

/** 分数最高的环节；没有研究内容的产业用全景图里的环节分。 */
function hardest({ snapshot }: Loaded, key: string, theme: Theme | undefined): { name: string; score: number } | null {
  const segments = theme?.segs ?? snapshot.chains.find((chain) => chain.key === key)?.segments ?? []
  return segments.reduce<{ name: string; score: number } | null>(
    (top, { name, score }) => score && score > (top?.score ?? 0) ? { name, score } : top, null)
}

function withQuotes(theme: Theme, { companies }: Loaded): ResearchCompany[] {
  return theme.cos.flatMap((item) => {
    const company = companies.get(item.id)
    return company ? [{ ...item, name: company.name, year: company.year }] : []
  })
}

function sectorSummary(
  sector: Sector,
  loaded: Loaded,
  themes: Map<string, Theme>,
  signals: IndustrySignal[],
): SectorSummary {
  const { snapshot, companies } = loaded
  const ids = snapshot.chains.filter((chain) => sector.chains.includes(chain.key))
    .flatMap((chain) => chain.segments.flatMap((segment) => segment.companies))
  const { basis } = comparable(ids, companies)
  const chokes = sector.chains.flatMap((key) => hardest(loaded, key, themes.get(key)) ?? [])
  const own = signals.filter((signal) => sector.chains.includes(signal.chain))
  return {
    id: sector.id,
    name: sector.name,
    nameEn: sector.nameEn,
    today: average(basis.map((company) => company.today)),
    month: average(basis.map((company) => company.month)),
    year: average(basis.map((company) => company.year)),
    chainCount: sector.chains.length,
    choke: chokes.sort((left, right) => right.score - left.score)[0] ?? null,
    good: own.filter((signal) => signal.dir === 'good').length,
    bad: own.filter((signal) => signal.dir === 'bad').length,
  }
}

async function home(env: Env, now: number): Promise<IndustryHome | null> {
  const [loaded, sectors, signals, earnings, themes] = await Promise.all([
    load(env), read<Sector[]>(env, 'sectors'), read<IndustrySignal[]>(env, 'signals'), read<EarningsRow[]>(env, 'earnings'), readThemes(env),
  ])
  if (!sectors) return null
  const dates = recentDates(now, CHART_DAYS)
  const recent = (signals ?? []).filter((signal) => signal.date >= dates[0]! && signal.date <= dates.at(-1)!)
  const week = recent.filter((signal) => signal.date >= dates.at(-7)!)
  const count = (date: string, dir: IndustrySignal['dir']) =>
    recent.filter((signal) => signal.date === date && signal.dir === dir).length
  const graded = (grade: EarningsGrade) => (earnings ?? []).filter((row) => row.sig === grade).length
  return {
    counts: {
      weekSignals: week.length,
      nodes: [...themes.values()].reduce((sum, theme) => sum + theme.nodes.length, 0),
      companies: loaded.companies.size,
      earnings: earnings?.length ?? 0,
    },
    core: [...week].sort((left, right) => left.level.localeCompare(right.level) || right.date.localeCompare(left.date)).slice(0, CORE_LIMIT),
    days: dates.map((date) => ({ date, good: count(date, 'good'), bad: count(date, 'bad'), neutral: count(date, 'neutral') })),
    earnings: {
      counts: { 强劲: graded('强劲'), 稳健: graded('稳健'), 分化: graded('分化'), 承压: graded('承压') },
      latest: (earnings ?? []).slice(0, 3),
    },
    sectors: sectors.map((sector) => sectorSummary(sector, loaded, themes, recent)),
  }
}

async function sectorDetail(env: Env, id: string, now: number): Promise<SectorDetail | null> {
  const sector = (await read<Sector[]>(env, 'sectors'))?.find((item) => item.id === id)
  if (!sector) return null
  const [loaded, themes, signals] = await Promise.all([
    load(env), readThemes(env, sector.chains), read<IndustrySignal[]>(env, 'signals'),
  ])
  const dates = recentDates(now, CHART_DAYS)
  const chains = sector.chains.flatMap((key) => loaded.summaries.get(key) ?? [])
  const cos = new Map([...themes.values()].flatMap((theme) => withQuotes(theme, loaded)).map((company) => [company.id, company]))
  // 同一环节会出现在几个主题里，只留分数最高的一次。
  const chokes = new Map<string, SectorDetail['chokes'][number]>()
  for (const chain of chains) {
    for (const segment of themes.get(chain.key)?.segs ?? []) {
      if ((segment.score ?? 0) > (chokes.get(segment.name)?.score ?? 0)) {
        chokes.set(segment.name, { ...segment, key: chain.key, name: chain.name, nameEn: chain.nameEn, segment: segment.name })
      }
    }
  }
  return {
    ...sectorSummary(sector, loaded, themes, (signals ?? []).filter((signal) => signal.date >= dates[0]!)),
    con: sector.con,
    chains: chains.map((chain: ChainSummary) => {
      const theme = themes.get(chain.key)
      return { ...chain, pros: theme?.pros ?? null, growth: median(theme?.cos.map((company) => company.fin?.g) ?? []), choke: hardest(loaded, chain.key, theme) }
    }),
    chokes: [...chokes.values()].sort((left, right) => (right.score ?? 0) - (left.score ?? 0)).slice(0, 6),
    cos: [...cos.values()],
    signals: (signals ?? []).filter((signal) => sector.chains.includes(signal.chain)).slice(0, 5),
  }
}

async function themeDetail(env: Env, key: string): Promise<ChainResearch | null> {
  const theme = await read<Theme>(env, `theme:${key}`)
  if (!theme) return null
  const [loaded, signals] = await Promise.all([load(env), read<IndustrySignal[]>(env, 'signals')])
  return {
    ...theme,
    cos: withQuotes(theme, loaded),
    signals: (signals ?? []).filter((signal) => signal.chain === key).slice(0, 5),
  }
}

async function allSignals(env: Env): Promise<IndustrySignals | null> {
  const signals = await read<IndustrySignal[]>(env, 'signals')
  if (!signals) return null
  const { snapshot } = await load(env)
  const used = new Set(signals.map((signal) => signal.chain))
  return {
    signals,
    chains: snapshot.chains.filter((chain) => used.has(chain.key)).map(({ key, name, nameEn }) => ({ key, name, nameEn })),
  }
}

async function allNodes(env: Env): Promise<IndustryNode[]> {
  const [{ snapshot }, themes] = await Promise.all([load(env), readThemes(env)])
  return snapshot.chains.flatMap(({ key, name, nameEn }) =>
    (themes.get(key)?.nodes ?? []).map((node) => ({ ...node, node: node.name, key, name, nameEn })))
    .sort((left, right) => right.score - left.score)
}

async function earningsDetail(env: Env, code: string): Promise<EarningsDetail | null> {
  const [rows, detail] = await Promise.all([
    read<EarningsRow[]>(env, 'earnings'), read<Omit<EarningsDetail, keyof EarningsRow | 'chains'>>(env, `earnings:${code}`),
  ])
  const row = rows?.find((item) => item.code === code)
  if (!row || !detail) return null
  const { snapshot } = await load(env)
  return {
    ...detail,
    ...row,
    chains: snapshot.chains.filter((chain) => chain.segments.some((segment) => segment.companies.includes(row.id)))
      .map(({ key, name, nameEn }) => ({ key, name, nameEn })),
  }
}

async function companyProfile(env: Env, id: string): Promise<CompanyProfile> {
  const [card, earnings, signals] = await Promise.all([
    read<NonNullable<CompanyProfile['card']>>(env, `card:${id}`), read<EarningsRow[]>(env, 'earnings'), read<IndustrySignal[]>(env, 'signals'),
  ])
  return {
    card,
    earnings: earnings?.find((row) => row.id === id) ?? null,
    signals: (signals ?? []).filter((signal) => signal.companyId === id).slice(0, 5),
  }
}

export async function handleIndustryResearchRoute(request: Request, env: Env, requestId: string): Promise<Response | null> {
  const route = /^\/api\/v1\/industry\/research\/(home|signals|nodes|earnings|sector|theme|company)(?:\/([A-Za-z0-9.-]{1,40}))?$/u
    .exec(new URL(request.url).pathname)
  if (!route) return null
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ detail: 'Method not allowed' }, 405, requestId)
  }
  const [, kind, id] = route
  const now = Date.now()
  let body: unknown = null
  if (!id) {
    if (kind === 'home') body = await home(env, now)
    if (kind === 'signals') body = await allSignals(env)
    if (kind === 'nodes') body = await allNodes(env)
    if (kind === 'earnings') body = await read<EarningsRow[]>(env, 'earnings')
  } else {
    if (kind === 'sector') body = await sectorDetail(env, id, now)
    if (kind === 'theme') body = await themeDetail(env, id)
    if (kind === 'earnings') body = await earningsDetail(env, id)
    if (kind === 'company') body = await companyProfile(env, id)
  }
  if (!body) throw new HttpError(404, '没有这份研究内容')
  const response = jsonResponse(body, 200, requestId, request.method)
  response.headers.set('cache-control', 'public, max-age=30, s-maxage=120')
  return response
}
