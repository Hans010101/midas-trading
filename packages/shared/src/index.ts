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

export type ChainMarket = Exclude<Market, 'crypto'>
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
