// 点金 Midas · 前后端共享类型契约
// M0 阶段:手写匹配旧仓库 Hans010101/midas 的 apps/api/app/schemas/market.py 的 Pydantic v2 schema
// Task 1.1 剩余项会用 openapi-typescript 从 FastAPI 自动生成,届时替换本文件

export const SHARED_PACKAGE_VERSION = '0.1.0' as const

// =====================
// 市场与周期(Pydantic Literal 类型对应)
// =====================

export type Market = 'cn' | 'us' | 'crypto' | 'hk'
export type IndustryMarket = Market | 'macro'
export interface IndustryBulletin {
  title: string
  publishedAt: number
  markets: IndustryMarket[]
  sources: { name: string; url: string }[]
}
export interface IndustryNews {
  updatedAt: number
  delayedMarkets: IndustryMarket[]
  items: IndustryBulletin[]
}

/** gl = 其他交易所(日韩、欧洲、中国台湾等),代码带雅虎后缀,只有区间涨跌、没有行情页。 */
export type ChainMarket = Exclude<Market, 'crypto'> | 'gl'
export type ChainStage = 'up' | 'mid' | 'down'
/** 涨跌幅,单位 %;取不到时为 null。 */
export interface ChainReturns { today: number | null; month: number | null; year: number | null }
export interface ChainName { name: string; nameEn: string }
export interface ChainSummary extends ChainName, ChainReturns {
  key: string
  group: number
  segmentCount: number
  companyCount: number
  /** 瓶颈分 ≥ 20 的环节数。 */
  bottleneckCount: number
}
export interface ChainMap {
  groups: ChainName[]
  chains: ChainSummary[]
  links: { from: string; to: string }[]
  /** 有拆解图的产业 key。 */
  teardowns: string[]
}
export interface ChainCompany { market: ChainMarket; symbol: string; name: string; today: number | null }
export interface ChainSegment {
  name: string
  stage: ChainStage
  score: number | null
  concentration: string | null
  companies: ChainCompany[]
}
/** 拆解图上的一个零件对应的环节;零件的位置和名称在前端图里。 */
export interface ChainPart extends ChainName {
  part: string
  key: string
  segment: string
  index: number
  today: number | null
}
export interface ChainDetail extends ChainSummary {
  groupName: ChainName
  outlook: string | null
  segments: ChainSegment[]
  related: (ChainName & { key: string; label: string })[]
  teardown: ChainPart[]
}
export interface ChainCompanyDetail extends ChainReturns {
  market: ChainMarket
  symbol: string
  name: string
  lastPrice: number | null
  positions: (ChainName & { key: string; stage: ChainStage; segment: string; index: number })[]
}
export type ChainSearchHit =
  | { type: 'company'; market: ChainMarket; symbol: string; name: string }
  | (ChainName & { type: 'chain'; key: string })
  | (ChainName & { type: 'segment'; key: string; stage: ChainStage; segment: string; index: number })

