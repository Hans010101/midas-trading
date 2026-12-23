# Midas Trading · 运维速查

日常维护只需要这台电脑上的 `gh`（已登录 Hans010101）和 `wrangler`（已登录，账号下有多个 Cloudflare 账户，命令前必须带
`CLOUDFLARE_ACCOUNT_ID=a828bebda1f352216c7d7da425bad17a`）。生产全部在 Cloudflare 与 GitHub Actions 上运行，本机不跑任何后台服务。

## 一键巡检

```bash
node scripts/ops-patrol.mjs
```

只读检查：页面与 API、四类定时数据的新鲜度、两个广场号的状态与 24 小时发帖、内容数据源、CI、D1 体量。退出码 1 表示有异常。

## 系统一览

| 部分 | 运行位置 | 出问题时先看 |
|---|---|---|
| 网站 `midastrade.asia` | Web Worker `midas-trading` | `wrangler tail midas-trading` |
| API `api.midastrade.asia` | API Worker `midas-trading-api`（新加坡放置，勿删） | `wrangler tail midas-trading-api` |
| 行情、看板、快讯、日历刷新 | API Worker Cron `*/5`、`2,17,32,47` | 巡检里的新鲜度；D1 对应表的 `updated_at` |
| 广场发帖 | API Cron 每轮触发 `binance-square.yml` | `gh run list -w binance-square.yml`；表 `social_automation_accounts` |
| 数据库 | D1 `midas-trading-db` | `wrangler d1 info midas-trading-db` |
| 发布 | push `main` → `cloudflare.yml` | `gh run list -w cloudflare.yml` |

## 常用命令

```bash
# 线上版本（Message = Git SHA）
pnpm --filter @midas-trading/cloudflare-api exec wrangler deployments list --name midas-trading-api

# 只读查 D1
pnpm --filter @midas-trading/cloudflare-api exec wrangler d1 execute midas-trading-db --remote --command "SELECT ..."

# 跟踪一次发布
gh run watch <run-id> -R Hans010101/midas-trading --exit-status
```

## 常见故障

| 现象 | 原因与处理 |
|---|---|
| 广场某号不再发帖 | 查 `social_automation_accounts`：`circuit_open=1` 是连续 3 次被币安拒绝后的自动熔断。先查 `last_error`（如 `[30023]` 禁言），确认解除后再恢复 |
| 广场配图 K 线空白 | API Worker 的新加坡放置被去掉，或交易所拒绝出口地区；响应头 `cf-placement` 应含 `SIN` |
| 定时任务取不到合约行情 | 定时任务不受新加坡放置约束，直连 Bybit 会被拒。波动扫描须经 `SELF` 绑定调用本 Worker 的接口；日志事件为 `social.market_scan_failed` |
| 广场 Actions 偶发失败 | 多为装截图浏览器时 apt 源 403，下一轮自动恢复 |
| CoinDesk 显示 429 | 已自动改用行业快讯快照，数据源仍为 healthy |
| CI 在 lint 挂、本地却通过 | turbo 缓存不感知包外文件；本地验证用 `pnpm lint/test/build --force` |

## 本地开发

```bash
pnpm install --frozen-lockfile
pnpm check:boundary && pnpm lint --force && pnpm type-check --force && pnpm test --force && pnpm build --force
```

本地预览：内置浏览器启动 `midas-trading-web`（端口 3125），`/api-proxy` 只读转发线上 API，写请求返回 403。
