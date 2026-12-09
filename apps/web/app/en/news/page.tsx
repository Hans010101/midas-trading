import type { Metadata } from 'next'

import { NewsTimeline, type NewsParams } from '@/components/news/industry-news'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Market news',
  description: 'Headlines and primary releases across crypto, US, mainland China and Hong Kong stocks and macro policy, with publisher links and timestamps.',
  alternates: { canonical: '/en/news', languages: { 'zh-CN': '/news', en: '/en/news', 'x-default': '/news' } },
  openGraph: { images: DEFAULT_OG_IMAGES, title: 'Market news · Midas Trading', url: '/en/news' },
}

export default function Page({ searchParams }: { searchParams: NewsParams }) {
  return <NewsTimeline searchParams={searchParams} english />
}
