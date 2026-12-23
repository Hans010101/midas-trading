import { describe, expect, it, vi } from 'vitest'

import { yahooPreviousClose, type YahooChart } from '../src/overview'

const at = (iso: string) => Date.parse(iso) / 1_000
const chart = (
  bars: Array<[string, number | null]>, marketTime: string, chartPreviousClose: number,
): YahooChart => ({
  meta: { regularMarketTime: at(marketTime), chartPreviousClose, gmtoffset: 0 },
  timestamp: bars.map(([time]) => at(time)),
  indicators: { quote: [{ close: bars.map(([, close]) => close) }] },
})
const meta = (chartPreviousClose: number): YahooChart => ({ meta: { chartPreviousClose } })

describe('Yahoo previous close', () => {
  it('uses the prior daily bar, not the five-day chart baseline', async () => {
    const fetchChart = vi.fn()
    const daily = chart([
      ['2026-12-18T09:30Z', 24_888], ['2026-12-21T09:30Z', 25_017], ['2026-12-22T09:30Z', 24_746],
    ], '2026-12-22T17:15Z', 23_106)
    expect(await yahooPreviousClose('^IXIC', daily, fetchChart)).toBe(25_017)
    expect(fetchChart).not.toHaveBeenCalled()
  })

  it('still finds the prior bar when the current one is missing', async () => {
    const daily = chart([
      ['2026-12-21T09:00Z', 25_787], ['2026-12-22T09:00Z', null],
    ], '2026-12-22T18:00Z', 25_141)
    expect(await yahooPreviousClose('^GDAXI', daily, vi.fn())).toBe(25_787)
  })

  it('falls back to the one-day chart when yesterday is missing', async () => {
    const daily = chart([
      ['2026-12-21T09:30Z', 22_214], ['2026-12-22T09:30Z', null], ['2026-12-23T09:30Z', 22_777],
    ], '2026-12-23T10:19Z', 21_956)
    expect(await yahooPreviousClose('^HSI', daily, async () => meta(22_230))).toBe(22_230)
  })

  it('uses hourly bars when the one-day chart lags behind too', async () => {
    const daily = chart([
      ['2026-12-18T10:00Z', 8_788.3], ['2026-12-21T10:00Z', 8_875.3],
      ['2026-12-22T10:00Z', null], ['2026-12-23T10:00Z', null],
    ], '2026-12-23T13:15Z', 8_722)
    const hourly = chart([
      ['2026-12-22T15:00Z', 8_877.7], ['2026-12-22T16:00Z', 8_890.6], ['2026-12-23T10:00Z', 8_988.8],
    ], '2026-12-23T13:15Z', 8_722)
    const fetchChart = async (_range: string, interval: string) =>
      interval === '1h' ? hourly : meta(8_788.3)
    expect(await yahooPreviousClose('^AXJO', daily, fetchChart)).toBe(8_890.6)
  })

  it('uses the one-day chart for futures and currencies', async () => {
    const daily = chart([
      ['2026-12-21T00:00Z', 41.9], ['2026-12-22T00:00Z', 40.977], ['2026-12-22T21:25Z', 41.785],
    ], '2026-12-22T21:25Z', 43.3)
    expect(await yahooPreviousClose('SI=F', daily, async () => meta(41.345))).toBe(41.345)
  })
})
