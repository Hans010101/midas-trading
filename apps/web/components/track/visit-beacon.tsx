'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

const VISIBLE_MS = 3000
const INTERACTIONS = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const

function looksAutomated(): boolean {
  if (typeof navigator === 'undefined') return true
  return navigator.webdriver === true || /headless/i.test(navigator.userAgent)
}

function externalReferrerHost(): string | null {
  try {
    if (!document.referrer) return null
    const host = new URL(document.referrer).hostname
    return host && host !== location.hostname ? host : null
  } catch {
    return null
  }
}

/**
 * Reports one page view per route after the visitor has actually seen the page:
 * three seconds of visibility or any interaction, whichever comes first.
 */
export function VisitBeacon() {
  const pathname = usePathname()
  const firstView = useRef(true)

  useEffect(() => {
    if (looksAutomated()) return
    const isFirst = firstView.current
    firstView.current = false
    let sent = false
    let visibleFor = 0
    let visibleSince = document.visibilityState === 'visible' ? Date.now() : 0
    let timer: number | undefined

    const send = () => {
      if (sent) return
      sent = true
      cleanup()
      const utm = new URLSearchParams(location.search).get('utm_source')
      const ref = isFirst ? externalReferrerHost() : null
      void fetch('/api/track/visit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...(ref ? { ref_host: ref } : {}),
          ...(utm ? { utm_source: utm } : {}),
        }),
        keepalive: true,
        credentials: 'same-origin',
      }).catch(() => {})
    }

    const schedule = () => {
      window.clearTimeout(timer)
      if (document.visibilityState !== 'visible') return
      timer = window.setTimeout(send, Math.max(0, VISIBLE_MS - visibleFor))
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        visibleSince = Date.now()
        schedule()
      } else {
        if (visibleSince) visibleFor += Date.now() - visibleSince
        visibleSince = 0
        window.clearTimeout(timer)
      }
    }

    function cleanup() {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      for (const type of INTERACTIONS) window.removeEventListener(type, send)
    }

    document.addEventListener('visibilitychange', onVisibility)
    for (const type of INTERACTIONS) window.addEventListener(type, send, { once: true, passive: true })
    schedule()
    return cleanup
  }, [pathname])

  return null
}
