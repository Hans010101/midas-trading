import type { BoardCompanyDetail } from "@midas/shared";
import { useQuery } from "@tanstack/react-query";
import { useMemo, type ReactNode } from "react";
import { api } from "./api";
import { EarningsLink } from "./earnings";
import { type Dash, PRIORITY_ORDER, type Route, chgClass, cleanEarnings, cleanRatioDisplay, cleanText, displayNote, fmtPct, keyNodesForFirm, multiHeadLabel, resolveCompany } from "./model";
import { Conclusions, KeyNodePills, PriorityBadge, ScoreBadge, SectionTitle, SignalLine, StarButton, StatusTag, Tag, useStar } from "./parts";
import { cap } from "./search";

type CardData = NonNullable<BoardCompanyDetail["card"]>;
type DetailCompany = NonNullable<BoardCompanyDetail["company"]>;
type PeerValuation = BoardCompanyDetail["peerValuation"];
type SeriesData = BoardCompanyDetail["series"];

function parseRatioClient(raw: string | null): number | null {
  if (!raw) return null;
  const m = raw.match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const v = Number.parseFloat(m[0]);
  return Number.isFinite(v) && v > 0 ? v : null;
}

function fmtPctVal(v: number | null | undefined, signed = false): string | null {
  if (v == null) return null;
  return `${signed && v > 0 ? "+" : ""}${v}%`;
}

// 名片文本展示口径与节点档案一致：来源括号、来源名、过程话不显示（cleanText 统一清洗）。
function cleanMix(items: { label: string; pct: number }[]): { label: string; pct: number }[] {
  return items.map((m) => ({ label: cleanText(m.label), pct: m.pct })).filter((m) => m.label);
}

