import { env, exports } from 'cloudflare:workers'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { sha256Hex } from '../src/crypto'
import {
  compliant,
  handleAdminOperationsRoute,
  isAutoPublishSlot,
  isAutoPublishTimestamp,
  isSocialIngestSlot,
  runAdminOperationsCron,
} from '../src/admin-operations'

function request(
  path: string,
  options: Readonly<{
    method?: string
    token?: string
    body?: Record<string, unknown>
  }> = {},
): Request {
  const headers = new Headers()
  if (options.token) headers.set('authorization', `Bearer ${options.token}`)
  if (options.body) headers.set('content-type', 'application/json')
  return new Request(`https://api.example.test${path}`, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  })
}

async function createUser(
  email: string,
): Promise<{ id: string; token: string }> {
  const id = crypto.randomUUID()
  const token = `admin-test-${crypto.randomUUID()}`
  const timestamp = Date.now()
  await env.DB.batch([
    env.DB
      .prepare(
        `INSERT INTO users
          (id, email, google_sub, role, age_confirmed, email_verified_at,
           created_at, updated_at)
         VALUES (?, ?, ?, 'user', 1, ?, ?, ?)`,
      )
      .bind(
        id,
        email,
        `google-${id}`,
        timestamp,
        timestamp,
        timestamp,
      ),
    env.DB
      .prepare(
        `INSERT INTO sessions
          (id, user_id, token_hash, expires_at, last_seen_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        id,
        await sha256Hex(token),
        timestamp + 60_000,
        timestamp,
        timestamp,
      ),
  ])
  return { id, token }
}

let owner: Awaited<ReturnType<typeof createUser>>

beforeAll(async () => {
  owner = await createUser('hans.pan.007@gmail.com')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('independent Cloudflare administrator controls', () => {
  it('blocks obvious Binance Square sensitive topics before publishing', () => {
    expect(compliant('民主党与共和党正在讨论博彩条款')).toEqual({
      passed: false,
      reason: '涉及政治或博彩高风险主题',
    })
    expect(compliant('BTC 24 小时成交量放大')).toEqual({ passed: true, reason: null })
    expect(compliant('中性 BTC 新闻', '原始来源 OKX')).toMatchObject({ passed: false })
    expect(compliant('中性 BTC 新闻', '原始来源 Upbit')).toMatchObject({ passed: false })
  })

  it('limits Binance Square publishing opportunities to 08:00-22:00 CST every 10 minutes', () => {
    expect(isAutoPublishSlot(7 * 60 + 40)).toBe(false)
    expect(isAutoPublishSlot(8 * 60)).toBe(true)
    expect(isAutoPublishSlot(8 * 60 + 10)).toBe(true)
    expect(isAutoPublishSlot(8 * 60 + 15)).toBe(false)
    expect(isAutoPublishSlot(8 * 60 + 5)).toBe(false)
    expect(isAutoPublishSlot(22 * 60)).toBe(true)
    expect(isAutoPublishSlot(22 * 60 + 10)).toBe(false)
  })

  it('reserves social publishing timestamps and staggers content ingestion', () => {
    expect(isAutoPublishTimestamp(Date.parse('2026-07-31T00:10:00.000Z'))).toBe(true)
    expect(isAutoPublishTimestamp(Date.parse('2026-07-31T00:15:00.000Z'))).toBe(false)
    expect(isSocialIngestSlot(8 * 60 + 5)).toBe(true)
    expect(isSocialIngestSlot(8 * 60 + 35)).toBe(true)
    expect(isSocialIngestSlot(8 * 60 + 15)).toBe(false)
  })
  it('locks the owner mailbox as an administrator at the database boundary', async () => {
    const row = await env.DB
      .prepare('SELECT role, banned_at FROM users WHERE id = ?')
      .bind(owner.id)
      .first<{ role: string; banned_at: number | null }>()
    expect(row).toEqual({ role: 'admin', banned_at: null })

    await expect(
      env.DB
        .prepare("UPDATE users SET role = 'user' WHERE id = ?")
        .bind(owner.id)
        .run(),
    ).rejects.toThrow('locked administrator cannot be demoted')
  })

  it('enforces 401/403/admin access and exposes operational overview', async () => {
    const member = await createUser(`${crypto.randomUUID()}@example.com`)
    const unauthenticated = await exports.default.fetch(
      request('/api/v1/admin/overview'),
    )
    expect(unauthenticated.status).toBe(401)

    const forbidden = await exports.default.fetch(
      request('/api/v1/admin/overview', { token: member.token }),
    )
    expect(forbidden.status).toBe(403)

    const response = await exports.default.fetch(
      request('/api/v1/admin/overview', { token: owner.token }),
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      total_users: expect.any(Number),
      verified_users: expect.any(Number),
      active_users_7d: expect.any(Number),
      active_sessions: expect.any(Number),
      open_support_tickets: expect.any(Number),
    })
  })

  it('lists users, returns security detail, and protects the locked admin', async () => {
    const list = await exports.default.fetch(
      request('/api/v1/admin/users?page=1&page_size=20', {
        token: owner.token,
      }),
    )
    expect(list.status).toBe(200)
    const listBody = (await list.json()) as {
      items: Array<{ id: string; locked_admin: boolean; role: string }>
    }
    expect(listBody.items).toContainEqual(
      expect.objectContaining({
        id: owner.id,
        locked_admin: true,
        role: 'admin',
      }),
    )

    const detail = await exports.default.fetch(
      request(`/api/v1/admin/users/${owner.id}`, { token: owner.token }),
    )
    await expect(detail.json()).resolves.toMatchObject({
      id: owner.id,
      locked_admin: true,
      active_sessions: expect.any(Number),
      alert_rules_count: expect.any(Number),
      auth_events: expect.any(Array),
      admin_actions: expect.any(Array),
    })

    const banOwner = await exports.default.fetch(
      request(`/api/v1/admin/users/${owner.id}/ban`, {
        method: 'POST',
        token: owner.token,
        body: {},
      }),
    )
    expect(banOwner.status).toBe(409)
  })

  it('bans a user, revokes sessions, and records the admin action', async () => {
    const member = await createUser(`${crypto.randomUUID()}@example.com`)
    const ban = await exports.default.fetch(
      request(`/api/v1/admin/users/${member.id}/ban`, {
        method: 'POST',
        token: owner.token,
        body: { note: 'security test' },
      }),
    )
    expect(ban.status).toBe(200)
    await expect(ban.json()).resolves.toEqual({
      user_id: member.id,
      banned: true,
    })

    const memberMe = await exports.default.fetch(
      request('/api/v1/auth/me', { token: member.token }),
    )
    expect(memberMe.status).toBe(401)

    const detail = await exports.default.fetch(
      request(`/api/v1/admin/users/${member.id}`, { token: owner.token }),
    )
    await expect(detail.json()).resolves.toMatchObject({
      banned: true,
      active_sessions: 0,
      admin_actions: [
        expect.objectContaining({ action: 'user.banned' }),
      ],
    })
  })

  it('lists support tickets and lets an administrator resolve them', async () => {
    const member = await createUser(`${crypto.randomUUID()}@example.com`)
    const created = await env.DB
      .prepare(
        `INSERT INTO support_tickets
          (user_id, contact_email, category, description, image_count, status,
           created_at)
         VALUES (?, ?, 'other', 'Need help', 0, 'open', ?)
         RETURNING id`,
      )
      .bind(member.id, 'help@example.com', Date.now())
      .first<{ id: number }>()
    expect(created).not.toBeNull()

    const list = await exports.default.fetch(
      request('/api/v1/admin/support-tickets?status=open', {
        token: owner.token,
      }),
    )
    expect(list.status).toBe(200)
    await expect(list.json()).resolves.toMatchObject({
      items: [
        expect.objectContaining({
          id: created?.id,
          status: 'open',
          account_email: expect.any(String),
        }),
      ],
    })

    const update = await exports.default.fetch(
      request(`/api/v1/admin/support-tickets/${created?.id}`, {
        method: 'PATCH',
        token: owner.token,
        body: { status: 'resolved' },
      }),
    )
    await expect(update.json()).resolves.toEqual({
      ticket_id: created?.id,
      status: 'resolved',
    })
  })

  it('collects anonymous internal visits and exposes visit/source dashboards', async () => {
    const rejected = await exports.default.fetch(
      request('/api/v1/track/visit', {
        method: 'POST',
        body: { visitor_id: 'external-client' },
      }),
    )
    expect(rejected.status).toBe(403)

    const tracked = await exports.default.fetch(
      new Request('https://midas-trading-api.internal/api/v1/track/visit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          visitor_id: 'anonymous-test-visitor',
          ref_host: 'example.com',
          utm_source: 'newsletter',
        }),
      }),
    )
    expect(tracked.status).toBe(202)
    for (const fields of [
      { ref_host: 'gemini.google.com' }, { ref_host: 'google.com' },
      { ref_host: 'google.com.example.org' }, { utm_source: 'chatgpt.com' },
    ]) {
      const visit = await exports.default.fetch(new Request('https://midas-trading-api.internal/api/v1/track/visit', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ visitor_id: 'referral-test-visitor', ...fields }),
      }))
      expect(visit.status).toBe(202)
    }

    const stats = await exports.default.fetch(
      request('/api/v1/admin/visit-stats?days=7', { token: owner.token }),
    )
    expect(stats.status).toBe(200)
    await expect(stats.json()).resolves.toMatchObject({
      range_days: 7,
      daily: expect.any(Array),
      hourly: expect.arrayContaining([
        expect.objectContaining({ hour: 0 }),
        expect.objectContaining({ hour: 23 }),
      ]),
      cumulative_pv: expect.any(Number),
      cumulative_uv: expect.any(Number),
    })

    const sources = await exports.default.fetch(
      request('/api/v1/admin/source-stats?days=7', { token: owner.token }),
    )
    await expect(sources.json()).resolves.toMatchObject({
      sources: expect.arrayContaining([
        expect.objectContaining({ source: 'utm:newsletter' }),
        expect.objectContaining({ source: 'ai-referral', pv: 2 }),
        expect.objectContaining({ source: 'search-referral', pv: 1 }),
        expect.objectContaining({ source: 'referral', pv: 1 }),
      ]),
      top_referrers: expect.arrayContaining([
        expect.objectContaining({ referrer: 'example.com' }),
      ]),
    })
  })

  it('uploads, schedules, and lists a Cloudflare-native weekly dispatch', async () => {
    const form = new FormData()
    form.set(
      'pdf',
      new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'weekly.pdf', {
        type: 'application/pdf',
      }),
    )
    form.set(
      'md',
      new File(
        [
          '# 市场周报\n## 一句话导语\n保持纪律。\n## 核心结论\n- 波动上升\n## 下周关注\n- BTC',
        ],
        'weekly.md',
        { type: 'text/markdown' },
      ),
    )
    const uploaded = await exports.default.fetch(
      new Request(
        'https://api.example.test/api/v1/admin/weekly-dispatch/upload',
        {
          method: 'POST',
          headers: { authorization: `Bearer ${owner.token}` },
          body: form,
        },
      ),
    )
    expect(uploaded.status).toBe(200)
    const uploadBody = (await uploaded.json()) as { id: number }

    const scheduled = await exports.default.fetch(
      request(
        `/api/v1/admin/weekly-dispatch/${uploadBody.id}/schedule`,
        { method: 'POST', token: owner.token },
      ),
    )
    await expect(scheduled.json()).resolves.toMatchObject({
      id: uploadBody.id,
      status: 'scheduled',
      pdf_filename: 'weekly.pdf',
    })

    const list = await exports.default.fetch(
      request('/api/v1/admin/weekly-dispatch', { token: owner.token }),
    )
    await expect(list.json()).resolves.toMatchObject({
      items: expect.arrayContaining([
        expect.objectContaining({ id: uploadBody.id, status: 'scheduled' }),
      ]),
      next_send_label: expect.any(String),
    })

    const sent = await exports.default.fetch(
      request(
        `/api/v1/admin/weekly-dispatch/${uploadBody.id}/send-now`,
        { method: 'POST', token: owner.token },
      ),
    )
    expect(sent.status).toBe(200)
    await expect(sent.json()).resolves.toMatchObject({
      dispatch_id: uploadBody.id,
      email_sent: 0,
      notify_sent: 0,
      skipped: true,
    })
  })

  it('provides independent social automation and virtual trading control planes', async () => {
    const auto = await exports.default.fetch(
      request('/api/v1/admin/x-auto/status', { token: owner.token }),
    )
    await expect(auto.json()).resolves.toMatchObject({
      enabled: false,
      circuit_open: false,
      accounts: expect.arrayContaining([
        expect.objectContaining({ total_views: expect.any(Number) }),
      ]),
      platforms: expect.arrayContaining([
        expect.objectContaining({ platform: 'binance_square' }),
        expect.objectContaining({ platform: 'x' }),
      ]),
    })

    const managed = await exports.default.fetch(
      request('/api/v1/admin/managed/status', { token: owner.token }),
    )
    await expect(managed.json()).resolves.toMatchObject({
      enabled: false,
      account_ready: true,
      initial_capital: 100000,
      open_positions: 0,
    })

    const toggle = await exports.default.fetch(
      request('/api/v1/admin/managed/toggle', {
        method: 'POST',
        token: owner.token,
        body: { enabled: true },
      }),
    )
    await expect(toggle.json()).resolves.toMatchObject({ enabled: true })

    const params = await exports.default.fetch(
      request('/api/v1/admin/intelligent/strategy-params', {
        token: owner.token,
      }),
    )
    await expect(params.json()).resolves.toMatchObject({
      threshold: 3,
      weights: expect.objectContaining({ macd: 1 }),
      atr_stop_mult: 2,
      atr_tp_mult: 4,
    })
  })

  it('updates one social account daily limit from the admin control plane', async () => {
    try {
      const updated = await exports.default.fetch(
        request('/api/v1/admin/x-auto/daily-limit', {
          method: 'POST',
          token: owner.token,
          body: { account_key: 'legacy_midas', daily_limit: 100 },
        }),
      )
      expect(updated.status).toBe(200)
      await expect(updated.json()).resolves.toMatchObject({
        accounts: expect.arrayContaining([
          expect.objectContaining({ account_key: 'legacy_midas', daily_limit: 100 }),
        ]),
      })

      const invalid = await exports.default.fetch(
        request('/api/v1/admin/x-auto/daily-limit', {
          method: 'POST',
          token: owner.token,
          body: { account_key: 'legacy_midas', daily_limit: 101 },
        }),
      )
      expect(invalid.status).toBe(422)
    } finally {
      await env.DB
        .prepare(
          `UPDATE social_automation_accounts SET daily_limit = 50
           WHERE account_key = 'legacy_midas'`,
        )
        .run()
    }
  })

  it.each([['Coinbase', 'Kraken'], ['Upbit', '업비트']])('rechecks old approved drafts before manual publishing: %s / %s', async (sourceBrand, postBrand) => {
    const event = await env.DB.prepare(
      `INSERT INTO social_content_events
        (source,source_id,content_type,title,summary,source_url,symbols_json,score,occurred_at,ingested_at)
       VALUES ('PANews',?,'news','生态更新',?,'https://example.com/news','[]',80,?,?)
       RETURNING id`,
    ).bind(crypto.randomUUID(), `${sourceBrand} 项目新进展`, Date.now(), Date.now()).first<{ id: number }>()
    const upstream = vi.fn()
    vi.stubGlobal('fetch', upstream)
    for (const account of ['midas_trading', 'legacy_midas']) {
      const draft = await env.DB.prepare(
        `INSERT INTO social_drafts
          (symbol,bias,tweet_text,compliance_passed,status,auto_drafted,has_url,gen_style,provider,model,source_event_id,account_key,created_at)
         VALUES ('BTC/USDT','中性','生态更新',1,'draft',0,0,'default','test','test',?, ?,?) RETURNING id`,
      ).bind(account === 'midas_trading' ? event!.id : null, account, Date.now()).first<{ id: number }>()
      if (account === 'legacy_midas') {
        await env.DB.prepare('UPDATE social_drafts SET tweet_text = ? WHERE id = ?')
          .bind(`${postBrand} 生态更新`, draft!.id).run()
      }
      await expect(handleAdminOperationsRoute(
        request(`/api/v1/admin/x-tweets/${draft!.id}/publish`, {
          method: 'POST', token: owner.token, body: { platform: 'binance_square' },
        }),
        { ...env, BINANCE_SQUARE_PUBLISH_MODE: 'github', GITHUB_PUBLISH_TOKEN: 'test-token' } as Env,
        'test-competitor-policy',
      )).rejects.toMatchObject({ status: 409, message: '发布策略过滤：涉及 OKX、Coinbase、Kraken、Upbit 或关联项目' })
      expect(await env.DB.prepare('SELECT compliance_passed,status FROM social_drafts WHERE id = ?')
        .bind(draft!.id).first()).toEqual({ compliance_passed: 0, status: 'failed' })
    }
    expect(upstream).not.toHaveBeenCalled()
  })

  it('publishes an approved social draft to Binance Square and records the ledger', async () => {
    const timestamp = Date.now()
    const draft = await env.DB
      .prepare(
        `INSERT INTO social_drafts
          (symbol, bias, tweet_text, compliance_passed, status, auto_drafted,
           has_url, gen_style, provider, model, created_at)
         VALUES ('BTC/USDT', '中性', 'BTC 市场结构联调内容', 1, 'draft', 0,
                 0, 'default', 'technical-rules', 'test', ?)
         RETURNING id`,
      )
      .bind(timestamp)
      .first<{ id: number }>()
    expect(draft).not.toBeNull()
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({
      code: '000000',
      success: true,
      data: {
        id: 'square-test-1',
        shareLink: 'https://www.binance.com/square/post/square-test-1',
      },
    })))

    const response = await exports.default.fetch(
      request(`/api/v1/admin/x-tweets/${draft!.id}/publish`, {
        method: 'POST',
        token: owner.token,
        body: { platform: 'binance_square' },
      }),
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      platform: 'binance_square',
      status: 'success',
      url: 'https://www.binance.com/square/post/square-test-1',
    })
    await expect(
      env.DB
        .prepare(
          `SELECT status, source, url FROM social_dispatches
           WHERE draft_id = ? AND platform = 'binance_square'`,
        )
        .bind(draft!.id)
        .first(),
    ).resolves.toMatchObject({
      status: 'success',
      source: 'manual',
      url: 'https://www.binance.com/square/post/square-test-1',
    })
  })

  it('queues an explicit Binance publish when production uses the GitHub executor', async () => {
    const timestamp = Date.now()
    await env.DB
      .prepare("UPDATE social_dispatches SET updated_at = 0 WHERE status = 'success'")
      .run()
    const draft = await env.DB
      .prepare(
        `INSERT INTO social_drafts
          (symbol, bias, tweet_text, compliance_passed, status, auto_drafted,
           has_url, gen_style, provider, model, created_at)
         VALUES ('BTC/USDT', '中性', 'BTC 人工队列联调内容', 1, 'failed', 0,
                 0, 'default', 'technical-rules', 'test', ?)
         RETURNING id`,
      )
      .bind(timestamp)
      .first<{ id: number }>()
    expect(draft).not.toBeNull()
    const upstream = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', upstream)

    const githubEnv = {
      ...env,
      BINANCE_SQUARE_PUBLISH_MODE: 'github',
      GITHUB_PUBLISH_TOKEN: 'github-test-token',
    } as unknown as Env
    const response = await handleAdminOperationsRoute(
      request(`/api/v1/admin/x-tweets/${draft!.id}/publish`, {
        method: 'POST',
        token: owner.token,
        body: { platform: 'binance_square' },
      }),
      githubEnv,
      crypto.randomUUID(),
    )
    expect(response?.status).toBe(200)
    await expect(response!.json()).resolves.toMatchObject({
      platform: 'binance_square',
      status: 'pending',
      message: '已进入币安广场独立发布队列',
      url: null,
    })
    expect(upstream).toHaveBeenCalledOnce()
    expect(upstream).toHaveBeenCalledWith(
      'https://api.github.com/repos/Hans010101/midas-trading/actions/workflows/binance-square.yml/dispatches',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          authorization: 'Bearer github-test-token',
        }),
        body: JSON.stringify({ ref: 'main' }),
      }),
    )
    await expect(
      env.DB
        .prepare(
          `SELECT sd.status, sd.source, d.status AS draft_status
           FROM social_dispatches sd
           JOIN social_drafts d ON d.id = sd.draft_id
           WHERE sd.draft_id = ? AND sd.platform = 'binance_square'`,
        )
        .bind(draft!.id)
        .first(),
    ).resolves.toMatchObject({
      status: 'pending',
      source: 'manual',
      draft_status: 'draft',
    })
  })

  it('records a failed dispatch when the GitHub publisher cannot be woken', async () => {
    const timestamp = Date.now()
    const draft = await env.DB
      .prepare(
        `INSERT INTO social_drafts
          (symbol, bias, tweet_text, compliance_passed, status, auto_drafted,
           has_url, gen_style, provider, model, created_at)
         VALUES ('BNB/USDT', '中性', 'BNB 独立发布器失败联调内容', 1, 'draft', 0,
                 0, 'default', 'technical-rules', 'test', ?)
         RETURNING id`,
      )
      .bind(timestamp)
      .first<{ id: number }>()
    vi.stubGlobal('fetch', vi.fn(async () => new Response('upstream unavailable', {
      status: 503,
    })))
    const githubEnv = {
      ...env,
      BINANCE_SQUARE_PUBLISH_MODE: 'github',
      GITHUB_PUBLISH_TOKEN: 'github-test-token',
    } as unknown as Env

    const response = await handleAdminOperationsRoute(
      request(`/api/v1/admin/x-tweets/${draft!.id}/publish`, {
        method: 'POST',
        token: owner.token,
        body: { platform: 'binance_square' },
      }),
      githubEnv,
      crypto.randomUUID(),
    )

    expect(response?.status).toBe(200)
    await expect(response!.json()).resolves.toMatchObject({
      platform: 'binance_square',
      status: 'failed',
      message: expect.stringContaining('HTTP 503'),
    })
    await expect(
      env.DB
        .prepare(
          `SELECT status, error FROM social_dispatches
           WHERE draft_id = ? AND platform = 'binance_square'`,
        )
        .bind(draft!.id)
        .first(),
    ).resolves.toMatchObject({
      status: 'failed',
      error: expect.stringContaining('HTTP 503'),
    })
  })

  it('releases a Binance Square dispatch after ten minutes without a result', async () => {
    const timestamp = Date.now()
    const draft = await env.DB
      .prepare(
        `INSERT INTO social_drafts
          (symbol, bias, tweet_text, compliance_passed, status, auto_drafted,
           has_url, gen_style, provider, model, created_at)
         VALUES ('SOL/USDT', '中性', 'SOL 超时发布联调内容', 1, 'draft', 0,
                 0, 'default', 'technical-rules', 'test', ?)
         RETURNING id`,
      )
      .bind(timestamp)
      .first<{ id: number }>()
    await env.DB
      .prepare(
        `INSERT INTO social_dispatches
          (draft_id, platform, source, status, created_at, updated_at)
         VALUES (?, 'binance_square', 'manual', 'pending', ?, ?)`,
      )
      .bind(draft!.id, timestamp - 11 * 60_000, timestamp - 11 * 60_000)
      .run()

    const response = await exports.default.fetch(
      request('/api/v1/admin/x-tweets', { token: owner.token }),
    )

    expect(response.status).toBe(200)
    await expect(
      env.DB
        .prepare(
          `SELECT status, error FROM social_dispatches
           WHERE draft_id = ? AND platform = 'binance_square'`,
        )
        .bind(draft!.id)
        .first(),
    ).resolves.toMatchObject({
      status: 'failed',
      error: '独立发布器等待超过 10 分钟，已自动释放，可重新发布',
    })
  })

  it('runs one claimed Binance Square auto slot and never duplicates it', async () => {
    const scheduledAt = Date.parse('2026-07-29T07:00:00.000Z')
    await env.DB.batch([
      env.DB
        .prepare(
          `UPDATE social_automation_accounts
           SET enabled = 1, circuit_open = 0, platform_checked = 1,
               failure_count = 0, last_error = NULL, updated_at = ?
           WHERE account_key = 'midas_trading'`,
        )
        .bind(scheduledAt),
      env.DB
        .prepare(
          `INSERT INTO social_drafts
            (symbol, bias, tweet_text, compliance_passed, status, auto_drafted,
             has_url, gen_style, provider, model, created_at)
           VALUES ('ETH/USDT', '中性', 'ETH 自动发布联调内容', 1, 'draft', 1,
                   0, 'default', 'technical-rules', 'test', ?)`,
        )
        .bind(scheduledAt),
      env.DB.prepare('UPDATE social_dispatches SET updated_at = 0'),
    ])
    const upstream = vi.fn(async () => Response.json({
      code: '000000',
      success: true,
      data: {
        id: 'square-auto-1',
        shareLink: 'https://www.binance.com/square/post/square-auto-1',
      },
    }))
    vi.stubGlobal('fetch', upstream)

    await runAdminOperationsCron(env, scheduledAt)
    await runAdminOperationsCron(env, scheduledAt)

    expect(upstream).toHaveBeenCalledOnce()
    await expect(
      env.DB
        .prepare(
          `SELECT status, draft_id, dispatch_id FROM social_auto_runs
          WHERE slot = 'midas_trading:2026-07-29T15:00'`,
        )
        .first(),
    ).resolves.toMatchObject({
      status: 'success',
      draft_id: expect.any(Number),
      dispatch_id: expect.any(Number),
    })
    await env.DB
      .prepare(
        `UPDATE social_automation_accounts
         SET enabled = 0, platform_checked = 0 WHERE account_key = 'midas_trading'`,
      )
      .run()
  })

  it('treats a temporarily unavailable candidate as a skipped slot, not a circuit failure', async () => {
    const scheduledAt = Date.parse('2026-07-30T10:00:00.000Z')
    vi.useFakeTimers()
    vi.setSystemTime(scheduledAt)
    try {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM social_auto_runs'),
        env.DB.prepare('UPDATE social_drafts SET auto_drafted = 0'),
        env.DB.prepare("UPDATE social_content_events SET status = 'drafted'"),
        env.DB
          .prepare(
            `UPDATE social_automation_accounts
             SET enabled = 1, circuit_open = 0, platform_checked = 1,
                 failure_count = 0, last_error = NULL, updated_at = ?
             WHERE account_key = 'midas_trading'`,
          )
          .bind(scheduledAt),
        env.DB
          .prepare(
            `INSERT OR REPLACE INTO market_overview_quotes
              (symbol, market, name, category, unit, quoted_at, last_point,
               prev_close, change_point, change_pct, source, updated_at)
             VALUES ('ETH/USDT', 'crypto', 'ETH', 'crypto', 'price', ?,
                     3200, 3100, 100, 3.22, 'kraken', ?)`,
          )
          .bind(scheduledAt, scheduledAt),
      ])
      const recent = await env.DB
        .prepare(
          `INSERT INTO social_drafts
            (symbol, bias, tweet_text, compliance_passed, status, auto_drafted,
             has_url, gen_style, provider, model, created_at)
           VALUES ('ETH/USDT', '中性', 'ETH 最近已发布内容', 1, 'published', 0,
                   0, 'default', 'technical-rules', 'test', ?)
           RETURNING id`,
        )
        .bind(scheduledAt)
        .first<{ id: number }>()
      await env.DB
        .prepare(
          `INSERT INTO social_dispatches
            (draft_id, platform, source, status, created_at, updated_at)
           VALUES (?, 'binance_square', 'auto', 'success', ?, ?)`,
        )
        .bind(recent!.id, scheduledAt, scheduledAt)
        .run()
      vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))

      await runAdminOperationsCron(env, scheduledAt)

      await expect(
        env.DB
          .prepare(
            `SELECT status, error FROM social_auto_runs
             WHERE slot = 'midas_trading:2026-07-30T18:00'`,
          )
          .first(),
      ).resolves.toMatchObject({
        status: 'skipped',
        error: '当前暂无符合发布间隔的合规草稿，等待下一时段',
      })
      await expect(
        env.DB
          .prepare(
            `SELECT enabled, circuit_open, failure_count, last_error
             FROM social_automation_accounts WHERE account_key = 'midas_trading'`,
          )
          .first(),
      ).resolves.toMatchObject({
        enabled: 1,
        circuit_open: 0,
        failure_count: 0,
        last_error: null,
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('skips the slot without a failure when only stale fallback prices exist', async () => {
    const scheduledAt = Date.parse('2026-07-30T10:00:00.000Z')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(scheduledAt)
    try {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM social_auto_runs'),
        env.DB.prepare('UPDATE social_drafts SET auto_drafted = 0'),
        env.DB.prepare("UPDATE social_content_events SET status = 'drafted'"),
        env.DB.prepare('UPDATE social_dispatches SET updated_at = 0'),
        env.DB
          .prepare("UPDATE market_overview_quotes SET quoted_at = ? WHERE category = 'crypto'")
          .bind(scheduledAt - 31 * 60_000),
        env.DB
          .prepare(
            `UPDATE social_automation_accounts
             SET enabled = 1, circuit_open = 0, platform_checked = 1,
                 failure_count = 0, last_error = NULL
             WHERE account_key = 'midas_trading'`,
          ),
      ])
      vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))

      await runAdminOperationsCron(env, scheduledAt)

      await expect(
        env.DB
          .prepare("SELECT status FROM social_auto_runs WHERE slot = 'midas_trading:2026-07-30T18:00'")
          .first(),
      ).resolves.toEqual({ status: 'skipped' })
      await expect(
        env.DB
          .prepare("SELECT failure_count FROM social_automation_accounts WHERE account_key = 'midas_trading'")
          .first(),
      ).resolves.toEqual({ failure_count: 0 })
    } finally {
      vi.useRealTimers()
    }
  }, 15_000)

  it('moves to the next market after a chart-quality failure', async () => {
    const scheduledAt = Date.parse('2026-07-30T10:00:00.000Z')
    vi.useFakeTimers()
    vi.setSystemTime(scheduledAt)
    try {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM social_auto_runs'),
        env.DB.prepare('UPDATE social_drafts SET auto_drafted = 0'),
        env.DB.prepare("UPDATE social_content_events SET status = 'drafted'"),
        env.DB.prepare('UPDATE social_dispatches SET updated_at = 0'),
        env.DB
          .prepare(
            `UPDATE social_automation_accounts
             SET enabled = 1, circuit_open = 0, platform_checked = 1,
                 failure_count = 0, last_error = NULL, updated_at = ?
             WHERE account_key = 'midas_trading'`,
          )
          .bind(scheduledAt),
        env.DB
          .prepare(
            `INSERT OR REPLACE INTO market_overview_quotes
              (symbol, market, name, category, unit, quoted_at, last_point,
               prev_close, change_point, change_pct, source, updated_at)
             VALUES ('ETH/USDT', 'crypto', 'ETH', 'crypto', 'price', ?,
                     3200, 3000, 200, 20, 'kraken', ?),
                    ('BTC/USDT', 'crypto', 'BTC', 'crypto', 'price', ?,
                     80000, 79000, 1000, 10, 'kraken', ?)`,
          )
          .bind(scheduledAt, scheduledAt, scheduledAt, scheduledAt),
      ])
      const failed = await env.DB
        .prepare(
          `INSERT INTO social_drafts
            (symbol, bias, tweet_text, compliance_passed, compliance_reason,
             status, auto_drafted, has_url, gen_style, provider, model,
             content_type, account_key, created_at)
           VALUES ('ETH/USDT', '中性', 'ETH 图表失败内容', 0,
                   '质检未通过：K 线有效数据不足（1/30）', 'failed', 1, 0,
                   'default', 'technical-rules', 'test', 'market_analysis',
                   'midas_trading', ?)
           RETURNING id`,
        )
        .bind(scheduledAt - 60_000)
        .first<{ id: number }>()
      await env.DB
        .prepare(
          `INSERT INTO social_dispatches
            (draft_id, platform, source, status, error, account_key, created_at, updated_at)
           VALUES (?, 'binance_square', 'auto', 'failed',
                   '质检未通过：K 线有效数据不足（1/30）', 'midas_trading', ?, ?)`,
        )
        .bind(failed!.id, scheduledAt - 60_000, scheduledAt - 60_000)
        .run()
      await env.DB
        .prepare(
          `INSERT INTO social_drafts
            (symbol, bias, tweet_text, compliance_passed, status, auto_drafted,
             has_url, gen_style, provider, model, content_type, account_key, created_at)
           VALUES ('ETH/USDT', '中性', 'ETH 重复候选', 1, 'draft', 1, 0,
                   'default', 'technical-rules', 'test', 'market_analysis',
                   'midas_trading', ?)`,
        )
        .bind(scheduledAt - 30_000)
        .run()
      vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) =>
        String(input).includes('/pgc/openApi/content/add')
          ? Response.json({
              code: '000000',
              success: true,
              data: { id: 'square-next-market' },
            })
          : new Response('', { status: 503 }),
      ))

      await runAdminOperationsCron(env, scheduledAt)

      await expect(
        env.DB
          .prepare(
            `SELECT symbol, status FROM social_drafts
             WHERE account_key = 'midas_trading' AND auto_drafted = 1
               AND created_at >= ?
             ORDER BY created_at DESC LIMIT 1`,
          )
          .bind(scheduledAt)
          .first(),
      ).resolves.toMatchObject({ symbol: 'BTC/USDT', status: 'published' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('opens the automatic publishing circuit after three consecutive failures', async () => {
    const firstSlot = Date.parse('2026-07-30T07:00:00.000Z')
    await env.DB.batch([
      env.DB
        .prepare(
          `UPDATE social_automation_accounts
           SET enabled = 1, circuit_open = 0, platform_checked = 1,
               failure_count = 0, last_error = NULL, updated_at = ?
           WHERE account_key = 'midas_trading'`,
        )
        .bind(firstSlot),
      env.DB
        .prepare(
          `INSERT INTO social_drafts
            (symbol, bias, tweet_text, compliance_passed, status, auto_drafted,
             has_url, gen_style, provider, model, created_at)
           VALUES ('SOL/USDT', '中性', 'SOL 自动发布失败熔断测试', 1, 'draft', 1,
                   0, 'default', 'technical-rules', 'test', ?)`,
        )
        .bind(firstSlot),
      env.DB.prepare('UPDATE social_dispatches SET updated_at = 0'),
    ])
    const upstream = vi.fn(async () => Response.json({
      code: '20002',
      message: 'content rejected',
    }, { status: 400 }))
    vi.stubGlobal('fetch', upstream)

    await runAdminOperationsCron(env, firstSlot)
    await runAdminOperationsCron(env, firstSlot + 10 * 60_000)
    await runAdminOperationsCron(env, firstSlot + 20 * 60_000)

    expect(upstream).toHaveBeenCalledTimes(3)
    await expect(
      env.DB
        .prepare(
          `SELECT enabled, circuit_open, failure_count, last_error
           FROM social_automation_accounts WHERE account_key = 'midas_trading'`,
        )
        .first(),
    ).resolves.toMatchObject({
      enabled: 0,
      circuit_open: 1,
      failure_count: 3,
      last_error: expect.stringContaining('20002'),
    })
  })
})
