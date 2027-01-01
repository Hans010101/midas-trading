import { expect, it } from 'vitest'

import { axisRange, placeLabels } from './scatter'

it('坐标范围不被极端值撑开，刻度包含零', () => {
  const { min, max, ticks } = axisRange([-25, -20, 5, 8, 10, 12, 15, 18, 20, 22, 25, 900], -60)
  expect(min).toBeLessThanOrEqual(-20)
  expect(max).toBeLessThan(200)
  expect(ticks[0]).toBe(min)
  expect(ticks.at(-1)).toBe(max)
  expect(ticks).toContain(0)
})

it('标签互不重叠，优先标超出范围的点', () => {
  const frame = { left: 0, right: 400, top: 0, bottom: 300 }
  const points = Array.from({ length: 12 }, (_, index) => ({ id: `p${index}`, name: `公司${index}`, x: index, y: index, px: 200 + index, py: 150 + index, note: '' }))
  points[0]!.note = '+900.0%'
  const labels = placeLabels(points, frame, 16)
  expect(labels[0]).toMatchObject({ id: 'p0', text: '公司0 +900.0%' })
  expect(labels.length).toBeLessThan(points.length)
  for (const [index, label] of labels.entries()) {
    for (const other of labels.slice(index + 1)) {
      expect(Math.abs(label.y - other.y) >= 15 || Math.abs(label.x - other.x) >= 30).toBe(true)
    }
  }
  expect(placeLabels(points, frame, 1)).toHaveLength(1)
})
