'use client'

/** 公司散点图:横轴收入增速,纵轴由调用方给。点一下打开公司侧栏。 */

import type { ResearchCompany } from '@midas/shared'
import { useEffect, useRef, useState } from 'react'

import { companyOf, percentText } from '@/lib/industry-chain'
import { axisRange, placeLabels, type ScatterPoint } from '@/lib/scatter'

import { openCompany } from './open-company'
import { Heading, PANEL, useText } from './parts'

const MARGIN = { left: 48, right: 20, top: 12, bottom: 42 }

export function Scatter({ title, companies, y, yLabel }: {
  title: string
  companies: ResearchCompany[]
  y: (company: ResearchCompany) => number | null | undefined
  yLabel: string
}) {
  const { t } = useText()
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(720)
  const [active, setActive] = useState<string | null>(null)
  useEffect(() => {
    const element = box.current
    if (!element) return
    const observer = new ResizeObserver(() => setWidth(Math.max(300, element.clientWidth)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const points = companies.flatMap((company): ScatterPoint[] => {
    const vertical = y(company)
    return company.fin?.g != null && vertical != null ? [{ id: company.id, name: company.name, x: company.fin.g, y: vertical }] : []
  })
  if (points.length < 4) return null

  const height = width < 500 ? 300 : 360
  const horizontal = axisRange(points.map((point) => point.x), -60)
  const vertical = axisRange(points.map((point) => point.y), -70)
  // 少数特别大的值钉在边缘,标签写真实数字。
  const clamp = (value: number, range: typeof horizontal) => Math.max(range.min, Math.min(range.max, value))
  const px = (value: number) => MARGIN.left + (clamp(value, horizontal) - horizontal.min) / (horizontal.max - horizontal.min) * (width - MARGIN.left - MARGIN.right)
  const py = (value: number) => height - MARGIN.bottom - (clamp(value, vertical) - vertical.min) / (vertical.max - vertical.min) * (height - MARGIN.top - MARGIN.bottom)
  const placed = points.map((point) => ({
    ...point,
    px: px(point.x),
    py: py(point.y),
    note: clamp(point.x, horizontal) !== point.x ? percentText(point.x) : clamp(point.y, vertical) !== point.y ? percentText(point.y) : '',
  }))
  const labels = placeLabels(placed, {
    left: MARGIN.left + 2, right: width - MARGIN.right, top: MARGIN.top - 4, bottom: height - MARGIN.bottom,
  }, width < 500 ? 8 : width > 900 ? 26 : 16)
  const hovered = placed.find((point) => point.id === active)

  return (
    <>
      <Heading>{title}</Heading>
      <div className={`${PANEL} relative py-2`}>
        <p className="px-3.5 text-right text-[13px] text-muted-foreground">↑ {yLabel}</p>
        <div ref={box}>
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title} className="block max-w-full text-[12px]">
            {horizontal.ticks.map((tick) => (
              <g key={`x${tick}`}>
                <line x1={px(tick)} x2={px(tick)} y1={MARGIN.top} y2={height - MARGIN.bottom} stroke="currentColor" className={tick === 0 ? 'text-foreground/40' : 'text-foreground/10'} />
                <text x={px(tick)} y={height - MARGIN.bottom + 16} textAnchor="middle" className="fill-muted-foreground">{tick}%</text>
              </g>
            ))}
            {vertical.ticks.map((tick) => (
              <g key={`y${tick}`}>
                <line x1={MARGIN.left} x2={width - MARGIN.right} y1={py(tick)} y2={py(tick)} stroke="currentColor" className={tick === 0 ? 'text-foreground/40' : 'text-foreground/10'} />
                <text x={MARGIN.left - 6} y={py(tick) + 4} textAnchor="end" className="fill-muted-foreground">{tick}%</text>
              </g>
            ))}
            <text x={width - MARGIN.right} y={height - 8} textAnchor="end" className="fill-muted-foreground">{t('收入增速', 'Revenue growth')} →</text>
            {placed.map((point) => (
              <circle key={point.id} cx={point.px} cy={point.py} r={active === point.id ? 7 : 5} fill="var(--midas-red)" fillOpacity={0.8} stroke="var(--midas-cream)" strokeWidth={1.5} />
            ))}
            {labels.map((label) => <text key={label.id} x={label.x} y={label.y} className="pointer-events-none fill-foreground">{label.text}</text>)}
            {placed.map((point) => (
              <circle
                key={point.id}
                cx={point.px}
                cy={point.py}
                r={13}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setActive(point.id)}
                onMouseLeave={() => setActive(null)}
                onClick={() => openCompany(companyOf(point.id))}
              />
            ))}
          </svg>
        </div>
        {hovered && (
          <div
            className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md bg-foreground px-3 py-2 text-[13px] leading-relaxed text-background shadow-lg"
            style={{ left: Math.max(4, Math.min(hovered.px + 14, width - 170)), top: Math.max(4, hovered.py - 24) }}
          >
            <b>{hovered.name}</b><br />
            {t('收入增速', 'Revenue growth')} {percentText(hovered.x)}<br />
            {yLabel} {percentText(hovered.y)}
          </div>
        )}
      </div>
    </>
  )
}
