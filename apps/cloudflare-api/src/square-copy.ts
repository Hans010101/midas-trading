/** 点金 Midas 号的文案规则：提示词约束 + 发布前的硬性检查（提示词单独管不住）。 */

const ADVICE =
  /低吸|高抛|抄底|吃肉|喝汤|上车|梭哈|满仓|重仓|加仓|建仓|减仓|博反弹|入场|进场|买入|卖出|买点|卖点|做多|做空|止盈|止损|机会/u
const INVENTED_TIME =
  /昨[天日晚夜]|前[几两]?[天日]|这几天|上周|今早|凌晨|早上|早盘|上午|中午|午后|下午|傍晚|晚上|夜里|尾盘|盘初|开盘|收盘|收在|前一秒|后一秒|比之前|较之前|比此前|较此前/u
const VOLUME_TREND = /放量|缩量|量能[^，。；！？\n]{0,6}(?:放大|萎缩|变大|变小|跟上|减弱|增强)/u
const INVENTED_LEVEL = /(?:已经?|被|刚|成功|直接|强势)[^，。！？\n]{0,4}突破|支撑|阻力|压力位|阳线|阴线|抢筹|吸筹|主力|庄家/u

/** 模型只看得到一个标的，说“全场最”没有依据。 */
const UNFOUNDED_SUPERLATIVE =
  /最(?:为)?(?:活跃|热闹|热门|猛|狠|大|多|强|亮眼|显眼|抢眼|突出|折腾)|显眼|亮眼|抢眼|全场|全网|当前盘面|大盘|跑赢|(?:比|远超)其[他它]/u

/** 24H 快照里没有买卖方向和资金流数据，谁占上风都是猜的。 */
const UNFOUNDED_SENTIMENT =
  /买盘|卖盘|买方|卖方|多头|空头|上风|主导|砸盘|跑路|出逃|出货|护盘|接盘|承接|看涨(?!跌)|看跌|资金[^，。；！？\n]{0,4}(?:进|出|流|涌|推|撤)/u

/** 倍数和口头金额是模型自己换算的，常算错。 */
const LOOSE_MATH = /倍|翻了|翻番|[毛分块]钱/u

type QuoteRange = Readonly<{
  last_point: number
  change_pct?: number
  high_24h?: number
  low_24h?: number
  quote_volume_24h?: number
}>

/** 文中带“万/亿”的数字必须对得上输入里的成交额或价格，防止量级写错。 */
function wrongAmount(text: string, quotes: readonly QuoteRange[]): string | null {
  const known = quotes.flatMap((quote) =>
    [quote.quote_volume_24h, quote.last_point, quote.high_24h, quote.low_24h]
      .filter((value): value is number => typeof value === 'number' && value > 0))
  for (const [phrase, digits, unit] of text.matchAll(/(\d+(?:\.\d+)?)\s*(万|亿)/gu)) {
    const amount = Number(digits) * (unit === '亿' ? 1e8 : 1e4)
    if (!known.some((value) => Math.abs(amount / value - 1) <= 0.08)) return phrase
  }
  return null
}

/** “涨/跌 X%”必须与输入的涨跌方向一致；也接受相对 24H 高低点的距离。 */
function wrongDirection(text: string, quotes: readonly QuoteRange[]): string | null {
  const known = quotes.flatMap(({ last_point: last, change_pct: change, high_24h: high, low_24h: low }) => [
    ...(change === undefined ? [] : [change]),
    ...(high ? [(last / high - 1) * 100] : []),
    ...(low ? [(last / low - 1) * 100] : []),
  ])
  const claims = text.matchAll(/(?<!涨)(涨(?!跌)|跌)[^\d，。！？\n振距离和与]{0,8}(\d+(?:\.\d+)?)\s*%/gu)
  for (const [phrase, direction, digits] of claims) {
    const claimed = Number(digits) * (direction === '涨' ? 1 : -1)
    const reversed = quotes.some(({ change_pct: change }) =>
      change !== undefined && change * claimed < 0 && Math.abs(change + claimed) <= 1)
    if (reversed || !known.some((value) => Math.abs(value - claimed) <= 1)) return phrase
  }
  return null
}

/** 文中每个百分比都必须是输入里有的：涨跌幅、振幅、离高低点的距离。 */
function wrongPercent(text: string, quotes: readonly QuoteRange[]): string | null {
  const known = quotes.flatMap(({ last_point: last, change_pct: change, high_24h: high, low_24h: low }) => [
    ...(change === undefined ? [] : [Math.abs(change)]),
    ...(high ? [(1 - last / high) * 100] : []),
    ...(low ? [(last / low - 1) * 100] : []),
    ...(high && low ? [(high / low - 1) * 100] : []),
  ])
  for (const [phrase, digits] of text.matchAll(/(\d+(?:\.\d+)?)\s*%/gu)) {
    if (!known.some((value) => Math.abs(value - Number(digits)) <= 1)) return phrase
  }
  return null
}

