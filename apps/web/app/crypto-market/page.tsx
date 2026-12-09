import { CryptoMarketPage } from '@/components/crypto/crypto-market-page'
import { MarketOverviewFacts } from '@/components/seo/market-overview-facts'

// Server-rendered market facts below the client page; guests get it from the edge cache.
export const dynamic = 'force-dynamic'

export default function Page() {
  return (
    <>
      <CryptoMarketPage />
      <MarketOverviewFacts scope="crypto" />
    </>
  )
}
