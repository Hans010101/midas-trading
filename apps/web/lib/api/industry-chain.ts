/** 产业链 API client(浏览器侧:个股页「所在产业链」与全站 ⌘K;看板自己的接口在 components/industry-board/api)。 */

import type { BoardSearchHit, ChainCompanyDetail, ChainMarket } from '@midas/shared'

import { fetchWithRetry } from './fetch-with-retry'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '/api-proxy'

export async function searchBoard(query: string, limit: number, signal?: AbortSignal): Promise<BoardSearchHit[]> {
  const params = new URLSearchParams({ q: query, limit: String(limit) })
  const response = await fetchWithRetry(`${API_BASE}/api/v1/industry/board/find?${params}`, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return await response.json() as BoardSearchHit[]
}

/** 不在任何产业链中的公司返回 null。 */
export async function fetchChainCompany(
  market: ChainMarket,
  symbol: string,
  signal?: AbortSignal,
): Promise<ChainCompanyDetail | null> {
  const response = await fetchWithRetry(
    `${API_BASE}/api/v1/industry/chains/company/${market}/${encodeURIComponent(symbol)}`,
    { signal },
  )
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return await response.json() as ChainCompanyDetail
}
