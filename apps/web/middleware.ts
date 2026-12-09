/**
 * Next.js middleware · 路由保护 + 访问埋点(服务端 · 非浏览器 JS)。
 *
 * 路由保护(0006 ADR § 8 + M1 第三波):
 *  - /workbench 匿名可访问(未登录看 K 线 / 缠论 / AI 决策卡)· 需登录操作由组件 useRequireAuth() 弹引导
 *  - /account / /settings / /portfolio / /admin 强制登录;已登录访问 /login·/register → /global
 *
 * 访问埋点(网站访问看板 · PV/UV)★2026-12 起 PV/UV 改由浏览器上报(见 components/track/visit-beacon.tsx),
 *  此处只保留爬虫计数。以下为旧口径说明,留档:
 *  - 页面请求只到 web(Next)容器(Caddy 把 /api 路由到 FastAPI)→ ★只有这层看得到页面访问,
 *    故埋点放此(服务端 Edge · 非浏览器 JS · 关 JS / 拦截不失真)。
 *  - matcher 已天然排除 api / _next / 所有带扩展名的静态资源(js/css/png/woff/map);此处再补:
 *    仅 GET · 非重定向(<300)· 排除已知 bot UA · ★排除 Next 预取请求(见下 Bug B)。
 *  - UV 去重靠匿名 cookie mid_vid(随机 hex · 无个人信息 · 1 年)· 首访下发。
 *  - 性能红线:只读 cookie + 判定;beacon 用 event.waitUntil fire-and-forget(响应返回后后台发,
 *    绝不阻塞页面)→ 内网 POST /track/visit,FastAPI 侧只 bump Redis(O(1))。隐私:只送匿名 vid。
 *
 * ★2026-07-07 两个 P0 修复(流量归因诊断 · 埋点判定纯函数已抽到 lib/track/beacon-rules.ts):
 *  - Bug A(来源污染):自指判断的 selfHost 改用 req.headers.get('host')(Caddy 正确透传 apex),
 *    不再用 req.nextUrl.hostname(standalone 下 = 内网 host → 自指失效 → 站内跳转误记 referral)。
 *  - Bug B(PV 虚高):isPrefetchRequest 认 Next 15 预取头 → 预取请求不计 PV;真软导航照常计。
 */

import { auth } from '@/auth'
import { ACADEMY_ARTICLES, ACADEMY_STAGES } from '@/content/academy/manifest'
import { isCuratedSymbol, isDetailMarket } from '@/lib/seo/detail-symbols'
import { NextResponse } from 'next/server'
import type { NextFetchEvent, NextRequest } from 'next/server'


// /workbench 不在保护列表 · 匿名可访问看图
// /admin:未登录跳登录(仅 UX · 真正边界 = 后端 AdminDep 403,普通用户进页也只看到无权限提示)
const PROTECTED = ['/account', '/settings', '/portfolio', '/dashboard', '/admin']
const AUTH_PAGES = ['/login', '/register']
const articleSlugs = new Set(ACADEMY_ARTICLES.map(({ slug }) => slug))
const stageSlugs = new Set(ACADEMY_STAGES.map(({ slug }) => slug))

// 原路由保护逻辑(auth 包装 · 提供 req.auth)
const runAuth = auth((req) => {
  const url = req.nextUrl
  const isAuthed = !!req.auth

  // 商业会员暂停：历史页面代码保留，但不再提供邀请与兑换入口。
  if (url.pathname.startsWith('/account/invite')) {
    return NextResponse.redirect(
      new URL('/account/membership', req.nextUrl.origin),
    )
  }
  if (url.pathname.startsWith('/admin/redeem-codes')) {
    return NextResponse.redirect(new URL('/admin', req.nextUrl.origin))
  }
  const migratedAdminRoutes = [
    '/admin/users/',
    '/admin/visit-stats',
    '/admin/academy-stats',
    '/admin/weekly-dispatch',
    '/admin/x-tweets',
    '/admin/managed',
    '/admin/intelligent',
    '/admin/support-tickets',
  ]
  if (
    url.pathname.startsWith('/admin/') &&
    !migratedAdminRoutes.some((path) => url.pathname.startsWith(path))
  ) {
    return NextResponse.redirect(new URL('/admin', req.nextUrl.origin))
  }

  const isProtected = PROTECTED.some((p) => url.pathname.startsWith(p))
  const isAuthPage = AUTH_PAGES.some((p) => url.pathname.startsWith(p))

  if (isProtected && !isAuthed) {
    const loginUrl = new URL('/login', req.nextUrl.origin)
    loginUrl.searchParams.set('next', url.pathname + url.search)
    return NextResponse.redirect(loginUrl)
  }

  if (isAuthPage && isAuthed) {
    return NextResponse.redirect(new URL('/global', req.nextUrl.origin))
  }

  const requestHeaders = new Headers(req.headers)
  const english = url.pathname === '/en' || url.pathname.startsWith('/en/')
  requestHeaders.set('x-midas-locale', english ? 'en' : 'zh')
  return NextResponse.next({ request: { headers: requestHeaders } })
})

export default async function middleware(req: NextRequest, event: NextFetchEvent) {
  const host = req.headers.get('host')?.split(':', 1)[0]
  if (host === 'www.midastrade.asia') {
    const url = req.nextUrl.clone()
    url.protocol = 'https:'
    url.hostname = 'midastrade.asia'
    url.port = ''
    return NextResponse.redirect(url, 308)
  }

  // A streamed notFound() arrives after the 200 headers have already been sent.
  const path = req.nextUrl.pathname
  const catalog = path.match(/^\/(?:en\/)?academy\/(article|stage)\/([^/]+)\/?$/)
  const detail = path.match(/^\/(crypto|us|cn|hk)\/([^/]+)\/?$/)
  const entry = catalog ?? detail
  let noindex = /^\/(?:crypto|us|cn|hk)-preview\/?$/.test(path)
  if (entry) {
    const section = entry[1]
    let slug = ''
    try {
      slug = decodeURIComponent(entry[2])
    } catch {
      // Invalid escapes leave the slug empty.
    }
    const valid = isDetailMarket(section)
      ? /^[\p{L}\p{N}^][\p{L}\p{N}^._=:-]*$/u.test(slug)
      : (section === 'stage' ? stageSlugs : articleSlugs).has(slug)
    if (!valid) return NextResponse.rewrite(new URL('/_not-found', req.url), { status: 404 })
    if (isDetailMarket(section)) {
      noindex = !isCuratedSymbol(section, slug)
      if (!noindex && slug !== slug.toUpperCase()) {
        const canonical = req.nextUrl.clone()
        canonical.pathname = '/' + section + '/' + slug.toUpperCase()
        return NextResponse.redirect(canonical, 308)
      }
    }
  }

  const res =
    (await (
      runAuth as unknown as (
        r: NextRequest,
        e: NextFetchEvent,
      ) => Promise<NextResponse | undefined>
    )(req, event)) ?? NextResponse.next()

  if (noindex) res.headers.set('X-Robots-Tag', 'noindex, follow')

  // 访问埋点:爬虫计数在边缘缓存层(worker.ts),人类 PV/UV 由浏览器上报 /api/track/visit。

  return res
}

// 不拦截静态资源 / API 路由 / _next 内部(带扩展名的静态资源由 .*\..* 排除)
export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)',
    '/:market(crypto|us|cn|hk)/:symbol',
    '/academy/:section(article|stage)/:slug',
    '/en/academy/:section(article|stage)/:slug',
  ],
}
