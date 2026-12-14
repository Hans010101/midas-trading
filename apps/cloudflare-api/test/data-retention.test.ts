import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'

import { isRetentionSlot, pruneExpiredData } from '../src/data-retention'

const DAY = 86_400_000

describe('data retention', () => {
  it('runs once a day in the 04:10 Beijing-time cron slot', () => {
    expect(isRetentionSlot(4 * 60 + 10)).toBe(true)
    expect(isRetentionSlot(4 * 60 + 14)).toBe(true)
    expect(isRetentionSlot(4 * 60 + 15)).toBe(false)
    expect(isRetentionSlot(4 * 60 + 5)).toBe(false)
  })

  it('deletes only expired rows and cascades to dependent records', async () => {
    const now = Date.parse('2026-12-14T00:00:00Z')
    const old = now - 200 * DAY
    const recent = now - 10 * DAY

    const draft = (createdAt: number) => env.DB.prepare(
      `INSERT INTO social_drafts (symbol, bias, tweet_text, created_at) VALUES ('BTC', 'neutral', 'text', ?) RETURNING id`,
    ).bind(createdAt).first<{ id: number }>()
    const oldDraft = await draft(old)
    const newDraft = await draft(recent)
    for (const row of [oldDraft, newDraft]) {
      await env.DB.prepare(
        `INSERT INTO social_dispatches (draft_id, platform, status, source, created_at, updated_at)
         VALUES (?, 'binance_square', 'success', 'auto', ?, ?)`,
      ).bind(row!.id, now, now).run()
    }

    const event = (sourceId: string, status: string, ingestedAt: number) => env.DB.prepare(
      `INSERT INTO social_content_events
        (source, source_id, content_type, title, summary, source_url, status, occurred_at, ingested_at)
       VALUES ('Retention', ?, 'news', 't', 's', 'https://example.com', ?, ?, ?)`,
    ).bind(sourceId, status, ingestedAt, ingestedAt).run()
    await event('old-drafted', 'drafted', old)
    await event('old-pending', 'pending', old)
    await event('new-drafted', 'drafted', recent)

    const visit = (date: string) => env.DB.prepare(
      `INSERT INTO web_visit_events (visitor_id, visit_date, visit_hour, created_at) VALUES ('retention-v', ?, 1, ?)`,
    ).bind(date, now).run()
    await visit('2025-11-01')
    await visit('2026-12-01')

    const deleted = await pruneExpiredData(env, now)

    expect(deleted.social_drafts).toBeGreaterThanOrEqual(1)
    const drafts = await env.DB.prepare('SELECT id FROM social_drafts WHERE id IN (?, ?)')
      .bind(oldDraft!.id, newDraft!.id).all<{ id: number }>()
    expect(drafts.results.map((r) => r.id)).toEqual([newDraft!.id])
    const dispatches = await env.DB.prepare('SELECT draft_id FROM social_dispatches WHERE draft_id IN (?, ?)')
      .bind(oldDraft!.id, newDraft!.id).all<{ draft_id: number }>()
    expect(dispatches.results.map((r) => r.draft_id)).toEqual([newDraft!.id])

    const events = await env.DB.prepare(
      `SELECT source_id FROM social_content_events WHERE source = 'Retention' ORDER BY source_id`,
    ).all<{ source_id: string }>()
    expect(events.results.map((r) => r.source_id)).toEqual(['new-drafted', 'old-pending'])

    const visits = await env.DB.prepare(
      `SELECT visit_date FROM web_visit_events WHERE visitor_id = 'retention-v'`,
    ).all<{ visit_date: string }>()
    expect(visits.results.map((r) => r.visit_date)).toEqual(['2026-12-01'])
  })
})
