# Midas Trading · Cloudflare 数据源矩阵

更新日期：2026-12-23

本项目只读参考旧 `midas` 的数据字段、周期、时区和降级经验，不调用旧项目 API，
也不写入旧项目数据库。数据采集与缓存全部运行在 Midas Trading 自己的 Cloudflare
Worker 和 D1 中。

| 数据域 | 主源 | 备用/降级 | 缓存与说明 |
| --- | --- | --- | --- |
| 加密现货 K 线 | OKX 公共现货蜡烛图 | Kraken 公共现货 OHLC | 无需 API Key；返回真实 source 和 data_as_of |
| 加密永续 K 线 | OKX 公共 USDT Swap 蜡烛图 | Kraken Futures 公共 Trade Candles | 覆盖 AGLD 等 Kraken Spot 不支持的标的 |
| 加密永续行情与衍生指标 | Kraken Futures tickers / analytics | 字段不可得时明确返回 unavailable_fields | 不伪造多空比、资金费率或持仓量 |
| 加密全市场总览 | CoinGecko `/global` | CoinPaprika → CoinLore `/global` | 总市值、24h 成交额、BTC/ETH 市占率；Cloudflare 出口受限时逐级自动切换 |
| 恐慌贪婪指数 | Alternative.me FGI | 失败时标记不可用 | 不再使用固定 0 占位 |
| 美股 K 线 | Yahoo Finance query1 chart | Yahoo Finance query2 chart | 支持分钟、小时、日、周周期 |
| 美股看板 | Nasdaq screener | 新浪批量报价（沿用上一份快照的名单与行业） | Nasdaq 自 2026-12-17 起返回 520；备用源不会发现新上市股票 |
| 港股看板 | 新浪港股列表（成交额前 900 只） | D1 最近成功快照 | 开盘前成交额清零时沿用上一份快照 |
| 产业链看板内容 | `scripts/import-industry-board.mjs` 导入 D1 | 重新导入上一份数据包 | 研究数据不进仓库；股价、市值、涨跌在读取时换成最新 |
| 行业和主题涨跌 | 申万一级行业指数（swsresearch）、中证主题指数（中证官网）、国证主题指数（新浪） | D1 上一次结果 | 交易日 16 点后分批更新；数字资产、AI 生物制药没有指数，取所含公司中位数 |
| 产业链信号采集（试跑，不对外显示） | 东方财富公告和个股新闻、港交所公告、雅虎财经个股订阅、英文行业媒体 RSS、站内快讯 | 单个来源失败不影响其他来源 | 新加坡时间 8–21 点每小时一轮，夜里 0、3、6 点各一轮，站内快讯每 15 分钟匹配一次；Workers AI 初筛加复核，写入 `board_signal_items` |
| 个股所在产业 | `scripts/import-industry-chains.mjs` 导入 D1 | `--activate <版本>` 切回旧版 | 只用于个股页「所在产业链」 |
| 产业链近 1 月/近 1 年 | Yahoo Finance spark（按公司批量） | D1 上一次结果 | 三地收盘后分批更新 |
| A 股 K 线 | Yahoo Finance 沪深映射 | Yahoo Finance query2 | Worker 侧避免引入仅适合常驻 Python 的 AKShare |
| 港股 K 线 | Yahoo Finance `.HK` 映射 | Yahoo Finance query2 | 统一五位港股代码 |
| 三地市场首页 | Yahoo 报价采集 | D1 最近成功快照 | 每 10 分钟轮换刷新，单次失败不清空旧快照 |
| 全球指数/商品/外汇/债券 | Yahoo chart | D1 最近成功快照 | 与三地行情错峰刷新 |
| 财经日历 | Federal Reserve + BEA 官方 JSON | 可验证规则与明确标记的 seed | 返回逐源 stale 状态，不把推算日期冒充官方确认 |
| 标的搜索 | Yahoo Search（股票）/ OKX Instruments（加密） | 本地核心标的种子 | 支持搜索新增币种和股票，不再局限于硬编码清单 |

## 运行规则

- 上游超时上限 8–12 秒；主源异常自动进入备用源。
- API 返回 `source`、`fallback_used`、`data_as_of`，便于前端和运维判断数据质量。
- D1 只保存独立项目的市场首页与全球概览快照。
- `/api/v1/market/data-sources/health` 同时探测股票、AGLD 永续 K 线及 D1
  三地市场/全球概览快照。
- GitHub Actions 发布后必须验证 AGLD K 线、加密总市值、三地市场首页及数据源健康状态。
