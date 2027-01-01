import { useMemo, useState } from "react";
import { CHAIN_TO_ITEM, type Dash, ITEM_TO_CHAIN, type Item, PRIORITY_ORDER, type Pano, type Route, chgClass, cleanText, fmtPct, onKeyNode, resolveCompany, resolveSegment, sectorAvg } from "./model";
import { SECTORS } from "./sectors";
import { CompanyCard, PageTitle, PriorityBadge, SectionTitle, SegBar, SegmentRow, SignalLine } from "./parts";
import { SectorResearch, ThemeResearch } from "./research";

export function SectorPage({ p, group, push }: { p: Pano; group: string; push: (r: Route) => void }) {
  const items = (SECTORS.find((s) => s.name === group)?.items ?? []).map((k) => p.items.find((i) => i.key === k)).filter((i): i is Item => !!i);
  const avg = sectorAvg(items);
  const etfs = p.sectorEtfs.filter((e) => e.sector === group);
  return (
    <div>
      <PageTitle>{group}</PageTitle>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-xs text-[var(--dim)]">
        <span>近1月 <b className={`num whitespace-nowrap text-[15px] ${chgClass(avg.m1)}`}>{fmtPct(avg.m1)}</b></span>
        <span>近1年 <b className={`num whitespace-nowrap text-[15px] ${chgClass(avg.y1)}`}>{fmtPct(avg.y1)}</b></span>
      </div>
      {etfs.length > 0 && (
        <div className="mt-2.5 space-y-1">
          {etfs.map((e) => (
            <p key={e.code} className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
              <span className="font-medium">{e.name}</span>
              <span className="num text-xs text-[var(--dim)]">{e.code}</span>
              <span className="text-xs text-[var(--dim)]">近1月 <b className={`num ${chgClass(e.change1mNum)}`}>{fmtPct(e.change1mNum)}</b></span>
              <span className="text-xs text-[var(--dim)]">近1年 <b className={`num ${chgClass(e.change1yNum)}`}>{fmtPct(e.change1yNum)}</b></span>
            </p>
          ))}
        </div>
      )}
      <SectorResearch key={group} items={items.map((i) => i.key)} sector={group} push={push} />
    </div>
  );
}

// ---------- key nodes leaderboard + leader tracking ----------

type IndTab = "overview" | "graph" | "pool" | "signals";

