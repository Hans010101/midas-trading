import { getCloudflareContext } from '@opennextjs/cloudflare'
import type { NextRequest } from 'next/server'

import { midasTradingApiFetch } from '@/lib/server/midas-trading-api'
import { isCountableVisit, normalizeHost } from '@/lib/track/beacon-rules'

const VID_COOKIE = 'mid_vid'
const VID_MAX_AGE = 60 * 60 * 24 * 365

function randomVid(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function asOrganization(): string | null {
  try {
    const cf = getCloudflareContext().cf as { asOrganization?: unknown } | undefined
    return typeof cf?.asOrganization === 'string' ? cf.asOrganization : null
  } catch {
    return null
  }
}

function cleanHost(value: unknown, selfHost: string | null): string | null {
  if (typeof value !== 'string' || !value) return null
  const host = normalizeHost(value).slice(0, 120)
  if (!/^[a-z0-9.-]+$/.test(host)) return null
  return selfHost && host === normalizeHost(selfHost) ? null : host
}

/**
 * Browser-side page-view beacon. The browser reports a view only after the page
 * has been visible for a few seconds or the visitor interacted with it, so
 * scanners and fetch-only bots never reach this route.
 */
export async function POST(request: NextRequest) {
  const response = new Response(null, { status: 204 })
  if (request.headers.get('sec-fetch-site') === 'cross-site') return response

  const countable = isCountableVisit({
    userAgent: request.headers.get('user-agent') ?? '',
    asOrganization: asOrganization(),
  })
  if (!countable) return response

  let body: Record<string, unknown> = {}
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    // An empty or malformed body still counts as a plain direct visit.
  }

  let vid = request.cookies.get(VID_COOKIE)?.value
  if (!vid || vid.length < 8) {
    vid = randomVid()
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
    response.headers.append(
      'set-cookie',
      `${VID_COOKIE}=${vid}; Path=/; Max-Age=${VID_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`,
    )
  }

  const refHost = cleanHost(body.ref_host, request.headers.get('host'))
  const utm = typeof body.utm_source === 'string' ? body.utm_source.trim().slice(0, 64) : ''
  await midasTradingApiFetch('/api/v1/track/visit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      visitor_id: vid,
      ...(refHost ? { ref_host: refHost } : {}),
      ...(utm ? { utm_source: utm } : {}),
    }),
  }).catch(() => {
    // Tracking never affects the page.
  })
  return response
}

export const dynamic = 'force-dynamic'
