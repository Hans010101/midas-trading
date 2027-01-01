import type { EarningsGrade } from '@midas/shared'
import type { Metadata } from 'next'

import { ChainShell, ChainUnavailable } from '@/components/chain/chain-shell'
import { EarningsList } from '@/components/chain/earnings'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'
import { loadEarnings } from '@/lib/server/industry-chain'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: '财报解读',
  description: '重点公司最新一季财报：收入、净利、强弱判断与一句话结论，可按行业和增速查看。',
  alternates: { canonical: '/chain/earnings' },
  openGraph: { images: DEFAULT_OG_IMAGES, title: '财报解读 · Midas Trading', url: '/chain/earnings' },
}

const GRADES: readonly EarningsGrade[] = ['强劲', '稳健', '分化', '承压']

export default async function Page({ searchParams }: { searchParams: Promise<{ grade?: string | string[] }> }) {
  const [rows, { grade }] = await Promise.all([loadEarnings(), searchParams])
  const initial = GRADES.find((item) => item === grade) ?? null
  return <ChainShell>{rows ? <EarningsList key={initial} rows={rows} initialGrade={initial} /> : <ChainUnavailable />}</ChainShell>
}
