// 财报模块：首页板块、公司列表、单家详情、公司页入口。
import type { BoardEarnings, BoardEarningsDetail } from "@midas/shared";
import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

type Row = BoardEarnings["rows"][number];
type Full = BoardEarningsDetail["rows"][number];
type Detail = Full["detail"];
type Sig = Row["sig"];
type Sort = "最新" | "收入增速" | "净利增速";
export type EarningsRoute = { name: "earnings"; sig?: Sig } | { name: "earningsCompany"; code: string };
type Push = (r: EarningsRoute) => void;

const SIGS: Sig[] = ["强劲", "稳健", "分化", "承压"];
const SIG_CLS: Record<Sig, string> = {
  强劲: "bg-[var(--p1-bg)] text-[var(--p1-text)]",
  稳健: "bg-[var(--data-bg)] text-[var(--data)]",
  分化: "bg-[var(--p2-bg)] text-[var(--warn)]",
  承压: "bg-[var(--down-bg)] text-[var(--down)]",
};
const CARD = "rounded-lg bg-[var(--surface)]";
const useEarnings = () => useQuery({ queryKey: ["board", "earnings"], queryFn: () => api.earnings() });

const SigTag = ({ s }: { s: Sig }) => (
  <span className={`inline-block shrink-0 rounded-full px-1.5 py-px text-[11px] font-medium leading-4 ${SIG_CLS[s]}`}>{s}</span>
);
const yoyCls = (v: string) =>
  /^\+|扭亏|收窄/.test(v) ? "text-[var(--up)]" : /^−|转亏|扩大/.test(v) ? "text-[var(--down)]" : "";
const Yoy = ({ v }: { v: string }) => (v === "—" ? null : <b className={`num ml-1 ${yoyCls(v)}`}>{v}</b>);

