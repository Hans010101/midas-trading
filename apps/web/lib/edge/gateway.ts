/**
 * Edge gateway in front of the OpenNext worker (see worker.ts).
 *
 * - Turns away vulnerability scanners and probe paths before Next renders anything.
 * - Caches guest HTML in the colo cache for a short time, keyed by deploy version,
 *   so repeated visits and crawlers do not re-render the same page.
 * - Caches resized images from /_next/image (the IMAGES binding does the resizing).
 * - Counts search and AI crawlers, which used to happen in middleware and would
 *   be skipped on a cache hit.
 */
import { classifyCrawler } from '@/lib/track/beacon-rules'

export type EdgeEnv = {
  ASSETS?: Fetcher
  MIDAS_TRADING_API?: Fetcher
  CF_VERSION_METADATA?: { id: string }
}

export type NextHandler = (
  request: Request,
  env: EdgeEnv,
  ctx: ExecutionContext,
) => Promise<Response>

const SCANNER_UA_RE =
  /tlm-audit-scanner|l9scan|leakix|zgrab|masscan|nuclei|sqlmap|nikto|nmap|wpscan|dirbuster|gobuster|feroxbuster|censysinspect|expanseinc|internet-measurement|odin\.io|netsystemsresearch/i

const PROBE_PATH_RE =
  /\.(?:php\d?|aspx?|jsp|cgi|env|git|svn|bak|sql|ini|old|swp)(?:\/|$)|\/(?:wp-(?:admin|content|includes|login)|wordpress|phpmyadmin|pma|xmlrpc|cgi-bin|vendor\/phpunit|actuator|boaform|hnap1|\.git|\.env|\.aws|\.ssh)(?:\/|$)|%5c|\\/i

export function blockReason(url: URL, userAgent: string): 'scanner' | 'probe' | null {
  if (SCANNER_UA_RE.test(userAgent)) return 'scanner'
  if (PROBE_PATH_RE.test(url.pathname)) return 'probe'
  return null
}

const SESSION_COOKIE_RE = /(?:^|;\s*)(?:__Secure-)?(?:authjs|next-auth)\.session-token/

const NO_CACHE_PREFIXES = [
  '/api',
  '/api-proxy',
  '/_next',
  '/cdn-cgi',
  '/account',
  '/settings',
  '/portfolio',
  '/dashboard',
  '/admin',
  '/login',
  '/register',
  '/verify-email',
  '/watchlist',
] as const

const LONG_TTL_PREFIXES = [
  '/academy',
  '/en/academy',
  '/about',
  '/en/about',
  '/research',
  '/privacy',
  '/terms',
  '/risk',
  '/refund',
] as const

const SHORT_TTL_PREFIXES = [
  '/global',
  '/news',
  '/en/news',
  '/crypto',
  '/us',
  '/cn',
  '/hk',
  '/screener',
  '/calendar',
  '/chain',
] as const

function startsWithSegment(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(prefix + '/') || pathname.startsWith(prefix + '-')
}

/** Seconds a guest HTML response may be reused at the edge, or null when it must not be cached. */
export function htmlCacheTtl(request: Request, url: URL): number | null {
  if (request.method !== 'GET') return null
  const headers = request.headers
  if (headers.has('rsc') || headers.has('next-router-prefetch') || headers.has('next-action')) return null
  if (url.searchParams.has('_rsc')) return null
  if (!(headers.get('accept') ?? '').includes('text/html')) return null
  if (SESSION_COOKIE_RE.test(headers.get('cookie') ?? '')) return null
  const path = url.pathname
  if (/\.[a-z0-9]+$/i.test(path)) return null
  if (NO_CACHE_PREFIXES.some((p) => startsWithSegment(path, p))) return null
  if (LONG_TTL_PREFIXES.some((p) => startsWithSegment(path, p))) return 3600
  if (SHORT_TTL_PREFIXES.some((p) => startsWithSegment(path, p))) return 120
  return 300
}

/** Language the server renders in: /en routes, else the NEXT_LOCALE cookie (next-intl). */
export function renderLocale(url: URL, cookie: string | null): 'en' | 'zh' {
  if (url.pathname === '/en' || url.pathname.startsWith('/en/')) return 'en'
  return /(?:^|;\s*)NEXT_LOCALE=en(?:;|$)/.test(cookie ?? '') ? 'en' : 'zh'
}

