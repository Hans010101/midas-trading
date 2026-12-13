# Midas Trading · Cloudflare 独立项目边界

更新日期：2026-12-13

## 不可变边界

- GitHub `Hans010101/midas-trading` 是本项目唯一写入目标。
- Cloudflare Worker `midas-trading`、API Worker `midas-trading-api` 与 D1
  `midas-trading-db` 是本项目唯一生产运行时。
- `Hans010101/midas` 与其阿里云/VPS/数据库只允许作为产品逻辑和公开数据源实现的只读参考；
  不向该仓库推送、不部署该流水线、不写入其数据库，也不复用 Telegram、飞书等机器人凭证。
- 新功能不得新增对旧域名、旧 VPS、旧数据库或旧部署流水线的依赖。

## 已独立运行

- 账户注册、邮箱验证、邮箱密码登录、Google OAuth、会话与个人资料
- 自选股、学院进度与测验、会员额度、邀请码与兑换码
- A 股 / 美股 / 港股 / 加密市场首页、行情、榜单、筛选器、经济日历与全球概览
- 提醒规则、站内通知、Telegram 与飞书通知配置
- 机器人下单预设
- 客服工单 D1 留档与 Resend 外部通知

## 旧 API 出口（已关闭）

`apps/web/app/api-proxy/[...path]/route.ts` 只把 `/health`、`/ready`、`/api/v1/*` 经
`MIDAS_TRADING_API` Service Binding 转给本项目 API Worker，其余路径一律 404；
不再存在任何回退到旧 API 的出口。旧 VPS / Docker 时代的 `apps/api`、`apps/worker`、`docker/`、
`deploy/` 与运维脚本已于 2026-12-13 从本仓库删除，只在只读参考仓库 `Hans010101/midas` 保留。

## 发布规则

每次 `main` 更新必须依次通过：

1. 独立项目边界检查
2. lint、类型检查、测试与生产构建
3. D1 migration
4. API Worker 部署
5. Web Worker 部署
6. API 自定义域名、API workers.dev 与 Web workers.dev 健康检查
