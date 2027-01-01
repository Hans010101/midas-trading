/**
 * 每日清理过期数据，避免 D1 无限增长（免费档单库上限 500 MB）。
 * 每张表每次最多删 BATCH_SIZE × MAX_BATCHES 行，积压会在后续几天内逐步清完。
 */
const DAY = 86_400_000
const BATCH_SIZE = 1_000
const MAX_BATCHES = 5

/** 每天北京时间 04:10–04:14 的那一轮 Cron 执行一次。 */
export function isRetentionSlot(cstMinute: number): boolean {
  return cstMinute >= 4 * 60 + 10 && cstMinute < 4 * 60 + 15
}

function cstDate(timestamp: number): string {
  return new Date(timestamp + 8 * 3_600_000).toISOString().slice(0, 10)
}

type Rule = Readonly<{ table: string; where: string; bind: (now: number) => unknown }>

const RULES: readonly Rule[] = [
  // 广场素材：已处理或已作废的事件留 90 天（入库去重只看 8 小时内的新闻，不受影响）。
  { table: 'social_content_events', where: "status != 'pending' AND ingested_at < ?", bind: (now) => now - 90 * DAY },
  { table: 'social_auto_runs', where: 'created_at < ?', bind: (now) => now - 90 * DAY },
  // 草稿留 180 天；其发帖记录随外键级联删除。
  { table: 'social_drafts', where: 'created_at < ?', bind: (now) => now - 180 * DAY },
  // 站内通知留 180 天；推送投递记录随外键级联删除。
  { table: 'in_app_notifications', where: 'created_at < ?', bind: (now) => now - 180 * DAY },
  // 信号采集：没选中的标题留 30 天（去重只看近两天），选中的长期保留。
  { table: 'board_signal_items', where: "stage != 'signal' AND found_at < ?", bind: (now) => now - 30 * DAY },
  // 访问与爬虫计数留 365 天（后台趋势最多看 90 天）。
  { table: 'web_visit_events', where: 'visit_date < ?', bind: (now) => cstDate(now - 365 * DAY) },
  { table: 'crawler_visit_events', where: 'visit_date < ?', bind: (now) => cstDate(now - 365 * DAY) },
]

export async function pruneExpiredData(env: Env, now = Date.now()): Promise<Record<string, number>> {
  const deleted: Record<string, number> = {}
  for (const rule of RULES) {
    let total = 0
    for (let batch = 0; batch < MAX_BATCHES; batch += 1) {
      const result = await env.DB
        .prepare(
          `DELETE FROM ${rule.table} WHERE rowid IN
             (SELECT rowid FROM ${rule.table} WHERE ${rule.where} LIMIT ${BATCH_SIZE})`,
        )
        .bind(rule.bind(now))
        .run()
      const changes = Number(result.meta.changes ?? 0)
      total += changes
      if (changes < BATCH_SIZE) break
    }
    deleted[rule.table] = total
  }
  console.log(JSON.stringify({ event: 'retention.pruned', deleted }))
  return deleted
}
