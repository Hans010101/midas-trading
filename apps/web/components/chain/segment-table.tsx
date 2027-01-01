'use client'

/** 环节表:点开一行看依据、跟踪的公司;产业页与板块页共用。 */

import type { ResearchCompany, ResearchSegment } from '@midas/shared'
import type { ReactNode } from 'react'

import { CompanyChips, DataTable, ScoreBar, useText } from './parts'

export function SegmentTable({ rows, lastLabel }: {
  lastLabel: string
  rows: { key: string; segment: ResearchSegment; last: ReactNode; companies: ResearchCompany[] }[]
}) {
  const { t } = useText()
  return (
    <DataTable
      columns={[
        { label: t('环节', 'Segment') }, { label: t('卡的程度', 'Tightness') }, { label: t('集中到什么地步', 'Concentration') },
        { label: t('几家能做', 'Makers') }, { label: t('龙头', 'Leaders') }, { label: lastLabel },
      ]}
      rows={rows.map(({ key, segment, last, companies }) => ({
        key,
        cells: [segment.name, <ScoreBar key="score" score={segment.score} />, segment.con ?? '—', segment.makers ?? '—', segment.leader ?? '—', last],
        detail: segment.evidence || companies.length ? (
          <div className="max-w-4xl space-y-2.5">
            {segment.evidence && <p className="leading-relaxed">{segment.evidence}</p>}
            {companies.length > 0 && <CompanyChips companies={companies} />}
          </div>
        ) : undefined,
      }))}
    />
  )
}
