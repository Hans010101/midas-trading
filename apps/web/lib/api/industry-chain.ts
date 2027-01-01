/** 产业链 API client(浏览器侧:搜索与公司侧栏;页面数据由 server 端直取)。 */

import type { ChainCompanyDetail, ChainMarket, ChainSearchHit, CompanyProfile } from '@midas/shared'

import { fetchWithRetry } from './fetch-with-retry'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '/api-proxy'

export async function searchChains(query: string, limit: number, signal?: AbortSignal): Promise<ChainSearchHit[]> {
  const params = new URLSearchParams({ q: query, limit: String(limit) })
  const response = await fetchWithRetry(`${API_BASE}/api/v1/industry/chains/search?${params}`, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return await response.json() as ChainSearchHit[]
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

/** 公司名片、最新财报和最近信号。 */
export async function fetchCompanyProfile(market: ChainMarket, symbol: string, signal?: AbortSignal): Promise<CompanyProfile> {
  const response = await fetchWithRetry(
    `${API_BASE}/api/v1/industry/research/company/${market}${encodeURIComponent(symbol)}`,
    { signal },
  )
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return await response.json() as CompanyProfile
}
