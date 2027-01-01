'use client'

/** 产业链各页共用的小零件。 */

import type { EarningsGrade, IndustrySignal, ResearchCompany, SignalLevel } from '@midas/shared'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { Fragment, useState, type ReactNode } from 'react'

import { useRuntimeLocale } from '@/components/i18n/locale-runtime-provider'
import { companyOf, percentText, richParts } from '@/lib/industry-chain'
import { cn } from '@/lib/utils'

import { openCompany } from './open-company'

export const PANEL = 'min-w-0 rounded-lg border border-border bg-surface-card'
export const ROW_LINK = 'flex min-h-11 w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-surface-subtle focus-visible:bg-surface-subtle focus-visible:outline-none'

export function useText() {
  const { locale } = useRuntimeLocale()
  return { locale, t: (zh: string, en: string) => locale === 'en' ? en : zh }
}

export function Heading({ id, children, extra }: { id?: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="mb-3 mt-7 flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1">
      <h2 id={id} className="scroll-mt-20 border-l-4 border-midas-red pl-2.5 font-serif text-lg font-bold leading-tight">{children}</h2>
      {extra && <div className="ml-auto text-sm text-muted-foreground">{extra}</div>}
    </div>
  )
}

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  const { t } = useText()
  return (
    <nav aria-label={t('位置', 'Breadcrumb')} className="mb-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
      <Link href="/chain" className="py-1.5 text-midas-red hover:underline dark:text-midas-red-soft">{t('产业链追踪', 'Industry tracker')}</Link>
      {items.map((item) => (
        <Fragment key={item.label}>
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
          {item.href
            ? <Link href={item.href} className="py-1.5 text-midas-red hover:underline dark:text-midas-red-soft">{item.label}</Link>
            : <span>{item.label}</span>}
        </Fragment>
      ))}
    </nav>
  )
}

export function Conclusion({ children }: { children: ReactNode }) {
  return <p className="mt-4 rounded-r-lg border-l-4 border-midas-red bg-midas-red/5 px-4 py-3 text-base font-semibold leading-relaxed">{children}</p>
}

export function Percent({ value, className }: { value: number | null | undefined; className?: string }) {
  return (
    <span className={cn('whitespace-nowrap font-mono tabular-nums', value ? (value > 0 ? 'text-up' : 'text-down') : 'text-muted-foreground', className)}>
      {percentText(value)}
    </span>
  )
}

const GRADE: Record<EarningsGrade, { en: string; className: string }> = {
  强劲: { en: 'Strong', className: 'bg-[color-mix(in_srgb,var(--color-up)_12%,transparent)] text-up' },
  稳健: { en: 'Steady', className: 'bg-gold/15 text-[#8F680A] dark:text-gold-soft' },
  分化: { en: 'Mixed', className: 'bg-foreground/10 text-foreground/80' },
  承压: { en: 'Weak', className: 'bg-[color-mix(in_srgb,var(--color-down)_12%,transparent)] text-down' },
}
export const GRADES = Object.keys(GRADE) as EarningsGrade[]
export function gradeText(grade: EarningsGrade, locale: 'zh' | 'en'): string {
  return locale === 'en' ? GRADE[grade].en : grade
}
export function GradeTag({ grade }: { grade: EarningsGrade }) {
  const { locale } = useText()
  return (
    <span className={cn('inline-block shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', GRADE[grade].className)}>
      {gradeText(grade, locale)}
    </span>
  )
}

export function LevelTag({ level }: { level: SignalLevel }) {
  return (
    <span className={cn('inline-block shrink-0 rounded-full px-2 py-0.5 font-mono text-xs font-semibold',
      level === 'P1' ? 'bg-midas-red text-white' : 'bg-foreground/10 text-foreground/80')}
    >
      {level}
    </span>
  )
}

const DIRECTION = {
  good: { zh: '利好', en: 'Positive', className: 'text-up' },
  bad: { zh: '利空', en: 'Negative', className: 'text-down' },
  neutral: { zh: '中性', en: 'Neutral', className: 'text-muted-foreground' },
}
export function directionText(dir: IndustrySignal['dir'], locale: 'zh' | 'en'): string {
  return DIRECTION[dir][locale]
}
export function Direction({ dir }: { dir: IndustrySignal['dir'] }) {
  const { locale } = useText()
  return <span className={cn('shrink-0 whitespace-nowrap font-medium', DIRECTION[dir].className)}>{DIRECTION[dir][locale]}</span>
}

