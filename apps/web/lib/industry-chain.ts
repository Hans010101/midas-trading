/** 产业链页面的纯逻辑:热度着色、关联产业、链接与公司参数。 */

import type {
  ChainCompanyDetail, ChainMap, ChainMarket, ChainName, ChainSearchHit, ChainStage, ChainSummary, CompanyFinance, ResearchCompany,
} from '@midas/shared'

export type ChainLocale = 'en' | 'zh'
export type HeatMode = 'today' | 'month' | 'year' | 'bottleneck'

/** full = 颜色达到最深所需的涨跌幅(%)或瓶颈环节数。 */
export const HEAT_MODES: readonly { id: HeatMode; zh: string; en: string; full: number }[] = [
  { id: 'today', zh: '今日', en: 'Today', full: 4 },
  { id: 'month', zh: '近1月', en: '1M', full: 18 },
  { id: 'year', zh: '近1年', en: '1Y', full: 60 },
  { id: 'bottleneck', zh: '瓶颈', en: 'Bottlenecks', full: 8 },
]

export const STAGES: readonly { id: ChainStage; zh: string; en: string }[] = [
  { id: 'up', zh: '上游', en: 'Upstream' },
  { id: 'mid', zh: '中游', en: 'Midstream' },
  { id: 'down', zh: '下游', en: 'Downstream' },
]

export const HOT_SCORE = 20

export const MARKET_NAME: Record<ChainMarket, { zh: string; en: string }> = {
  cn: { zh: 'A股', en: 'A-share' }, hk: { zh: '港股', en: 'Hong Kong' }, us: { zh: '美股', en: 'US' }, gl: { zh: '海外', en: 'Overseas' },
}

export function nameOf(item: ChainName, locale: ChainLocale): string {
  return locale === 'en' ? item.nameEn : item.name
}

export function stageLabel(stage: ChainStage, locale: ChainLocale): string {
  return STAGES.find((item) => item.id === stage)?.[locale] ?? ''
}

export function heatValue(chain: ChainSummary, mode: HeatMode): number | null {
  return mode === 'bottleneck' ? chain.bottleneckCount : chain[mode]
}

export function heatBackground(chain: ChainSummary, mode: HeatMode): string | undefined {
  const value = heatValue(chain, mode)
  const full = HEAT_MODES.find((item) => item.id === mode)?.full ?? 1
  if (!value) return undefined
  const color = mode === 'bottleneck' ? 'var(--midas-gold)' : value > 0 ? 'var(--color-up)' : 'var(--color-down)'
  const strength = Math.round(4 + Math.min(1, Math.abs(value) / full) * 38)
  return `color-mix(in srgb, ${color} ${strength}%, var(--midas-cream))`
}

export function linkedChains(links: ChainMap['links'], key: string): Set<string> {
  return new Set(links.flatMap(({ from, to }) => from === key ? [to] : to === key ? [from] : []))
}

/** 涨跌幅文案;无数据为「—」。三位数以上不留小数,避免撑宽。 */
export function changeText(value: number | null): string {
  if (value === null) return '—'
  return `${value > 0 ? '+' : ''}${value.toFixed(Math.abs(value) < 100 ? 2 : 0)}%`
}

export function companyParam(company: { market: ChainMarket; symbol: string }): string {
  return company.market + company.symbol
}

export function parseCompanyParam(value: string | null): { market: ChainMarket; symbol: string } | null {
  const match = /^(cn|hk|us|gl)([A-Z0-9.-]{1,12})$/.exec(value ?? '')
  return match ? { market: match[1] as ChainMarket, symbol: match[2]! } : null
}

/** 公司 id(市场 + 代码,如 cn300750)拆成打开侧栏要的参数。 */
export function companyOf(id: string): { market: ChainMarket; symbol: string } {
  return { market: id.slice(0, 2) as ChainMarket, symbol: id.slice(2) }
}

/** 研究页用的百分比:一位小数;十倍以上写倍数。 */
export function percentText(value: number | null | undefined): string {
  if (value == null) return '—'
  if (value >= 1000) return `+${Math.round(value / 100)}倍`
  return `${value > 0 ? '+' : ''}${value.toFixed(1)}%`
}

