'use client'

import type { IndustryNode } from '@midas/shared'
import Link from 'next/link'

import { useRuntimeDocumentTitle } from '@/hooks/use-runtime-document-title'
import { nameOf } from '@/lib/industry-chain'

import { Breadcrumb, DataTable, ScoreBar, useText } from './parts'

export function NodesPage({ nodes }: { nodes: IndustryNode[] }) {
  const { locale, t } = useText()
  useRuntimeDocumentTitle({ locale, english: 'Key Nodes', chinese: '关键节点' })
  return (
    <>
      <Breadcrumb items={[{ label: t('关键节点', 'Key nodes') }]} />
      <h1 className="mb-4 font-serif text-2xl font-bold sm:text-3xl">{t('关键节点', 'Key nodes')}</h1>
      <DataTable
        columns={[
          { label: t('节点', 'Node') }, { label: t('产业', 'Industry') }, { label: t('卡的程度', 'Tightness') }, { label: t('为什么卡', 'Why it is tight') },
        ]}
        rows={nodes.map((node) => ({
          key: `${node.key}-${node.node}`,
          cells: [
            node.node,
            <Link key="chain" href={`/chain/${node.key}#nodes`} prefetch={false} onClick={(event) => event.stopPropagation()} className="whitespace-nowrap hover:text-midas-red hover:underline">{nameOf(node, locale)}</Link>,
            <ScoreBar key="score" score={node.score} />, <span key="why" className="line-clamp-2">{node.why}</span>,
          ],
          detail: (
            <dl className="grid max-w-5xl gap-x-8 gap-y-2.5 leading-relaxed md:grid-cols-2">
              {[
                [t('为什么卡', 'Why it is tight'), node.why], [t('扩产有多难', 'Barriers to expansion'), node.barrier], [t('需求和价格', 'Demand and price'), node.demand],
                [t('国产进展', 'Localisation'), node.local], [t('会不会被替代', 'Substitution risk'), node.sub],
                [t('先行指标', 'Leading indicators'), node.ti.map((item) => `${item.name} ${item.value}`).join('；')],
              ].filter(([, text]) => text).map(([label, text]) => <div key={label}><dt className="text-[13px] text-muted-foreground">{label}</dt><dd>{text}</dd></div>)}
            </dl>
          ),
        }))}
      />
    </>
  )
}
