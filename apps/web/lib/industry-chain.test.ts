import { expect, it } from 'vitest'

import { boardHref, positionsByChain } from './industry-chain'

it('个股所在环节按产业合并，保持顺序', () => {
  const at = (key: string, segment: string, index: number) => ({ key, name: key, nameEn: key, stage: 'up' as const, segment, index })
  expect(positionsByChain([at('car', '钢材', 0), at('ship', '船板', 2), at('car', '总装', 5)])
    .map((chain) => [chain.key, chain.positions.map((position) => position.index)])).toEqual([['car', [0, 5]], ['ship', [2]]])
  expect(positionsByChain([])).toEqual([])
})

it('看板没有的产业不给链接', () => {
  expect(['cpo', 'semiconductor', 'pcb'].map(boardHref)).toEqual(['/chain/cpo', '/chain/electronics', null])
})
