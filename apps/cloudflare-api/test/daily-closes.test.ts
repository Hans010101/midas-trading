import { afterEach, expect, it, vi } from 'vitest'

import { fetchDailyCloses, restoreSplits } from '../src/daily-closes'

afterEach(() => vi.unstubAllGlobals())

const at = (day: string) => Date.parse(`${day}T15:00:00+08:00`) / 1_000

it('restores prices before a split only when the source left them unadjusted', () => {
  const split = { date: 3, numerator: 4, denominator: 1 }
  expect(restoreSplits({ times: [1, 2, 3, 4], closes: [80, null, 20, 21] }, [split]).closes).toEqual([20, null, 20, 21])
  // 已经复权，或跳变与拆股比例对不上：不动
  expect(restoreSplits({ times: [1, 3], closes: [20, 21] }, [split]).closes).toEqual([20, 21])
  expect(restoreSplits({ times: [1, 3], closes: [2, 20] }, [split]).closes).toEqual([2, 20])
  expect(restoreSplits({ times: [1, 2], closes: [80, 80] }, [split]).closes).toEqual([80, 80])
  // 25 合 1，合股前停牌
  expect(restoreSplits({ times: [1, 5], closes: [0.1, 2] }, [{ date: 4, numerator: 1, denominator: 25 }]).closes)
    .toEqual([2.5, 2])
})

it('adjusts A-share closes from Sina with its factors', async () => {
  const urls: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: URL | string) => {
    const url = String(input)
    urls.push(url)
    return url.endsWith('/qfq.js')
      ? new Response('var bj920185qfq={"total":2,"data":[{"d":"2026-06-04", "f":"1.0000"},{"d":"1900-01-01", "f":"2.0000"}]}\n/* x */')
      : Response.json([{ day: '2026-06-03', close: '30.000' }, { day: '2026-06-04', close: '16.000' }])
  }))
  expect(await fetchDailyCloses('920185', 'cn')).toEqual({ times: [at('2026-06-03'), at('2026-06-04')], closes: [15, 16] })
  expect(urls.every((url) => url.includes('bj920185'))).toBe(true)
  await fetchDailyCloses('302132', 'cn')
  await fetchDailyCloses('688805', 'cn')
  expect(urls.slice(2).map((url) => /[a-z]{2}\d{6}/u.exec(url)?.[0])).toEqual(['sz302132', 'sz302132', 'sh688805', 'sh688805'])
})

it('rejects A-share closes when the factors are missing', async () => {
  vi.stubGlobal('fetch', vi.fn(async (input: URL | string) => String(input).endsWith('/qfq.js')
    ? new Response('blocked', { status: 403 })
    : Response.json([{ day: '2026-06-04', close: '16.000' }])))
  await expect(fetchDailyCloses('920185', 'cn')).rejects.toThrow('403')
})

it('retries once when Sina answers with an empty body', async () => {
  let calls = 0
  vi.stubGlobal('fetch', vi.fn(async (input: URL | string) => {
    if (String(input).endsWith('/qfq.js')) return new Response('{"d":"1900-01-01", "f":"1.0"}')
    calls += 1
    return calls === 1 ? new Response('') : Response.json([{ day: '2026-06-04', close: '16.000' }])
  }))
  expect((await fetchDailyCloses('920185', 'cn')).closes).toEqual([16])
  expect(calls).toBe(2)
})

it('ignores Yahoo days without trades and applies its split records', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ chart: { result: [{
    timestamp: [1, 2, 3], events: { splits: { 3: { date: 3, numerator: 4, denominator: 1 } } },
    indicators: { quote: [{ close: [80, 80, 20], volume: [5, 0, 5] }] },
  }] } })))
  expect(await fetchDailyCloses('EMBJ', 'us')).toEqual({ times: [1, 2, 3], closes: [20, null, 20] })
})
