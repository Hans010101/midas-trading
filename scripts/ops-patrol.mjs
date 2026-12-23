#!/usr/bin/env node
// Midas Trading 只读巡检：线上健康、数据新鲜度、广场发帖、数据源、CI、D1 体量。
// 用法：node scripts/ops-patrol.mjs        （需本机已登录 wrangler 与 gh）
// 只读：只发 GET 请求和 SELECT 查询，不改任何线上状态。有异常时退出码为 1。
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const API_DIR = path.join(ROOT, 'apps/cloudflare-api')
const ACCOUNT = 'a828bebda1f352216c7d7da425bad17a'
const REPO = 'Hans010101/midas-trading'
const now = Date.now()
const problems = []
const lines = []

function note(ok, label, detail) {
  lines.push(`${ok ? '✓' : '✗'} ${label}：${detail}`)
  if (!ok) problems.push(`${label}：${detail}`)
}

function d1(sql) {
  const out = execFileSync(
    'pnpm',
    ['exec', 'wrangler', 'd1', 'execute', 'midas-trading-db', '--remote', '--json', '--command', sql],
    { cwd: API_DIR, env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: ACCOUNT }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  )
  return JSON.parse(out)[0].results
}

function minutesAgo(ms) {
  return Math.round((now - ms) / 60_000)
}

async function http(url, accept = '*/*') {
  try {
    const res = await fetch(url, { headers: { accept }, signal: AbortSignal.timeout(20_000), redirect: 'manual' })
    return res.status
  } catch {
    return 0
  }
}

// 1. 线上页面与 API
for (const [url, label] of [
  ['https://midastrade.asia/', '首页'],
  ['https://midastrade.asia/cn-market', 'A 股页'],
  ['https://midastrade.asia/crypto-preview', '加密详情页'],
  ['https://midastrade.asia/news', '快讯页'],
  ['https://api.midastrade.asia/health', 'API 健康'],
]) {
  const status = await http(url, 'text/html')
  note(status === 200, label, `HTTP ${status}`)
}

// 2. 定时任务产出的数据新鲜度（分钟）
const fresh = d1(`SELECT
  (SELECT MAX(updated_at) FROM market_overview_quotes) AS quotes,
  (SELECT MIN(updated_at) FROM market_home_boards) AS boards,
  (SELECT MAX(checked_at) FROM industry_feed_snapshots) AS feeds,
  (SELECT MAX(updated_at) FROM econ_events) AS econ`)[0]
for (const [key, label, limit] of [
  ['quotes', '全球行情', 30],
  ['boards', '市场看板', 60],
  ['feeds', '行业快讯', 45],
  ['econ', '财经日历', 24 * 60],
]) {
  const age = minutesAgo(fresh[key])
  note(age <= limit, label, `${age} 分钟前更新（阈值 ${limit}）`)
}

// 3. 币安广场：账号状态与 24 小时发帖
const accounts = d1('SELECT account_key, enabled, circuit_open, failure_count, daily_limit FROM social_automation_accounts')
const posts = new Map(
  d1(`SELECT account_key, COUNT(*) AS n, MAX(created_at) AS last FROM social_dispatches
      WHERE status = 'success' AND created_at > ${now - 86_400_000} GROUP BY account_key`)
    .map((row) => [row.account_key, row]),
)
for (const account of accounts) {
  const row = posts.get(account.account_key)
  const healthy = account.enabled === 1 && account.circuit_open === 0
  note(healthy, `广场 ${account.account_key} 状态`, healthy ? '启用' : `enabled=${account.enabled} circuit_open=${account.circuit_open} failures=${account.failure_count}`)
  const count = row?.n ?? 0
  const lastAge = row ? minutesAgo(row.last) : null
  // 每日上限低的号（如 10 条）偶尔漏一两条不算异常。
  const minimum = Math.min(10, Math.ceil(account.daily_limit * 0.6))
  note(count >= minimum && lastAge !== null && lastAge <= 120, `广场 ${account.account_key} 发帖`, `24h ${count} 条 / 上限 ${account.daily_limit}，最近一条 ${lastAge ?? '—'} 分钟前`)
}

// 4. 内容数据源
const sources = d1(`SELECT source, status, last_success_at, last_error FROM social_source_health`)
const stale = sources.filter((s) => s.status !== 'healthy' && minutesAgo(s.last_success_at ?? 0) > 6 * 60)
note(stale.length === 0, '内容数据源', stale.length
  ? stale.map((s) => `${s.source}（${s.last_error ?? s.status}）`).join('；')
  : `${sources.length} 个源，无超过 6 小时的故障`)

// 5. GitHub Actions 近 24 小时
for (const workflow of ['cloudflare.yml', 'binance-square.yml']) {
  const since = new Date(now - 86_400_000).toISOString().slice(0, 19)
  const runs = JSON.parse(execFileSync('gh', [
    'run', 'list', '-R', REPO, '-w', workflow, '-L', '300', '--created', `>=${since}`,
    '--json', 'conclusion',
  ], { encoding: 'utf8' }))
  const failed = runs.filter((r) => r.conclusion === 'failure').length
  const done = runs.filter((r) => r.conclusion).length
  if (workflow === 'binance-square.yml') {
    note(done >= 20 && failed <= 3, `CI ${workflow}`, `24h 运行 ${done} 次，失败 ${failed} 次`)
    continue
  }
  // 发布流水线看 main 最近一次完成的运行：之前失败、后来修好的不算异常。
  const [latest] = JSON.parse(execFileSync('gh', [
    'run', 'list', '-R', REPO, '-w', workflow, '-b', 'main', '-s', 'completed', '-L', '1',
    '--json', 'conclusion,headSha',
  ], { encoding: 'utf8' }))
  note(latest?.conclusion === 'success', `CI ${workflow}`,
    `main 最近一次 ${latest?.conclusion ?? '无'}（${latest?.headSha?.slice(0, 7) ?? '—'}），24h 失败 ${failed} 次`)
}

// 6. D1 体量
const size = execFileSync('pnpm', ['exec', 'wrangler', 'd1', 'info', 'midas-trading-db'], {
  cwd: API_DIR, env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: ACCOUNT }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
}).match(/database_size\s*│\s*([\d.]+)\s*MB/)
const mb = size ? Number(size[1]) : NaN
note(Number.isFinite(mb) && mb < 400, 'D1 体量', `${Number.isFinite(mb) ? mb : '未知'} MB（免费档单库上限 500 MB）`)

console.log(`Midas Trading 巡检 · ${new Date(now).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}`)
for (const line of lines) console.log(line)
console.log(problems.length ? `\n异常 ${problems.length} 项` : '\n全部正常')
process.exitCode = problems.length ? 1 : 0
