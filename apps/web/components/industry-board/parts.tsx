import { useState, useSyncExternalStore, type ReactNode } from "react";
import { type Company, type CompanyLight2, type KeyNode, type Route, type SegLight, type Segment, type Signal, chgClass, cleanEarnings, openNodeArchive } from "./model";
import { cap } from "./search";

// 小胶囊标签（11px）：已入池=浅红底红字，深度=浅灰底灰字，待复核/待补齐=浅橙底橙字。
export function Tag({ children, tone }: { children: string; tone?: "pool" | "warn" | "plain" }) {
  const cls =
    tone === "pool"
      ? "bg-[var(--accent)] text-white"
      : tone === "warn"
        ? "bg-[var(--p2-bg)] text-[var(--warn)]"
        : "bg-[var(--chip)] text-[var(--dim)]";
  return <span className={`inline-block shrink-0 rounded-full px-1.5 py-px text-[11px] font-medium leading-4 ${cls}`}>{children}</span>;
}

// 名片「所在关键节点」小胶囊行：点了回到对应节点档案；无所在节点整行不显示。
export function KeyNodePills({ nodes, d, push }: { nodes: KeyNode[]; d: { segments: SegLight[]; companies: CompanyLight2[] }; push: (r: Route) => void }) {
  if (nodes.length === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-semibold text-[var(--dim)]">所在关键节点</span>
      {nodes.map((k) => (
        <button
          key={k.id}
          type="button"
          aria-label={`${k.node} 节点档案`}
          onClick={() => openNodeArchive(k, d, push)}
          className="rounded-full bg-[var(--chip)] px-2 py-0.5 text-[11px] font-medium leading-4 text-[var(--text)] hover:bg-[var(--surface-hover)]"
        >
          {k.node}
        </button>
      ))}
    </div>
  );
}

export function StatusTag({ status }: { status: string }) {
  const cls =
    status === "池内"
      ? "bg-[var(--accent)] text-white"
      : status === "观察"
        ? "border border-[var(--light)] text-[var(--dim)]"
        : status === "建议入池"
          ? "bg-[var(--chip)] text-[var(--text)]"
          : "text-[var(--dim)]";
  return <span className={`inline-block shrink-0 rounded-full px-1.5 py-px text-[11px] font-medium leading-4 ${cls}`}>{status}</span>;
}

export function PriorityBadge({ p }: { p: string }) {
  const cls =
    p === "P1"
      ? "bg-[var(--accent)] text-white"
      : p === "P2"
        ? "bg-[var(--chip)] text-[var(--text)]"
        : "bg-[var(--surface)] text-[var(--dim)]";
  return <span className={`num inline-block shrink-0 rounded-full px-1.5 py-px text-[11px] font-semibold leading-4 ${cls}`}>{p}</span>;
}

// 瓶颈分徽章浅红三档：≥23 红字浅红底、20–22 渐淡、<20 浅灰底灰字。
export function ScoreBadge({ score }: { score: number }) {
  const cls =
    score >= 23
      ? "bg-[var(--chip)] text-[var(--text)]"
      : score >= 20
        ? "bg-[var(--chip)] text-[var(--warn)]"
        : "bg-[var(--surface)] text-[var(--dim)]";
  return <span className={`num inline-block shrink-0 rounded-md px-1.5 py-0.5 text-xs font-bold ${cls}`}>{score}/30</span>;
}

function CompanyTags({ c, deepKeys }: { c: Company; deepKeys: Set<string> }) {
  return (
    <span className="flex shrink-0 flex-wrap items-center gap-1">
      {c.status === "池内" && <Tag tone="pool">已入池</Tag>}
      {deepKeys.has(c.chainKey) && <Tag>深度</Tag>}
      {c.review && <Tag tone="warn">待复核</Tag>}
      {c.backfillPending && <Tag tone="warn">待补齐</Tag>}
    </span>
  );
}

