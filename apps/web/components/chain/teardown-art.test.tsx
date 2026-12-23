import { expect, it } from 'vitest'

import { TEARDOWN_ART } from './teardown-art'

it.each(Object.entries(TEARDOWN_ART))('%s 拆解图的零件编号唯一、在画面内、互不重叠', (_key, { width, height, parts }) => {
  expect(new Set(parts.map((part) => part.id)).size).toBe(parts.length)
  parts.forEach((part, index) => {
    expect(part.x).toBeGreaterThanOrEqual(20)
    expect(part.x).toBeLessThanOrEqual(width - 20)
    expect(part.y).toBeGreaterThanOrEqual(20)
    expect(part.y).toBeLessThanOrEqual(height - 20)
    for (const other of parts.slice(index + 1)) {
      expect(Math.hypot(part.x - other.x, part.y - other.y)).toBeGreaterThan(32)
    }
  })
})
