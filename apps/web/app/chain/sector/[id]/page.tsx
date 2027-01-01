import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ChainShell, ChainUnavailable } from '@/components/chain/chain-shell'
import { SectorPage } from '@/components/chain/sector-page'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'
import { loadSector } from '@/lib/server/industry-chain'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const data = await loadSector(id)
  if (data === 'missing') notFound()
  if (!data) return { title: '板块', robots: { index: false } }
  const title = `${data.name}板块`
  const url = `/chain/sector/${data.id}`
  return {
    title,
    description: `${data.con ?? ''}${data.name}板块 ${data.chainCount} 条产业链的景气、卡点、财报与涨跌对比。`,
    alternates: { canonical: url },
    openGraph: { images: DEFAULT_OG_IMAGES, title: `${title} · Midas Trading`, url },
  }
}

export default async function Page({ params }: Props) {
  const { id } = await params
  const data = await loadSector(id)
  if (data === 'missing') notFound()
  return <ChainShell>{data ? <SectorPage data={data} /> : <ChainUnavailable />}</ChainShell>
}