export function StarButton({ starred, onToggle, label, small }: { starred: boolean; onToggle: () => void; label: string; small?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={starred}
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      className={`${small ? "min-h-0 px-0.5 text-[13px]" : "px-1 text-base"} leading-none ${starred ? "text-[var(--accent)]" : "text-[var(--light)]"}`}
    >
      ★
    </button>
  );
}

// 星标只存在访客自己的浏览器里，不改看板数据。
const STARS = "midas-board-stars";
const starListeners = new Set<() => void>();
const readStars = () => { try { return localStorage.getItem(STARS) ?? "[]"; } catch { return "[]"; } };
const parseStars = (raw: string): string[] => { try { const v: unknown = JSON.parse(raw); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; } };
const watchStars = (changed: () => void) => { starListeners.add(changed); return () => { starListeners.delete(changed); }; };

export function useStar(target: "company" | "item", key: string): { starred: boolean; onToggle: () => void } {
  const id = `${target}:${key}`;
  const starred = useSyncExternalStore(watchStars, () => parseStars(readStars()).includes(id), () => false);
  const onToggle = () => {
    const all = parseStars(readStars());
    try { localStorage.setItem(STARS, JSON.stringify(starred ? all.filter((x) => x !== id) : [...all, id])); } catch { /* 存不了就不标 */ }
    starListeners.forEach((changed) => changed());
  };
  return { starred, onToggle };
}

