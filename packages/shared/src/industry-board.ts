/** 产业链看板接口的返回结构，与 Muse「产业链追踪」看板一致。 */

export type BoardHome = {
  seeded: boolean
  dataAsOf: string
  stats: {
    pool: number
    watch: number
    removed: number
    pending: number
    reviewCount: number
    triggeredCount: number
    deepDone: number
    signalsCount: number
    keyNodes: number
    itemCount: number
  }
  chains: { key: string; name: string; status: string }[]
  companies: {
    code: string
    name: string
    chainKey: string
    status: string
    review: boolean
    triggered: boolean
    nextEarnings: string | null
  }[]
  pendingCompanies: { code: string; name: string; segment: string; hypothesis: string }[]
  signals: {
    id: number
    date: string
    chainKey: string
    company: string
    category: string
    direction: string
    importance: string
    event: string
    url: string | null
  }[]
  items: {
    id: number
    key: string
    name: string
    type: string
    depth: string
    change1mNum: number | null
    change1mText: string | null
    change1yNum: number | null
    change1yText: string | null
    prosperity: string | null
    poolCount: number
    bottleneckCount: number
    goodSignals: number
    badSignals: number
    starred: boolean
  }[]
  /** 首页「本周核心」，随数据包更新。 */
  weekly: {
    newPool: { code: string; name: string }[]
    core: { badge?: string; text: string; company?: string; item?: string }[]
  }
}

export type BoardBrowse = {
  seeded: boolean
  dataAsOf: string
  stats: {
    pool: number
    watch: number
    removed: number
    pending: number
    reviewCount: number
    triggeredCount: number
    deepDone: number
    signalsCount: number
    segmentsScored: number
    segmentsDeep: number
    segmentsTotal: number
    itemCount: number
    keyNodes: number
  }
  chains: { key: string; name: string; status: string }[]
  companies: {
    id: number
    code: string
    name: string
    chainKey: string
    segment: string
    status: string
    totalScore: number | null
    marketCap: string | null
    change1yNum: number | null
    change1yText: string | null
    nextEarnings: string | null
    hypothesis: string
    review: boolean
    reviewReason: string | null
    triggered: boolean
    backfillPending: boolean
    starred: boolean
  }[]
  segments: {
    id: number
    chainKey: string
    name: string
    scoreName: string | null
    stage: string
    score: number | null
    scores: number[] | null
    leader: string | null
    history: { label: string; score: number }[] | null
  }[]
  signals: {
    id: number
    date: string
    chainKey: string
    company: string
    category: string
    direction: string
    importance: string
    event: string
    url: string | null
  }[]
  alerts: { id: number; chainKey: string; priority: string; text: string; companyCode: string | null }[]
  keyNodes: {
    id: number
    chainKey: string | null
    chainName: string
    node: string
    score: number | null
    pattern: { cr3: string | null; makers: { name: string; code: string | null; share: string | null }[] } | null
    heads: { name: string; code: string | null; note: string | null }[]
    coreTargets: { name: string; code: string | null; note: string | null }[]
    leaderTracking: { name: string; code: string | null; note: string | null }[]
    segmentId: number | null
  }[]
  keyNodeMap: Record<string, string[]>
  cardIndex: { code: string; name: string | null }[]
  highlights: { chainKey: string; text: string }[]
  todayPoints: { chainKey: string; text: string }[]
}

export type BoardPanorama = {
  seeded: boolean
  items: {
    id: number
    key: string
    name: string
    type: string
    depth: string
    change1mNum: number | null
    change1mText: string | null
    change1yNum: number | null
    change1yText: string | null
    prosperity: string | null
    poolCount: number
    bottleneckCount: number
    goodSignals: number
    badSignals: number
    starred: boolean
  }[]
  links: { fromKey: string; toKey: string; label: string }[]
  deepQueue: string[]
  sectorEtfs: { sector: string; name: string; code: string; change1mNum: number | null; change1yNum: number | null }[]
}

export type BoardSkeleton = {
  skeleton: {
    id: number
    itemKey: string
    name: string
    stage: string
    leaders: string
    listed: string
    prosperity: string
  }[]
}

