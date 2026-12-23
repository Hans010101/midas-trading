import type { ChainSummary } from '@midas/shared'
import { describe, expect, it } from 'vitest'

import {
  changeText, heatBackground, heatValue, linkedChains, parseCompanyParam, positionsByChain, searchHitHref,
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
