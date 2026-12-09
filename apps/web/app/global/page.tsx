import { GlobalOverviewPage } from '@/components/global/global-overview-page'
import { MarketOverviewFacts } from '@/components/seo/market-overview-facts'

// Server-rendered market facts below the client page; guests get it from the edge cache.
export const dynamic = 'force-dynamic'

export default function Page() {
  return (
    <>
      <GlobalOverviewPage />
      <MarketOverviewFacts scope="global" />
    </>
  )
}