export type BoardNodes = {
  nodes: {
    id: number
    chainKey: string | null
    chainName: string
    node: string
    score: number | null
    pattern: { cr3: string | null; makers: { name: string; code: string | null; share: string | null }[] } | null
    heads: { name: string; code: string | null; note: string | null }[]
    coreTargets: { name: string; code: string | null; note: string | null }[]
    leaderTracking: { name: string; code: string | null; note: string | null }[]
    segmentId: number | null
  }[]
  segments: { id: number; chainKey: string; name: string; scoreName: string | null }[]
  companies: {
    code: string
    name: string
    chainKey: string
    segment: string
    status: string
    totalScore: number | null
  }[]
  cardIndex: { code: string; name: string | null }[]
}

export type BoardNodeDetail = {
  node: {
    id: number
    chainKey: string | null
    chainName: string
    node: string
    score: number | null
    why: string | null
    pattern: {
      cr3: string | null
      basis: string | null
      makerCount: string | null
      makers: { name: string; code: string | null; share: string | null }[]
      text: string | null
    } | null
    expansionBarrier: string | null
    demandPrice: string | null
    localization: string | null
    substitutionRisk: string | null
    trackingIndicators: (string | { name: string; value: string; date: string | null; dir: 'up' | 'down' | 'flat' | null })[]
    conclusion: string | null
    heads: { name: string; code: string | null; note: string | null }[]
    coreTargets: { name: string; code: string | null; note: string | null }[]
    leaderTracking: { name: string; code: string | null; note: string | null }[]
    segmentId: number | null
  } | null
}

export type BoardCompanyDetail = {
  company: {
    id: number
    code: string
    name: string
    chainKey: string
    segment: string
    status: string
    totalScore: number | null
    marketCap: string | null
    price: number | null
    dayChangeNum: number | null
    change1yNum: number | null
    change1yText: string | null
    pe: string | null
    ps: string | null
    nextEarnings: string | null
    capDate: string | null
    hypothesis: string
    invalidation: string
    conclusions: string[]
    latestSignal: string | null
    note: string
    review: boolean
    reviewReason: string | null
    triggered: boolean
    backfillPending: boolean
    cardPending: boolean
    starred: boolean
  } | null
  signals: {
    id: number
    date: string
    chainKey: string
    company: string
    category: string
    direction: string
    importance: string
    event: string
    url: string | null
  }[]
  segment: {
    id: number
    chainKey: string
    name: string
    scoreName: string | null
    stage: string
    score: number | null
    scores: number[] | null
    prevScore: number | null
    concentration: string | null
    makers: string | null
    leader: string | null
    evidence: string | null
    history: { label: string; score: number }[] | null
  } | null
  card: {
    code: string
    name?: string | null
    positioning?: string | null
    revenue_mix_business?: { label: string; pct: number }[] | null
    revenue_mix_region?: { label: string; pct: number }[] | null
    products?: string[] | null
    moat?: string[] | null
    competition?: string | null
    customers_suppliers?: string | null
    hq?: string | null
    founded?: number | null
    listing?: string | null
    employees?: number | null
    controller?: string | null
    financials?: {
      fiscal_year?: string | null
      revenue?: string | null
      revenue_yoy_pct?: number | null
      gross_margin_pct?: number | null
      net_margin_pct?: number | null
      roe_pct?: number | null
      rd_pct?: number | null
      net_cash_or_debt?: string | null
    } | null
    history_3y?: { year: string; revenue_num?: number | null; net_profit_num?: number | null; unit?: string | null }[] | null
  } | null
  series: { points: number[]; change1yNum: number | null; asOf: string | null } | null
  peerValuation: { peMedian: number | null; psMedian: number | null; peerCount: number } | null
}

