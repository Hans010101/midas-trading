import type { Metadata } from 'next'

import { ChainHome } from '@/components/chain/chain-home'
import { ChainShell } from '@/components/chain/chain-shell'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'
import { loadChainMap, loadIndustryHome } from '@/lib/server/industry-chain'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: '产业链追踪',
  description: '追踪各产业链的信号、财报、供给卡点与上市公司，从资源、材料、核心部件到整机与应用，一页查看上中下游与实时涨跌。',
  alternates: { canonical: '/chain' },
  openGraph: { images: DEFAULT_OG_IMAGES, title: '产业链追踪 · Midas Trading', url: '/chain' },
}

export default async function Page() {
  const [data, home] = await Promise.all([loadChainMap(), loadIndustryHome()])
  return <ChainShell><ChainHome data={data === 'missing' ? null : data} home={home} /></ChainShell>
}
