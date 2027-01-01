// 主题研究页（主题页「研究」标签）与板块页。
import type { BoardResearch } from "@midas/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

type Data = BoardResearch;
type Theme = Data["themes"][number];
type Seg = Theme["segs"][number];
type Co = Theme["cos"][number];
type Box = { t: string; l: string; segs: Seg[]; cos: Co[] };
type Layer = { c: "b" | "o" | "p" | "g"; up: string | null; b: Box[] };
export type ResearchRoute = { name: "company"; code: string } | { name: "segment"; id: number } | { name: "item"; key: string };
type Push = (r: ResearchRoute) => void;

export const HUE = { b: "#D5566A", o: "#C8102E", p: "#9E1024", g: "#6E0E1C" };
const IN = "#C8102E", OUT = "#C9BFAD";
export const LINE = "border-[var(--line)]";
export const DIM = "text-[var(--dim)]";
const PANEL = "min-w-0 rounded-lg bg-[var(--surface)] px-3 py-2.5 text-[13px]";
export const SIG_CLS: Record<string, string> = {
  强劲: "bg-[var(--p1-bg)] text-[var(--p1-text)]", 稳健: "bg-[var(--data-bg)] text-[var(--data)]",
  分化: "bg-[var(--p2-bg)] text-[var(--warn)]", 承压: "bg-[var(--down-bg)] text-[var(--down)]",
};

// ---------- 文字与数字 ----------

const ZH: [string, string][] = [
  ["SK hynix", "SK 海力士"], ["Samsung", "三星"], ["TSMC", "台积电"], ["Lam Research", "泛林"], ["Applied Materials", "应用材料"],
  ["Tokyo Electron", "东京电子"], ["Advantest", "爱德万"], ["Broadcom", "博通"], ["NVIDIA", "英伟达"], ["NVDA", "英伟达"],
  ["SK海力士", "SK 海力士"], ["博通 博通", "博通"], ["台积电 台积电", "台积电"],
];
export const clean = (s: string | null) =>
  ZH.reduce((a, [x, y]) => a.replaceAll(x, y), s ?? "").replace(/（[^）]*）/g, "").replace(/\([^)]*\)/g, "").trim();
export function clip(raw: string | null, n: number): string {
  const s = clean(raw);
  if (s.length <= n) return s;
  const p = s.split(/[；;。]/)[0]!;
  return p.length <= n ? p : p.split(/[，,：]/)[0]!;
}
// 原名去掉括号后分不清的几个。
const SHORT: [string, string][] = [
  ["负债业务（存款", "存款"], ["资产业务（对公", "对公贷款"], ["资产业务（零售", "零售贷款"], ["中间业务（支付", "支付结算"],
  ["中间业务（财富", "财富管理"], ["中间业务（托管", "托管和投行"], ["电力 / 矿场", "电力和矿场"], ["支付 / 跨境", "支付和卡组织"],
];
export const segName = (s: string) => {
  const hit = SHORT.find(([k]) => s.startsWith(k));
  if (hit) return hit[1];
  const c = clean(s).split(/ \/ /)[0]!, p = c.split(/[：:]|——/);
  return p.length > 1 && p[1]!.length <= 12 ? p[1]!.trim() : c.split("—").pop()!.trim();
};
// 龙头：去掉股票代码，最多三家。
export const leader = (s: string | null) => [...new Set(clean(s).split(/[；;。]/)[0]!.split(/[/／、]/)
  .map((x) => x.replace(/\s?\d{5,6}(\.\w+)?/g, "").replace(/\s[A-Z]{2,5}$/, "").trim()).filter(Boolean))].slice(0, 3).join("、") || "—";
export const coName = (c: { name: string }) =>
  /^SK/.test(c.name) ? "SK 海力士" : c.name.replace(/^([\u4e00-\u9fa5]+) [A-Za-z].*$/, "$1")
    .replace(/ (Bioscience|Therapeutics|Biomedicines|Life Sciences|Bioworks)$/, "");
const sign = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "");
const pct = (v: number | null | undefined) =>
  v == null ? "—" : v >= 1000 ? `+${Math.round(v / 100)} 倍` : `${sign(v)}${Math.abs(v).toFixed(1)}%`;
