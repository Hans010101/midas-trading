/**
 * 导入产业链结构。研究数据不进公开仓库，由文件写入 D1。
 *
 *   node scripts/import-industry-chains.mjs <chains.json> [--remote]   导入新版本并启用
 *   node scripts/import-industry-chains.mjs <chains.json> --check      只校验
 *   node scripts/import-industry-chains.mjs --activate <版本> [--remote]  切回已有版本
 *
 * 默认写本地 D1；--remote 才写生产库。校验不通过不写入，写入不完整不会启用。
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { parseArgs } from 'node:util'

const API_DIR = path.join(import.meta.dirname, '../apps/cloudflare-api')
// D1 单条语句上限 100 KB；中文每字 3 字节。
const CHUNK = 20_000

export function validate(data) {
  const errors = []
  const keys = new Set(data.chains.map((chain) => chain.key))
  const used = new Set()
  if (keys.size !== data.chains.length) errors.push('产业 key 重复')
  for (const chain of data.chains) {
    if (!/^[a-z0-9-]{1,40}$/.test(chain.key) || ['search', 'company'].includes(chain.key)) errors.push(`${chain.key}: key 不合法`)
    if (!chain.name || !chain.nameEn) errors.push(`${chain.key}: 缺名称`)
    if (!data.groups[chain.group]) errors.push(`${chain.key}: 分组不存在`)
    if (!chain.segments.length) errors.push(`${chain.key}: 没有环节`)
    for (const segment of chain.segments) {
      if (!segment.name || !['up', 'mid', 'down'].includes(segment.stage)) errors.push(`${chain.key}/${segment.name}: 环节不合法`)
      for (const id of segment.companies) {
        used.add(id)
        if (!data.companies[id]) errors.push(`${chain.key}/${segment.name}: 公司 ${id} 没有名称`)
      }
    }
  }
  for (const id of Object.keys(data.companies)) {
    if (!/^(cn\d{6}|hk\d{5}|us[A-Z0-9.-]{1,10})$/.test(id)) errors.push(`${id}: 代码不合法`)
    if (!used.has(id)) errors.push(`${id}: 不在任何环节`)
  }
  for (const link of data.links) {
    if (!keys.has(link.from) || !keys.has(link.to)) errors.push(`关联 ${link.from} → ${link.to}: 产业不存在`)
  }
  for (const [key, parts] of Object.entries(data.teardowns ?? {})) {
    if (!keys.has(key)) errors.push(`拆解图 ${key}: 产业不存在`)
    if (new Set(parts.map((item) => item.part)).size !== parts.length) errors.push(`拆解图 ${key}: 零件重复`)
    for (const { part, chain, segment } of parts) {
      const target = data.chains.find((item) => item.key === chain)
      if (!target?.segments.some((item) => item.name === segment)) errors.push(`拆解图 ${key}/${part}: 环节 ${chain}/${segment} 不存在`)
    }
  }
  return errors
}

function activateSql(version, length) {
  const ready = `version = ${version}` + (length === undefined ? '' : ` AND json_valid(payload_json) AND length(payload_json) = ${length}`)
  return [
    `UPDATE industry_chain_snapshots SET active = 0 WHERE active = 1 AND EXISTS (SELECT 1 FROM industry_chain_snapshots WHERE ${ready});`,
    `UPDATE industry_chain_snapshots SET active = 1 WHERE ${ready};`,
  ]
}

export function importSql(data, version) {
  const payload = Array.from(JSON.stringify(data))
  const statements = [`INSERT INTO industry_chain_snapshots (version, payload_json) VALUES (${version}, '');`]
  for (let start = 0; start < payload.length; start += CHUNK) {
    const text = payload.slice(start, start + CHUNK).join('').replaceAll("'", "''")
    statements.push(`UPDATE industry_chain_snapshots SET payload_json = payload_json || '${text}' WHERE version = ${version};`)
  }
  return [...statements, ...activateSql(version, payload.length)].join('\n')
}

function execute(args, remote) {
  return execFileSync('npx', ['wrangler', 'd1', 'execute', 'midas-trading-db', remote ? '--remote' : '--local', '--yes', ...args], {
    cwd: API_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
  })
}

if (process.argv[1] === import.meta.filename) {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { remote: { type: 'boolean', default: false }, activate: { type: 'string' }, check: { type: 'boolean', default: false } },
  })
  let sql
  let version
  if (values.activate) {
    version = Number(values.activate)
    if (!Number.isSafeInteger(version)) throw new Error('版本号不合法')
    sql = activateSql(version).join('\n')
  } else {
    if (!positionals[0]) throw new Error('缺少数据文件')
    const data = JSON.parse(readFileSync(positionals[0], 'utf8'))
    const errors = validate(data)
    if (errors.length) throw new Error(`校验未通过：\n${errors.join('\n')}`)
    if (values.check) {
      console.log(`校验通过（${data.chains.length} 个产业）`)
      process.exit(0)
    }
    version = Date.now()
    sql = importSql(data, version)
  }
  const directory = mkdtempSync(path.join(tmpdir(), 'industry-chains-'))
  try {
    const file = path.join(directory, 'import.sql')
    writeFileSync(file, sql)
    execute(['--file', file], values.remote)
  } finally {
    rmSync(directory, { recursive: true })
  }
  const [{ results }] = JSON.parse(execute(
    ['--json', '--command', "SELECT version, json_array_length(payload_json, '$.chains') AS chains FROM industry_chain_snapshots WHERE active = 1"],
    values.remote,
  ))
  if (results[0]?.version !== version) throw new Error(`版本 ${version} 未启用，当前仍为 ${results[0]?.version ?? '无'}`)
  console.log(`已启用版本 ${version}（${results[0].chains} 个产业，${values.remote ? '生产' : '本地'}）`)
}
