import type { Metadata } from 'next'

import { ChainShell, ChainUnavailable } from '@/components/chain/chain-shell'
import { SignalsPage } from '@/components/chain/signals-page'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'
import { loadSignals } from '@/lib/server/industry-chain'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: '产业链信号',
  description: '各产业链的订单、扩产、涨价、财报与技术进展，按级别、方向和产业筛选。',
  alternates: { canonical: '/chain/signals' },
  openGraph: { images: DEFAULT_OG_IMAGES, title: '产业链信号 · Midas Trading', url: '/chain/signals' },
}

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string | string[] }> }) {
  const [data, { date }] = await Promise.all([loadSignals(), searchParams])
  const day = typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) ? date : null
  return <ChainShell>{data ? <SignalsPage key={day} data={data} initialDate={day} /> : <ChainUnavailable />}</ChainShell>
}
