'use client'

/** 整机拆解图:图上编号与右侧零件一一对应,点零件到它所在的环节。 */

import type { ChainDetail } from '@midas/shared'
import Link from 'next/link'
import { useState, type AnchorHTMLAttributes } from 'react'

import { useRuntimeLocale } from '@/components/i18n/locale-runtime-provider'
import { nameOf, segmentHref } from '@/lib/industry-chain'
import { cn } from '@/lib/utils'

import { Change } from './change'
import { TEARDOWN_ART } from './teardown-art'

/** 本页的环节用原生锚点:Next 的页内 hash 跳转不触发 hashchange,环节不会高亮。 */
function PartLink({ page, to, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { page: string; to: { key: string; index: number } }) {
  const href = segmentHref(to.key, to.index)
  return to.key === page
    ? <a href={href.slice(href.indexOf('#'))} {...props} />
    : <Link href={href} prefetch={false} {...props} />
}

export function Teardown({ data }: { data: ChainDetail }) {
  const { locale } = useRuntimeLocale()
  const [active, setActive] = useState<string | null>(null)
  const drawing = TEARDOWN_ART[data.key]
  const targets = new Map(data.teardown.map((item) => [item.part, item]))
  const parts = drawing?.parts.flatMap((part) => {
    const target = targets.get(part.id)
    return target ? [{ ...part, target }] : []
  }) ?? []
  if (!drawing || !parts.length) return null
  const title = locale === 'en' ? 'Teardown' : '拆解图'
  return (
    <section id="teardown" aria-label={title} className="mt-5 grid items-center gap-x-8 gap-y-3 rounded-lg border border-border bg-surface-card p-4 lg:grid-cols-[3fr_2fr]">
      <svg viewBox={`0 0 ${drawing.width} ${drawing.height}`} role="img" aria-label={`${nameOf(data, locale)} ${title}`} className="mx-auto max-h-[460px] w-full">
        <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-foreground/75">{drawing.art}</g>
        {parts.map((part, index) => (
          <PartLink
            key={part.id}
            page={data.key}
            to={part.target}
            tabIndex={-1}
            onMouseEnter={() => setActive(part.id)}
            onMouseLeave={() => setActive(null)}
            className={cn('origin-center transition-transform [transform-box:fill-box] max-sm:scale-[1.4]', active === part.id && 'scale-125 max-sm:scale-[1.6]')}
          >
            <circle cx={part.x} cy={part.y} r="15" fill="var(--midas-red)" stroke="var(--midas-cream)" strokeWidth="2" />
            <text x={part.x} y={part.y} dy="0.36em" textAnchor="middle" fill="#fff" className="font-mono text-[17px] font-bold">{index + 1}</text>
          </PartLink>
        ))}
      </svg>
      <ol className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-1">
        {parts.map((part, index) => (
          <li key={part.id} className="min-w-0 border-b border-border">
            <PartLink
              page={data.key}
              to={part.target}
              onMouseEnter={() => setActive(part.id)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(part.id)}
              onBlur={() => setActive(null)}
              className={cn('flex min-h-11 items-center gap-3 px-1 py-1 text-[15px]', active === part.id && 'text-midas-red dark:text-midas-red-soft')}
            >
              <span aria-hidden="true" className="w-5 shrink-0 text-right font-mono text-sm font-bold text-midas-red dark:text-midas-red-soft">{index + 1}</span>
              <b className="font-semibold">{part[locale]}</b>
              {part.target.key !== data.key && <span className="min-w-0 truncate text-sm text-muted-foreground">{nameOf(part.target, locale)}</span>}
              <Change value={part.target.today} className="ml-auto shrink-0" />
            </PartLink>
          </li>
        ))}
      </ol>
    </section>
  )
}
