import { useMemo, useState } from "react";
import { type Dash, type KeyNode, type KeyNodeSummary, type Pano, type Route, type Skel, cleanFirmName, displayFirms, firmCodeLabel, firmMarkedUnlisted, firmTarget, leaderQualifies, nodePoolCompanies, onKeyNode, resolveNodeSegment } from "./model";
import { CompanyCard, PageTitle, Pill, ScoreBadge, SectionTitle, SegBar, SegmentRow, SignalLine } from "./parts";

export function KeyNodesPage({ s, push }: { s: KeyNodeSummary; push: (r: Route) => void }) {
  const nodes = [...s.nodes].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  // 龙头跟踪区名单同样只收已上市且超市值门槛者：未上市（含头部名单里标注未上市的）、
  // 单值市值未过门槛（如 Joby/Archer 低于 50 亿美元）的条目不进本区。
  const leaders = nodes.flatMap((k) => {
    const unlistedHeadNames = new Set(
      k.heads.filter((h) => firmMarkedUnlisted(h)).map((h) => cleanFirmName(h.name)).filter(Boolean),
    );
    const qualified = new Set<string>();
    for (const raw of k.leaderTracking) {
      if (!leaderQualifies(raw)) continue;
      const nm = cleanFirmName(raw.name);
      if (nm && !unlistedHeadNames.has(nm)) qualified.add(nm);
      if (raw.code) qualified.add(raw.code);
    }
    return displayFirms(k.leaderTracking)
      .filter(
        (firm) =>
          !firm.unlisted &&
          !unlistedHeadNames.has(firm.name) &&
          (qualified.has(firm.name) || (firm.code != null && qualified.has(firm.code))),
      )
      .map((firm) => ({ firm, node: k }));
  });
  const openNode = (k: KeyNode) => {
    const seg = resolveNodeSegment(k, s);
    if (seg) push({ name: "segment", id: seg.id });
    else if (k.chainKey) push({ name: "chain", key: k.chainKey });
  };
  return (
    <div>
      <PageTitle>关键节点</PageTitle>
      <p className="num mt-1 text-xs text-[var(--dim)]">共 {nodes.length} 个 · 按瓶颈分降序</p>
      <div className="mt-3 space-y-1.5">
        {nodes.map((k) => {
          const pool = nodePoolCompanies(k, s);
          // 总榜头部与节点档案共用同一数据源：优先格局 makers（档案横条同源），无 makers 才回退头部企业。
          const makerFirms = displayFirms((k.pattern?.makers ?? []).map((m) => ({ name: m.name, code: m.code, share: m.share })));
          const headFirms = makerFirms.length > 0 ? makerFirms : displayFirms(k.heads);
          const headText = headFirms
            .slice(0, 3)
            .map((f) => (f.pct ? `${f.name} ${f.pct.label}` : f.name))
            .join(" · ");
          const poolText = pool.length > 0 ? pool.map((c) => c.name).join("、") : "—";
          return (
            <button
              key={k.id}
              type="button"
              onClick={() => openNode(k)}
              aria-label={`${k.node} 节点档案`}
              className="flex w-full items-center gap-2 overflow-hidden whitespace-nowrap rounded-lg bg-[var(--surface)] px-3 py-2 text-left hover:bg-[var(--surface-hover)]"
            >
              <span className="shrink-0 text-[13px] font-semibold">{k.node}</span>
              <span className="shrink-0 text-xs text-[var(--dim)]">{k.chainName}</span>
              <span className="shrink-0">{k.score != null ? <ScoreBadge score={k.score} /> : null}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-[var(--dim)]">{headText || "—"}</span>
              <span className="max-w-[30%] shrink-0 truncate text-xs">池内 {poolText}</span>
            </button>
          );
        })}
        {nodes.length === 0 && <p className="text-[13px] text-[var(--dim)]">暂无</p>}
      </div>

      <SectionTitle>龙头跟踪</SectionTitle>
      <div className="mt-2.5 space-y-1.5">
        {leaders.map(({ firm, node }, i) => {
          const target = firmTarget(firm, s);
          const codeLabel = firmCodeLabel(firm, s.companies);
          const comp =
            (firm.code ? s.companies.find((c) => c.code === firm.code) : undefined) ??
            s.companies.find((c) => firm.name === c.name || firm.name.startsWith(c.name)) ??
            null;
          const body = (
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-[13px] font-semibold">{firm.name}</span>
              {codeLabel && <span className="num text-xs text-[var(--dim)]">{codeLabel}</span>}
              {firm.cap && <span className="num text-xs text-[var(--dim)]">市值 {firm.cap.display}</span>}
              {comp?.totalScore != null && (
                <span className="num text-xs text-[var(--dim)]">总分 <b className="text-[var(--text)]">{comp.totalScore}</b> / 30</span>
              )}
              <span className="ml-auto shrink-0 text-xs text-[var(--dim)]">{node.node} · {node.chainName}</span>
            </div>
          );
          return target ? (
            <button
              key={`${node.id}-${i}`}
              type="button"
              aria-label={`${firm.name} 企业名片`}
              onClick={() => push(target)}
              className="block w-full rounded-lg bg-[var(--surface)] px-3 py-2 text-left hover:bg-[var(--surface-hover)]"
            >
              {body}
            </button>
          ) : (
            <div key={`${node.id}-${i}`} className="rounded-lg bg-[var(--surface)] px-3 py-2">{body}</div>
          );
        })}
        {leaders.length === 0 && <p className="text-[13px] text-[var(--dim)]">暂无</p>}
      </div>
    </div>
  );
}