/** 返回不合格原因；合格返回 null。输入只有 24H 快照，提到其他时段或量能变化都是编造。 */
export function legacyCopyIssue(raw: string, quotes: readonly QuoteRange[] = []): string | null {
  const text = raw.replace(/(?<=\d),(?=\d{3})/gu, '')
  const advice = ADVICE.exec(text)
  if (advice) return `含有操作建议：${advice[0]}`
  const time = INVENTED_TIME.exec(text)
  if (time) return `编造时段或历史对比：${time[0]}`
  const volume = VOLUME_TREND.exec(text)
  if (volume) return `编造量能变化：${volume[0]}`
  const level = INVENTED_LEVEL.exec(text)
  if (level) return `编造关键位或资金动向：${level[0]}`
  const superlative = UNFOUNDED_SUPERLATIVE.exec(text)
  if (superlative) return `没有依据的排名：${superlative[0]}`
  const sentiment = UNFOUNDED_SENTIMENT.exec(text)
  if (sentiment) return `没有依据的多空判断：${sentiment[0]}`
  const math = LOOSE_MATH.exec(text)
  if (math) return `自行换算的说法：${math[0]}`
  const direction = quotes.length > 0 ? wrongDirection(text, quotes) : null
  if (direction) return `涨跌与行情对不上：${direction}`
  const percent = quotes.length > 0 ? wrongPercent(text, quotes) : null
  if (percent) return `百分比与行情对不上：${percent}`
  const amount = quotes.length > 0 ? wrongAmount(text, quotes) : null
  if (amount) return `数字与行情对不上：${amount}`
  if (/百分比|_pct|_24h|last_point/u.test(text)) return '照抄了输入的字段名'
  return null
}

function amountText(value: number): string {
  return value >= 1e8 ? `${(value / 1e8).toFixed(1)} 亿` : `${Math.round(value / 1e4)} 万`
}

/** 价格位置、振幅和成交额由程序算好再交给模型，避免它自己算错。 */
export function withRangeFacts<T extends QuoteRange>(quote: T) {
  const { quote_volume_24h: volume, ...rest } = quote
  const facts = volume && volume >= 1e4 ? { ...rest, 成交额: amountText(volume) } : quote
  const { last_point: last, high_24h: high, low_24h: low } = quote
  if (!high || !low || high <= low) return facts
  const round = (value: number) => Math.round(value * 10) / 10
  const position = (last - low) / (high - low)
  return {
    ...facts,
    振幅: `${round((high / low - 1) * 100)}%`,
    离高点: `${round((1 - last / high) * 100)}%`,
    离低点: `${round((last / low - 1) * 100)}%`,
    价格位置: position >= 0.8 ? '靠近高点' : position >= 0.6 ? '中部偏上'
      : position > 0.4 ? '中部' : position > 0.2 ? '中部偏下' : '靠近低点',
  }
}

const LEGACY_ANGLES = [
  '只讲价格位置：现价落在 24H 高低区间的什么位置，离高点、低点各有多远',
  '只讲成交活跃度：24H 成交额的大小与涨跌幅是否匹配，交投活跃还是清淡',
  '只讲波动幅度：24H 振幅有多大，说明多空分歧有多大',
  '挑涨跌幅、振幅、成交额里的一个数字来讲，用大白话解释这个数字是什么意思',
] as const

/** 行情源降级、只有最新价和涨跌幅时由程序写短讯：数据太少，交给模型会编出高低点。 */
export function legacyShortNote(quote: QuoteRange & Readonly<{ symbol: string; change_pct: number }>) {
  const { symbol, last_point: last, change_pct: change } = quote
  const price = new Intl.NumberFormat('zh-CN', { maximumSignificantDigits: 6 }).format(last)
  const move = change === 0 ? '基本持平' : `${change > 0 ? '涨了' : '跌了'} ${Math.abs(change).toFixed(2)}%`
  return {
    symbol,
    bias: change > 0 ? '偏多' : change < 0 ? '偏空' : '中性',
    text: `${symbol.split('/')[0]} 现价 ${price}，近 24 小时${move}。`,
  }
}

export function legacyStructureRule(timestamp: number, rejected: string | null = null): string {
  const angle = LEGACY_ANGLES[Math.floor(timestamp / 600_000) % LEGACY_ANGLES.length]
  return [
    `本条角度：${angle}。写成 2–3 段自然口语，80–180 字，首句直接点出标的和你的观察（最多 1 个 emoji）。`,
    '不要使用“核心数据”“我的判断”“接下来盯两件事”这类固定小标题。',
    '你只有当前 24H 快照：不知道最高价和最低价谁先出现，也没有更早的数据。不得描述盘中先后走势或具体时段，不得与以前对比，不得判断放量或缩量，不得声称突破，不得编造支撑、阻力、主力或 K 线形态；也没有买卖方向和资金流数据，不得判断买盘卖盘、多头空头谁占上风，不得说资金流入流出。没话说就写短，不要凑字数。',
    '你只看得到这一个标的，不得提到其他币，不得说“最活跃”“最大”“全场”这类排名，也不要用“显眼”“亮眼”这类词。change_pct 为正是涨、为负是跌，不得写反。成交额照抄输入里的写法。谈到振幅、价格位置、离高低点的距离时，直接引用输入里算好的“振幅”“价格位置”“离高点”“离低点”，不要自己计算，不要换算成几倍、几毛钱；用口语说出来，不要照抄字段名。',
    '只做客观观察，不给任何操作建议：不要出现低吸、抄底、上车、入场、买入、卖出、加仓、止损、机会这类词，连劝人别抄底也不要写。',
    '全文观点前后一致，不得自相矛盾。',
    ...(rejected ? [`上一稿因“${rejected}”被退回，这次必须避开。`] : []),
  ].join('')
}