// 文本标记：**重点**、{+涨}、{-跌}、换行。
function Rich({ t }: { t: string }): ReactNode {
  return t.split(/(\*\*.+?\*\*|\{[+-].+?\}|\n)/g).map((p, i) => {
    if (p === "\n") return <br key={i} />;
    if (p.startsWith("**")) return <b key={i}>{p.slice(2, -2)}</b>;
    if (/^\{[+-]/.test(p)) return <b key={i} className={`num ${p[1] === "+" ? "text-[var(--up)]" : "text-[var(--down)]"}`}>{p.slice(2, -1)}</b>;
    return p;
  });
}

const H2 = ({ children }: { children: ReactNode }) => (
  <h2 className="mb-2.5 mt-5 border-t border-[var(--border)] pt-4 text-sm font-bold">{children}</h2>
);

export function EarningsHome({ push }: { push: Push }) {
  const q = useEarnings();
  const rows = q.data?.rows ?? [];
  if (rows.length === 0) return null;
  return (
    <section aria-label="财报">
      <div className="mb-2.5 mt-5 flex items-baseline border-t border-[var(--border)] pt-4">
        <h2 className="text-sm font-bold">财报</h2>
        <button type="button" onClick={() => push({ name: "earnings" })} className="ml-auto text-xs text-[var(--dim)] hover:text-[var(--accent)]">
          全部 <span className="num">{rows.length}</span> 家 →
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {SIGS.map((s) => (
          <button key={s} type="button" onClick={() => push({ name: "earnings", sig: s })} className={`${CARD} px-2 py-2 text-left hover:bg-[var(--surface-hover)]`}>
            <span className="block text-[11px] text-[var(--dim)]">{s}</span>
            <span className="num mt-0.5 block text-xl font-bold leading-7">{rows.filter((r) => r.sig === s).length}</span>
          </button>
        ))}
      </div>
      <div className={`${CARD} mt-1.5 overflow-hidden`}>
        {rows.slice(0, 3).map((r, i) => (
          <button
            key={r.code}
            type="button"
            onClick={() => push({ name: "earningsCompany", code: r.code })}
            className={`flex min-h-9 w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--surface-hover)] ${i > 0 ? "border-t border-[var(--line)]" : ""}`}
          >
            <span className="num shrink-0 text-xs text-[var(--dim)]">{r.filed.slice(5)}</span>
            <span className="shrink-0 text-[13px] font-medium">{r.name}</span>
            <SigTag s={r.sig} />
            <span className="min-w-0 truncate text-[13px]">{r.line}</span>
            <span aria-hidden className="ml-auto shrink-0 text-[var(--dim)]">→</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={o === value}
          onClick={() => onChange(o)}
          className={`rounded-md px-2.5 py-1 text-xs ${o === value ? "bg-[var(--accent)] font-semibold text-white" : "bg-[var(--surface)] hover:bg-[var(--surface-hover)]"}`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

const growth = (v: string) =>
  v.endsWith("倍") ? parseFloat(v.slice(1)) * 100 : /^[+−]/.test(v) ? parseFloat(v.replace("−", "-")) : v === "持平" ? 0 : -1e9;

// 从详情返回列表时保留筛选。
const kept: { q: string; grp: string; sig: "全部" | Sig; sort: Sort; from?: EarningsRoute } = { q: "", grp: "全部", sig: "全部", sort: "最新" };
/** 返回列表时回到刚才那一份，筛选还在。 */
export const lastEarningsList = (): EarningsRoute => kept.from ?? { name: "earnings" };

export function EarningsListPage({ route, push }: { route: Extract<EarningsRoute, { name: "earnings" }>; push: Push }) {
  if (kept.from !== route) Object.assign(kept, { q: "", grp: "全部", sig: route.sig ?? "全部", sort: "最新", from: route });
  const [, redraw] = useState(0);
  const set = (p: Partial<typeof kept>) => { Object.assign(kept, p); redraw((n) => n + 1); };
  const data = useEarnings();
  const rows = data.data?.rows ?? [];
  const groups = ["全部", ...new Set(rows.map((r) => r.grp).sort((a, b) => rows.filter((r) => r.grp === b).length - rows.filter((r) => r.grp === a).length))];
  const kw = kept.q.trim().toLowerCase();
  const list = rows
    .filter((r) => (kept.grp === "全部" || r.grp === kept.grp) && (kept.sig === "全部" || r.sig === kept.sig) && (r.name + r.code).toLowerCase().includes(kw))
    .sort((a, b) => kept.sort === "最新" ? b.filed.localeCompare(a.filed) : kept.sort === "收入增速" ? growth(b.revYoy) - growth(a.revYoy) : growth(b.profitYoy) - growth(a.profitYoy));
  return (
    <div>
      <h1 className="mt-4 text-base font-semibold">财报</h1>
      <input
        value={kept.q}
        onChange={(e) => set({ q: e.target.value })}
        placeholder="搜索公司"
        aria-label="搜索公司"
        className={`${CARD} mt-3 w-full px-3 py-2 text-[13px] outline-none`}
      />
      <Chips label="行业" options={groups} value={kept.grp} onChange={(grp) => set({ grp })} />
      <Chips label="强弱" options={["全部", ...SIGS] as ("全部" | Sig)[]} value={kept.sig} onChange={(sig) => set({ sig })} />
      <Chips label="排序" options={["最新", "收入增速", "净利增速"] as Sort[]} value={kept.sort} onChange={(sort) => set({ sort })} />
      <div className="mt-3 space-y-1.5">
        {data.isPending && <p className="text-[13px] text-[var(--dim)]">加载中…</p>}
        {!data.isPending && list.length === 0 && <p className="text-[13px] text-[var(--dim)]">暂无</p>}
        {list.map((r) => (
          <button key={r.code} type="button" onClick={() => push({ name: "earningsCompany", code: r.code })} className={`${CARD} block w-full px-3 py-2.5 text-left hover:bg-[var(--surface-hover)]`}>
            <span className="flex items-center gap-1.5">
              <b className="text-[13px]">{r.name}</b>
              <span className="num text-xs text-[var(--dim)]">{r.code}</span>
              <SigTag s={r.sig} />
              <span className="num ml-auto text-xs text-[var(--dim)]">{r.filed}</span>
            </span>
            <span className="mt-1 block text-[13px]">{r.line}</span>
            <span className="mt-1 block text-xs text-[var(--dim)]">
              收入 {r.rev}<Yoy v={r.revYoy} /><span className="ml-3">净利 {r.profit}</span><Yoy v={r.profitYoy} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Bars({ c }: { c: Detail["charts"][number] }) {
  const W = 340, H = 150, n = c.l.length, k = c.s.length;
  const vs = c.s.flatMap((s) => s.v).filter((v): v is number => v != null);
  const top = Math.max(0, ...vs), bot = Math.min(0, ...vs), pt = 16, pb = bot < 0 ? 32 : 18;
  const y = (v: number) => pt + ((top - v) / (top - bot || 1)) * (H - pt - pb);
  const slot = W / n, bw = Math.min(24, (slot - 8 - 2 * (k - 1)) / k);
  const f = (v: number) => v.toLocaleString("en", { minimumFractionDigits: c.d, maximumFractionDigits: c.d }).replace("-", "−");
  return (
    <div className={`${CARD} min-w-0 px-2.5 pb-1.5 pt-2`}>
      <div className="text-xs font-semibold">
        {c.t}
        {k > 1 && c.s.map((s, j) => (
          <span key={s.n} className="ml-2 text-[11px] font-normal text-[var(--dim)]">
            <i className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: j === k - 1 ? "var(--data)" : "var(--data-light)" }} />{s.n}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={c.t}>
        {c.l.map((lab, i) => {
          const x0 = slot * i + (slot - bw * k - 2 * (k - 1)) / 2, last = i === n - 1;
          return (
            <g key={i}>
              {c.s.map((s, j) => {
                const v = s.v[i];
                if (v == null) return null;
                const x = x0 + j * (bw + 2), a = Math.min(y(v), y(0)), h = Math.max(1, Math.abs(y(v) - y(0)));
                const strong = k > 1 ? j === k - 1 : last;
                const fill = v < 0 && k === 1 ? (strong ? "var(--down)" : "#EFB0B0") : strong ? "var(--data)" : "var(--data-light)";
                return (
                  <g key={j}>
                    <rect x={x} y={a} width={bw} height={h} rx={2} fill={fill} />
                    <text x={x + bw / 2} y={v >= 0 ? a - 4 : a + h + 10} textAnchor="middle" fontSize={k > 1 ? 8.6 : 9.6} fontWeight={last ? 700 : 400} fill="var(--text)">{f(v)}</text>
                  </g>
                );
              })}
              <text x={slot * i + slot / 2} y={H - 3} textAnchor="middle" fontSize={9.5} fill="var(--dim)">{lab}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Arch({ a }: { a: Detail["arch"] }) {
  if (a.t === "panels") {
    return (
      <div className="grid gap-1.5 sm:grid-cols-2">
        {a.i.map((p, i) => (
          <div key={i} className={`${CARD} px-3 py-2.5 text-[13px]`}>
            <b><Rich t={p.a} /></b>
            {(p.r ?? []).map((r, j) => (
              <div key={j} className="mt-1 leading-relaxed">{r[0] && <span className="mr-2 text-[var(--dim)]">{r[0]}</span>}<Rich t={r[1] ?? ""} /></div>
            ))}
          </div>
        ))}
      </div>
    );
  }
  return (
    <>
      {a.r && <div className={`${CARD} mb-1.5 px-3 py-2 text-center text-[13px] font-semibold`}><Rich t={Array.isArray(a.r) ? a.r.join(" ") : a.r} /></div>}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-stretch sm:gap-1">
        {a.i.map((x, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-stretch sm:gap-1">
            {a.t === "flow" && i > 0 && <span aria-hidden className="hidden shrink-0 self-center text-xs text-[var(--dim)] sm:block">→</span>}
            <div className={`${CARD} min-w-0 flex-1 px-1.5 py-2 text-center`}>
              {x.g && <span className="block text-xs text-[var(--dim)]"><Rich t={x.g} /></span>}
              <b className="block text-[13px]"><Rich t={x.a} /></b>
              <span className="block text-xs leading-relaxed text-[var(--dim)]"><Rich t={x.b ?? ""} /></span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export function EarningsCompanyPage({ code, inBoard, onCompany }: { code: string; inBoard: (boardCode: string) => string | null; onCompany: (boardCode: string) => void }) {
  const q = useQuery({ queryKey: ["board", "earningsDetail", code], queryFn: () => api.earningsDetail(code) });
  const [at, setAt] = useState(0);
  if (q.isPending) return <p className="mt-8 text-[13px] text-[var(--dim)]">加载中…</p>;
  const r = q.data?.rows[at];
  if (!r) return <p className="mt-8 text-[13px] text-[var(--dim)]">未找到</p>;
  const d = r.detail, seg = inBoard(r.boardCode);
  return (
    <div>
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <h1 className="text-base font-semibold">{r.name}</h1>
        <span className="num text-[13px] text-[var(--dim)]">{r.code}</span>
        <SigTag s={r.sig} />
        <span className="ml-auto text-xs text-[var(--dim)]">{r.period}</span>
      </div>
      {q.data && q.data.rows.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {q.data.rows.map((x, i) => (
            <button key={x.period} type="button" aria-pressed={i === at} onClick={() => setAt(i)} className={`rounded-md px-2.5 py-1 text-xs ${i === at ? "bg-[var(--accent)] font-semibold text-white" : "bg-[var(--surface)]"}`}>{x.period}</button>
          ))}
        </div>
      )}
      <p className="mt-2 text-sm font-semibold">{d.sub}</p>
      {seg && (
        <div className="mt-2 flex items-center gap-2 text-xs text-[var(--dim)]">
          所在产业链
          <button type="button" onClick={() => onCompany(r.boardCode)} className="rounded-full bg-[var(--chip)] px-2.5 py-1 font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]">{seg} →</button>
        </div>
      )}
      <p className={`${CARD} mt-3 px-3 py-2.5 text-sm leading-relaxed`}><Rich t={d.core} /></p>
      <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {d.tiles.map((t) => (
          <div key={t.k} className={`${CARD} min-w-0 px-2.5 py-2`}>
            <span className="block text-xs text-[var(--dim)]">{t.k}</span>
            <b className={`num block whitespace-nowrap leading-7 ${(t.v + t.u).length > 12 ? "text-[15px]" : "text-lg"}`}>{t.v}<small className="ml-0.5 text-[11px]">{t.u}</small></b>
            {t.s.map((x, i) => <span key={i} className="block text-[11px] leading-relaxed text-[var(--dim)]"><Rich t={x} /></span>)}
          </div>
        ))}
      </div>
      <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">{d.charts.map((c) => <Bars key={c.t} c={c} />)}</div>

      <H2>{d.archTitle}</H2>
      <Arch a={d.arch} />

      <H2>要读懂的数字</H2>
      <div className={`${CARD} text-[13px]`}>
        {d.nums.map((n, i) => (
          <div key={i} className={`grid gap-x-3 gap-y-0.5 px-3 py-2.5 sm:grid-cols-[19%_33%_1fr] ${i > 0 ? "border-t border-[var(--line)]" : ""}`}>
            <b><Rich t={n[0] ?? ""} /></b>
            <span className="text-[var(--dim)]"><Rich t={n[1] ?? ""} /></span>
            <span><Rich t={n[2] ?? ""} /></span>
          </div>
        ))}
      </div>

      <H2>核心判断</H2>
      <div className="space-y-1.5">
        {(["强", "弱", "变化"] as const).map((k, i) => (
          <div key={k} className={`${CARD} flex gap-3 px-3 py-2 text-[13px]`}>
            <b className={`w-8 shrink-0 ${["text-[var(--up)]", "text-[var(--down)]", ""][i]}`}>{k}</b>
            <span><Rich t={d.judge[i] ?? ""} /></span>
          </div>
        ))}
      </div>

      <H2>下季看什么</H2>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {d.next.map((n, i) => (
          <div key={i} className={`${CARD} px-3 py-2`}>
            <b className="block text-[13px]"><Rich t={n[0] ?? ""} /></b>
            <span className="text-xs text-[var(--dim)]"><Rich t={n[1] ?? ""} /></span>
          </div>
        ))}
      </div>
    </div>
  );
}

// 公司页入口：有财报的公司显示一行，点进财报详情。
export function EarningsLink({ boardCode, push }: { boardCode: string; push: Push }) {
  const q = useEarnings();
  const r = useMemo(() => q.data?.rows.find((x) => x.boardCode === boardCode), [q.data, boardCode]);
  if (!r) return null;
  return (
    <button type="button" onClick={() => push({ name: "earningsCompany", code: r.code })} className={`${CARD} mt-3 flex min-h-9 w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--surface-hover)]`}>
      <span className="shrink-0 text-xs text-[var(--dim)]">财报 · {r.period}</span>
      <SigTag s={r.sig} />
      <span className="min-w-0 truncate text-[13px] font-medium">{r.line}</span>
      <span aria-hidden className="ml-auto shrink-0 text-[var(--dim)]">→</span>
    </button>
  );
}