// ---------- pool page ----------

export function PoolPage({ d, push }: { d: Dash; push: (r: Route) => void }) {
  const deepKeys = useMemo(() => new Set(d.chains.filter((c) => c.status === "active").map((c) => c.key)), [d.chains]);
  const [status, setStatus] = useState("池内");
  const [chain, setChain] = useState("all");
  const [sort, setSort] = useState<"score" | "change">("score");
  const rows = d.companies
    .filter((c) => c.status === status)
    // 观察名单瘦身：只显示关键节点上的公司，其余归档不显示（池内等其他状态不动）。
    .filter((c) => status !== "观察" || onKeyNode(c, d))
    .filter((c) => chain === "all" || c.chainKey === chain)
    .sort((a, b) => {
      if (a.review !== b.review) return a.review ? -1 : 1; // 待复核置顶
      if (sort === "score") return (b.totalScore ?? -1) - (a.totalScore ?? -1);
      return (b.change1yNum ?? -9999) - (a.change1yNum ?? -9999);
    });
  const statusCount = (s: string) =>
    s === "观察"
      ? d.companies.filter((c) => c.status === "观察" && onKeyNode(c, d)).length
      : d.companies.filter((c) => c.status === s).length;
  return (
    <div>
      <PageTitle>标的池</PageTitle>
      <div className="mt-3">
        <SegBar
          ariaLabel="状态筛选"
          value={status}
          onChange={setStatus}
          options={["池内", "观察", "建议入池", "剔除"].map((s) => ({
            value: s,
            label: `${s} ${statusCount(s)}`,
          }))}
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Pill active={chain === "all"} onClick={() => setChain("all")}>全部行业</Pill>
        {d.chains.filter((c) => c.status === "active").map((ch) => (
          <Pill key={ch.key} active={chain === ch.key} onClick={() => setChain(ch.key)}>{ch.name}</Pill>
        ))}
        <span className="ml-auto flex gap-1.5">
          <Pill active={sort === "score"} onClick={() => setSort("score")}>按总分</Pill>
          <Pill active={sort === "change"} onClick={() => setSort("change")}>按涨跌</Pill>
        </span>
      </div>
      <div className="mt-3 space-y-1.5">
        {rows.map((c) => <CompanyCard key={c.code} c={c} deepKeys={deepKeys} push={push} showEarnings />)}
        {rows.length === 0 && <p className="text-[13px] text-[var(--dim)]">暂无</p>}
      </div>
    </div>
  );
}

// ---------- deep list ----------

