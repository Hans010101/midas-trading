import type { ChainSummary, ResearchCompany } from '@midas/shared'
import { describe, expect, it } from 'vitest'

import {
  byListing, changeText, companyOf, divergence, offCore, percentText, richParts, yoyTone, yoyValue, heatBackground, heatValue, linkedChains, parseCompanyParam, positionsByChain, searchHitHref,
} from './industry-chain'

const chain: ChainSummary = {
  key: 'car', name: '整车', nameEn: 'Car', group: 0, today: -8, month: null, year: 0,
  segmentCount: 3, companyCount: 5, bottleneckCount: 2,
}

describe('产业链热度', () => {
  it('按方向取涨跌色并封顶，走全站红绿偏好变量', () => {
    expect(heatBackground(chain, 'today')).toBe('color-mix(in srgb, var(--color-down) 42%, var(--midas-cream))')
    expect(heatBackground({ ...chain, today: 2 }, 'today')).toContain('var(--color-up) 23%')
    expect(heatBackground(chain, 'bottleneck')).toContain('var(--midas-gold)')
  })
  it('无数据或零值不着色', () => {
    expect(heatBackground(chain, 'month')).toBeUndefined()
    expect(heatBackground(chain, 'year')).toBeUndefined()
    expect(heatValue(chain, 'bottleneck')).toBe(2)
  })
})

it('涨跌幅文案', () => {
  expect([1.234, -0.5, 0, 231.6, null].map(changeText)).toEqual(['+1.23%', '-0.50%', '0.00%', '+232%', '—'])
})

it('关联产业不分方向', () => {
  const links = [{ from: 'ore', to: 'car' }, { from: 'car', to: 'road' }, { from: 'ore', to: 'ship' }]
  expect([...linkedChains(links, 'car')]).toEqual(['ore', 'road'])
})

it('个股所在环节按产业合并，保持顺序', () => {
  const at = (key: string, segment: string, index: number) => ({ key, name: key, nameEn: key, stage: 'up' as const, segment, index })
  expect(positionsByChain([at('car', '钢材', 0), at('ship', '船板', 2), at('car', '总装', 5)])
    .map((chain) => [chain.key, chain.positions.map((position) => position.index)])).toEqual([['car', [0, 5]], ['ship', [2]]])
  expect(positionsByChain([])).toEqual([])
})

it('搜索结果链接与公司参数往返', () => {
  expect(searchHitHref({ type: 'company', market: 'hk', symbol: '00700', name: '示例' })).toBe('/chain?company=hk00700')
  expect(searchHitHref({ type: 'chain', key: 'car', name: '整车', nameEn: 'Car' })).toBe('/chain/car')
  expect(searchHitHref({ type: 'segment', key: 'car', name: '整车', nameEn: 'Car', stage: 'up', segment: '钢材', index: 4 }))
    .toBe('/chain/car#segment-4')
  expect(parseCompanyParam('hk00700')).toEqual({ market: 'hk', symbol: '00700' })
  for (const bad of [null, '', 'cn', 'xx600519', 'cn600519/../x']) expect(parseCompanyParam(bad)).toBeNull()
})

describe('研究页', () => {
  const company = (id: string, growth: number | null, year: number | null, net = 10): ResearchCompany => ({
    id, name: id, seg: null, segName: '', sig: null, next: null, year, fin: { r: null, p: null, g: growth, n: net, m: null },
  })

  it('公司 id 与百分比', () => {
    expect(companyOf('gl000660.KS')).toEqual({ market: 'gl', symbol: '000660.KS' })
    expect(parseCompanyParam('gl000660.KS')).toEqual({ market: 'gl', symbol: '000660.KS' })
    expect([12.34, -5, 0, 2345, null].map(percentText)).toEqual(['+12.3%', '-5.0%', '0.0%', '+23倍', '—'])
  })

  it('按上市地分组，空的不列', () => {
    const groups = byListing(['cn600001', 'gl3189.TW', 'glSMHN.DE', 'us1ORE', 'gl000660.KS'].map((id) => ({ id })))
    expect(groups.map((group) => [group.zh, group.companies.length])).toEqual([
      ['中国 A 股', 1], ['美国', 1], ['日本、韩国和中国台湾', 2], ['欧洲和其他', 1],
    ])
  })

  it('业绩与股价背离，亏损和非主业利润不算', () => {
    const { lag, hot } = divergence([
      company('a', 30, -10), company('b', 50, -5), company('loss', 60, -5, -3), company('odd', 60, -5, 150),
      company('c', 5, 80), company('d', 5, 20), company('none', null, 90),
    ])
    expect(lag.map((item) => item.id)).toEqual(['b', 'a'])
    expect(hot.map((item) => item.id)).toEqual(['c'])
    expect(offCore(null)).toBe(false)
  })

  it('财报文字标记与同比', () => {
    expect(richParts('收入 {++5%}，**只是一次性**\n{-−3%}')).toEqual([
      { text: '收入 ', kind: 'text' }, { text: '+5%', kind: 'up' }, { text: '，', kind: 'text' },
      { text: '只是一次性', kind: 'bold' }, { text: '', kind: 'break' }, { text: '−3%', kind: 'down' },
    ])
    expect(['+5%', '亏损收窄', '−3%', '亏损扩大', '持平'].map(yoyTone)).toEqual(['up', 'up', 'down', 'down', null])
    expect(['+5%', '−3%', '+85 倍', '持平', '扭亏'].map(yoyValue)).toEqual([5, -3, 8500, 0, -Infinity])
  })
})
