export const SQUARE_COMPETITOR_REASON = '发布策略过滤：涉及竞品交易所或关联项目'

export function squareQuotaDay(timestamp: number): [number, number] {
  const day = 86_400_000
  const shanghaiOffset = 8 * 3_600_000
  const start = Math.floor((timestamp + shanghaiOffset) / day) * day - shanghaiOffset
  return [start, start + day]
}

// 其余竞品交易所（含 Hyperliquid）：品牌、中文名、平台币和关联链。
const OTHER_EXCHANGES = new RegExp([
  String.raw`(?:by[\s._-]*bit|bit[\s._-]*get)(?![a-z])|ku[\s._-]*coin|huo[\s._-]*bi|火币|库币|芝麻开门|抹茶交易所|빗썸|crypto\.com|hyper[\s._-]*liquid|hyperevm`,
  String.raw`gate\.(?:io|com|us)|gate(?:token|chain)`,
  String.raw`(?:^|[^a-z0-9])(?:htx|mexc|bithumb|korbit|coinone|bitfinex|bitstamp|bitmex|bitmart|bitflyer|whitebit|bingx|lbank|weex|phemex|deribit|coinex|coinw|toobit|bitunix|blofin|pionex|mantle|bgb|cro)(?=$|[^a-z0-9])`,
  String.raw`[$#](?:ht|gt|kcs|mx|leo|mnt)(?=$|[^a-z0-9])|(?:^|[^a-z0-9])(?:ht|gt|kcs|mx|leo|mnt)\/(?:usd[tc]?|btc|eth)(?=$|[^a-z0-9])`,
].join('|'), 'iu')
// Gate、Backpack 也是普通英文词，只认大写开头的独立写法。
const CAPITALIZED_EXCHANGES = /(?<![A-Za-z0-9]|Golden )(?:Gate(?!-all)|GATE(?!-ALL)|Backpack|BACKPACK)(?![A-Za-z0-9])/u
// HYPE 代币可以发，只拦 Hyperliquid 平台业务；“Hyperliquid（HYPE）”和 Hyperliquid ETF 指的是代币。
const HYPE_TOKEN_NAMES = /hyperliquid(?=\s*[（(]\s*HYPE\s*[)）])|hyperliquid(?=\s*(?:(?:staking|spot|质押|现货)\s*)?ETF)/giu

export function isSquareCompetitorRelated(...values: readonly (string | null | undefined)[]): boolean {
  const text = values.filter((value): value is string => typeof value === 'string')
    .map((value) => value.normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/gu, '')).join('\n')
    .replace(HYPE_TOKEN_NAMES, '')
  // ponytail: Explicit brands/projects, not ownership inference; add aliases for new official products.
  return OTHER_EXCHANGES.test(text) || CAPITALIZED_EXCHANGES.test(text) ||
    /ok[\s._-]*(?:x|ex)|欧易|欧意|coin[\s._-]*base|kraken|up[\s._-]*bit(?![a-z])|업비트|dunamu|두나무|币库|科因贝斯|考因贝斯|海妖|克拉肯|(?:^|[^a-z0-9])(?:okb|okt|okchain|oktchain|x[\s-]*layer|cb(?:btc|eth|doge|xrp|ada|ltc|mega|hype|zec))(?=$|[^a-z0-9])/iu.test(text) ||
    /base\.(?:org|app)|inkonchain\.com|(?:^|[^a-z0-9])(?:base|ink)[\s-]*(?:链|网络|生态|钱包|应用|代币|主网|二层|L2\b|layer[\s-]*2\b|network\b|chain\b|blockchain\b|ecosystem\b|wallet\b|app\b|token\b|mainnet\b|rollup\b|DeFi\b|TVL\b)/iu.test(text) ||
    /[$#](?:coin|base|ink)(?=$|[^a-z0-9])|(?:^|[^a-z0-9])(?:base|ink)\/(?:usd[tc]?|btc|eth)(?=$|[^a-z0-9])/iu.test(text)
}
