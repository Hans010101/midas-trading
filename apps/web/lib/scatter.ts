/** 散点图的坐标范围与标签避让(纯计算)。 */

export interface ScatterPoint { id: string; name: string; x: number; y: number }

/** 范围取大多数点所在的区间,免得一两个极端值把其余的点挤成一团。 */
export function axisRange(values: number[], floor: number): { min: number; max: number; ticks: number[] } {
  const sorted = [...values].sort((left, right) => left - right)
  const at = (share: number) => sorted[Math.round((sorted.length - 1) * share)]!
  const low = Math.max(floor, Math.min(0, at(0.06)))
  const high = Math.max(10, Math.min(at(0.95), Math.max(60, 3 * at(0.8))))
  const step = [5, 10, 20, 25, 50, 100].find((size) => (high - low) / size <= 6) ?? 200
  const min = Math.floor(low / step) * step
  const max = Math.ceil(high * 1.02 / step) * step
  return { min, max, ticks: Array.from({ length: Math.round((max - min) / step) + 1 }, (_, index) => min + index * step) }
}

type Placed = ScatterPoint & { px: number; py: number; note: string }
type Box = [left: number, top: number, right: number, bottom: number]

/** 先标超出范围的,再标离原点远的;八个方向都放不下就不标。 */
export function placeLabels(
  points: Placed[],
  frame: { left: number; right: number; top: number; bottom: number },
  limit: number,
): { id: string; x: number; y: number; text: string }[] {
  const used: Box[] = points.map(({ px, py }) => [px - 6, py - 6, px + 6, py + 6])
  const order = [...points].sort((left, right) =>
    Number(Boolean(right.note)) - Number(Boolean(left.note))
    || Math.abs(right.x) + Math.abs(right.y) - Math.abs(left.x) - Math.abs(left.y))
  const labels: { id: string; x: number; y: number; text: string }[] = []
  for (const { id, name, px, py, note } of order) {
    if (labels.length >= limit) break
    const text = note ? `${name} ${note}` : name
    const width = [...text].reduce((sum, char) => sum + (char.charCodeAt(0) < 256 ? 7 : 12.2), 0)
    const spots = [
      [px + 9, py - 7], [px - 9 - width, py - 7], [px - width / 2, py - 23], [px - width / 2, py + 9],
      [px - 9 - width, py + 3], [px + 9, py + 3], [px - 9 - width, py - 18], [px + 9, py - 18],
    ] as const
    const spot = spots.find(([x, y]) => x >= frame.left && x + width <= frame.right && y >= frame.top && y + 15 <= frame.bottom
      && !used.some((box) => x < box[2] && x + width > box[0] && y < box[3] && y + 15 > box[1]))
    if (!spot) continue
    used.push([spot[0], spot[1], spot[0] + width, spot[1] + 15])
    labels.push({ id, x: spot[0], y: spot[1] + 12, text })
  }
  return labels
}
