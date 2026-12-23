# Binance Square content operations

This document covers the independent `midas-trading + Cloudflare` line only. It does not read credentials from or deploy changes to the AliCloud Midas runtime.

## Product position

The account publishes decision-useful market context for experienced crypto users. Every post should answer at least one of these questions: what changed, why the market cares, and what observable fact would confirm or invalidate the interpretation.

## Content portfolio

The automatic scheduler uses a five-post cycle:

- 40% market analysis: the strongest current mover, system K-line chart, technical context, and 2-4 related cashtags.
- 40% verified industry news: official or licensed feeds, rewritten with source attribution and follow-up checkpoints.
- 20% event intelligence: large exchange-flow signals and token unlocks when an authorized source is configured; otherwise the slot falls back to news or market analysis.

Each account has an independent ten-minute scheduler offset inside the 08:00-22:00 China Standard Time window. The primary `点金雷达` account uses the `:00/:10/...` slots. The migrated `点金 Midas` account starts at 08:05 and posts every 90 minutes (`slot_interval_minutes`, ten posts a day): its 30-day data showed the platform stops distributing after about the sixth post of the day. It writes single-angle structure notes instead of the radar's fixed three-part template, and neither account picks a coin the other posted in the last three hours. The code picks its coin (highest 24h turnover among the candidates) and gives the model only that coin's snapshot; `src/square-copy.ts` then rejects trading advice, invented timing or levels, rankings, claims about who is buying or selling, and figures that contradict the snapshot. When only the price change is available, the code writes a one-line note itself instead of asking the model. A rejected draft is rewritten once, then the slot is skipped. Its posts end with「仅供参考，不构成投资建议」. Each account has its own database-enforced daily ceiling, failure counter, circuit breaker, content profile, queue, dispatch ledger and API credential. If the verified event queue is empty or stale, the slot immediately falls back to the Midas Trading volatility scan instead of publishing filler news.

## Dual-account cutover

| Account | Key | Secret | Default state | Content profile |
| --- | --- | --- | --- | --- |
| 点金雷达 | `midas_trading` | `BINANCE_SQUARE_API_KEY` | Preserve current state | Hot news + market scan |
| 点金 Midas | `legacy_midas` | `BINANCE_SQUARE_LEGACY_API_KEY` | Disabled until credential cutover | K-line + structure analysis |

The legacy credential must be installed independently in both the Cloudflare Worker secret store and the GitHub Actions repository secret store. Never copy the AliCloud environment file into this project. Activate the legacy account from the admin account card only after its old scheduler has been stopped; otherwise both projects could publish from the same Square identity at the same time.

## Source policy

| Source | Status | Use |
| --- | --- | --- |
| Midas Trading market data | Active | Market ranking, K-line analysis, chart screenshot |
| PANews, Cointelegraph CN/EN, CoinDesk, Decrypt, The Block, Blockworks | Active | Independent RSS/Atom news inputs; facts are rewritten and source-linked |
| DefiLlama | Active, no key | DEX market volume and protocol activity; free public data only |
| OKX and related projects | Blocked from Square publishing | Both accounts exclude OKX/OKEx/欧易/欧意, OKB, OKT and X Layer; the OKX social-content collector is disabled |
| Coinbase, Kraken and related projects | Blocked from Square publishing | Both accounts exclude exchange/company mentions, Coinbase wrapped assets, and explicit Base/Ink network, ecosystem, product and token references; market data providers remain unchanged |
| Upbit and related company | Blocked from Square publishing | Both accounts exclude Upbit/업비트 and Dunamu/두나무 in post text and original sources, including domains, case/full-width variants and separated brand spellings |
| Bybit, HTX/火币, Gate, Bitget, KuCoin, MEXC, Bithumb, Crypto.com, other centralized exchanges and Hyperliquid | Blocked from Square publishing | Both accounts exclude the brands, Chinese names, exchange tokens (such as BGB, CRO, KCS) and Mantle; the list lives in `src/social-policy.ts`. Hyperliquid is blocked as a trading platform only: the HYPE token, `Hyperliquid (HYPE)` and Hyperliquid ETFs stay allowed. Robinhood is not blocked |
| CoinGecko Demo | Connector ready, off by default | Optional trending-asset signal; requires a free Demo key and source attribution |
| CoinGlass | Not enabled | No free API plan; commercial use requires a paid commercial tier |
| Arkham | Not enabled | API access approval, key, and credits are required; no assumed free production allowance |
| Tokenomist | Connector ready, off by default | Requires API key and a commercial redistribution licence flag |
| Whale Alert | Not enabled | Official real-time API requires a paid key and a persistent WebSocket consumer |
| Odaily / Foresight News | Awaiting official feed/API | Do not scrape page HTML in production; enable when an authorized feed is available |

No article body is copied. The system stores only the facts needed for scoring and rewriting, preserves the source URL, and does not present a third-party report as original reporting.

Every ingestion source writes an independent health record. The admin panel shows healthy, failed, and unconfigured sources together with the latest insert count and latency, so a single bad feed cannot silently make the whole content pool appear healthy or stop other sources.

## Ranking and safety

Events are scored on freshness and market impact. Security incidents, regulation, rates, ETF developments, liquidations, listings, unlocks, and whale activity receive higher weights. Source ID uniqueness, event status, a two-hour same-symbol cooldown, and the platform dispatch ledger prevent duplicates while supporting the higher operating cadence.

The AI prompt cannot add facts, promises, or deterministic price calls. The existing compliance gate remains the final block. Tags are appended by deterministic code, not by the model: the related assets come first, then the daily major-asset pool (`BTC`, `ETH`, `SOL`, `BNB`) fills the post to 2-4 unique cashtags.

The competitor-exchange exclusion applies to both automatic and manual posts. It checks the post text, symbol, original event title, summary, source and source URL, including the material used for news cards. Matching events are skipped before drafting; existing unpublished drafts are blocked, and the independent publisher checks again before rendering or uploading media. Policy-filtered content does not count as an account failure. Base/Ink project references use network/product context, domains or asset tags, so ordinary English such as "base case" is not blocked.

## Media pipeline

For market-analysis posts only:

1. Cloudflare Browser Run renders the public crypto detail page.
2. The worker captures the element marked `data-social-chart="true"` at 2x scale.
3. The image is uploaded through Binance Square's presigned upload API.
4. The returned image URL is attached to the post and recorded on the draft.

Market-analysis posts require a valid chart: empty/unavailable/flat charts and rejected images block that draft, not the account. Image processing is polled for up to 120 seconds; transient screenshot/upload failures retain the draft for a later scheduled attempt without tripping the account circuit. News cards may fall back to vetted text on transient image failure. Image API credential/business errors and post API failures still count toward the three-failure circuit breaker; content rejection remains draft-scoped. Both the GitHub publisher and Worker use the same image status parser, including upstream rejection reasons.

## Operating metrics

Review weekly by content type:

- successful publish rate and image-attachment rate;
- duplicate suppression and source latency;
- views, follows per 1,000 views, saves, shares, and meaningful comments;
- topic and asset concentration;
- source correction rate, user reports, and blocked-content rate.

Scale the formats that create saves and qualified follows, not merely impressions. Stop or downgrade a source immediately if corrections, attribution gaps, or duplicated facts rise.
