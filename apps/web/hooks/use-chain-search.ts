'use client'

import { useQuery } from '@tanstack/react-query'

import { searchBoard } from '@/lib/api/industry-chain'

/** 全站 ⌘K 里的产业链搜索(行业 / 环节 / 公司)。 */
export function useChainSearch(query: string, limit: number) {
  const text = query.trim().slice(0, 32)
  return useQuery({
    queryKey: ['chain-search', text, limit],
    queryFn: ({ signal }) => searchBoard(text, limit, signal),
    enabled: text.length > 0,
    staleTime: 60_000,
    retry: 0,
  })
}
