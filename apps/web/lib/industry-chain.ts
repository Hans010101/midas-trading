/** 个股页「所在产业链」的纯逻辑:阶段名、按产业合并、看板页链接。 */

import type { ChainCompanyDetail, ChainName, ChainStage } from '@midas/shared'

import { ITEM_KEYS } from '@/components/industry-board/sectors'

export type ChainLocale = 'en' | 'zh'

const STAGES: Record<ChainStage, { zh: string; en: string }> = {
  up: { zh: '上游', en: 'Upstream' },
  mid: { zh: '中游', en: 'Midstream' },
  down: { zh: '下游', en: 'Downstream' },
}

export function nameOf(item: ChainName, locale: ChainLocale): string {
  return locale === 'en' ? item.nameEn : item.name
}

export function stageLabel(stage: ChainStage, locale: ChainLocale): string {
  return STAGES[stage][locale]
}

/** 产业在看板里的页面;半导体并在「电子」里,看板没有单独页面的返回 null。 */
export function boardHref(key: string): string | null {
  const item = key === 'semiconductor' ? 'electronics' : key
  return ITEM_KEYS.has(item) ? `/chain/${item}` : null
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
