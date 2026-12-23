import 'server-only'

import type { ChainDetail, ChainMap } from '@midas/shared'
import { cache } from 'react'

import { midasTradingApiFetch } from './midas-trading-api'

/** 'missing' = 该产业不存在;null = 数据暂时取不到。 */
async function read<T>(path: string): Promise<T | 'missing' | null> {
  try {
    const response = await midasTradingApiFetch(`/api/v1/industry/chains${path}`, { cache: 'no-store' })
    if (response.status === 404) return 'missing'
    if (response.ok) return await response.json() as T
  } catch (error) {
    console.warn('industry.chains_unavailable', String(error))
  }
  return null
}

export const loadChainMap = cache(() => read<ChainMap>(''))
export const loadChain = cache((key: string) =>
  /^[a-z0-9-]{1,40}$/.test(key) ? read<ChainDetail>(`/${key}`) : Promise.resolve('missing' as const))