/** Cache key: same URL without campaign parameters, plus render language and deploy version. */
export function htmlCacheKey(url: URL, version: string, locale: 'en' | 'zh' = 'zh'): Request {
  const key = new URL(url.toString())
  for (const name of [...key.searchParams.keys()]) {
    if (/^utm_|^fbclid$|^gclid$/.test(name)) key.searchParams.delete(name)
  }
  key.searchParams.set('__edge_v', version)
  key.searchParams.set('__edge_l', locale)
  return new Request(key.toString(), { method: 'GET' })
}

export function imageCacheKey(url: URL, accept: string): Request {
  const key = new URL(url.toString())
  const format = accept.includes('image/avif') ? 'avif' : accept.includes('image/webp') ? 'webp' : 'orig'
  key.searchParams.set('__edge_fmt', format)
  return new Request(key.toString(), { method: 'GET' })
}

/** Page-like request that a crawler would fetch (mirrors the old middleware matcher). */
export function isDocumentRequest(request: Request, url: URL): boolean {
  if (request.method !== 'GET') return false
  if (request.headers.has('rsc') || url.searchParams.has('_rsc')) return false
  const path = url.pathname
  return !/^\/(?:api|api-proxy|_next|cdn-cgi)(?:\/|$)/.test(path) && !/\.[a-z0-9]+$/i.test(path)
}

const ORIGIN_CACHE_CONTROL = 'x-edge-origin-cache-control'

// Auth.js middleware attaches these to every guest page. Sign-in never relies on them:
// next-auth/react fetches /api/auth/csrf (which sets the token) and passes callbackUrl.
const AUTH_HOUSEKEEPING_COOKIE_RE = /^(?:__Host-|__Secure-)?authjs\.(?:csrf-token|callback-url)=/

/** Set-Cookie values left after dropping Auth.js housekeeping cookies. */
export function meaningfulSetCookies(headers: Headers): string[] {
  return headers.getSetCookie().filter((cookie) => !AUTH_HOUSEKEEPING_COOKIE_RE.test(cookie))
}

/** Workers' per-colo cache (the DOM CacheStorage type does not know `default`). */
function edgeCache(): Cache {
  return (caches as unknown as { default: Cache }).default
}
const IMAGE_BROWSER_TTL = 60 * 60 * 24 * 31
const IMAGE_EDGE_TTL = 60 * 60 * 24 * 7

function countCrawler(request: Request, env: EdgeEnv, ctx: ExecutionContext, status: number): void {
  if (status >= 300 || !env.MIDAS_TRADING_API) return
  const bot = classifyCrawler(request.headers.get('user-agent') ?? '')
  if (!bot) return
  ctx.waitUntil(
    env.MIDAS_TRADING_API.fetch(
      new Request('https://midas-trading-api.internal/api/v1/track/crawler', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ bot }),
      }),
    ).then(
      (r) => r.body?.cancel(),
      () => undefined,
    ),
  )
}

function withHeader(response: Response, name: string, value: string): Response {
  const copy = new Response(response.body, response)
  copy.headers.set(name, value)
  return copy
}

async function serveImage(
  request: Request,
  url: URL,
  env: EdgeEnv,
  ctx: ExecutionContext,
  next: NextHandler,
): Promise<Response> {
  const cache = edgeCache()
  const key = imageCacheKey(url, request.headers.get('accept') ?? '')
  const hit = await cache.match(key)
  if (hit) return withHeader(hit, 'x-edge-cache', 'HIT')

  let response: Response
  try {
    response = await next(request, env, ctx)
  } catch {
    response = new Response(null, { status: 502 })
  }
  if (!response.ok) {
    // Transformation failed (for example the IMAGES quota): serve the original file.
    const src = url.searchParams.get('url')
    if (src?.startsWith('/') && !src.startsWith('//') && env.ASSETS) {
      return env.ASSETS.fetch(new URL(src, url))
    }
    return response
  }
  if (!(response.headers.get('content-type') ?? '').startsWith('image/')) return response

  const browser = new Response(response.body, response)
  browser.headers.set('cache-control', `public, max-age=${IMAGE_BROWSER_TTL}`)
  const stored = browser.clone()
  stored.headers.set('cache-control', `public, max-age=${IMAGE_EDGE_TTL}`)
  stored.headers.delete('vary')
  ctx.waitUntil(cache.put(key, stored).catch(() => undefined))
  browser.headers.set('x-edge-cache', 'MISS')
  return browser
}

