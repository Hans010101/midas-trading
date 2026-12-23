/** 产业链页面的纯逻辑:热度着色、关联产业、链接与公司参数。 */

import type { ChainCompanyDetail, ChainMap, ChainMarket, ChainName, ChainSearchHit, ChainStage, ChainSummary } from '@midas/shared'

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
  const match = /^(cn|hk|us)([A-Z0-9.-]{1,12})$/.exec(value ?? '')
  return match ? { market: match[1] as ChainMarket, symbol: match[2]! } : null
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