// 等宽分段条（交易全局页款）：灰底容器，选中墨蓝底白字，未选中灰字。
export function SegBar<T extends string>({ options, value, onChange, ariaLabel }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
}) {
  return (
    <div className="flex gap-1.5" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-lg px-3.5 py-1.5 text-[13px] ${value === o.value ? "bg-[var(--accent)] font-medium text-white" : "bg-[var(--surface)] text-[var(--dim)] hover:bg-[var(--surface-hover)]"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// 次级筛选小胶囊（12px）。
export function Pill({ active, children, onClick }: { active: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-2.5 py-1 text-xs ${active ? "bg-[var(--accent)] font-medium text-white" : "bg-[var(--surface)] text-[var(--dim)] hover:bg-[var(--surface-hover)]"}`}
    >
      {children}
    </button>
  );
}

export function CompanyCard({ c, deepKeys, push, showStatus, showEarnings }: {
  c: Company; deepKeys: Set<string>; push: (r: Route) => void; showStatus?: boolean; showEarnings?: boolean;
}) {
  const star = useStar("company", c.code);
  const earn = cleanEarnings(c.nextEarnings);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${c.name} 公司页`}
      onClick={() => push({ name: "company", code: c.code })}
      onKeyDown={(e) => { if (e.key === "Enter") push({ name: "company", code: c.code }); }}
      className="cursor-pointer rounded-lg bg-[var(--surface)] px-3 py-2 hover:bg-[var(--surface-hover)]"
    >
      <div className="flex items-center gap-1.5">
        <span className="min-w-0 truncate text-[13px] font-semibold">{c.name}</span>
        <span className="num shrink-0 text-xs text-[var(--dim)]">{c.code}</span>
        {showStatus && <StatusTag status={c.status} />}
        <span className="ml-auto flex items-center gap-1">
          <CompanyTags c={c} deepKeys={deepKeys} />
          <StarButton {...star} label={`星标 ${c.name}`} />
        </span>
      </div>
      <div className="mt-0.5 truncate text-xs text-[var(--dim)]">{c.segment}{c.marketCap ? ` · ${cap(c.marketCap)}` : ""}</div>
      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs">
        {c.totalScore != null && <span className="text-[var(--dim)]">总分 <b className="num text-[var(--text)]">{c.totalScore}</b></span>}
        <span className="text-[var(--dim)]">近一年 <b className={`num ${chgClass(c.change1yNum)}`}>{c.change1yText ?? "—"}</b></span>
        {showEarnings && earn && <span className="text-[var(--dim)]">下次财报 <b className="num text-[var(--text)]">{earn}</b></span>}
        {c.review && c.reviewReason && <span className="truncate text-[var(--warn)]">{c.reviewReason}</span>}
      </div>
    </div>
  );
}

export function SegmentRow({ s, push }: { s: Segment; push: (r: Route) => void }) {
  return (
    <button
      type="button"
      onClick={() => push({ name: "segment", id: s.id })}
      className="flex w-full items-center gap-2.5 rounded-lg bg-[var(--surface)] px-3 py-2 text-left hover:bg-[var(--surface-hover)]"
    >
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-medium">{s.scoreName ?? s.name}</span>
        <span className="block truncate text-xs text-[var(--dim)]">{s.stage}{s.leader ? ` · ${s.leader}` : ""}</span>
      </span>
      <span className="ml-auto shrink-0">
        {s.score != null ? <ScoreBadge score={s.score} /> : <span className="text-xs text-[var(--dim)]">未评分</span>}
      </span>
    </button>
  );
}

// 区块标题 14px 粗体，上方 1px 细线分隔、间距 20px。
export function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-2.5 mt-5 border-t border-[var(--border)] pt-4 text-sm font-bold">{children}</h2>;
}

export function PageTitle({ children }: { children: string }) {
  return <h1 className="mt-4 text-base font-semibold">{children}</h1>;
}

// 核心结论：浅灰块 + 灰色序号。
export function Conclusions({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <div className="mt-3 rounded-lg bg-[var(--surface)] px-3 py-2.5">
      <ol className="space-y-1.5">
        {lines.slice(0, 3).map((t, i) => (
          <li key={i} className="flex gap-2 text-[13px] font-medium leading-snug">
            <span className="num shrink-0 text-[var(--dim)]">{i + 1}.</span>
            <span>{t}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// 信号一行结论：括号里的细节默认收起，点开看细节与原文。
export function splitEvent(event: string): { main: string; detail: string | null } {
  const idx = event.search(/[（(]/);
  if (idx <= 0) return { main: event, detail: null };
  const main = event.slice(0, idx).trim();
  let detail = event.slice(idx).trim();
  if ((detail.startsWith("（") && detail.endsWith("）")) || (detail.startsWith("(") && detail.endsWith(")"))) {
    detail = detail.slice(1, -1).trim();
  }
  return { main: main || event, detail: detail || null };
}

export function SignalLine({ s }: { s: Signal }) {
  const [open, setOpen] = useState(false);
  const { main, detail } = splitEvent(s.event);
  const expandable = detail != null || s.url != null;
  const head = (
    <>
      <span className="flex items-start gap-1.5">
        <PriorityBadge p={s.importance} />
        <span className={`shrink-0 text-xs font-medium ${s.direction === "利好" ? "text-[var(--up)]" : s.direction === "利空" ? "text-[var(--down)]" : "text-[var(--dim)]"}`}>{s.direction}</span>
        <span className="text-[13px] font-medium leading-snug">{main}</span>
        {expandable && <span aria-hidden className="ml-auto shrink-0 pl-1 text-xs text-[var(--dim)]">{open ? "−" : "+"}</span>}
      </span>
      <span className="num mt-0.5 block text-xs text-[var(--dim)]">{s.date} · {s.company} · {s.category}</span>
    </>
  );
  return (
    <div className="rounded-lg bg-[var(--surface)] px-3 py-2">
      {expandable ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="block w-full text-left">
          {head}
        </button>
      ) : (
        <div>{head}</div>
      )}
      {open && expandable && (
        <div className="mt-1.5 space-y-1 border-t border-[var(--line)] pt-1.5">
          {detail && <p className="text-[13px] leading-relaxed text-[var(--dim)]">{detail}</p>}
          {s.url && (
            <p>
              <a href={s.url} target="_blank" rel="noreferrer" className="text-[13px] font-medium text-[var(--accent)] underline">原文</a>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