// ----- 产业链研究 -----
export type EarningsGrade = '强劲' | '稳健' | '分化' | '承压'
export type SignalLevel = 'P1' | 'P2' | 'P3'
export type SignalDirection = 'good' | 'bad' | 'neutral'
export interface IndustrySignal {
  date: string
  /** 产业 key。 */
  chain: string
  company: string
  /** 市场 + 代码,如 cn300750;不在公司库里为 null。 */
  companyId: string | null
  level: SignalLevel
  dir: SignalDirection
  category: string
  event: string
  url: string | null
}
export interface EarningsRow {
  code: string
  id: string
  name: string
  grp: string
  sig: EarningsGrade
  line: string
  rev: string
  revYoy: string
  profit: string
  profitYoy: string
  period: string
  filed: string
}
/** 文字里的 **重点**、{+涨}、{-跌} 是标记,由页面渲染。 */
export interface EarningsDetail extends EarningsRow {
  sub: string
  core: string
  tiles: { k: string; v: string; u: string; s: string[] }[]
  charts: { t: string; d: number; l: string[]; s: { n: string; v: (number | null)[] }[] }[]
  archTitle: string
  arch: { t: string; r?: string | string[]; i: { a: string; b?: string; g?: string; r?: string[][] }[] }
  nums: string[][]
  judge: string[]
  next: string[][]
  /** 所在产业链,没有为空。 */
  chains: (ChainName & { key: string })[]
}
/** r 收入、p 期间、g 收入增速、n 净利率、m 毛利率(%)。 */
export interface CompanyFinance { r: string | null; p: string | null; g: number | null; n: number | null; m: number | null }
export interface ResearchCompany {
  id: string
  name: string
  seg: number | null
  segName: string
  fin: CompanyFinance | null
  sig: EarningsGrade | null
  year: number | null
  /** firm 为 false 表示日期是预计的。 */
  next: { date: string; firm: boolean } | null
}
export interface ResearchSegment {
  name: string
  stage: ChainStage
  score: number | null
  con: string | null
  makers: string | null
  leader: string | null
  evidence: string | null
}
export interface ResearchNode {
  name: string
  seg: number | null
  score: number
  why: string
  barrier: string
  demand: string
  local: string
  sub: string
  ti: { name: string; value: string; dir: string | null }[]
}
export interface ChainResearch {
  con: string | null
  /** 景气指标:名称、数值。 */
  pros: [string, string] | null
  /** 三类公司:最直接受益、最稳、最需要证明。 */
  take: string[]
  /** 供货关系,从下游到上游;s 是 segs 的序号。 */
  map: { c: string; up: string | null; b: { t: string; l: string; s: number[] }[] }[]
  segs: ResearchSegment[]
  cos: ResearchCompany[]
  nodes: ResearchNode[]
  signals: IndustrySignal[]
}
export interface SectorSummary extends ChainName, ChainReturns {
  id: string
  chainCount: number
  /** 板块里分数最高的环节。 */
  choke: { name: string; score: number } | null
  good: number
  bad: number
}
export interface IndustryHome {
  counts: { weekSignals: number; nodes: number; companies: number; earnings: number }
  core: IndustrySignal[]
  days: { date: string; good: number; bad: number; neutral: number }[]
  earnings: { counts: Record<EarningsGrade, number>; latest: EarningsRow[] }
  sectors: SectorSummary[]
}
export interface SectorDetail extends SectorSummary {
  con: string | null
  chains: (ChainSummary & {
    pros: [string, string] | null
    growth: number | null
    choke: { name: string; score: number } | null
  })[]
  chokes: (ResearchSegment & ChainName & { key: string; segment: string })[]
  cos: ResearchCompany[]
  signals: IndustrySignal[]
}
export interface IndustrySignals { signals: IndustrySignal[]; chains: (ChainName & { key: string })[] }
export type IndustryNode = ResearchNode & ChainName & { key: string; node: string }
export interface CompanyProfile {
  card: {
    positioning: string | null
    products: string[]
    moat: string[]
    competition: string | null
    customers: string | null
    founded: number | string | null
    hq: string | null
    employees: number | string | null
    mix: { label: string; pct: number }[]
    history: { year: string; revenue: number | null; profit: number | null; unit: string }[]
  } | null
  earnings: EarningsRow | null
  signals: IndustrySignal[]
}

export type Period = '1m' | '5m' | '15m' | '30m' | '1h' | '1d' | '1w'

export const MARKETS = ['cn', 'us', 'crypto', 'hk'] as const satisfies readonly Market[]
export const PERIODS = ['1m', '5m', '15m', '30m', '1h', '1d', '1w'] as const satisfies readonly Period[]

// =====================
// K 线 + 标的元信息
// =====================

export interface Kline {
  /** ISO 8601 UTC datetime, e.g. "2026-05-19T07:00:00Z" */
  ts: string
  open: number
  high: number
  low: number
  close: number
  volume: number
  /** 成交额(单位:报价货币 / RMB / USD)· ccxt 和 yfinance 不提供时为 null */
  amount: number | null
}

export interface KlineResponse {
  symbol: string
  market: Market
  period: Period
  items: Kline[]
}

export interface SymbolMeta {
  symbol: string
  market: Market
  name: string
  name_en: string
  /** ISO 8601 date string, e.g. "2001-08-27";未提供时为 null */
  listed_date: string | null
  is_active: boolean
  /** ISO 8601 UTC datetime */
  updated_at: string
}
