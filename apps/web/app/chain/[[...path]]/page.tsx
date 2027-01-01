import type { BoardCompanyDetail, BoardEarningsDetail, BoardFirmCard, BoardResearch } from '@midas/shared'
import { dehydrate, HydrationBoundary, QueryClient } from '@tanstack/react-query'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { researchPath } from '@/components/industry-board/api'
import { IndustryBoard } from '@/components/industry-board/board'
import type { Route } from '@/components/industry-board/model'
import { hrefOf, parseRoute } from '@/components/industry-board/route'
import { SECTORS } from '@/components/industry-board/sectors'
import { BoardFrame } from '@/components/industry-board/frame'
import { DEFAULT_OG_IMAGES } from '@/lib/seo/og'
import { loadBoard } from '@/lib/server/industry-board'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ path?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> }
/** 页面标题、简介,和随网页一起送到浏览器的数据(查询键 → 内容)。 */
type Page = { title: string; description: string; index: boolean; data: [key: string[], path: string][] }

async function routeOf({ params, searchParams }: Props): Promise<Route> {
  const [{ path = [] }, query] = await Promise.all([params, searchParams])
  const search = new URLSearchParams(Object.entries(query).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
  const pathname = ['/chain', ...path].join('/')
  const route = parseRoute(pathname, search.toString())
  // 改版前的单个产业页,看板里没有对应的回首页。
  if (!route) return path.length === 1 ? redirect('/chain') : notFound()
  // 「半导体」这类只有一个行业的板块直接进行业页。
  if (route.name === 'sector' && !hrefOf(route).startsWith('/chain/sector/')) redirect(hrefOf(route))
  return route
}

async function required<T>(path: string): Promise<T | null> {
  const data = await loadBoard(path)
  if (data === 'missing') notFound()
  return data as T | null
}

async function describe(route: Route): Promise<Page> {
  const page = (title: string, description: string, data: Page['data'] = [], index = true): Page => ({ title, description, index, data })
  switch (route.name) {
    case 'home': return page('产业链追踪', '43 个行业和主题的产业链：瓶颈环节、关键节点、标的池、最新信号与财报解读。', [[['home'], 'home'], [['earnings'], 'earnings']])
    case 'pool': return page('标的池', '产业链标的池：池内、观察与剔除名单，按总分和涨跌排序。')
    case 'deepList': return page('已深度', '已完成深度研究的产业链与核心结论。')
    case 'signalFlow': return page('产业链信号', '各产业链的订单、扩产、涨价、财报与技术进展，按级别、方向和产业筛选。')
    case 'triggers': return page('失效 / 待复核', '触发失效条件或需要复核的公司。')
    case 'keyNodes': return page('关键节点', '产业链上最卡脖子的环节：瓶颈分、份额格局、池内标的与龙头跟踪。', [[['keyNodeSummary'], 'nodes']])
    case 'allSegments': return page('全部环节', '各产业链全部环节与瓶颈评分。')
    case 'earnings': return page('财报解读', '产业链重点公司最新财报：收入、净利、同比与一句话结论。', [[['earnings'], 'earnings']])
    case 'sector': {
      const items = SECTORS.find((sector) => sector.name === route.key)!.items
      const path = researchPath(items, route.key)
      const research = await required<BoardResearch>(path)
      return page(route.key, research?.sectorCon ?? `${route.key}板块的产业链研究。`, [[['panorama'], 'panorama'], [['research', ...items, route.key], path]])
    }
    case 'chain':
    case 'item': {
      const path = researchPath([route.key])
      const theme = route.name === 'item' ? (await required<BoardResearch>(path))?.themes[0] : undefined
      return page(theme ? `${theme.name}产业链` : '产业链', theme?.text?.con ?? '瓶颈环节、重点公司成绩单、标的池与信号。',
        theme ? [[['research', route.key, ''], path]] : [], route.name === 'item')
    }
    case 'company': {
      const path = `company/${encodeURIComponent(route.code)}`
      const company = (await required<BoardCompanyDetail>(path))?.company
      // 站内其他页面用公司编号（如 cn300750）进来，换成看板的代码。
      if (company && company.code !== route.code) redirect(hrefOf({ name: 'company', code: company.code }))
      return page(company ? `${company.name}（${company.code}）` : '公司', company ? `${company.name}：${company.segment}。` : '产业链公司档案。', [[['company', route.code], path]])
    }
    case 'firmCard': {
      const path = `firm/${encodeURIComponent(route.key)}`
      const firm = await required<BoardFirmCard>(path)
      return page(firm?.name ?? route.key.replace(/^未上市-/, ''), firm?.card?.positioning ?? '企业名片。', [[['firmCard', route.key], path]], false)
    }
    case 'earningsCompany': {
      const path = `earnings/${encodeURIComponent(route.code)}`
      const row = (await required<BoardEarningsDetail>(path))?.rows[0]
      return page(row ? `${row.name}财报解读` : '财报解读',
        row ? `${row.name}（${row.code}）${row.period}财报：收入 ${row.rev}，净利 ${row.profit}。${row.line}。` : '财报解读。', [[['earningsDetail', route.code], path]])
    }
    case 'segment':
    case 'skelSegment': return page('环节档案', '环节的瓶颈评分、份额格局与相关公司。', [], false)
  }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const route = await routeOf(props)
  const { title, description, index } = await describe(route)
  const url = hrefOf(route).split('?')[0]!
  return {
    title,
    description,
    alternates: { canonical: url },
    ...(index ? {} : { robots: { index: false } }),
    openGraph: { images: DEFAULT_OG_IMAGES, title: `${title} · Midas Trading`, url },
  }
}

export default async function Page(props: Props) {
  const { data } = await describe(await routeOf(props))
  const client = new QueryClient()
  await Promise.all(data.map(async ([key, path]) => {
    const content = await loadBoard(path)
    if (content && content !== 'missing') client.setQueryData(['board', ...key], content)
  }))
  return (
    <BoardFrame>
      <HydrationBoundary state={dehydrate(client)}><IndustryBoard /></HydrationBoundary>
    </BoardFrame>
  )
}
