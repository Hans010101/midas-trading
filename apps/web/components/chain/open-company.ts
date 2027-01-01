import type { ChainCompany } from '@midas/shared'

import { companyParam } from '@/lib/industry-chain'

/** 浅层改地址(Next 会同步 useSearchParams),不重新请求整页。 */
export function openCompany(company: Pick<ChainCompany, 'market' | 'symbol'>): void {
  const url = new URL(window.location.href)
  url.searchParams.set('company', companyParam(company))
  window.history.pushState(null, '', url)
}