export function DeepListPage({ d, p, push }: { d: Dash; p: Pano; push: (r: Route) => void }) {
  const itemName = (key: string) => p.items.find((i) => i.key === key)?.name ?? key;
  return (
    <div>
      <PageTitle>已深度</PageTitle>
      <div className="mt-3 space-y-1.5">
        {d.chains.filter((c) => c.status === "active").map((ch) => {
          const segN = d.segments.filter((s) => s.chainKey === ch.key).length;
          const scoredN = d.segments.filter((s) => s.chainKey === ch.key && s.score != null).length;
          const poolN = d.companies.filter((c) => c.chainKey === ch.key && c.status === "池内").length;
          return (
            <button key={ch.key} type="button" onClick={() => push({ name: "chain", key: ch.key })} className="block w-full rounded-lg bg-[var(--surface)] px-3 py-2.5 text-left hover:bg-[var(--surface-hover)]">
              <span className="text-sm font-bold">{ch.name}</span>
              <span className="num mt-0.5 block text-xs text-[var(--dim)]">环节 {segN} · 已评分 {scoredN} · 池内 {poolN}</span>
              <span className="mt-1.5 block min-w-0 space-y-1">
                {d.highlights.filter((h) => h.chainKey === ch.key).slice(0, 2).map((h, i) => (
                  <span key={i} className="block text-[13px] font-medium leading-snug">{h.text}</span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <SectionTitle>深度队列</SectionTitle>
      <div className="overflow-hidden rounded-lg bg-[var(--surface)]">
        {p.deepQueue.map((key, i) => (
          <button
            key={key}
            type="button"
            onClick={() => push({ name: "item", key })}
            className={`flex min-h-9 w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--surface-hover)] ${i > 0 ? "border-t border-[var(--line)]" : ""}`}
          >
            <span className="num shrink-0 text-xs text-[var(--dim)]">{i + 1}</span>
            <span className="text-[13px] font-medium">{itemName(key)}</span>
            <span aria-hidden className="ml-auto shrink-0 text-[var(--dim)]">→</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- signal flow ----------

export function SignalFlowPage({ d, initialDate }: { d: Dash; initialDate?: string }) {
  const [level, setLevel] = useState("all");
  const [direction, setDirection] = useState("all");
  const [chain, setChain] = useState("all");
  const [dateFilter, setDateFilter] = useState(initialDate ?? "all");
  const rows = [...d.signals]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((s) => dateFilter === "all" || s.date === dateFilter)
    .filter((s) => level === "all" || s.importance === level)
    .filter((s) => direction === "all" || s.direction === direction)
    .filter((s) => chain === "all" || s.chainKey === chain);
  return (
    <div>
      <PageTitle>信号流</PageTitle>
      <div className="mt-3 space-y-2">
        <SegBar
          ariaLabel="级别筛选"
          value={level}
          onChange={setLevel}
          options={[
            { value: "all", label: "全部级别" },
            { value: "P1", label: "P1" },
            { value: "P2", label: "P2" },
            { value: "P3", label: "P3" },
          ]}
        />
        <SegBar
          ariaLabel="方向筛选"
          value={direction}
          onChange={setDirection}
          options={[
            { value: "all", label: "全部方向" },
            { value: "利好", label: "利好" },
            { value: "利空", label: "利空" },
          ]}
        />
        <div className="flex flex-wrap gap-1.5">
          <Pill active={chain === "all"} onClick={() => setChain("all")}>全部行业</Pill>
          {d.chains.filter((c) => c.status === "active").map((ch) => (
            <Pill key={ch.key} active={chain === ch.key} onClick={() => setChain(ch.key)}>{ch.name}</Pill>
          ))}
        </div>
        {dateFilter !== "all" && (
          <div className="flex flex-wrap items-center gap-1.5">
            <Pill active onClick={() => setDateFilter("all")}>
              <span className="num">日期 {dateFilter}</span> · 清除
            </Pill>
          </div>
        )}
      </div>
      <div className="mt-3 space-y-1.5">
        {rows.map((s) => <SignalLine key={s.id} s={s} />)}
        {rows.length === 0 && <p className="text-[13px] text-[var(--dim)]">暂无</p>}
      </div>
    </div>
  );
}

// ---------- triggers ----------

export function TriggersPage({ d, push }: { d: Dash; push: (r: Route) => void }) {
  const deepKeys = useMemo(() => new Set(d.chains.filter((c) => c.status === "active").map((c) => c.key)), [d.chains]);
  const rows = d.companies
    .filter((c) => c.review || c.triggered)
    .sort((a, b) => Number(b.review) - Number(a.review));
  return (
    <div>
      <PageTitle>失效 / 待复核</PageTitle>
      <div className="mt-3 space-y-1.5">
        {rows.map((c) => <CompanyCard key={c.code} c={c} deepKeys={deepKeys} push={push} />)}
        {rows.length === 0 && <p className="text-[13px] text-[var(--dim)]">暂无触发</p>}
      </div>
    </div>
  );
}

// ---------- all segments ----------

export function AllSegmentsPage({ d, p, push }: { d: Dash; p: Pano; push: (r: Route) => void }) {
  const chainName = (key: string) => d.chains.find((c) => c.key === key)?.name ?? key;
  const itemName = (key: string) => p.items.find((i) => i.key === key)?.name ?? key;
  const scored = d.segments.filter((s) => s.score != null).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const unscored = d.segments.filter((s) => s.score == null);
  return (
    <div>
      <PageTitle>全部环节</PageTitle>
      <p className="num mt-1 text-xs text-[var(--dim)]">已评分 {scored.length} · 共 {d.stats.segmentsTotal}</p>
      <div className="mt-3 space-y-1.5">
        {scored.map((s) => (
          <div key={s.id} className="relative">
            <SegmentRow s={s} push={push} />
            <span className="pointer-events-none absolute right-24 top-2.5 hidden text-xs text-[var(--dim)] sm:block">{chainName(s.chainKey)}</span>
          </div>
        ))}
        {unscored.map((s) => <SegmentRow key={s.id} s={s} push={push} />)}
      </div>
      <SectionTitle>骨架环节</SectionTitle>
      <div className="space-y-1.5">
        {p.skeleton.map((sk: Skel) => (
          <button
            key={sk.id}
            type="button"
            onClick={() => push({ name: "skelSegment", id: sk.id })}
            className="flex w-full items-center gap-2.5 rounded-lg bg-[var(--surface)] px-3 py-2 text-left hover:bg-[var(--surface-hover)]"
          >
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium">{sk.name}</span>
              <span className="block truncate text-xs text-[var(--dim)]">{itemName(sk.itemKey)} · {sk.stage}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
