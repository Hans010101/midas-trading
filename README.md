# 点金 Midas · Midas Trading

> 面向 **A 股 / 美股 / 港股 / 加密** 四市场的 AI 原生分析终端。
> **仅虚拟资金交易，永不接真实下单。**

生产地址 https://midastrade.asia ，全部运行在 Cloudflare 002 账户（`a828bebda1f352216c7d7da425bad17a`），
D1 为同账户的 `midas-trading-db`（`a5557522-da75-4ced-b6c7-742bf6b2657b`）。
不要与独立的点金手项目（midastrading.work）混淆。旧 VPS / Docker 时代的代码只保留在只读参考仓库
`Hans010101/midas`，本仓库不再包含任何 Docker、Postgres、ClickHouse 或 VPS 部署内容。

---

## 架构

| 组件 | 位置 | 说明 |
|---|---|---|
| Web Worker `midas-trading` | `apps/web` | Next.js 15 + OpenNext；入口 `worker.ts`（边缘缓存、扫描器拦截、访客计数）；域名 midastrade.asia / www |
| API Worker `midas-trading-api` | `apps/cloudflare-api` | api. / feishu-api.midastrade.asia；Cron `*/5` 与 `2,17,32,47`；放置固定新加坡（`aws:ap-southeast-1`，交易所行情依赖，勿删） |
| D1 `midas-trading-db` | `apps/cloudflare-api/migrations` | 业务数据，CI 自动应用 migrations |
| 币安广场发布器 | `scripts/binance-square-*.mjs` + `.github/workflows/binance-square.yml` | API Cron 触发 workflow_dispatch，账号「点金雷达」「点金 Midas」 |
| 共享类型 | `packages/shared` | |

Web 通过 Service Binding 调 API；`/api-proxy/*` 只放行 `/health`、`/ready`、`/api/v1/*`。
项目边界见 `docs/midas-trading-cloudflare-boundary.md`，数据源见 `docs/data-sources-cloudflare.md`。

---

## 发布

push `main` → GitHub Actions `cloudflare.yml`：

1. 边界检查 → lint → 类型检查 → 测试 → 生产构建
2. D1 migrations → API Worker（`--message` 为 Git SHA）
3. Web Worker
4. 生产冒烟（页面、词典、API/Web 健康、行情与数据源 JSON 验收）

线上版本 = `wrangler deployments list --name midas-trading-api` 的 Message（Git SHA）。

---

## 本地开发

需要 Node.js 20+（CI 用 24）与 pnpm 10.32.1（`corepack enable`）。

```bash
pnpm install --frozen-lockfile
pnpm check:boundary
pnpm lint
pnpm type-check
pnpm test
pnpm build
```

- Web：`pnpm --filter @midas/web dev`。`/api-proxy` 在本地回退到 `API_AUTH_FALLBACK_URL`（默认 `http://localhost:8787`）。
- API：`pnpm --filter @midas-trading/cloudflare-api dev`，本地变量从 `apps/cloudflare-api/.dev.vars.example` 复制为 `.dev.vars`。
- 公开页面检查：`python3 apps/web/scripts/check-public-pages.py`。
- wrangler 登录下有多个账户，命令前设 `CLOUDFLARE_ACCOUNT_ID=a828bebda1f352216c7d7da425bad17a`。

---

## 视觉系统

- 主色 **中国红 #C8102E** · 辅 **帝王金 #B8860B**
- 涨用 **朱红 #DC143C** · 跌用 **墨绿 #0F6E5F**（A 股传统）
- 操作成功用帝王金，**绝不用绿色**（避免与涨跌色冲突）
- 衬线 Noto Serif SC · 正文 Noto Sans SC · 数据 JetBrains Mono
- 白底 + 米白卡 `#FCFCF9` · 米色边 `#F7F6F1`
- 终端交易 UI 不出现「虚拟 / 模拟」字样，虚拟说明只在官网统一做一次

详情见 `docs/decisions/0001-visual-direction.md`。

---

## 红线

- 永不接入真实交易通道
- AI / 策略 / 交易输出必带「仅供参考，不构成投资建议」
- 不在前端塞 API Key
- 新功能不得依赖旧域名、旧 VPS、旧数据库或旧部署流水线

---

## 文档

- `docs/ops-runbook.md` — 运维速查（一键巡检 `node scripts/ops-patrol.mjs`、常见故障）
- `docs/midas-trading-cloudflare-boundary.md` — 项目边界与发布规则
- `docs/data-sources-cloudflare.md` — Cloudflare 数据源矩阵
- `docs/binance-square-operations.md` — 币安广场运营
- `docs/domain-cutover-runbook.md` — 域名切换手册
- `docs/decisions/`、`docs/research/`、`docs/planning/` — 历史决策与调研（含 VPS 时代记录，仅作参考）

---

## License

Private。