function IndustryPage({ d, p, item, chainKey, push }: {
  d: Dash; p: Pano; item: Item | null; chainKey: string | null; push: (r: Route) => void;
}) {
  const deepKeys = useMemo(() => new Set(d.chains.filter((c) => c.status === "active").map((c) => c.key)), [d.chains]);
  const [tab, setTab] = useState<IndTab>("overview");
  const [poolStatus, setPoolStatus] = useState("池内");
  const [poolSeg, setPoolSeg] = useState("all");
  const chain = chainKey ? d.chains.find((c) => c.key === chainKey) : undefined;
  const name = item?.name ?? chain?.name ?? "";
  const segs = chainKey ? d.segments.filter((s) => s.chainKey === chainKey) : [];
  const skels = item ? p.skeleton.filter((s) => s.itemKey === item.key) : [];
  const companies = chainKey ? d.companies.filter((c) => c.chainKey === chainKey) : [];
  const signals = chainKey ? [...d.signals.filter((s) => s.chainKey === chainKey)].sort((a, b) => b.date.localeCompare(a.date)) : [];
  const alerts = chainKey
    ? [...d.alerts.filter((a) => a.chainKey === chainKey)].sort((a, b) => (PRIORITY_ORDER[a.priority] ?? 3) - (PRIORITY_ORDER[b.priority] ?? 3))
    : [];
  const todayLines = chainKey ? d.todayPoints.filter((t) => t.chainKey === chainKey) : [];
  const conclusions = chainKey
    ? [...todayLines.map((t) => t.text), ...d.highlights.filter((h) => h.chainKey === chainKey).map((h) => h.text)]
        .map((t) => cleanText(t))
        .filter(Boolean)
        .slice(0, 3)
    : [];
  const poolCount = item ? item.poolCount : companies.filter((c) => c.status === "池内").length;
  const bottleneckCount = item ? item.bottleneckCount : segs.filter((s) => s.score != null).length;
  const good = item ? item.goodSignals : signals.filter((s) => s.direction === "利好").length;
  const bad = item ? item.badSignals : signals.filter((s) => s.direction === "利空").length;
  const stages = ["上游", "中游", "下游"];
  const segOptions = [...new Set(companies.map((c) => c.segment))].sort();
  const poolRows = companies
    .filter((c) => poolStatus === "全部" || c.status === poolStatus)
    // 观察名单瘦身与标的池页同口径：不在关键节点上的观察公司不显示。
    .filter((c) => c.status !== "观察" || onKeyNode(c, d))
    .filter((c) => poolSeg === "all" || c.segment === poolSeg)
    .sort((a, b) => (b.totalScore ?? -1) - (a.totalScore ?? -1));

  // 舆情台账款下划线标签：选中 2px 墨蓝下划线 + 半粗同色字，未选中灰字。
  const tabBtn = (key: IndTab, label: string) => (
    <button
      key={key}
      type="button"
      aria-pressed={tab === key}
      onClick={() => setTab(key)}
      className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === key ? "border-[var(--accent)] font-semibold text-[var(--accent)]" : "border-transparent text-[var(--dim)]"}`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <PageTitle>{name}</PageTitle>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-xs text-[var(--dim)]">
        {item && (
          <>
            <span>近1月 <b className={`num whitespace-nowrap text-[15px] ${chgClass(item.change1mNum)}`}>{item.change1mText ?? "—"}</b></span>
            <span>近1年 <b className={`num whitespace-nowrap text-[15px] ${chgClass(item.change1yNum)}`}>{item.change1yText ?? "—"}</b></span>
          </>
        )}
        <span className="flex flex-wrap items-baseline gap-x-2">
          <button type="button" onClick={() => setTab("signals")} className="num hover:text-[var(--accent)]">
            <span className="text-[var(--up)]">↑{good}</span> <span className="text-[var(--down)]">↓{bad}</span>
          </button>
          <span aria-hidden>·</span>
          <button type="button" onClick={() => setTab("graph")} className="num hover:text-[var(--accent)]">瓶颈 {bottleneckCount}</button>
          <span aria-hidden>·</span>
          <button type="button" onClick={() => setTab("pool")} className="num hover:text-[var(--accent)]">池内 {poolCount}</button>
        </span>
      </div>

      <div className="mt-4 flex gap-1 border-b border-[var(--border)]" role="group" aria-label="行业页标签">
        {tabBtn("overview", "研究")}
        {tabBtn("graph", "图谱")}
        {tabBtn("pool", "标的池")}
        {tabBtn("signals", "信号流")}
      </div>

      {tab === "overview" && (
        <div className="mt-4">
          <ThemeResearch itemKey={item?.key ?? chainKey ?? ""} fallback={conclusions} push={push} />
          {todayLines.length > 0 && (
            <>
              <SectionTitle>今日要点</SectionTitle>
              <div className="space-y-1.5">
                {todayLines.map((t, i) => {
                  const c = resolveCompany(t.text, d.companies);
                  const s = c ? null : resolveSegment(t.text, d.segments);
                  const body = <span className="text-[13px] font-medium leading-snug">{t.text}</span>;
                  if (c) return <button key={i} type="button" onClick={() => push({ name: "company", code: c.code })} className="block w-full text-left hover:text-[var(--accent)]">{body}</button>;
                  if (s) return <button key={i} type="button" onClick={() => push({ name: "segment", id: s.id })} className="block w-full text-left hover:text-[var(--accent)]">{body}</button>;
                  return <p key={i}>{body}</p>;
                })}
              </div>
            </>
          )}
          {alerts.length > 0 && (
            <>
              <SectionTitle>预警</SectionTitle>
              <div className="space-y-1.5">
                {alerts.map((a) => {
                  const c = a.companyCode ? d.companies.find((x) => x.code === a.companyCode) ?? null : resolveCompany(a.text, d.companies);
                  const body = (
                    <span className="flex items-start gap-1.5">
                      <PriorityBadge p={a.priority} />
                      <span className="text-[13px] leading-snug">{a.text}</span>
                    </span>
                  );
                  return c ? (
                    <button key={a.id} type="button" onClick={() => push({ name: "company", code: c.code })} className="block w-full rounded-lg bg-[var(--surface)] px-3 py-2 text-left hover:bg-[var(--surface-hover)]">{body}</button>
                  ) : (
                    <div key={a.id} className="rounded-lg bg-[var(--surface)] px-3 py-2">{body}</div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {tab === "graph" && (
        <div className="mt-4">
          {stages.map((stage) => {
            const rows = segs.filter((s) => s.stage === stage).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
            // 已深度环节同名复用：骨架行与已评分环节同名时只显示评分行，不重复。
            const skRows = skels.filter((s) => s.stage === stage && !segs.some((g) => g.name === s.name));
            if (rows.length === 0 && skRows.length === 0) return null;
            return (
              <div key={stage} className="mb-4">
                <h3 className="mb-1.5 text-xs font-semibold text-[var(--dim)]">{stage}</h3>
                <div className="space-y-1.5">
                  {rows.map((s) => <SegmentRow key={s.id} s={s} push={push} />)}
                  {skRows.map((sk) => (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => push({ name: "skelSegment", id: sk.id })}
                      className="block w-full rounded-lg bg-[var(--surface)] px-3 py-2 text-left hover:bg-[var(--surface-hover)]"
                    >
                      <span className="block text-[13px] font-medium">{sk.name}</span>
                      {sk.leaders && <span className="mt-0.5 line-clamp-2 block text-xs text-[var(--dim)]">{sk.leaders}</span>}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {segs.length === 0 && skels.length === 0 && <p className="text-[13px] text-[var(--dim)]">暂无</p>}
        </div>
      )}

      {tab === "pool" && (
        <div className="mt-4">
          <SegBar
            ariaLabel="标的池筛选"
            value={poolStatus}
            onChange={setPoolStatus}
            options={["全部", "池内", "观察", "剔除"].map((s) => ({ value: s, label: s }))}
          />
          <div className="mt-2 flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-[var(--dim)]">
              环节
              <select
                aria-label="按环节筛选"
                value={poolSeg}
                onChange={(e) => setPoolSeg(e.target.value)}
                className="rounded-md bg-[var(--surface)] px-2 py-1.5 text-[13px] text-[var(--text)]"
              >
                <option value="all">全部环节</option>
                {segOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-3 space-y-1.5">
            {poolRows.map((c) => <CompanyCard key={c.code} c={c} deepKeys={deepKeys} push={push} showStatus />)}
            {poolRows.length === 0 && <p className="text-[13px] text-[var(--dim)]">暂无</p>}
          </div>
        </div>
      )}

      {tab === "signals" && (
        <div className="mt-4 space-y-1.5">
          {signals.map((s) => <SignalLine key={s.id} s={s} />)}
          {signals.length === 0 && <p className="text-[13px] text-[var(--dim)]">暂无</p>}
        </div>
      )}
    </div>
  );
}

export function ChainPage({ d, p, chainKey, push }: { d: Dash; p: Pano; chainKey: string; push: (r: Route) => void }) {
  const itemKey = CHAIN_TO_ITEM[chainKey] ?? (p.items.some((i) => i.key === chainKey) ? chainKey : undefined);
  const item = itemKey ? p.items.find((i) => i.key === itemKey) ?? null : null;
  return <IndustryPage d={d} p={p} item={item} chainKey={chainKey} push={push} />;
}

export function ItemPage({ d, p, itemKey, push }: { d: Dash; p: Pano; itemKey: string; push: (r: Route) => void }) {
  const item = p.items.find((i) => i.key === itemKey);
  if (!item) return <p className="mt-6 text-[13px] text-[var(--dim)]">未找到</p>;
  const chainKey = ITEM_TO_CHAIN[itemKey] ?? (d.chains.some((c) => c.key === itemKey) ? itemKey : null);
  return <IndustryPage d={d} p={p} item={item} chainKey={chainKey} push={push} />;
}
