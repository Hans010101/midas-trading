import { describe, expect, it } from 'vitest'

import {
  blockReason,
  htmlCacheKey,
  htmlCacheTtl,
  isDocumentRequest,
  meaningfulSetCookies,
  renderLocale,
  sharedMaxAge,
} from './gateway'

const page = (path: string, headers: Record<string, string> = {}) => {
  const url = new URL(path, 'https://midastrade.asia')
  return {
    url,
    request: new Request(url, { headers: { accept: 'text/html,application/xhtml+xml', ...headers } }),
  }
}

describe('blockReason', () => {
  const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/158.0.0.0 Safari/537.36'

  it('turns away scanners and probe paths', () => {
    expect(blockReason(new URL('https://midastrade.asia/'), 'TLM-Audit-Scanner/2.0')).toBe('scanner')
    expect(blockReason(new URL('https://midastrade.asia/wp-login.php'), chrome)).toBe('probe')
    expect(blockReason(new URL('https://midastrade.asia/.env'), chrome)).toBe('probe')
    expect(blockReason(new URL('https://midastrade.asia/global%5C'), chrome)).toBe('probe')
  })

  it('lets browsers, search and AI crawlers through', () => {
    expect(blockReason(new URL('https://midastrade.asia/us/AAPL'), chrome)).toBeNull()
    expect(blockReason(new URL('https://midastrade.asia/llms.txt'), 'Claude-SearchBot/1.0')).toBeNull()
    expect(
      blockReason(new URL('https://midastrade.asia/.well-known/security.txt'), 'Googlebot/2.1'),
    ).toBeNull()
  })
})

describe('htmlCacheTtl', () => {
  it('caches guest pages by section', () => {
    const article = page('/academy/article/C1-1')
    expect(htmlCacheTtl(article.request, article.url)).toBe(3600)
    const detail = page('/us/AAPL')
    expect(htmlCacheTtl(detail.request, detail.url)).toBe(120)
    const market = page('/crypto-market')
    expect(htmlCacheTtl(market.request, market.url)).toBe(120)
    const home = page('/')
    expect(htmlCacheTtl(home.request, home.url)).toBe(300)
  })

  it('never caches signed-in, private, RSC or non-HTML requests', () => {
    const signedIn = page('/us/AAPL', { cookie: 'mid_vid=x; __Secure-authjs.session-token=abc' })
    expect(htmlCacheTtl(signedIn.request, signedIn.url)).toBeNull()
    const account = page('/account/profile')
    expect(htmlCacheTtl(account.request, account.url)).toBeNull()
    const login = page('/login')
    expect(htmlCacheTtl(login.request, login.url)).toBeNull()
    const rsc = page('/us/AAPL', { rsc: '1' })
    expect(htmlCacheTtl(rsc.request, rsc.url)).toBeNull()
    const flight = page('/us/AAPL?_rsc=abc')
    expect(htmlCacheTtl(flight.request, flight.url)).toBeNull()
    const json = page('/us/AAPL', { accept: 'application/json' })
    expect(htmlCacheTtl(json.request, json.url)).toBeNull()
    const asset = page('/sitemap.xml')
    expect(htmlCacheTtl(asset.request, asset.url)).toBeNull()
    const user = page('/users')
    expect(htmlCacheTtl(user.request, user.url)).toBe(300)
  })
})

describe('htmlCacheKey', () => {
  it('drops campaign parameters and pins the deploy version', () => {
    const key = htmlCacheKey(new URL('https://midastrade.asia/news?utm_source=x&page=2'), 'v1')
    expect(key.url).toBe('https://midastrade.asia/news?page=2&__edge_v=v1&__edge_l=zh')
  })
})

describe('renderLocale', () => {
  it('follows /en routes, then the NEXT_LOCALE cookie', () => {
    expect(renderLocale(new URL('https://midastrade.asia/en/academy'), null)).toBe('en')
    expect(renderLocale(new URL('https://midastrade.asia/cn-market'), 'a=1; NEXT_LOCALE=en')).toBe('en')
    expect(renderLocale(new URL('https://midastrade.asia/cn-market'), 'NEXT_LOCALE=zh')).toBe('zh')
    expect(renderLocale(new URL('https://midastrade.asia/cn-market'), null)).toBe('zh')
  })
})

describe('isDocumentRequest', () => {
  it('matches page loads only', () => {
    const doc = page('/academy')
    expect(isDocumentRequest(doc.request, doc.url)).toBe(true)
    const api = page('/api-proxy/api/v1/market/kline')
    expect(isDocumentRequest(api.request, api.url)).toBe(false)
    const asset = page('/_next/static/chunks/a.js')
    expect(isDocumentRequest(asset.request, asset.url)).toBe(false)
  })
})

describe('sharedMaxAge', () => {
  it('reads s-maxage from public responses only', () => {
    expect(sharedMaxAge('public, max-age=15, s-maxage=60')).toBe(60)
    expect(sharedMaxAge('public, max-age=60, s-maxage=86400')).toBe(3600)
    expect(sharedMaxAge('private, max-age=300')).toBeNull()
    expect(sharedMaxAge('no-store')).toBeNull()
    expect(sharedMaxAge('public, max-age=60')).toBeNull()
    expect(sharedMaxAge(null)).toBeNull()
  })
})

describe('meaningfulSetCookies', () => {
  it('ignores Auth.js housekeeping cookies only', () => {
    const headers = new Headers()
    headers.append('set-cookie', '__Host-authjs.csrf-token=abc; Path=/; HttpOnly; Secure')
    headers.append('set-cookie', '__Secure-authjs.callback-url=https%3A%2F%2Fmidastrade.asia; Path=/')
    expect(meaningfulSetCookies(headers)).toEqual([])
    headers.append('set-cookie', '__Secure-authjs.session-token=xyz; Path=/')
    expect(meaningfulSetCookies(headers)).toHaveLength(1)
  })
})