// 主营结构细横条：浅灰底、墨蓝条、右侧百分比。
function MixBars({ title, items }: { title: string; items: { label: string; pct: number }[] }) {
  if (items.length === 0) return null;
  return (
    <div className="mt-3">
      <h4 className="mb-1.5 text-xs font-semibold text-[var(--dim)]">{title}</h4>
      <div className="space-y-1.5">
        {items.map((m, i) => (
          <div key={`${m.label}-${i}`} className="flex items-center gap-2 text-xs">
            <span className="w-32 min-w-0 shrink-0 truncate text-[var(--dim)]">{m.label}</span>
            <span className="h-2 min-w-0 flex-1 rounded-full bg-[var(--line)]">
              <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.min(100, Math.max(0, m.pct))}%` }} />
            </span>
            <span className="num w-12 shrink-0 text-right">{m.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CardSubTitle({ children }: { children: ReactNode }) {
  return <h4 className="mb-1 mt-3.5 text-xs font-semibold text-[var(--dim)] first:mt-0">{children}</h4>;
}

// 近 3 年柱图数值短格式：亿级大数换万亿（21617.4 亿元 → 2.16 万亿元），
// 其余按量级保留 0–2 位小数，不出现五位整数标签。
function fmtHistVal(v: number): string {
  const a = Math.abs(v);
  const dp = a >= 100 ? 0 : a >= 10 ? 1 : 2;
  return v.toFixed(dp).replace(/\.0+$|(\.\d*?)0+$/, "$1");
}

// 近 3 年营收/净利小柱图：同单位同口径，按最大绝对值定标，负值在零线下方。
function HistoryChart({ history }: { history: NonNullable<CardData["history_3y"]> }) {
  const rows = history.filter((h) => h.revenue_num != null || h.net_profit_num != null);
  if (rows.length === 0) return null;
  const rawUnit = rows.find((h) => h.unit)?.unit ?? "";
  const maxAbs = Math.max(0, ...rows.flatMap((h) => [Math.abs(h.revenue_num ?? 0), Math.abs(h.net_profit_num ?? 0)]));
  // 最大值过万且单位为「亿X」时整体除以 10000、单位改「万亿X」，标签即短格式。
  const scale = maxAbs >= 10000 && rawUnit.startsWith("亿") ? 10000 : 1;
  const unit = scale === 10000 ? `万${rawUnit}` : rawUnit;
  const vals = rows.flatMap((h) => [(h.revenue_num ?? 0) / scale, (h.net_profit_num ?? 0) / scale]);
  const maxPos = Math.max(0, ...vals);
  const maxNeg = Math.max(0, ...vals.map((v) => -v));
  const total = maxPos + maxNeg || 1;
  // 柱高整体压到 86%，顶部留出空间放最大柱的数字标签。
  const zeroPct = (maxNeg / total) * 86; // 零线距底部百分比
  const bar = (rawV: number | null, color: string, key: string) => {
    if (rawV == null) return null;
    const v = rawV / scale;
    const h = (Math.abs(v) / total) * 86;
    const bottom = v >= 0 ? zeroPct : zeroPct - h;
    return (
      <span key={key} className="absolute w-[38%] max-w-6" style={{ left: key === "r" ? "6%" : "56%", bottom: `${bottom}%`, height: `${h}%`, background: color, borderRadius: "2px 2px 0 0" }}>
        <span
          className="num absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] leading-none text-[var(--dim)]"
          style={{ bottom: "calc(100% + 3px)" }}
        >
          {fmtHistVal(v)}
        </span>
      </span>
    );
  };
  return (
    <div>
      <div className="relative h-28">
        <div aria-hidden className="absolute inset-x-0 border-t border-[var(--line)]" style={{ bottom: `${zeroPct}%` }} />
        <div className="absolute inset-0 flex">
          {rows.map((h) => (
            <div key={h.year} className="relative min-w-0 flex-1">
              {bar(h.revenue_num ?? null, "var(--data)", "r")}
              {bar(h.net_profit_num ?? null, (h.net_profit_num ?? 0) >= 0 ? "var(--up)" : "var(--down)", "p")}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1 flex">
        {rows.map((h) => (
          <span key={h.year} className="num min-w-0 flex-1 text-center text-[10px] text-[var(--dim)]">{h.year}</span>
        ))}
      </div>
      <p className="mt-1.5 flex items-center gap-3 text-[11px] text-[var(--dim)]">
        <span className="flex items-center gap-1"><span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--data)]" />营收</span>
        <span className="flex items-center gap-1"><span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: "var(--up)" }} />净利</span>
        {unit && <span>单位：{unit}</span>}
      </p>
    </div>
  );
}

// 近 1 年走势细线（周采样收盘，与涨幅同源）：区间方向定色，绿涨红跌。
function PriceChart({ series }: { series: NonNullable<SeriesData> }) {
  const points = series.points;
  if (points.length < 2) return null;
  const w = 600;
  const h = 110;
  const pad = 3;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const coords = points
    .map((v, i) => `${(pad + (i / (points.length - 1)) * (w - pad * 2)).toFixed(1)},${(pad + (1 - (v - min) / range) * (h - pad * 2)).toFixed(1)}`)
    .join(" ");
  const up = points[points.length - 1]! >= points[0]!;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[104px] w-full" role="img" aria-label="近一年股价走势">
      <polyline points={coords} fill="none" stroke={up ? "var(--up)" : "var(--down)"} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function CompanyCardSection({ card, company, peerValuation, multiHead }: { card: CardData; company: DetailCompany | null; peerValuation: PeerValuation; multiHead?: string | null }) {
  const f = card.financials ?? null;
  // 名片 prose 一律先清洗再显示：来源括号（如「（TrendForce 2Q26）」）不进页面。
  // 多节点头部：定位句前列全所在节点，不只写单个节点。
  const positioningRaw = cleanText(card.positioning);
  const positioning = multiHead
    ? positioningRaw && !positioningRaw.startsWith(multiHead) && !/双头部|多头部/.test(positioningRaw)
      ? `${multiHead}。${positioningRaw}`
      : positioningRaw || multiHead
    : positioningRaw;
  const products = (card.products ?? []).map((t) => cleanText(t)).filter(Boolean);
  const moat = (card.moat ?? []).map((t) => cleanText(t)).filter(Boolean);
  const competition = cleanText(card.competition);
  const customersSuppliers = cleanText(card.customers_suppliers);
  const basicRows: { label: string; value: string }[] = [];
  const hq = cleanText(card.hq);
  if (hq) basicRows.push({ label: "总部", value: hq });
  if (card.founded != null) basicRows.push({ label: "成立", value: `${card.founded} 年` });
  const listing = cleanText(card.listing);
  if (listing) basicRows.push({ label: "上市", value: listing });
  if (card.employees != null) basicRows.push({ label: "员工", value: `${card.employees.toLocaleString("en-US")} 人` });
  const controller = cleanText(card.controller);
  if (controller) basicRows.push({ label: "大股东 / 实控人", value: controller });
  const finRows: { label: string; value: ReactNode }[] = [];
  if (f) {
    const revenue = cleanText(f.revenue);
    if (revenue) {
      const yoy = fmtPctVal(f.revenue_yoy_pct, true);
      finRows.push({
        label: "营收",
        value: (
          <span>
            {revenue}
            {yoy && <span className={`num ml-1.5 text-xs ${chgClass(f.revenue_yoy_pct)}`}>{yoy}</span>}
          </span>
        ),
      });
    }
    const gm = fmtPctVal(f.gross_margin_pct);
    if (gm) finRows.push({ label: "毛利率", value: <span className="num">{gm}</span> });
    const nm = fmtPctVal(f.net_margin_pct);
    if (nm) finRows.push({ label: "净利率", value: <span className="num">{nm}</span> });
    const roe = fmtPctVal(f.roe_pct);
    if (roe) finRows.push({ label: "ROE", value: <span className="num">{roe}</span> });
    const rd = fmtPctVal(f.rd_pct);
    if (rd) finRows.push({ label: "研发占比", value: <span className="num">{rd}</span> });
    const netCash = cleanText(f.net_cash_or_debt);
    if (netCash) finRows.push({ label: "净现金 / 负债", value: netCash });
  }
  const ownPe = company ? parseRatioClient(company.pe) : null;
  const ownPs = company ? parseRatioClient(company.ps) : null;
  const valRows: { label: string; own: number; median: number }[] = [];
  if (peerValuation?.peMedian != null && ownPe != null) valRows.push({ label: "PE", own: ownPe, median: peerValuation.peMedian });
  if (peerValuation?.psMedian != null && ownPs != null) valRows.push({ label: "PS", own: ownPs, median: peerValuation.psMedian });
  const dlRow = (label: string, value: ReactNode, key: string) => (
    <div key={key} className="flex gap-3 py-1 text-[13px]">
      <dt className="w-24 shrink-0 text-xs leading-5 text-[var(--dim)]">{label}</dt>
      <dd className="min-w-0 leading-relaxed">{value}</dd>
    </div>
  );
  return (
    <div className="mt-4 grid items-start gap-3 lg:grid-cols-2">
      <section aria-label="业务" className="rounded-lg bg-[var(--surface)] px-3 py-3">
        <h3 className="text-[13px] font-bold">业务</h3>
        {positioning && <p className="mt-1.5 text-[13px] font-medium leading-relaxed">{positioning}</p>}
        {(card.revenue_mix_business?.length ?? 0) > 0 && <MixBars title="主营构成 · 按业务" items={cleanMix(card.revenue_mix_business!)} />}
        {(card.revenue_mix_region?.length ?? 0) > 0 && <MixBars title="主营构成 · 按地区" items={cleanMix(card.revenue_mix_region!)} />}
        {products.length > 0 && (
          <>
            <CardSubTitle>核心产品与技术</CardSubTitle>
            <ul className="space-y-1">
              {products.slice(0, 3).map((t, i) => (
                <li key={i} className="flex gap-1.5 text-[13px] leading-relaxed"><span aria-hidden className="text-[var(--dim)]">·</span><span>{t}</span></li>
              ))}
            </ul>
          </>
        )}
        {moat.length > 0 && (
          <>
            <CardSubTitle>创新与护城河</CardSubTitle>
            <ul className="space-y-1">
              {moat.slice(0, 2).map((t, i) => (
                <li key={i} className="flex gap-1.5 text-[13px] leading-relaxed"><span aria-hidden className="text-[var(--dim)]">·</span><span>{t}</span></li>
              ))}
            </ul>
          </>
        )}
        {competition && (
          <>
            <CardSubTitle>竞争格局</CardSubTitle>
            <p className="text-[13px] leading-relaxed">{competition}</p>
          </>
        )}
        {customersSuppliers && (
          <>
            <CardSubTitle>主要客户 / 供应商</CardSubTitle>
            <p className="text-[13px] leading-relaxed">{customersSuppliers}</p>
          </>
        )}
      </section>
      <section aria-label="数据" className="rounded-lg bg-[var(--surface)] px-3 py-3">
        <h3 className="text-[13px] font-bold">数据</h3>
        {basicRows.length > 0 && <dl className="mt-1">{basicRows.map((r) => dlRow(r.label, r.value, r.label))}</dl>}
        {f && finRows.length > 0 && (
          <>
            <CardSubTitle>财务快照{f.fiscal_year ? ` · ${f.fiscal_year}` : ""}</CardSubTitle>
            <dl>{finRows.map((r) => dlRow(r.label, r.value, r.label))}</dl>
          </>
        )}
        {(card.history_3y?.length ?? 0) > 0 && (
          <>
            <CardSubTitle>近 3 年营收 / 净利</CardSubTitle>
            <HistoryChart history={card.history_3y!} />
          </>
        )}
        {valRows.length > 0 && (
          <>
            <CardSubTitle>估值对比</CardSubTitle>
            <div className="space-y-1">
              {valRows.map((r) => (
                <p key={r.label} className="flex items-baseline gap-3 text-[13px]">
                  <span className="w-8 shrink-0 text-xs text-[var(--dim)]">{r.label}</span>
                  <span className="num font-semibold">{r.own.toFixed(2)}</span>
                  <span className="text-xs text-[var(--dim)]">环节同行中位数 <span className="num text-[var(--text)]">{r.median.toFixed(2)}</span></span>
                </p>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

// 未上市公司名片：只放业务、核心产品、份额、融资/股东四块，不放股价类字段。
function UnlistedCardSection({ card, multiHead }: { card: CardData; multiHead?: string | null }) {
  // 同上市公司名片口径：prose 先清洗，来源括号不显示；多节点头部列全节点。
  const positioningRaw = cleanText(card.positioning);
  const positioning = multiHead
    ? positioningRaw && !positioningRaw.startsWith(multiHead) && !/双头部|多头部/.test(positioningRaw)
      ? `${multiHead}。${positioningRaw}`
      : positioningRaw || multiHead
    : positioningRaw;
  const products = (card.products ?? []).map((t) => cleanText(t)).filter(Boolean);
  const competition = cleanText(card.competition);
  const controller = cleanText(card.controller);
  return (
    <div className="mt-4 grid items-start gap-3 lg:grid-cols-2">
      <section aria-label="业务" className="rounded-lg bg-[var(--surface)] px-3 py-3">
        <h3 className="text-[13px] font-bold">业务</h3>
        {positioning && <p className="mt-1.5 text-[13px] font-medium leading-relaxed">{positioning}</p>}
        {products.length > 0 && (
          <>
            <CardSubTitle>核心产品</CardSubTitle>
            <ul className="space-y-1">
              {products.slice(0, 3).map((t, i) => (
                <li key={i} className="flex gap-1.5 text-[13px] leading-relaxed"><span aria-hidden className="text-[var(--dim)]">·</span><span>{t}</span></li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section aria-label="份额与股东" className="rounded-lg bg-[var(--surface)] px-3 py-3">
        <h3 className="text-[13px] font-bold">份额与股东</h3>
        {competition && (
          <>
            <CardSubTitle>份额与竞争</CardSubTitle>
            <p className="text-[13px] leading-relaxed">{competition}</p>
          </>
        )}
        {controller && (
          <>
            <CardSubTitle>融资 / 股东</CardSubTitle>
            <p className="text-[13px] leading-relaxed">{controller}</p>
          </>
        )}
        {!competition && !controller && <p className="mt-1.5 text-[13px] text-[var(--dim)]">暂无</p>}
      </section>
    </div>
  );
}

// 节点厂商名片页（不在册公司）：上市公司按代码键读全卡，未上市按名称键读精简卡。
export function FirmCardPage({ d, push, cardKey }: { d: Dash; push: (r: Route) => void; cardKey: string }) {
  const detail = useQuery({ queryKey: ["board", "firmCard", cardKey], queryFn: () => api.firm(cardKey) });
  if (detail.isPending) return <p className="mt-8 text-[13px] text-[var(--dim)]">加载中…</p>;
  const data = detail.data;
  if (!data || !data.card) return <p className="mt-8 text-[13px] text-[var(--dim)]">未找到</p>;
  const card = data.card;
  const unlisted = cardKey.startsWith("未上市-");
  const name = data.name ?? card.name ?? cardKey.replace(/^未上市-/, "");
  const multiHead = multiHeadLabel(d, { code: unlisted ? null : cardKey, name });
  return (
    <div>
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <h1 className="text-base font-semibold">{name}</h1>
        {unlisted ? <Tag>未上市</Tag> : <span className="num text-[13px] text-[var(--dim)]">{cardKey}</span>}
      </div>
      {multiHead && <p className="mt-1 text-[13px] text-[var(--dim)]">{multiHead.full}</p>}
      <KeyNodePills nodes={keyNodesForFirm(d, { code: unlisted ? null : cardKey, name })} d={d} push={push} />
      {unlisted ? (
        <UnlistedCardSection card={card} multiHead={multiHead?.full} />
      ) : (
        <CompanyCardSection card={card} company={null} peerValuation={null} multiHead={multiHead?.full} />
      )}
    </div>
  );
}

// ---------- company page ----------

export function CompanyPage({ d, code, push }: { d: Dash; code: string; push: (r: Route) => void }) {
  const detail = useQuery({ queryKey: ["board", "company", code], queryFn: () => api.company(code) });
  const deepKeys = useMemo(() => new Set(d.chains.filter((c) => c.status === "active").map((c) => c.key)), [d.chains]);
  const star = useStar("company", code);
  if (detail.isPending) return <p className="mt-8 text-[13px] text-[var(--dim)]">加载中…</p>;
  const data = detail.data;
  if (!data || !data.company) return <p className="mt-8 text-[13px] text-[var(--dim)]">未找到</p>;
  const c = data.company;
  const earn = cleanEarnings(c.nextEarnings);
  // 多节点头部：副标题与核心结论列全所在节点（如「晶圆代工+CoWoS 双头部，
  // 市值超门槛只跟踪」），不只写单个节点；原结论首条接在双头部句之后保留。
  const multiHead = multiHeadLabel(d, { code: c.code, name: c.name });
  const conclusionLines = multiHead
    ? [
        c.conclusions[0] && c.conclusions[0].length > 24 && !c.conclusions[0].startsWith(multiHead.full)
          ? `${multiHead.full}。${c.conclusions[0]}`
          : multiHead.full,
        ...c.conclusions.slice(1),
      ]
    : c.conclusions;
  // 顶部一行判断：核心结论首条；没有结论时用关键假设首句，不新编。
  // 顶部只显示一行约 30 字（超出截断省略），完整结论在下方「核心结论」区块全量保留。
  const judgmentFull = multiHead
    ? multiHead.full
    : c.conclusions[0] ?? (c.hypothesis ? c.hypothesis.split(/[。；]/)[0] || null : null);
  const judgment = judgmentFull != null && judgmentFull.length > 30 ? `${judgmentFull.slice(0, 30)}…` : judgmentFull;
  // 与本公司相关的预警（最弱一环、距门槛等）落在公司页。
  const myAlerts = [...d.alerts]
    .filter((a) => (a.companyCode ? a.companyCode === c.code : resolveCompany(a.text, [c]) != null))
    .sort((a, b) => (PRIORITY_ORDER[a.priority] ?? 3) - (PRIORITY_ORDER[b.priority] ?? 3));
  const rows: { label: string; value: ReactNode }[] = [];
  if (c.totalScore != null) rows.push({ label: "总分", value: <b className="num">{c.totalScore} / 30</b> });
  if (c.marketCap) rows.push({ label: "市值", value: cap(c.marketCap) });
  if (c.change1yText) rows.push({ label: "近一年涨幅", value: <b className={`num ${chgClass(c.change1yNum)}`}>{c.change1yText}</b> });
  const peDisplay = cleanRatioDisplay(c.pe);
  const psDisplay = cleanRatioDisplay(c.ps);
  if (peDisplay) rows.push({ label: "PE", value: <span className="num">{peDisplay}</span> });
  if (psDisplay) rows.push({ label: "PS", value: <span className="num">{psDisplay}</span> });
  if (earn) rows.push({ label: "下次财报", value: <span className="num">{earn}</span> });
  return (
    <div>
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <h1 className="text-base font-semibold">{c.name}</h1>
        <span className="num text-[13px] text-[var(--dim)]">{c.code}</span>
        <StatusTag status={c.status} />
        {deepKeys.has(c.chainKey) && <Tag>深度</Tag>}
        {c.review && <Tag tone="warn">待复核</Tag>}
        {c.backfillPending && <Tag tone="warn">待补齐</Tag>}
        <span className="ml-auto">
          <StarButton {...star} label={`星标 ${c.name}`} />
        </span>
      </div>
      <p className="mt-1 text-[13px] text-[var(--dim)]">{multiHead ? multiHead.short : c.segment}</p>
      {judgment && <p title={judgmentFull ?? undefined} className="mt-2.5 truncate text-[13px] font-medium leading-5">{judgment}</p>}

      {c.review && (
        <div className="mt-3 flex flex-wrap items-center gap-2.5 rounded-lg bg-[var(--p2-bg)] px-3 py-2">
          <span className="text-[13px] font-medium text-[var(--warn)]">待复核{c.reviewReason ? `：${c.reviewReason}` : ""}</span>
        </div>
      )}
      {c.backfillPending && (
        <p className="mt-2 text-xs text-[var(--warn)]">待补齐：公司页部分字段待行情刷新补全</p>
      )}

      <KeyNodePills nodes={keyNodesForFirm(d, { code: c.code, name: c.name })} d={d} push={push} />
      <EarningsLink boardCode={c.code} push={push} />

      {data.card && <CompanyCardSection card={data.card} company={c} peerValuation={data.peerValuation} multiHead={multiHead?.full} />}

      {myAlerts.length > 0 && (
        <>
          <SectionTitle>预警</SectionTitle>
          <div className="space-y-1.5">
            {myAlerts.map((a) => (
              <div key={a.id} className="flex items-start gap-1.5 rounded-lg bg-[var(--surface)] px-3 py-2">
                <PriorityBadge p={a.priority} />
                <span className="text-[13px] leading-snug">{a.text}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {conclusionLines.length > 0 && (
        <>
          <SectionTitle>核心结论</SectionTitle>
          <Conclusions lines={conclusionLines} />
        </>
      )}

      <dl className="mt-5 grid grid-cols-3 gap-x-3 gap-y-3 sm:grid-cols-6">
        {rows.map((r) => (
          <div key={r.label} className="min-w-0">
            <dt className="truncate text-xs text-[var(--dim)]">{r.label}</dt>
            <dd className="mt-0.5 text-[15px] font-semibold leading-tight">{r.value}</dd>
          </div>
        ))}
      </dl>

      {data.series && data.series.points.length >= 2 && (
        <>
          <SectionTitle>近一年走势</SectionTitle>
          <div className="rounded-lg bg-[var(--surface)] px-3 py-2.5">
            <PriceChart series={data.series} />
            <p className="num mt-1 text-xs text-[var(--dim)]">
              近一年 <b className={chgClass(data.series.change1yNum ?? c.change1yNum)}>{fmtPct(data.series.change1yNum ?? c.change1yNum)}</b>
            </p>
          </div>
        </>
      )}

      {data.segment && (
        <button type="button" onClick={() => push({ name: "segment", id: data.segment!.id })} className="mt-5 block w-full rounded-lg bg-[var(--surface)] px-3 py-2 text-left hover:bg-[var(--surface-hover)]">
          <span className="text-xs text-[var(--dim)]">所属环节</span>
          <span className="mt-0.5 flex items-center gap-2">
            <span className="text-[13px] font-semibold">{data.segment.scoreName ?? data.segment.name}</span>
            {data.segment.score != null && <ScoreBadge score={data.segment.score} />}
          </span>
        </button>
      )}

      {c.hypothesis && (
        <>
          <SectionTitle>关键假设</SectionTitle>
          <p className="text-[13px] leading-relaxed">{c.hypothesis}</p>
        </>
      )}
      {c.invalidation && (
        <>
          <SectionTitle>失效条件</SectionTitle>
          <p className="text-[13px] leading-relaxed">{c.invalidation}</p>
        </>
      )}
      {data.signals.length > 0 && (
        <>
          <SectionTitle>信号记录</SectionTitle>
          <div className="space-y-1.5">
            {data.signals.map((s) => <SignalLine key={s.id} s={s} />)}
          </div>
        </>
      )}
      {displayNote(c.note) && (
        <>
          <SectionTitle>备注</SectionTitle>
          <p className="text-[13px] leading-relaxed">{displayNote(c.note)}</p>
        </>
      )}
    </div>
  );
}