/** 净利大于收入,说明利润不是主业挣的。 */
export function offCore(fin: CompanyFinance | null): boolean {
  return (fin?.n ?? 0) > 100
}

const LISTING: [zh: string, en: string, test: (id: string) => boolean][] = [
  ['中国 A 股', 'Mainland China', (id) => id.startsWith('cn')],
  ['中国香港', 'Hong Kong', (id) => id.startsWith('hk')],
  ['美国', 'United States', (id) => id.startsWith('us')],
  ['日本、韩国和中国台湾', 'Japan, Korea and Taiwan, China', (id) => /\.(T|KQ|KS|TW|TWO)$/.test(id)],
  ['欧洲和其他', 'Europe and others', () => true],
]
/** 按上市地分组,没有公司的不列。 */
export function byListing<T extends { id: string }>(companies: T[]): { zh: string; en: string; companies: T[] }[] {
  const groups = LISTING.map(([zh, en]) => ({ zh, en, companies: [] as T[] }))
  for (const company of companies) groups[LISTING.findIndex(([, , test]) => test(company.id))]!.companies.push(company)
  return groups.filter((group) => group.companies.length > 0)
}

/** 业绩涨、股价没涨 / 股价先跑、业绩没跟上。 */
export function divergence(companies: ResearchCompany[]): { lag: ResearchCompany[]; hot: ResearchCompany[] } {
  const growth = (company: ResearchCompany) => company.fin?.g ?? -Infinity
  return {
    lag: companies.filter((item) => growth(item) >= 20 && (item.year ?? 0) < 0 && (item.fin?.n ?? -1) > 0 && !offCore(item.fin))
      .sort((left, right) => growth(right) - growth(left)).slice(0, 5),
    hot: companies.filter((item) => item.fin?.g != null && item.fin.g < 10 && (item.year ?? 0) >= 50)
      .sort((left, right) => right.year! - left.year!).slice(0, 5),
  }
}

/** 财报文字标记:**重点**、{+涨}、{-跌}、换行。 */
export function richParts(text: string): { text: string; kind: 'text' | 'bold' | 'up' | 'down' | 'break' }[] {
  return text.split(/(\*\*.+?\*\*|\{[+-].+?\}|\n)/g).filter(Boolean).map((part) => {
    if (part === '\n') return { text: '', kind: 'break' }
    if (part.startsWith('**')) return { text: part.slice(2, -2), kind: 'bold' }
    if (/^\{[+-]/.test(part)) return { text: part.slice(2, -1), kind: part[1] === '+' ? 'up' : 'down' }
    return { text: part, kind: 'text' }
  })
}

/** 同比文案的方向:「亏损收窄」算好,「亏损扩大」算坏。 */
export function yoyTone(text: string): 'up' | 'down' | null {
  if (/^\+|扭亏|收窄/.test(text)) return 'up'
  return /^[−-]|转亏|扩大/.test(text) ? 'down' : null
}

/** 同比文案转成可排序的数;「+3 倍」按 300 算,说不清的排最后。 */
export function yoyValue(text: string): number {
  if (/^\+.*倍$/.test(text)) return Number.parseFloat(text.slice(1)) * 100
  if (/^[+−-]/.test(text)) return Number.parseFloat(text.replace('−', '-'))
  return text === '持平' ? 0 : -Infinity
}

export function segmentHref(key: string, index: number): string {
  return `/chain/${key}#segment-${index}`
}

type Position = ChainCompanyDetail['positions'][number]

/** 同一产业的多个环节合成一组,保持原有顺序。 */
export function positionsByChain(positions: Position[]): (ChainName & { key: string; positions: Position[] })[] {
  const groups = new Map<string, ChainName & { key: string; positions: Position[] }>()
  for (const position of positions) {
    const { key, name, nameEn } = position
    const group = groups.get(key) ?? { key, name, nameEn, positions: [] }
    group.positions.push(position)
    groups.set(key, group)
  }
  return [...groups.values()]
}

export function searchHitHref(hit: ChainSearchHit): string {
  if (hit.type === 'company') return `/chain?company=${encodeURIComponent(companyParam(hit))}`
  return hit.type === 'chain' ? `/chain/${hit.key}` : segmentHref(hit.key, hit.index)
}