const tone = (v: number | null | undefined) => (!v ? DIM : v > 0 ? "text-[var(--up)]" : "text-[var(--down)]");
export const Pct = ({ v }: { v: number | null | undefined }) => <span className={`tabular-nums ${tone(v)}`}>{pct(v)}</span>;
// 净利大于收入，利润不是主业挣的。
const offCore = (c: Co) => (c.fin?.n ?? 0) > 100;
const median = (a: (number | null | undefined)[]) => {
  const s = a.filter((x): x is number => x != null).sort((x, y) => x - y), m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2) : null;
};
const peText = (s: string | null) => {
  const m = /-?[\d.,]+/.exec(s ?? ""), v = m ? Number(m[0].replace(/,/g, "")) : NaN;
  if (/亏|负/.test(s ?? "") || v < 0) return "亏损";
  return !v ? "—" : v >= 300 ? "300+" : v.toFixed(0);
};

// ---------- 小零件 ----------

export const H = ({ children }: { children: ReactNode }) => (
  <h2 className="mb-2 mt-6 border-l-[3px] border-[var(--accent)] pl-2 text-sm font-bold leading-tight">{children}</h2>
);
export const Con = ({ children }: { children: ReactNode }) => (
  <p className="mt-3 rounded-r-lg border-l-[3px] border-[var(--accent)] bg-[var(--soft)] px-3 py-2.5 text-sm font-semibold leading-relaxed">{children}</p>
);
const Tag = ({ cls, children }: { cls: string; children: ReactNode }) => (
  <span className={`ml-1.5 inline-block rounded-full px-1.5 py-px text-[11px] font-medium leading-4 ${cls}`}>{children}</span>
);
const Bar = ({ v }: { v: number | null }) => (
  <span className="whitespace-nowrap tabular-nums">
    <span className="mr-1.5 inline-block h-1.5 w-12 overflow-hidden rounded-full bg-[var(--line)] align-middle">
      <span className="block h-full rounded-full" style={{ width: `${((v ?? 0) / 30) * 100}%`, background: "var(--accent)" }} />
    </span>
    {v ?? "—"}
  </span>
);
// 表格：窄屏在框内横向滑动。cols 以「>」开头的列右对齐。
function Table({ cols, rows }: { cols: string[]; rows: { key: string; cells: ReactNode[]; onClick?: () => void }[] }) {
  const right = (i: number) => (cols[i]!.startsWith(">") ? "text-right whitespace-nowrap tabular-nums" : "");
  return (
    <div className={`overflow-x-auto rounded-lg border ${LINE}`}>
      <table className="w-full min-w-[640px] border-collapse sm:min-w-0 text-[13px]">
        <thead>
          <tr className="bg-[var(--surface)] text-xs">
            {cols.map((c, i) => <th key={c} className={`whitespace-nowrap px-2.5 py-1.5 text-left font-semibold ${right(i)}`}>{c.replace(">", "")}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} onClick={r.onClick} className={`border-t ${LINE} align-top ${r.onClick ? "cursor-pointer hover:bg-[var(--surface)]" : ""}`}>
              {r.cells.map((c, i) => <td key={i} className={`px-2.5 py-1.5 ${i === 0 ? "whitespace-nowrap font-semibold" : ""} ${right(i)}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
// 行内公司名，用 span 免得被全局按钮最小高度撑开行距。
export const NameBtn = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <span
    role="link" tabIndex={0} className="cursor-pointer hover:text-[var(--accent)] hover:underline"
    onClick={(e) => { e.stopPropagation(); onClick(); }} onKeyDown={(e) => { if (e.key === "Enter") onClick(); }}
  >{children}</span>
);
const Names = ({ cos, push }: { cos: Co[]; push: Push }) => cos.length === 0 ? <span className={DIM}>—</span> : (
  <>{cos.map((c, i) => <span key={c.code}>{i > 0 && "、"}<NameBtn onClick={() => push({ name: "company", code: c.code })}>{coName(c)}</NameBtn></span>)}</>
);
const segCos = (t: Theme, s: Seg) => t.cos.filter((c) => c.seg === s.name).sort((a, b) => Number(b.pool) - Number(a.pool));
const conc = (t: Theme, s: Seg) => t.text?.cc[s.name] ?? (clip(s.con, 24) || "—");

// ---------- 供货地图 ----------

function layersOf(t: Theme): Layer[] {
  const cosOf = (segs: Seg[]) => t.cos.filter((c) => segs.some((s) => s.name === c.seg));
  if (t.text) {
    return t.text.map.map((l) => ({
      c: l.c, up: l.up,
      b: l.b.map((b) => { const segs = t.segs.filter((s) => b.s.includes(s.name)); return { t: b.t, l: b.l, segs, cos: cosOf(segs) }; }),
    }));
  }
  return (["下游", "中游", "上游"] as const).map((stage, i) => ({
    c: (["b", "o", "g"] as const)[i]!, up: null,
    b: t.segs.filter((s) => s.stage === stage).slice(0, 3).map((s) => ({ t: clip(segName(s.name), 12), l: leader(s.leader), segs: [s], cos: cosOf([s]) })),
  })).filter((l) => l.b.length > 0);
}

function SupplyMap({ t, push }: { t: Theme; push: Push }) {
  const [open, setOpen] = useState<string | null>(null);
  const layers = layersOf(t);
  if (layers.length === 0) return null;
  const sel = layers.flatMap((l) => l.b).find((b) => b.t === open);
  return (
    <>
      <H>谁给谁供货</H>
      {layers.map((l, i) => (
        <div key={i}>
          {i > 0 && l.up === "" && <div className="h-2" />}
          {i > 0 && l.up !== "" && <div className={`text-center text-xs leading-[26px] ${DIM}`}>↓{l.up ? ` ${l.up}` : ""}</div>}
          <div className="flex items-stretch gap-1.5 sm:gap-2">
            {l.b.map((b) => {
              const pool = b.cos.filter((c) => c.pool).length, on = open === b.t;
              return (
                <button
                  key={b.t} type="button" aria-expanded={on} onClick={() => setOpen(on ? null : b.t)}
                  className={`min-w-0 flex-1 overflow-hidden rounded-lg border text-center hover:shadow ${open && !on ? "opacity-50" : ""}`}
                  style={{ borderColor: HUE[l.c], background: `${HUE[l.c]}12`, boxShadow: on ? `0 0 0 2px ${HUE[l.c]}` : undefined }}
                >
                  <span className="block px-1 py-1 text-xs font-bold text-white sm:text-[13px]" style={{ background: HUE[l.c] }}>{b.t}</span>
                  <span className="block px-1.5 pt-1.5 text-xs leading-relaxed">{b.l}</span>
                  <span className={`block px-1.5 pb-2 text-xs ${DIM}`}>
                    {b.segs[0]?.score != null && `${b.segs[0].score} 分`}
                    {pool > 0 && <b className="text-[var(--text)]"> · 池内 {pool}</b>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {sel && <BoxDetail t={t} b={sel} push={push} />}
    </>
  );
}

function BoxDetail({ t, b, push }: { t: Theme; b: Box; push: Push }) {
  const node = t.nodes.find((n) => b.segs.some((s) => s.id === n.segId || s.name === n.node));
  return (
    <div className="mt-3">
      <H>{b.t}</H>
      <Table
        cols={["环节", "卡的程度", "集中到什么地步", "几家能做", "龙头"]}
        rows={b.segs.map((s) => ({
          key: String(s.id), onClick: () => push({ name: "segment", id: s.id }),
          cells: [clip(segName(s.name), 14), <Bar key="b" v={s.score} />, conc(t, s), clip(s.makers, 16) || "—", leader(s.leader)],
        }))}
      />
      {node && (node.why || node.sub) && (
        <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
          {node.why && <div className={PANEL}><b>为什么卡</b><p className="mt-1 leading-relaxed">{clip(node.why, 90)}</p></div>}
          {node.sub && <div className={PANEL}><b>会不会被替代</b><p className="mt-1 leading-relaxed">{clip(node.sub, 70)}</p></div>}
        </div>
      )}
      {b.cos.length > 0 && <div className="mt-1.5"><Score cos={b.cos} push={push} /></div>}
    </div>
  );
}

// ---------- 成绩单 ----------

function Score({ cos, push }: { cos: Co[]; push: Push }) {
  const [all, setAll] = useState(false);
  const sorted = [...cos].sort((a, b) => Number(b.pool) - Number(a.pool) || (b.fin?.g ?? -1e9) - (a.fin?.g ?? -1e9));
  const rows = all ? sorted : sorted.slice(0, 10);
  return (
    <>
      <Table
        cols={["公司", "环节", ">收入", ">增速", "期间", ">净利率", ">近1年股价", ">市盈率"]}
        rows={rows.map((c) => ({
          key: c.code, onClick: () => push({ name: "company", code: c.code }),
          cells: [
            <span key="n">{coName(c)}{c.pool && <Tag cls="bg-[var(--accent)] text-white">池内</Tag>}{c.sig && <Tag cls={SIG_CLS[c.sig] ?? ""}>{c.sig}</Tag>}</span>,
            clip(segName(c.seg), 10), c.fin?.r ?? "—", <Pct key="g" v={c.fin?.g} />,
            <span key="p" className={`whitespace-nowrap ${DIM}`}>{c.fin?.p ?? "—"}</span>,
            c.fin?.n == null ? "—" : offCore(c) ? <span key="m" className={DIM}>非主业</span> : c.fin.n < 0 ? <span key="m" className={DIM}>亏损</span> : `${c.fin.n.toFixed(1)}%`,
            <Pct key="y" v={c.y1} />, peText(c.pe),
          ],
        }))}
      />
      {sorted.length > 10 && (
        <button type="button" onClick={() => setAll(!all)} className={`w-full py-2 text-center text-[13px] ${DIM} hover:text-[var(--text)]`}>
          {all ? "收起 ↑" : `全部 ${sorted.length} 家 ↓`}
        </button>
      )}
    </>
  );
}

// ---------- 散点图 ----------

type Pt = { c: Co; x: number; y: number };

// 坐标范围取大多数公司所在区间，超出的点钉在边缘并标出真实值。
function scale(vals: number[], floor: number) {
  const s = [...vals].sort((a, b) => a - b), q = (p: number) => s[Math.round((s.length - 1) * p)]!;
  const lo = Math.max(floor, Math.min(0, q(0.06))), hi = Math.max(10, Math.min(q(0.95), Math.max(60, 3 * q(0.8))));
  const st = [5, 10, 20, 25, 50, 100].find((k) => (hi - lo) / k <= 6) ?? 200;
  return { a: Math.floor(lo / st) * st, z: Math.ceil((hi * 1.02) / st) * st, st };
}

function Scatter({ title, pts, yLabel, push }: { title: string; pts: Pt[]; yLabel: string; push: Push }) {
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(690);
  const [tip, setTip] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(300, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  if (pts.length < 4) return null;
  const small = W < 500, HT = small ? 290 : 310, L = 44, R = 20, T = 10, B = 40;
  const X = scale(pts.map((p) => p.x), -60), Y = scale(pts.map((p) => p.y), -70);
  const cl = (v: number, s: typeof X) => Math.max(s.a, Math.min(s.z, v));
  const sx = (v: number) => L + ((cl(v, X) - X.a) / (X.z - X.a)) * (W - L - R);
  const sy = (v: number) => HT - B - ((cl(v, Y) - Y.a) / (Y.z - Y.a)) * (HT - B - T);
  const ticks = (s: typeof X) => Array.from({ length: Math.round((s.z - s.a) / s.st) + 1 }, (_, i) => s.a + i * s.st);
  const out = (p: Pt) => p.x < X.a || p.x > X.z || p.y < Y.a || p.y > Y.z;

  // 标签避让：先标超界和池内，放不下就不标，悬停可看。
  const dots = pts.map((p) => [sx(p.x) - 6, sy(p.y) - 6, sx(p.x) + 6, sy(p.y) + 6] as const);
  const used: (readonly [number, number, number, number])[] = [];
  const labels: { x: number; y: number; t: string; b: boolean }[] = [];
  const order = [...pts].sort((a, b) =>
    Number(out(b)) - Number(out(a)) || Number(b.c.pool) - Number(a.c.pool) || Math.abs(b.x) + Math.abs(b.y) - Math.abs(a.x) - Math.abs(a.y));
  for (const p of order) {
    if (labels.length >= (small ? 8 : W > 900 ? 24 : 16)) break;
    const extra = p.x > X.z || p.x < X.a ? pct(p.x) : p.y > Y.z || p.y < Y.a ? `${yLabel.replace("近1年", "")} ${pct(p.y)}` : "";
    const t = coName(p.c) + (extra ? ` ${extra}` : "");
    const w = [...t].reduce((s, h) => s + (h.charCodeAt(0) < 256 ? 6.6 : 11.8), 0), x = sx(p.x), y = sy(p.y);
    for (const [bx, by] of [[x + 8, y - 7], [x - 8 - w, y - 7], [x - w / 2, y - 22], [x - w / 2, y + 8], [x - 8 - w, y + 3], [x + 8, y + 3], [x - 8 - w, y - 18], [x + 8, y - 18]] as const) {
      const r = [bx, by, bx + w, by + 14] as const;
      if (r[0] < L + 2 || r[2] > W - R || r[1] < T - 4 || r[3] > HT - B) continue;
      if ([...used, ...dots].some((u) => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) continue;
      used.push(r);
      labels.push({ x: bx, y: by + 11, t, b: p.c.pool });
      break;
    }
  }
  const h = tip != null ? pts[tip] : undefined;
  return (
    <>
      <H>{title}</H>
      <div className={`relative rounded-lg border ${LINE} py-2`}>
        <div className={`flex gap-3.5 px-3 text-xs ${DIM}`}>
          {([["池内", IN], ["观察", OUT]] as const).map(([n, c]) => (
            <span key={n}><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: c }} />{n}</span>
          ))}
          <span className="ml-auto">↑ {yLabel}</span>
        </div>
        <div ref={ref}>
          <svg width={W} height={HT} viewBox={`0 0 ${W} ${HT}`} className="block" style={{ fontSize: 11 }} fill="var(--dim)" role="img" aria-label={title}>
            {ticks(X).map((v) => (
              <g key={`x${v}`}><line x1={sx(v)} x2={sx(v)} y1={T} y2={HT - B} stroke={v === 0 ? "var(--axis)" : "var(--border)"} /><text x={sx(v)} y={HT - B + 15} textAnchor="middle">{v}%</text></g>
            ))}
            {ticks(Y).map((v) => (
              <g key={`y${v}`}><line x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} stroke={v === 0 ? "var(--axis)" : "var(--border)"} /><text x={L - 6} y={sy(v) + 4} textAnchor="end">{v}%</text></g>
            ))}
            <text x={W - R} y={HT - 8} textAnchor="end">收入增速 →</text>
            {pts.map((p, i) => <circle key={p.c.code} cx={sx(p.x)} cy={sy(p.y)} r={tip === i ? 6.5 : 5} fill={p.c.pool ? IN : OUT} stroke="#fff" strokeWidth={2} />)}
            {labels.map((l) => <text key={l.t} x={l.x} y={l.y} style={{ fontSize: 11.5, fontWeight: l.b ? 600 : 400 }} fill="var(--text)" pointerEvents="none">{l.t}</text>)}
            {pts.map((p, i) => (
              <circle
                key={p.c.code} cx={sx(p.x)} cy={sy(p.y)} r={12} fill="transparent" className="cursor-pointer"
                onMouseEnter={() => setTip(i)} onMouseLeave={() => setTip(null)} onClick={() => push({ name: "company", code: p.c.code })}
              />
            ))}
          </svg>
          {h && (
            <div
              className="pointer-events-none absolute z-10 whitespace-nowrap rounded-md bg-[var(--text)] px-2.5 py-1.5 text-xs leading-relaxed text-white"
              style={{ left: Math.min(sx(h.x) + 12, W - 150), top: Math.max(4, sy(h.y) - 30) }}
            >
              <b>{coName(h.c)}</b><br />收入增速 {pct(h.x)}<br />{yLabel} {pct(h.y)}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function MarginChart({ cos, push }: { cos: Co[]; push: Push }) {
  const gross = cos.filter((c) => c.fin?.m != null).length >= cos.length * 0.7;
  const pts = cos.flatMap((c) => {
    const y = gross ? c.fin?.m : offCore(c) ? null : c.fin?.n;
    return c.fin?.g != null && y != null ? [{ c, x: c.fin.g, y }] : [];
  });
  return <Scatter title="谁长得快，谁赚得厚" pts={pts} yLabel={gross ? "毛利率" : "净利率"} push={push} />;
}

// ---------- 其余区块 ----------

function Tiles({ t }: { t: Theme }) {
  const top = t.segs[0], g = t.cos.map((c) => c.fin?.g).filter((v): v is number => v != null);
  const raw = (t.prosperity ?? "").split(" · ");
  const [name, val] = t.text?.pros ?? [raw[1] ? raw[0]! : "", raw[1] ?? raw[0] ?? ""];
  const tiles: [string, string, string][] = [
    ["景气", clip(val!, 16) || "—", clip(name!, 24)],
    ["最硬的卡点", top ? clip(segName(top.name), 12) : "—", top?.score != null ? `${top.score} / 30 分` : ""],
    ["公司收入增速", pct(median(g)), g.length ? `${g.length} 家里 ${g.filter((v) => v > 0).length} 家在涨` : ""],
    ["池内", `${t.cos.filter((c) => c.pool).length} 家`, `跟踪 ${t.cos.length} 家`],
  ];
  return (
    <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
      {tiles.map(([k, v, s]) => (
        <div key={k} className="min-w-0 rounded-lg bg-[var(--surface)] px-3 py-2">
          <span className={`block text-xs ${DIM}`}>{k}</span>
          <b className="block text-base leading-snug tabular-nums">{v}</b>
          <span className={`block text-xs ${DIM}`}>{s}</span>
        </div>
      ))}
    </div>
  );
}

function Chokes({ rows, push, cols }: { rows: { t: Theme; s: Seg }[]; push: Push; cols: "公司" | "主题" }) {
  return (
    <Table
      cols={["环节", "卡的程度", "集中到什么地步", "龙头", cols === "公司" ? "我们跟踪" : "主题"]}
      rows={rows.map(({ t, s }) => ({
        key: String(s.id), onClick: () => push({ name: "segment", id: s.id }),
        cells: [clip(segName(s.name), 12), <Bar key="b" v={s.score} />, conc(t, s), leader(s.leader), cols === "公司" ? <Names key="c" cos={segCos(t, s).slice(0, 3)} push={push} /> : t.name],
      }))}
    />
  );
}

const TAKES = [["最直接受益", "#1A7540"], ["最稳", "#2B5FC7"], ["最需要证明", "#8A6508"]] as const;

function Watch({ t }: { t: Theme }) {
  const today = new Date().toISOString().slice(0, 10);
  const ti = t.nodes.flatMap((n) => n.ti.slice(0, 2)).slice(0, 5);
  const next = t.cos.flatMap((c) => { const d = /20\d\d-\d\d-\d\d/.exec(c.next ?? "")?.[0]; return d && d >= today ? [{ d, c }] : []; })
    .sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5);
  const inv = t.cos.filter((c) => c.pool && c.inv).slice(0, 3);
  const blocks: [string, ReactNode[]][] = [
    ["先行指标", ti.map((x, i) => <p key={i}>{x.name} <b className="tabular-nums">{clip(x.value, 40)}</b>{x.dir === "up" ? <span className="text-[var(--up)]"> ↑</span> : x.dir === "down" ? <span className="text-[var(--down)]"> ↓</span> : null}</p>)],
    ["下次财报", next.map(({ d, c }) => <p key={c.code}><span className={`tabular-nums ${DIM}`}>{d.slice(5)}</span> {coName(c)}</p>)],
    ["出现这些就算看错", inv.map((c) => <p key={c.code}>{coName(c)}：{clip(c.inv, 26)}</p>)],
  ];
  const show = blocks.filter(([, r]) => r.length > 0);
  if (show.length === 0) return null;
  return (
    <>
      <H>接下来盯什么</H>
      <div className={`grid gap-1.5 ${show.length === 3 ? "sm:grid-cols-3" : show.length === 2 ? "sm:grid-cols-2" : ""}`}>
        {show.map(([k, r]) => <div key={k} className={`${PANEL} space-y-1 leading-relaxed`}><b>{k}</b>{r}</div>)}
      </div>
    </>
  );
}

const MARKETS: [string, RegExp][] = [
  ["中国 A 股", /^\d{6}$|\.(SH|SZ|BJ)$/], ["中国香港", /\.HK$/], ["日本、韩国和中国台湾", /\.(T|KQ|KS|TW|TWO)$/],
  ["欧洲", /\.(DE|SW|L|PA|AS|MI|ST|CO|VI|HE|OL|BR|MC)$/], ["美国", /./],
];
function Where({ t, push }: { t: Theme; push: Push }) {
  const by = new Map<string, Co[]>();
  for (const c of t.cos) { const m = MARKETS.find(([, r]) => r.test(c.code))![0]; by.set(m, [...(by.get(m) ?? []), c]); }
  const rows = MARKETS.filter(([m]) => by.has(m));
  if (rows.length === 0) return null;
  return (
    <>
      <H>在哪里上市</H>
      <div className={`rounded-lg border ${LINE} text-[13px]`}>
        {rows.map(([m], i) => (
          <div key={m} className={`flex gap-3 px-2.5 py-1.5 ${i ? `border-t ${LINE}` : ""}`}>
            <b className="w-20 shrink-0 sm:w-40">{m}</b><span className="leading-relaxed"><Names cos={by.get(m)!} push={push} /></span>
          </div>
        ))}
      </div>
    </>
  );
}

function Links({ t, push }: { t: Theme; push: Push }) {
  if (t.links.length === 0) return null;
  return (
    <>
      <H>和谁连着</H>
      <div className="flex flex-wrap gap-1.5">
        {t.links.map((l, i) => (
          <button key={i} type="button" onClick={() => push({ name: "item", key: l.key })} className="rounded-full bg-[var(--chip)] px-3 py-1 text-xs font-medium hover:bg-[var(--line)]">
            {l.name} · {l.label}
          </button>
        ))}
      </div>
    </>
  );
}

const useResearch = (items: string[], sector?: string) =>
  useQuery({ queryKey: ["board", "research", ...items, sector ?? ""], queryFn: () => api.research(items, sector), enabled: items.length > 0 });
const Note = ({ children }: { children: ReactNode }) => <p className={`mt-6 text-[13px] ${DIM}`}>{children}</p>;

// ---------- 主题页「研究」 ----------

export function ThemeResearch({ itemKey, fallback, push }: { itemKey: string; fallback: string[]; push: Push }) {
  const q = useResearch([itemKey]);
  if (q.isPending) return <Note>加载中…</Note>;
  const t = q.data?.themes[0];
  if (!t) return <Note>数据加载失败，请稍后重试。</Note>;
  const con = t.text?.con ?? fallback[0];
  return (
    <div>
      {con && <Con>{con}</Con>}
      <Tiles t={t} />
      <SupplyMap t={t} push={push} />
      {t.segs.length > 0 && <><H>卡在哪里</H><Chokes rows={t.segs.slice(0, 6).map((s) => ({ t, s }))} cols="公司" push={push} /></>}
      {t.text && (
        <>
          <H>三类机会</H>
          <div className="space-y-1.5">
            {t.text.take.map((x, i) => (
              <p key={i} className="rounded-r-lg border-l-[3px] px-3 py-2 text-[13px] leading-relaxed" style={{ borderColor: TAKES[i]![1], background: `${TAKES[i]![1]}14` }}>
                <b className="mr-1.5" style={{ color: TAKES[i]![1] }}>{TAKES[i]![0]}</b>{x}
              </p>
            ))}
          </div>
        </>
      )}
      <MarginChart cos={t.cos} push={push} />
      {t.cos.length > 0 && <><H>成绩单</H><Score cos={t.cos} push={push} /></>}
      <Watch t={t} />
      <Where t={t} push={push} />
      <Links t={t} push={push} />
    </div>
  );
}

// ---------- 板块页 ----------

const Pair = ({ c, push }: { c: Co; push: Push }) => (
  <p><NameBtn onClick={() => push({ name: "company", code: c.code })}>{coName(c)}</NameBtn> <span className={DIM}>收入</span> <Pct v={c.fin?.g} /> <span className={DIM}>股价</span> <Pct v={c.y1} /></p>
);

export function SectorResearch({ items, sector, push }: { items: string[]; sector: string; push: Push }) {
  const q = useResearch(items, sector);
  if (q.isPending) return <Note>加载中…</Note>;
  if (!q.data) return <Note>数据加载失败，请稍后重试。</Note>;
  const ts = q.data.themes;
  const all = [...new Map(ts.flatMap((t) => t.cos).map((c) => [c.code, c])).values()];
  const seen = new Set<string>();
  const chokes = ts.flatMap((t) => t.segs.map((s) => ({ t, s }))).sort((a, b) => (b.s.score ?? -1) - (a.s.score ?? -1))
    .filter(({ s }) => !seen.has(s.name) && !!seen.add(s.name)).slice(0, 6);
  const g = (c: Co) => c.fin?.g ?? -1e9;
  const lag = all.filter((c) => g(c) >= 20 && (c.y1 ?? 0) < 0 && (c.fin?.n ?? -1) > 0 && !offCore(c)).sort((a, b) => g(b) - g(a)).slice(0, 5);
  const hot = all.filter((c) => c.fin?.g != null && g(c) < 10 && (c.y1 ?? 0) >= 50).sort((a, b) => b.y1! - a.y1!).slice(0, 5);
  const sigs = ["强劲", "稳健", "分化", "承压"].map((k) => ({ k, cs: all.filter((c) => c.sig === k) }));
  const news = [...new Map(ts.flatMap((t) => t.signals).map((s) => [`${s.date}|${s.company}`, s])).values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  return (
    <div>
      {q.data.sectorCon && <Con>{q.data.sectorCon}</Con>}
      <H>主题对比</H>
      <Table
        cols={["主题", "景气", ">收入增速", ">近1年股价", "最硬的卡点", ">池内"]}
        rows={ts.map((t) => ({
          key: t.key, onClick: () => push({ name: "item", key: t.key }),
          cells: [
            `${t.name} ›`, t.text ? t.text.pros.join(" ") : clip(t.prosperity, 30) || "—", <Pct key="g" v={median(t.cos.map((c) => c.fin?.g))} />, <Pct key="y" v={t.y1} />,
            t.segs[0] ? <span key="s">{clip(segName(t.segs[0].name), 12)} <span className={`whitespace-nowrap ${DIM}`}>{t.segs[0].score} 分</span></span> : "—", t.cos.filter((c) => c.pool).length,
          ],
        }))}
      />
      <Scatter title="业绩涨了，股价跟上没有" yLabel="近1年股价" push={push} pts={all.flatMap((c) => (c.fin?.g != null && c.y1 != null ? [{ c, x: c.fin.g, y: c.y1 }] : []))} />
      {(lag.length > 0 || hot.length > 0) && (
        <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
          {([["业绩涨、股价没涨", lag], ["股价先跑、业绩没跟上", hot]] as const).map(([k, cs]) => (
            <div key={k} className={`${PANEL} space-y-1`}><b>{k}</b>{cs.length ? cs.map((c) => <Pair key={c.code} c={c} push={push} />) : <p className={DIM}>没有</p>}</div>
          ))}
        </div>
      )}
      {chokes.length > 0 && <><H>板块里最硬的卡点</H><Chokes rows={chokes} cols="主题" push={push} /></>}
      {sigs.some((x) => x.cs.length > 0) && (
        <>
          <H>最近财报</H>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {sigs.map(({ k, cs }) => (
              <div key={k} className={PANEL}>
                <span className={`rounded-full px-1.5 py-px text-[11px] font-medium ${SIG_CLS[k]}`}>{k}</span>
                <b className="ml-1.5 text-base tabular-nums">{cs.length}</b>
                <span className="mt-0.5 block text-xs leading-relaxed"><Names cos={cs.slice(0, 3)} push={push} /></span>
              </div>
            ))}
          </div>
        </>
      )}
      {news.length > 0 && (
        <>
          <H>最近信号</H>
          <div className="text-[13px]">
            {news.map((s, i) => (
              <p key={s.id} className={`flex gap-2 py-1.5 ${i ? "border-t border-[var(--border)]" : ""}`}>
                <span className={`shrink-0 tabular-nums ${DIM}`}>{s.date.slice(5)}</span>
                <span><b className={s.dir === "利好" ? "text-[var(--up)]" : s.dir === "利空" ? "text-[var(--down)]" : DIM}>{s.dir}</b> {clean(s.company)}：{clip(s.event, 60)}</span>
              </p>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