export type BoardFirmCard = {
  name: string | null
  card: {
    code: string
    name?: string | null
    positioning?: string | null
    revenue_mix_business?: { label: string; pct: number }[] | null
    revenue_mix_region?: { label: string; pct: number }[] | null
    products?: string[] | null
    moat?: string[] | null
    competition?: string | null
    customers_suppliers?: string | null
    hq?: string | null
    founded?: number | null
    listing?: string | null
    employees?: number | null
    controller?: string | null
    financials?: {
      fiscal_year?: string | null
      revenue?: string | null
      revenue_yoy_pct?: number | null
      gross_margin_pct?: number | null
      net_margin_pct?: number | null
      roe_pct?: number | null
      rd_pct?: number | null
      net_cash_or_debt?: string | null
    } | null
    history_3y?: { year: string; revenue_num?: number | null; net_profit_num?: number | null; unit?: string | null }[] | null
  } | null
}

export type BoardEarnings = {
  rows: {
    code: string
    boardCode: string
    name: string
    grp: string
    sig: '强劲' | '稳健' | '分化' | '承压'
    line: string
    rev: string
    revYoy: string
    profit: string
    profitYoy: string
    period: string
    filed: string
  }[]
}

export type BoardEarningsDetail = {
  rows: {
    code: string
    boardCode: string
    name: string
    grp: string
    sig: '强劲' | '稳健' | '分化' | '承压'
    line: string
    rev: string
    revYoy: string
    profit: string
    profitYoy: string
    period: string
    filed: string
    detail: {
      sub: string
      core: string
      tiles: { k: string; v: string; u: string; s: string[] }[]
      charts: { t: string; d: number; l: string[]; s: { n: string; v: (number | null)[] }[] }[]
      archTitle: string
      arch: {
        t: 'flow' | 'tree' | 'panels'
        r?: string | string[]
        i: { g?: string; a: string; b?: string; r?: string[][] }[]
      }
      nums: string[][]
      judge: string[]
      next: string[][]
    }
  }[]
}

export type BoardResearch = {
  sectorCon: string | null
  themes: {
    key: string
    name: string
    m1: number | null
    y1: number | null
    prosperity: string | null
    text: {
      con: string
      pros: string[]
      take: string[]
      map: { c: 'b' | 'o' | 'p' | 'g'; up: string | null; b: { t: string; s: string[]; l: string }[] }[]
      cc: Record<string, string>
      alias: Record<string, string>
    } | null
    segs: {
      id: number
      name: string
      stage: string
      score: number | null
      con: string | null
      makers: string | null
      leader: string | null
    }[]
    cos: {
      code: string
      name: string
      seg: string
      pool: boolean
      y1: number | null
      pe: string | null
      next: string | null
      inv: string | null
      fin: { r: string | null; p: string; g: number | null; n: number | null; m: number | null } | null
      sig: string | null
    }[]
    nodes: {
      node: string
      segId: number | null
      why: string | null
      sub: string | null
      ti: { name: string; value: string; dir: string | null }[]
    }[]
    links: { key: string; name: string; label: string }[]
    signals: { id: number; date: string; company: string; dir: string; event: string }[]
  }[]
}

export type BoardSearchIndex = {
  themes: {
    key: string
    name: string
    m1: number | null
    y1: number | null
    prosperity: string | null
    text: {
      con: string
      pros: string[]
      map: { c: 'b' | 'o' | 'p' | 'g'; up: string | null; b: { t: string; s: string[]; l: string }[] }[]
      cc: Record<string, string>
      alias: Record<string, string>
    } | null
    segs: {
      id: number
      name: string
      score: number | null
      con: string | null
      makers: string | null
      leader: string | null
      ti: { name: string; value: string; dir: string | null }[]
      mk: string[]
    }[]
    cos: {
      code: string
      name: string
      seg: string
      status: string
      y1: number | null
      cap: string | null
      g: number | null
      n: number | null
      pos: string | null
    }[]
    signals: { id: number; date: string; company: string; dir: string; event: string }[]
  }[]
  earn: {
    code: string
    board: string
    name: string
    sig: string
    line: string
    rev: string
    yoy: string
    filed: string
  }[]
  cards: { code: string; name: string }[]
  alias: Record<string, string[]>
  firms: string[][]
}

/** 站内搜索（⌘K）命中的看板条目。 */
export type BoardSearchHit =
  | { type: 'item'; key: string; name: string }
  | { type: 'segment'; id: number; name: string; item: string }
  | { type: 'company'; code: string; name: string }