async function serveHtml(
  request: Request,
  url: URL,
  ttl: number,
  env: EdgeEnv,
  ctx: ExecutionContext,
  next: NextHandler,
): Promise<Response> {
  const cache = edgeCache()
  const key = htmlCacheKey(
    url,
    env.CF_VERSION_METADATA?.id ?? 'dev',
    renderLocale(url, request.headers.get('cookie')),
  )
  const hit = await cache.match(key)
  if (hit) {
    countCrawler(request, env, ctx, hit.status)
    const response = new Response(hit.body, hit)
    response.headers.set(
      'cache-control',
      hit.headers.get(ORIGIN_CACHE_CONTROL) ?? 'private, no-cache, no-store, max-age=0, must-revalidate',
    )
    response.headers.delete(ORIGIN_CACHE_CONTROL)
    response.headers.set('x-edge-cache', 'HIT')
    return response
  }

  const response = await next(request, env, ctx)
  countCrawler(request, env, ctx, response.status)
  const cacheable =
    response.status === 200 &&
    (response.headers.get('content-type') ?? '').includes('text/html') &&
    meaningfulSetCookies(response.headers).length === 0
  if (!cacheable) return response

  const browser = new Response(response.body, response)
  browser.headers.delete('set-cookie')
  const stored = browser.clone()
  stored.headers.set(ORIGIN_CACHE_CONTROL, response.headers.get('cache-control') ?? '')
  stored.headers.set('cache-control', `public, max-age=${ttl}`)
  stored.headers.delete('vary')
  ctx.waitUntil(cache.put(key, stored).catch(() => undefined))
  browser.headers.set('x-edge-cache', 'MISS')
  return browser
}

/** Edge TTL a public API response asks for via s-maxage, or null when it is not shareable. */
export function sharedMaxAge(cacheControl: string | null): number | null {
  if (!cacheControl || !/\bpublic\b/i.test(cacheControl)) return null
  const match = cacheControl.match(/s-maxage=(\d+)/i)
  const seconds = match ? Number(match[1]) : NaN
  return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 3600) : null
}

function isGuestApiRequest(request: Request, url: URL): boolean {
  return (
    request.method === 'GET' &&
    url.pathname.startsWith('/api-proxy/api/v1/') &&
    !request.headers.has('authorization') &&
    !SESSION_COOKIE_RE.test(request.headers.get('cookie') ?? '')
  )
}

async function servePublicApi(
  request: Request,
  url: URL,
  env: EdgeEnv,
  ctx: ExecutionContext,
  next: NextHandler,
): Promise<Response> {
  const cache = edgeCache()
  const key = new Request(url.toString(), { method: 'GET' })
  const hit = await cache.match(key)
  if (hit) return withHeader(hit, 'x-edge-cache', 'HIT')

  const response = await next(request, env, ctx)
  const ttl = response.status === 200 ? sharedMaxAge(response.headers.get('cache-control')) : null
  if (ttl === null || response.headers.has('set-cookie')) return response
  const browser = new Response(response.body, response)
  const stored = browser.clone()
  stored.headers.set('cache-control', `public, max-age=${ttl}`)
  stored.headers.delete('vary')
  ctx.waitUntil(cache.put(key, stored).catch(() => undefined))
  browser.headers.set('x-edge-cache', 'MISS')
  return browser
}

export async function handleEdgeRequest(
  request: Request,
  env: EdgeEnv,
  ctx: ExecutionContext,
  next: NextHandler,
): Promise<Response> {
  const url = new URL(request.url)
  const reason = blockReason(url, request.headers.get('user-agent') ?? '')
  if (reason) {
    return new Response('Forbidden', {
      status: 403,
      headers: { 'cache-control': 'no-store', 'x-edge-block': reason },
    })
  }

  if (request.method === 'GET' && url.pathname === '/_next/image') {
    return serveImage(request, url, env, ctx, next)
  }

  if (isGuestApiRequest(request, url) && typeof caches !== 'undefined') {
    return servePublicApi(request, url, env, ctx, next)
  }

  const ttl = htmlCacheTtl(request, url)
  if (ttl !== null && typeof caches !== 'undefined') {
    return serveHtml(request, url, ttl, env, ctx, next)
  }

  const response = await next(request, env, ctx)
  if (isDocumentRequest(request, url)) countCrawler(request, env, ctx, response.status)
  return response
}