/** 30 分制的卡点分。 */
export function ScoreBar({ score }: { score: number | null }) {
  if (score === null) return <span className="text-muted-foreground">—</span>
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap font-mono tabular-nums">
      <span aria-hidden="true" className="h-1.5 w-14 overflow-hidden rounded-full bg-foreground/10">
        <span className="block h-full rounded-full bg-midas-red" style={{ width: `${(score / 30) * 100}%` }} />
      </span>
      {score}
    </span>
  )
}

export function CompanyButton({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={(event) => { event.stopPropagation(); openCompany(companyOf(id)) }}
      className={cn('text-left hover:text-midas-red hover:underline focus-visible:outline-midas-red', className)}
    >
      {children}
    </button>
  )
}

export function CompanyChips({ companies }: { companies: ResearchCompany[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {companies.map((company) => (
        <li key={company.id}>
          <button
            type="button"
            onClick={() => openCompany(companyOf(company.id))}
            className="min-h-9 rounded-md border border-border bg-background px-2.5 py-1 text-sm hover:border-midas-red focus-visible:outline-midas-red"
          >
            {company.name}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** 表格:窄屏在框内横向滑动。带 detail 的行点开在下方展开。 */
export function DataTable({ columns, rows }: {
  columns: { label: string; right?: boolean }[]
  rows: { key: string; cells: ReactNode[]; detail?: ReactNode }[]
}) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className={cn(PANEL, 'overflow-x-auto')}>
      <table className="w-full min-w-[680px] border-collapse text-sm">
        <thead>
          <tr className="bg-surface-subtle text-[13px] text-muted-foreground">
            {columns.map((column) => (
              <th key={column.label} scope="col" className={cn('whitespace-nowrap px-3 py-2 font-medium', column.right ? 'text-right' : 'text-left')}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const expanded = open === row.key
            const toggle = () => setOpen(expanded ? null : row.key)
            return (
              <Fragment key={row.key}>
                <tr onClick={row.detail ? toggle : undefined} className={cn('border-t border-border align-top', row.detail && 'cursor-pointer hover:bg-surface-subtle')}>
                  {row.cells.map((cell, index) => (
                    <td key={columns[index]!.label} className={cn('px-3 py-2.5', index === 0 && 'whitespace-nowrap font-semibold', columns[index]!.right && 'whitespace-nowrap text-right')}>
                      {index === 0 && row.detail ? (
                        <button type="button" aria-expanded={expanded} className="inline-flex items-center gap-1 text-left">
                          {cell}<ChevronRight aria-hidden="true" className={cn('h-3.5 w-3.5 text-muted-foreground transition-transform', expanded && 'rotate-90')} />
                        </button>
                      ) : cell}
                    </td>
                  ))}
                </tr>
                {expanded && <tr><td colSpan={columns.length} className="bg-surface-subtle px-3 pb-3.5 pt-2">{row.detail}</td></tr>}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function Filter<T extends string>({ label, options, value, onChange }: {
  label: string
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn('min-h-9 rounded-full border px-3.5 py-1 text-sm',
            option.value === value ? 'border-midas-red bg-midas-red font-medium text-white' : 'border-border bg-surface-card hover:border-midas-red')}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Rich({ text }: { text: string }) {
  return (
    <>
      {richParts(text).map((part, index) => {
        if (part.kind === 'break') return <br key={index} />
        if (part.kind === 'text') return <Fragment key={index}>{part.text}</Fragment>
        return <b key={index} className={cn(part.kind === 'up' && 'text-up', part.kind === 'down' && 'text-down')}>{part.text}</b>
      })}
    </>
  )
}

/** 一条信号:有出处的整条可点开原文。 */
export function SignalItem({ signal, chain, date = true }: { signal: IndustrySignal; chain?: string; date?: boolean }) {
  const meta = [date ? signal.date : null, signal.category, chain].filter(Boolean).join(' · ')
  return (
    <div className="flex items-start gap-2.5 px-3.5 py-2.5">
      <LevelTag level={signal.level} />
      <div className="min-w-0 flex-1 text-[15px] leading-relaxed">
        <Direction dir={signal.dir} />{' '}
        {signal.companyId
          ? <CompanyButton id={signal.companyId} className="font-semibold">{signal.company}</CompanyButton>
          : <b className="font-semibold">{signal.company}</b>}
        {' '}
        {signal.url
          ? <a href={signal.url} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-midas-red hover:underline">{signal.event}</a>
          : signal.event}
        <p className="text-[13px] text-muted-foreground">{meta}</p>
      </div>
    </div>
  )
}
