'use client'

import { useQuery } from '@tanstack/react-query'

import { searchChains } from '@/lib/api/industry-chain'

/** 产业链搜索(公司 / 代码 / 产业 / 环节)· 全景图搜索框与全站 ⌘K 共用。 */
export function useChainSearch(query: string, limit: number) {
  const text = query.trim().slice(0, 32)
  return useQuery({
    queryKey: ['chain-search', text, limit],
    queryFn: ({ signal }) => searchChains(text, limit, signal),
    enabled: text.length > 0,
    staleTime: 60_000,
    retry: 0,
  })
}
