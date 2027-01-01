/**
 * 导入产业链研究内容。研究数据不进公开仓库，由文件写入 D1。
 *
 *   node scripts/import-industry-research.mjs <research.json> [--remote]  整份覆盖，文件里没有的旧内容会删掉
 *   node scripts/import-industry-research.mjs <research.json> --check     只校验
 *
 * 默认写本地 D1；--remote 才写生产库。校验不通过不写入。
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { parseArgs } from 'node:util'

const API_DIR = path.join(import.meta.dirname, '../apps/cloudflare-api')
// D1 单条语句上限 100 KB，留出语句本身和转义的余量。
const MAX_BYTES = 90_000
const ID = /^(cn\d{6}|hk\d{5}|us[A-Z0-9.-]{1,10}|gl[A-Z0-9.-]{3,12})$/

export function validate(docs) {
  const errors = []
  for (const key of ['companies', 'sectors', 'signals', 'earnings']) if (!docs[key]) errors.push(`缺少 ${key}`)
  if (errors.length) return errors
  const known = new Set(Object.keys(docs.companies))
  for (const id of known) if (!ID.test(id)) errors.push(`${id}: 代码不合法`)
  const placed = docs.sectors.flatMap((sector) => sector.chains)
  if (new Set(placed).size !== placed.length) errors.push('有产业同时归在两个板块')
  for (const [key, doc] of Object.entries(docs)) {
    if (!/^[A-Za-z0-9:.-]{1,60}$/.test(key)) errors.push(`${key}: key 不合法`)
    if (Buffer.byteLength(JSON.stringify(doc)) > MAX_BYTES) errors.push(`${key}: 超过 ${MAX_BYTES} 字节`)
    if (!key.startsWith('theme:')) continue
    if (!placed.includes(key.slice(6))) errors.push(`${key}: 没有归到板块`)
    const inside = (index) => index === null || (index >= 0 && index < doc.segs.length)
    for (const company of doc.cos) {
      if (!known.has(company.id)) errors.push(`${key}: 公司 ${company.id} 没有名称`)
      if (!inside(company.seg)) errors.push(`${key}: 公司 ${company.id} 的环节不存在`)
    }
    if (!doc.map.every((layer) => layer.b.every((box) => box.s.every(inside)))) errors.push(`${key}: 供货图的环节不存在`)
    if (!doc.nodes.every((node) => inside(node.seg))) errors.push(`${key}: 关键节点的环节不存在`)
  }
  for (const signal of docs.signals) {
    if (!/^\d{4}-\d\d-\d\d$/.test(signal.date) || !placed.includes(signal.chain) || !signal.event) errors.push(`信号不合法：${signal.date} ${signal.company}`)
    if (signal.url && !signal.url.startsWith('https://')) errors.push(`信号链接不合法：${signal.url}`)
  }
  for (const row of docs.earnings) if (!docs[`earnings:${row.code}`]) errors.push(`财报 ${row.code} 没有详情`)
  return errors
}

export function importSql(docs, version) {
  return [
    ...Object.entries(docs).map(([key, doc]) =>
      `INSERT OR REPLACE INTO industry_research (key, data_json, updated_at) VALUES ('${key}', '${JSON.stringify(doc).replaceAll("'", "''")}', ${version});`),
    `DELETE FROM industry_research WHERE updated_at < ${version};`,
  ].join('\n')
}

function execute(args, remote) {
  return execFileSync('npx', ['wrangler', 'd1', 'execute', 'midas-trading-db', remote ? '--remote' : '--local', '--yes', ...args], {
    cwd: API_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
  })
}

if (process.argv[1] === import.meta.filename) {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { remote: { type: 'boolean', default: false }, check: { type: 'boolean', default: false } },
  })
  if (!positionals[0]) throw new Error('缺少数据文件')
  const docs = JSON.parse(readFileSync(positionals[0], 'utf8'))
  const errors = validate(docs)
  if (errors.length) throw new Error(`校验未通过：\n${errors.join('\n')}`)
  const total = Object.keys(docs).length
  if (values.check) {
    console.log(`校验通过（${total} 份）`)
    process.exit(0)
  }
  const version = Date.now()
  const directory = mkdtempSync(path.join(tmpdir(), 'industry-research-'))
  try {
    const file = path.join(directory, 'import.sql')
    writeFileSync(file, importSql(docs, version))
    execute(['--file', file], values.remote)
  } finally {
    rmSync(directory, { recursive: true })
  }
  const [{ results }] = JSON.parse(execute(
    ['--json', '--command', `SELECT COUNT(*) AS stored, SUM(updated_at = ${version} AND json_valid(data_json)) AS fresh FROM industry_research`],
    values.remote,
  ))
  if (results[0]?.stored !== total || results[0]?.fresh !== total) throw new Error(`导入不完整：${JSON.stringify(results[0])}，应为 ${total}`)
  console.log(`已导入 ${total} 份研究内容（${values.remote ? '生产' : '本地'}）`)
}
