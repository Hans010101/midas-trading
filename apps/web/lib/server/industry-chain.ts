import 'server-only'

import type {
  ChainDetail, ChainMap, ChainResearch, EarningsDetail, EarningsRow, IndustryHome, IndustryNode, IndustrySignals, SectorDetail,
} from '@midas/shared'
import { cache } from 'react'

import { midasTradingApiFetch } from './midas-trading-api'

/** 'missing' = 没有这份内容;null = 数据暂时取不到。 */
async function read<T>(path: string): Promise<T | 'missing' | null> {
  try {
    const response = await midasTradingApiFetch(`/api/v1/industry/${path}`, { cache: 'no-store' })
    if (response.status === 404) return 'missing'
    if (response.ok) return await response.json() as T
  } catch (error) {
    console.warn('industry.data_unavailable', String(error))
  }
  return null
}

export const loadChainMap = cache(() => read<ChainMap>('chains'))
export const loadChain = cache((key: string) =>
  /^[a-z0-9-]{1,40}$/.test(key) ? read<ChainDetail>(`chains/${key}`) : Promise.resolve('missing' as const))

/** 研究内容是页面的补充:没有或取不到都按没有处理,不影响产业链本身。 */
async function optional<T>(path: string): Promise<T | null> {
  const data = await read<T>(path)
  return data === 'missing' ? null : data
}
export const loadIndustryHome = cache(() => optional<IndustryHome>('research/home'))
export const loadResearch = cache((key: string) =>
  /^[a-z0-9-]{1,40}$/.test(key) ? optional<ChainResearch>(`research/theme/${key}`) : Promise.resolve(null))
export const loadSignals = cache(() => optional<IndustrySignals>('research/signals'))
export const loadNodes = cache(() => optional<IndustryNode[]>('research/nodes'))
export const loadEarnings = cache(() => optional<EarningsRow[]>('research/earnings'))
export const loadEarningsDetail = cache((code: string) =>
  /^[A-Z0-9.-]{1,12}$/.test(code) ? read<EarningsDetail>(`research/earnings/${code}`) : Promise.resolve('missing' as const))
export const loadSector = cache((id: string) =>
  /^[a-z-]{1,40}$/.test(id) ? read<SectorDetail>(`research/sector/${id}`) : Promise.resolve('missing' as const))
