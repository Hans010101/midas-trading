import type { Metadata } from 'next'

import { ChainMap } from '@/components/chain/chain-map'
import { ChainShell } from '@/components/chain/chain-shell'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'
import { loadChainMap } from '@/lib/server/industry-chain'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: '产业链全景图',
  description: '从资源、材料、核心部件到整机与应用，一张图查看各产业上中下游环节、上市公司与实时涨跌。',
  alternates: { canonical: '/chain' },
  openGraph: { images: DEFAULT_OG_IMAGES, title: '产业链全景图 · Midas Trading', url: '/chain' },
}

export default async function Page() {
  const data = await loadChainMap()
  return <ChainShell><ChainMap data={data === 'missing' ? null : data} /></ChainShell>
}
