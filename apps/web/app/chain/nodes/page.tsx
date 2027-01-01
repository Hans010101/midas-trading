import type { Metadata } from 'next'

import { ChainShell, ChainUnavailable } from '@/components/chain/chain-shell'
import { NodesPage } from '@/components/chain/nodes-page'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'
import { loadNodes } from '@/lib/server/industry-chain'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: '关键节点',
  description: '各产业链里供给最集中、最难扩产的环节：为什么卡、需求和价格、国产进展、会不会被替代。',
  alternates: { canonical: '/chain/nodes' },
  openGraph: { images: DEFAULT_OG_IMAGES, title: '关键节点 · Midas Trading', url: '/chain/nodes' },
}

export default async function Page() {
  const nodes = await loadNodes()
  return <ChainShell>{nodes?.length ? <NodesPage nodes={nodes} /> : <ChainUnavailable />}</ChainShell>
}
