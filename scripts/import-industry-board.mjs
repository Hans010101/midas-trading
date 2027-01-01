/**
 * 导入产业链看板内容。研究数据不进公开仓库，由文件写入 D1。
 *
 *   node scripts/import-industry-board.mjs <board.json> [--remote]  整份覆盖看板内容
 *   node scripts/import-industry-board.mjs <board.json> --check     只校验
 *
 * 默认写本地 D1；--remote 才写生产库。校验不通过不写入。
 * 行业和主题涨跌（live:indices）由网站每天更新，只在还没有时写入初始值。
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { parseArgs } from 'node:util'

const API_DIR = path.join(import.meta.dirname, '../apps/cloudflare-api')
// D1 单条语句上限 100 KB；按最长的三字节汉字算，每段 24,000 字也放得下。
const CHUNK = 24_000
const MAX_BYTES = 90_000
const ID = /^(cn\d{6}|hk\d{5}|us[A-Z0-9.-]{1,10}|gl[A-Z0-9.-]{3,12})$/
const PAGES = ['home', 'browse', 'panorama', 'skeleton', 'nodes', 'search', 'earnings', 'quotes', 'sectors']
// 只在研究底稿里留存、看板从不显示的字段，不能随内容公开。
const PRIVATE = ['coverage', 'valuation_source', 'share_source', 'prosperity_note', 'index_basis', 'meta']

export function validate(docs) {
  const errors = []
  for (const key of [...PAGES, 'companies', 'indices']) if (!docs[key]) errors.push(`缺少 ${key}`)
  if (errors.length) return errors
  const need = (key) => { if (!docs[key]) errors.push(`缺少 ${key}`) }
  for (const id of Object.keys(docs.companies)) if (!ID.test(id)) errors.push(`${id}: 代码不合法`)
  for (const key of Object.keys(docs)) if (/[#$'\n]/u.test(key)) errors.push(`${key}: 名称不合法`)
  for (const { code } of docs.browse.companies) {
    need(`company:${code}`)
    if (!docs.companies[docs.quotes[code]?.[0]]) errors.push(`${code}: 没有对应的站内公司`)
  }
  for (const { key } of docs.panorama.items) need(`research:${key}`)
  for (const { id } of docs.nodes.nodes) need(`node:${id}`)
  for (const { code } of docs.earnings.rows) need(`earnings:${code}`)
  for (const signal of docs.browse.signals) {
    if (!/^\d{4}-\d\d-\d\d$/u.test(signal.date)) errors.push(`信号日期不合法：${signal.company} ${signal.date}`)
    if (signal.url && !/^https?:\/\//u.test(signal.url)) errors.push(`信号链接不合法：${signal.url}`)
  }
  const text = JSON.stringify(docs)
  for (const field of PRIVATE) if (text.includes(`"${field}":`)) errors.push(`含有不公开的字段 ${field}`)
  return errors
}

/** 每份内容切成几段，读取时按编号拼回。 */
export function boardRows(docs) {
  return Object.entries(docs).filter(([key]) => key !== 'companies' && key !== 'indices').flatMap(([key, doc]) => {
    const text = JSON.stringify(doc)
    return Array.from({ length: Math.ceil(text.length / CHUNK) }, (_, index) =>
      [`board:${key}#${String(index).padStart(3, '0')}`, JSON.stringify(text.slice(index * CHUNK, (index + 1) * CHUNK))])
  })
}

const quote = (text) => `'${text.replaceAll("'", "''")}'`

export function importSql(docs, version) {
  const insert = (key, json, conflict = 'REPLACE') =>
    `INSERT OR ${conflict} INTO industry_research (key, data_json, updated_at) VALUES (${quote(key)}, ${quote(json)}, ${version});`
  const statements = [
    ...boardRows(docs).map(([key, json]) => insert(key, json)),
    insert('companies', JSON.stringify(docs.companies)),
    insert('live:indices', JSON.stringify(docs.indices), 'IGNORE'),
    `DELETE FROM industry_research WHERE key >= 'board:' AND key < 'board;' AND updated_at < ${version};`,
  ]
  const long = statements.find((statement) => Buffer.byteLength(statement) > MAX_BYTES)
  if (long) throw new Error(`单条语句超过 ${MAX_BYTES} 字节：${long.slice(0, 120)}`)
  return statements.join('\n')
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
  const version = Date.now()
  const sql = importSql(docs, version)
  const total = boardRows(docs).length
  if (values.check) {
    console.log(`校验通过（${Object.keys(docs).length} 份，${total} 段）`)
    process.exit(0)
  }
  const directory = mkdtempSync(path.join(tmpdir(), 'industry-board-'))
  try {
    const file = path.join(directory, 'import.sql')
    writeFileSync(file, sql)
    execute(['--file', file], values.remote)
  } finally {
    rmSync(directory, { recursive: true })
  }
  const [{ results }] = JSON.parse(execute(
    ['--json', '--command', `SELECT COUNT(*) AS stored, SUM(updated_at = ${version} AND json_valid(data_json)) AS fresh FROM industry_research WHERE key >= 'board:' AND key < 'board;'`],
    values.remote,
  ))
  if (results[0]?.stored !== total || results[0]?.fresh !== total) throw new Error(`导入不完整：${JSON.stringify(results[0])}，应为 ${total}`)
  console.log(`已导入 ${Object.keys(docs).length} 份看板内容（${values.remote ? '生产' : '本地'}）`)
}
