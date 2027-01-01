import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ChainShell, ChainUnavailable } from '@/components/chain/chain-shell'
import { EarningsCompany } from '@/components/chain/earnings'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'
import { loadEarningsDetail } from '@/lib/server/industry-chain'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ code: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params
  const data = await loadEarningsDetail(decodeURIComponent(code))
  if (data === 'missing') notFound()
  if (!data) return { title: '财报解读', robots: { index: false } }
  const title = `${data.name}财报解读`
  const url = `/chain/earnings/${data.code}`
  return {
    title,
    description: `${data.name}（${data.code}）${data.period}财报：收入 ${data.rev}，净利 ${data.profit}。${data.line}。`,
    alternates: { canonical: url },
    openGraph: { images: DEFAULT_OG_IMAGES, title: `${title} · Midas Trading`, url },
  }
}

export default async function Page({ params }: Props) {
  const { code } = await params
  const data = await loadEarningsDetail(decodeURIComponent(code))
  if (data === 'missing') notFound()
  return <ChainShell>{data ? <EarningsCompany data={data} /> : <ChainUnavailable />}</ChainShell>
}
