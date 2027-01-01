import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ChainDetail } from '@/components/chain/chain-detail'
import { ChainShell, ChainUnavailable } from '@/components/chain/chain-shell'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'
import { loadChain, loadResearch } from '@/lib/server/industry-chain'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ key: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key } = await params
  const [data, research] = await Promise.all([loadChain(key), loadResearch(key)])
  if (data === 'missing') notFound()
  if (!data) return { title: '产业链', robots: { index: false } }
  const title = `${data.name}产业链`
  const url = `/chain/${key}`
  return {
    title,
    description: `${research?.con ?? ''}${data.name}产业链上中下游 ${data.segmentCount} 个环节、${data.companyCount} 家上市公司与实时涨跌：${data.segments.slice(0, 6).map((segment) => segment.name).join('、')}等。`,
    alternates: { canonical: url },
    openGraph: { images: DEFAULT_OG_IMAGES, title: `${title} · Midas Trading`, url },
  }
}

export default async function Page({ params }: Props) {
  const { key } = await params
  const [data, research] = await Promise.all([loadChain(key), loadResearch(key)])
  if (data === 'missing') notFound()
  return <ChainShell>{data ? <ChainDetail data={data} research={research} /> : <ChainUnavailable />}</ChainShell>
}
