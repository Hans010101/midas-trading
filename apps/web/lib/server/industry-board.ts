import 'server-only'

import { cache } from 'react'

import { midasTradingApiFetch } from './midas-trading-api'

/** 读一份看板内容。'missing' = 没有这份内容;null = 数据暂时取不到。 */
export const loadBoard = cache(async (path: string): Promise<unknown> => {
  try {
    const response = await midasTradingApiFetch(`/api/v1/industry/board/${path}`, { cache: 'no-store' })
    if (response.status === 404) return 'missing'
    if (response.ok) return await response.json()
  } catch (error) {
    console.warn('industry.data_unavailable', String(error))
  }
  return null
})
