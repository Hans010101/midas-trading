import { HttpError } from './http'

export type SinaBar = Readonly<{
  /** 日线为 "2026-12-23"；分钟线为该根的结束时间 "2026-12-24 11:30:00"，均为北京时间。 */
  day: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}>

const KLINE_URL =
  'https://vip.stock.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData'
const FACTOR_URL = 'https://finance.sina.com.cn/realstock/company'

function sinaCode(symbol: string): string {
  return `${symbol.startsWith('6') ? 'sh' : symbol.startsWith('92') ? 'bj' : 'sz'}${symbol}`
}

/** 请求较密时新浪偶尔返回空内容，当作失败；重试由调用方决定。 */
async function request(url: URL | string): Promise<string> {
  const response = await fetch(url, {
    headers: { accept: '*/*', 'user-agent': 'Mozilla/5.0 Midas-Trading-Cloudflare/1.0' },
    signal: AbortSignal.timeout(10_000),
  })
  const body = response.ok ? await response.text() : ''
  if (!body) throw new HttpError(503, `新浪行情暂不可用（HTTP ${response.status}）`)
  return body
}

async function fetchRaw(symbol: string, minutes: number, count: number): Promise<SinaBar[]> {
  const url = new URL(KLINE_URL)
  url.search = new URLSearchParams({
    symbol: sinaCode(symbol), scale: String(minutes), ma: 'no', datalen: String(count),
  }).toString()
  // 代码不存在时返回 null
  const rows = JSON.parse(await request(url)) as Record<string, string>[] | null
  return (rows ?? []).map((row) => ({
    day: row.day ?? '',
    open: Number(row.open),
    high: Number(row.high),
    low: Number(row.low),
    close: Number(row.close),
    volume: Number(row.volume) || 0,
  }))
}

/** A 股前复权行情，每组按 minutes（240 为日线）和根数取；新浪原始价不复权，按其复权因子折算。 */
export async function fetchSinaBars(
  symbol: string,
  ...series: [minutes: number, count: number][]
): Promise<SinaBar[][]> {
  const raw = await Promise.all(series.map(([minutes, count]) => fetchRaw(symbol, minutes, count)))
  if (!raw[0]?.length) throw new HttpError(404, '标的不存在')
  // 由近到远排列：每个因子适用于该日及以后，直到上一条的日期。
  const factors = [...(await request(`${FACTOR_URL}/${sinaCode(symbol)}/qfq.js`))
    .matchAll(/"d":\s*"([\d-]{10})",\s*"f":\s*"([\d.]+)"/gu)]
    .map((match) => ({ date: match[1] ?? '', value: Number(match[2]) }))
  if (factors.length === 0) throw new HttpError(503, '新浪复权因子暂不可用')
  return raw.map((bars) => bars.map((bar) => {
    const factor = factors.find((item) => item.date <= bar.day.slice(0, 10))?.value ?? factors.at(-1)?.value ?? 1
    return {
      ...bar, open: bar.open / factor, high: bar.high / factor, low: bar.low / factor, close: bar.close / factor,
    }
  }))
}
