import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

import { isAccountPublishSlot } from '../src/admin-operations'

const at = (h: number, m: number) => h * 60 + m

describe('Binance Square account schedule', () => {
  it('keeps the radar account on ten-minute slots', () => {
    expect(isAccountPublishSlot(at(8, 0), 0, 10)).toBe(true)
    expect(isAccountPublishSlot(at(13, 40), 0, 10)).toBe(true)
    expect(isAccountPublishSlot(at(13, 45), 0, 10)).toBe(false)
    expect(isAccountPublishSlot(at(22, 10), 0, 10)).toBe(false)
  })

  it('spaces the legacy account to ten 90-minute slots a day', () => {
    const slots = []
    for (let minute = 0; minute < 24 * 60; minute += 5) {
      if (isAccountPublishSlot(minute, 5, 90)) slots.push(minute)
    }
    expect(slots.map((m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`)).toEqual([
      '8:05', '9:35', '11:05', '12:35', '14:05', '15:35', '17:05', '18:35', '20:05', '21:35',
    ])
  })

  it('stores the legacy account interval and daily limit', async () => {
    const rows = await env.DB.prepare(
      'SELECT account_key, slot_interval_minutes, daily_limit FROM social_automation_accounts ORDER BY account_key',
    ).all()
    expect(rows.results).toEqual([
      { account_key: 'legacy_midas', slot_interval_minutes: 90, daily_limit: 10 },
      expect.objectContaining({ account_key: 'midas_trading', slot_interval_minutes: 10 }),
    ])
  })
})
