// 搜索导航：每页顶部的搜索框，和搜到之后的导航卡。
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { clean, clip, Con, DIM, H, HUE, leader, LINE, NameBtn, Pct, segName, SIG_CLS } from "./research";
import { blockOf, buildIndex, isPool, nz, search, segKey, type C, type Co, type Earn, type Ent, type Firm, type Index, type Place, type Sector, type Seg, type T, type Theme } from "./search-index";

export type SearchRoute =
  | { name: "company"; code: string } | { name: "segment"; id: number } | { name: "item"; key: string }
  | { name: "sector"; key: string } | { name: "firmCard"; key: string } | { name: "earningsCompany"; code: string };
type Nav = { ix: Index; go: (id: string) => void; open: (r: SearchRoute) => void };

const PANEL = "rounded-lg bg-[var(--surface)] hover:bg-[var(--surface-hover)]";
const DIR_CLS: Record<string, string> = { 利好: SIG_CLS["强劲"]!, 利空: SIG_CLS["承压"]!, 中性: "bg-[var(--chip)] text-[var(--dim)]" };
const Chip = ({ cls = "bg-[var(--chip)] text-[var(--dim)]", children }: { cls?: string; children: ReactNode }) => (
  <span className={`inline-block shrink-0 rounded-full px-1.5 py-px text-[11px] font-medium leading-4 ${cls}`}>{children}</span>
);
const PoolChip = () => <Chip cls="bg-[var(--accent)] text-white">池内</Chip>;
const CUR: Record<string, string> = { USD: "美元", CNY: "元", RMB: "元", HKD: "港元", KRW: "韩元", JPY: "日元", TWD: "新台币", EUR: "欧元", GBP: "英镑", CHF: "瑞郎", AUD: "澳元", CAD: "加元", SEK: "瑞典克朗", DKK: "丹麦克朗", INR: "卢比" };
const YI: Record<string, number> = { T: 10000, B: 10, M: 0.01 };
export const cap = (s: string | null) => {
  // 行情源有时写成「840.54T KRW」，换成「840.54 万亿韩元」
  const v = String(s ?? "").replace(/^约\s*/, "").replace(/（.*/, "").trim()
    .replace(/^([\d,.]+)\s*([TBM])\s*([A-Z]{3})$/, (m, n: string, u: string, c: string) => (CUR[c] ? `${+(Number(n.replace(/,/g, "")) * YI[u]!).toFixed(2)} 亿${CUR[c]}` : m));
  if (!v) return "—";
  return v.replace(/([\d,.]+)\s*(万?亿)/, (_, n: string, u: string) => {
    const x = Number(n.replace(/,/g, ""));
    return u === "亿" && x >= 10000 ? `${(x / 10000).toFixed(2)} 万亿` : `${x >= 100 ? Math.round(x).toLocaleString("en-US") : n} ${u}`;
  });
};
const margin = (v: number | null) => (v == null ? "—" : v < 0 ? "亏损" : v > 100 ? "非主业" : `${v.toFixed(1)}%`);
const poolFirst = (a: C, b: C) => Number(isPool(b)) - Number(isPool(a)) || (b.g ?? -999) - (a.g ?? -999);

// ---------- 卡片零件 ----------

function Head({ name, code, tags, side, onOpen, label }: { name: string; code?: string; tags: ReactNode; side?: string; onOpen?: () => void; label?: string }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">
      <h1 className="text-lg font-bold">{name}</h1>
      {code && <span className={`num text-[13px] ${DIM}`}>{code}</span>}
      {tags}
      {side && <span className={`text-[13px] ${DIM}`}>{side}</span>}
      {onOpen && (
        <button type="button" onClick={onOpen} className="ml-auto whitespace-nowrap rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[13px] font-semibold text-white">{label} →</button>
      )}
    </div>
  );
}
function Tiles({ items }: { items: [string, ReactNode, boolean?][] }) {
  return (
    <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
      {items.map(([k, v, small]) => (
        <div key={k} className="min-w-0 rounded-lg bg-[var(--surface)] px-3 py-2">
          <div className={`text-xs ${DIM}`}>{k}</div>
          <div className={`font-bold leading-7 ${small ? "text-[15px]" : "text-lg"}`}>{v}</div>
        </div>
      ))}
    </div>
  );
}
const Rows = ({ children }: { children: ReactNode }) => <div className={`overflow-hidden rounded-lg border ${LINE} divide-y divide-[var(--line)]`}>{children}</div>;
function LinkRow({ a, b, c, onClick }: { a: string; b: string; c?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full flex-wrap items-baseline gap-x-3 px-3 py-2 text-left text-[13px] hover:bg-[var(--surface)] sm:flex-nowrap">
      <b className="shrink-0 sm:w-28">{a}</b>
      <span className="order-3 w-full min-w-0 sm:order-none sm:w-auto sm:flex-1">{b}</span>
      <span className={`ml-auto shrink-0 text-xs ${DIM}`}>{c ? `${c} ` : ""}→</span>
    </button>
  );
}
function CoTable({ list, cur, nav }: { list: C[]; cur?: string; nav: Nav }) {
  const n = "whitespace-nowrap px-2.5 text-right align-middle tabular-nums";
  return (
    <div className={`overflow-hidden rounded-lg border ${LINE}`}>
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="bg-[var(--surface)] text-xs">
            <th className="px-2.5 py-1.5 text-left font-semibold">公司</th>
            {["收入增速", "净利率", "近1年股价"].map((x) => <th key={x} className={`${n} py-1.5 font-semibold`}>{x}</th>)}
            <th className={`${n} hidden py-1.5 font-semibold sm:table-cell`}>市值</th>
          </tr>
        </thead>
        <tbody>
          {list.map((c) => {
            const e = nav.ix.who(c.name, null) ?? nav.ix.all.find((x) => x.type === "公司" && x.at.some((y) => y.c.code === c.code));
            return (
              <tr
                key={c.code} tabIndex={0} onClick={() => e && nav.go(e.id)} onKeyDown={(ev) => { if (ev.key === "Enter" && e) nav.go(e.id); }}
                className={`cursor-pointer border-t ${LINE} hover:bg-[var(--surface)] ${c.code === cur ? "bg-[var(--soft)]" : ""}`}
              >
                <td className="px-2.5 py-2 align-middle font-semibold">{e?.name ?? c.name} {isPool(c) && <PoolChip />}</td>
                <td className={`${n} py-2`}><Pct v={c.g} /></td>
                <td className={`${n} py-2`}>{margin(c.n)}</td>
                <td className={`${n} py-2`}><Pct v={c.y1} /></td>
                <td className={`${n} hidden py-2 sm:table-cell`}>{cap(c.cap)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// 供货地图：给了 seg 只画它所在的一层和上下各一层，不给就画整张。
function MiniMap({ t, seg, me, nav }: { t: T; seg?: string; me?: Co | Firm; nav: Nav }) {
  const at = seg ? blockOf(t, seg) : null, layers = t.text?.map ?? [];
  if (seg && !at) return null;
  let first = true;
  return (
    <>
      {layers.map((l, i) => {
        if (at && Math.abs(i - at.i) > 1) return null;
        const lead = !first;
        first = false;
        return (
          <div key={i}>
            {lead && <div className={`text-center text-xs leading-[26px] ${DIM}`}>↓{l.up ? ` ${l.up}` : ""}</div>}
            <div className="flex items-stretch gap-1.5 sm:gap-2">
              {l.b.map((b) => {
                const on = b === at?.b, names = b.l.split(" · ");
                const has = !!me && names.some((x) => nav.ix.who(x, t) === me);
                const s = t.segs.filter((x) => b.s.includes(x.name)).sort((x, y) => (y.score ?? 0) - (x.score ?? 0))[0];
                const mark = (x: string) => <mark className="rounded px-1.5 py-px font-semibold text-white" style={{ background: HUE[l.c] }}>{x}</mark>;
                return (
                  <div
                    key={b.t} className={`min-w-0 flex-1 overflow-hidden rounded-lg border text-center ${at && i === at.i && !on && !has ? "opacity-45 hover:opacity-100" : ""}`}
                    style={{ borderColor: HUE[l.c], background: `${HUE[l.c]}12`, boxShadow: on ? `0 0 0 2px ${HUE[l.c]}` : undefined }}
                  >
                    <button type="button" disabled={!s} onClick={() => s && nav.go(`s:${s.id}`)} className="block w-full px-1 py-1 text-xs font-bold text-white enabled:hover:brightness-110 sm:text-[13px]" style={{ background: HUE[l.c] }}>{b.t}</button>
                    <p className="px-1.5 py-2 text-xs leading-relaxed">
                      {on && me && !has && <>{mark(me.name)} · </>}
                      {names.map((x, j) => {
                        const e = nav.ix.who(x, t);
                        return (
                          <span key={x}>
                            {j > 0 && " · "}
                            {me && e === me ? mark(x) : e && nav.ix.byId.has(e.id)
                              ? <NameBtn onClick={() => nav.go(e.id)}><span className="border-b border-dotted border-[var(--axis)]">{x}</span></NameBtn> : x}
                          </span>
                        );
                      })}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
}
const Where = ({ t, tail, nav }: { t: T; tail: string; nav: Nav }) => (
  <p className={`mb-1.5 text-[13px] ${DIM}`}><NameBtn onClick={() => nav.go(`t:${t.key}`)}><b className="text-[var(--text)]">{t.name}</b></NameBtn> › {tail}</p>
);
const PlaceRow = ({ p, nav }: { p: Place; nav: Nav }) => (
  <LinkRow a={p.t.name} b={p.label} c={p.s ? p.t.text?.cc[p.s.name] : undefined} onClick={() => nav.go(p.s ? `s:${p.s.id}` : `t:${p.t.key}`)} />
);

type Sig = T["signals"][number];
const sigsOf = (ix: Index, e: Co | Firm) => {
  const seen = new Set<string>();
  return [...ix.themes.values()].flatMap((t) => t.signals.filter((s) => s.company.split(/[/、（）()]/).some((x) => ix.who(x, t) === e)))
    .filter((s) => !seen.has(s.event) && !!seen.add(s.event));
};
function News({ er, sigs, open }: { er?: Earn | null; sigs: Sig[]; open: Nav["open"] }) {
  const top = [...sigs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  if (!er && top.length === 0) return null;
  const rows: { d: string; el: ReactNode }[] = top.map((s) => ({
    d: s.date, el: (
      <div key={s.id} className="flex items-baseline gap-2 px-3 py-2 text-[13px]">
        <span className={`num shrink-0 text-xs ${DIM}`}>{s.date.slice(5)}</span><Chip cls={DIR_CLS[s.dir]}>{s.dir}</Chip>
        <span className="line-clamp-2 min-w-0"><b className="mr-2">{s.company}</b>{s.event}</span>
      </div>
    ),
  }));
  if (er) rows.push({
    d: er.filed, el: (
      <button key="er" type="button" onClick={() => open({ name: "earningsCompany", code: er.code })} className="flex w-full items-baseline gap-2 px-3 py-2 text-left text-[13px] hover:bg-[var(--surface)]">
        <span className={`num shrink-0 text-xs ${DIM}`}>{er.filed.slice(5)}</span><Chip cls={SIG_CLS[er.sig]}>财报</Chip>
        <span className="min-w-0">收入 {er.rev} <b className={/^[−-]/.test(er.yoy) ? "text-[var(--down)]" : "text-[var(--up)]"}>{er.yoy}</b><span className="ml-2">{er.line}</span></span>
        <span className={`ml-auto shrink-0 ${DIM}`}>→</span>
      </button>
    ),
  });
  return <><H>最近动态</H><Rows>{rows.sort((a, b) => b.d.localeCompare(a.d)).map((r) => r.el)}</Rows></>;
}
const ErChip = ({ er }: { er: Earn | null }) => (er ? <Chip cls={SIG_CLS[er.sig]}>财报{er.sig}</Chip> : null);

// ---------- 五种卡 ----------

function peers(t: T, seg: string): C[] {
  const b = blockOf(t, seg)?.b;
  return t.cos.filter((x) => (b ? blockOf(t, x.seg)?.b === b : x.seg === seg)).sort(poolFirst);
}
function CompanyCard({ e, nav }: { e: Co; nav: Nav }) {
  const { c, t } = e, all = peers(t, c.seg);
  let list = all.slice(0, 6);
  if (!list.some((x) => x.code === c.code)) list = [...list.slice(0, 5), c];
  // 其他主题：先列它在册的，再列供货地图或龙头里提到的
  const also: Place[] = [], seen = new Set([t.key]);
  for (const x of e.at) if (!seen.has(x.t.key) && !!seen.add(x.t.key)) {
    also.push({ t: x.t, label: segName(segKey(x.t, x.c.seg)), s: x.t.segs.find((s) => s.name === segKey(x.t, x.c.seg)) ?? null });
  }
  for (const p of e.places) if (!seen.has(p.t.key) && !!seen.add(p.t.key)) also.push(p);
  return (
    <>
      <Head
        name={e.name} code={c.code} label="打开公司页" onOpen={() => nav.open({ name: "company", code: c.code })}
        tags={<>{isPool(c) ? <PoolChip /> : <Chip>{c.status}</Chip>}<ErChip er={e.er} /></>}
      />
      {c.pos && <p className="mt-1 text-[13px] leading-relaxed text-[var(--dim)]">{c.pos}</p>}
      <Tiles items={[["近1年股价", <Pct key="y" v={c.y1} />], ["收入增速", <Pct key="g" v={c.g} />], ["净利率", margin(c.n)], ["市值", cap(c.cap), true]]} />
      <H>在产业链哪一环</H>
      <Where t={t} tail={segName(segKey(t, c.seg))} nav={nav} />
      <MiniMap t={t} seg={c.seg} me={e} nav={nav} />
      {also.length > 0 && <><H>还出现在</H><Rows>{also.map((p) => <PlaceRow key={p.t.key} p={p} nav={nav} />)}</Rows></>}
      <News er={e.er} sigs={sigsOf(nav.ix, e)} open={nav.open} />
      {list.length > 1 && <><H>同环节对比</H><CoTable list={list} cur={c.code} nav={nav} /></>}
    </>
  );
}
function FirmCard({ e, nav }: { e: Firm; nav: Nav }) {
  const main = e.places.find((p) => p.s && blockOf(p.t, p.s.name)), list = main ? peers(main.t, main.s!.name).slice(0, 6) : [];
  const go = e.card ? { label: "打开企业页", r: { name: "firmCard" as const, key: e.card } } : e.er ? { label: "打开财报页", r: { name: "earningsCompany" as const, code: e.er.code } } : null;
  return (
    <>
      <Head name={e.name} code={e.code} tags={<><Chip>未跟踪</Chip><ErChip er={e.er} /></>} label={go?.label} onOpen={go ? () => nav.open(go.r) : undefined} />
      <News er={e.er} sigs={sigsOf(nav.ix, e)} open={nav.open} />
      {e.places.length > 0 && <><H>出现在</H><Rows>{e.places.map((p) => <PlaceRow key={p.t.key} p={p} nav={nav} />)}</Rows></>}
      {main && <><H>在产业链哪一环</H><Where t={main.t} tail={segName(main.s!.name)} nav={nav} /><MiniMap t={main.t} seg={main.s!.name} me={e} nav={nav} /></>}
      {list.length > 0 && <><H>同环节在跟踪的</H><CoTable list={list} nav={nav} /></>}
    </>
  );
}
function SegCard({ e, nav }: { e: Seg; nav: Nav }) {
  const { t, s } = e, b = blockOf(t, s.name)?.b;
  const of = (x: T, name: string) => x.cos.filter((c) => segKey(x, c.seg) === name);
  const twins = nav.ix.all.filter((x): x is Seg => x.type === "环节" && x.t !== t && nav.ix.related(x.name, e.name))
    .sort((x, y) => (y.s.score ?? 0) - (x.s.score ?? 0)).slice(0, 5);
  let list = t.cos.filter((c) => segKey(t, c.seg) === s.name || nz(c.seg).includes(nz(s.name)));
  if (list.length === 0) list = twins.flatMap((x) => of(x.t, x.s.name)); // 这里没挂公司，就看别的主题里同一环节的
  const seen = new Set<string>();
  list = list.filter((c) => !seen.has(c.name) && !!seen.add(c.name)).sort(poolFirst);
  const pool = list.filter(isPool).length, con = t.text?.cc[s.name] ?? clip(s.con, 40);
  const key = nz(e.name);
  return (
    <>
      <Head name={e.name} tags={<Chip>环节</Chip>} side={t.name} label="打开环节页" onOpen={() => nav.open({ name: "segment", id: s.id })} />
      <Tiles items={[
        ["卡的程度", <span key="s" className="num">{s.score ?? "—"}<span className={`text-[13px] font-normal ${DIM}`}> / 30</span></span>],
        ["几家能做", clip(clean(s.makers).replace(/^仅\s*/, ""), 14) || "—", true], ["龙头", leader(s.leader), true],
        ["我们跟踪", `${list.length} 家${pool ? `，池内 ${pool}` : ""}`, true],
      ]} />
      {con && <Con>{con}</Con>}
      {b && <><H>在产业链哪一环</H><Where t={t} tail={b.t} nav={nav} /><MiniMap t={t} seg={s.name} nav={nav} /></>}
      {list.length > 0 && <><H>相关公司</H><CoTable list={list.slice(0, 10)} nav={nav} /></>}
      {twins.length > 0 && <><H>还出现在</H><Rows>{twins.map((x) => <LinkRow key={x.id} a={x.t.name} b={x.name} c={x.s.score == null ? undefined : `${x.s.score} 分`} onClick={() => nav.go(x.id)} />)}</Rows></>}
      {s.ti.length > 0 && (
        <><H>盯什么</H><Rows>{s.ti.map((x) => (
          <div key={x.name} className="flex justify-between gap-3 px-3 py-2 text-[13px]">
            <span>{x.name}</span>
            <b className="text-right">{x.value} <span className={x.dir === "up" ? "text-[var(--up)]" : x.dir === "down" ? "text-[var(--down)]" : DIM}>{x.dir === "up" ? "↑" : x.dir === "down" ? "↓" : "→"}</span></b>
          </div>
        ))}</Rows></>
      )}
      <News sigs={key.length > 1 ? t.signals.filter((x) => nz(x.event).includes(key)) : []} open={nav.open} />
    </>
  );
}
function ThemeCard({ e, nav }: { e: Theme; nav: Nav }) {
  const t = e.t, top = [...t.segs].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0], sec = nav.ix.sectorOf(t.key);
  return (
    <>
      <Head name={t.name} tags={<Chip>主题</Chip>} side={sec} label="打开主题页" onOpen={() => nav.open({ name: "item", key: t.key })} />
      {t.text && <Con>{t.text.con}</Con>}
      <Tiles items={[
        ...(t.text ? [[t.text.pros[0]!, t.text.pros[1]!, t.text.pros[1]!.length > 8] as [string, ReactNode, boolean]] : []),
        ["近1年股价", <Pct key="y" v={t.y1} />], ["最硬的卡点", top ? segName(top.name) : "—", true], ["池内", `${t.cos.filter(isPool).length} 家`],
      ]} />
      {t.text && t.text.map.length > 0 && <><H>谁给谁供货</H><MiniMap t={t} nav={nav} /></>}
      {t.cos.length > 0 && <><H>公司</H><CoTable list={[...t.cos].sort(poolFirst).slice(0, 8)} nav={nav} /></>}
      <News sigs={t.signals} open={nav.open} />
    </>
  );
}
function SectorCard({ e, nav }: { e: Sector; nav: Nav }) {
  const ts = e.keys.flatMap((k) => nav.ix.themes.get(k) ?? []), pool = ts.flatMap((t) => t.cos.filter(isPool));
  return (
    <>
      <Head name={e.name} tags={<Chip>板块</Chip>} label="打开板块页" onOpen={() => nav.open({ name: "sector", key: e.name })} />
      <H>主题</H>
      <Rows>{ts.map((t) => <LinkRow key={t.key} a={t.name} b={t.text?.con ?? ""} onClick={() => nav.go(`t:${t.key}`)} />)}</Rows>
      {pool.length > 0 && <><H>池内公司</H><CoTable list={pool.sort(poolFirst)} nav={nav} /></>}
    </>
  );
}
const Card = ({ e, nav }: { e: Ent; nav: Nav }) =>
  e.type === "公司" ? <CompanyCard e={e} nav={nav} /> : e.type === "未跟踪" ? <FirmCard e={e} nav={nav} />
    : e.type === "环节" ? <SegCard e={e} nav={nav} /> : e.type === "主题" ? <ThemeCard e={e} nav={nav} /> : <SectorCard e={e} nav={nav} />;

function Start({ recent, nav }: { recent: string[]; nav: Nav }) {
  const seen = recent.flatMap((id) => nav.ix.byId.get(id) ?? []);
  const pool = nav.ix.all.filter((e): e is Co => e.type === "公司" && e.at.some((x) => isPool(x.c))).sort((a, b) => (b.c.y1 ?? -999) - (a.c.y1 ?? -999));
  const hard = nav.ix.all.filter((e): e is Seg => e.type === "环节" && e.s.score != null).sort((a, b) => b.s.score! - a.s.score!);
  const uniq = hard.filter((e, i) => hard.findIndex((x) => nav.ix.related(x.name, e.name) || x === e) === i).slice(0, 9);
  const chip = `${PANEL} px-2.5 py-1.5 text-left text-[13px]`;
  return (
    <>
      {seen.length > 0 && <><H>最近看过</H><div className="flex flex-wrap gap-1.5">{seen.map((e) => <button key={e.id} type="button" onClick={() => nav.go(e.id)} className={chip}>{e.name}<span className={`ml-1.5 text-xs ${DIM}`}>{e.type}</span></button>)}</div></>}
      <H>池内公司</H>
      <div className="flex flex-wrap gap-1.5">{pool.map((e) => <button key={e.id} type="button" onClick={() => nav.go(e.id)} className={chip}>{e.name}<span className="ml-1.5 text-xs"><Pct v={e.c.y1} /></span></button>)}</div>
      <H>最硬的卡点</H>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">{uniq.map((e) => (
        <button key={e.id} type="button" onClick={() => nav.go(e.id)} className={`${PANEL} px-3 py-2 text-left`}>
          <b className="block text-[13px]">{e.name}</b><span className={`text-xs ${DIM}`}>{e.t.name} · {e.s.score} 分</span>
        </button>
      ))}</div>
    </>
  );
}

// ---------- 搜索框与外壳 ----------

const KEEP = "chain-search-recent";
const readRecent = (): string[] => {
  try { const v: unknown = JSON.parse(localStorage.getItem(KEEP) ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; }
};
function scroller(el: HTMLElement | null): Element {
  for (let p = el?.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p;
  return document.scrollingElement ?? document.documentElement;
}

export function SearchShell({ sectors, onOpen, children }: { sectors: { name: string; items: string[] }[]; onOpen: (r: SearchRoute) => void; children: ReactNode }) {
  const [active, setActive] = useState(false);
  const [warm, setWarm] = useState(false);
  const [q, setQ] = useState("");
  const [term, setTerm] = useState(""); // 真正拿去搜的词，拼音没选完字时不动
  const [trail, setTrail] = useState<string[] | null>(null); // null：跟着第一个结果走
  const [recent, setRecent] = useState<string[]>([]);
  const root = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), typing = useRef(false), back = useRef(0), on = useRef(false);
  on.current = active;
  const data = useQuery({ queryKey: ["board", "searchIndex"], queryFn: () => api.search(), enabled: warm });
  const ix = useMemo(() => (data.data ? buildIndex(data.data, sectors) : null), [data.data, sectors]);
  const hits = useMemo(() => (ix ? search(ix, term) : []), [ix, term]);
  const path = trail ?? (hits[0] ? [hits[0].id] : []);
  const cur = ix && path.length > 0 ? ix.byId.get(path[path.length - 1]!) : undefined;

  const remember = (id: string) => setRecent((r) => {
    const next = [id, ...r.filter((x) => x !== id)].slice(0, 8);
    try { localStorage.setItem(KEEP, JSON.stringify(next)); } catch { /* 存不了就只在本次有效 */ }
    return next;
  });
  const scrollTo = (top: number) => scroller(root.current).scrollTo({ top, behavior: "instant" });
  const toTop = () => scrollTo(0);
  const show = () => {
    setWarm(true);
    if (active) return;
    setRecent(readRecent());
    back.current = scroller(root.current).scrollTop;
    setActive(true);
    requestAnimationFrame(toTop);
    for (const ms of [60, 250]) setTimeout(() => {
      const el = input.current;
      if (el && on.current && (document.activeElement === document.body || !document.hasFocus())) { window.focus(); el.blur(); el.focus({ preventScroll: true }); }
    }, ms);
  };
  const hide = () => {
    setActive(false);
    input.current?.blur();
    requestAnimationFrame(() => scrollTo(back.current));
  };
  const change = (v: string) => { setQ(v); if (!typing.current) { setTerm(v); setTrail(null); } };
  const go = (id: string) => {
    if (!ix?.byId.has(id)) return;
    const i = path.indexOf(id);
    setTrail(i >= 0 ? path.slice(0, i + 1) : [...path, id]);
    remember(id);
    toTop();
  };
  const open = (r: SearchRoute) => {
    if (cur) remember(cur.id);
    setActive(false);
    input.current?.blur();
    onOpen(r);
  };
  const openCur = () => {
    if (!cur) return;
    if (cur.type === "公司") open({ name: "company", code: cur.code });
    else if (cur.type === "环节") open({ name: "segment", id: cur.s.id });
    else if (cur.type === "主题") open({ name: "item", key: cur.t.key });
    else if (cur.type === "板块") open({ name: "sector", key: cur.name });
    else if (cur.card) open({ name: "firmCard", key: cur.card });
    else if (cur.er) open({ name: "earningsCompany", code: cur.er.code });
  };
  const clear = () => { if (cur) remember(cur.id); setQ(""); setTerm(""); setTrail(null); input.current?.focus(); };

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, []);

  const nav: Nav | null = ix ? { ix, go, open } : null;
  const at = hits.findIndex((h) => h.id === path[0]);
  return (
    <div ref={root}>
      <div className="sticky top-0 z-20 bg-[var(--bg)]">
        <div className="mx-auto flex w-full max-w-[1200px] items-center gap-2 px-5 py-2.5">
          <div role="search" className={`flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border px-3 focus-within:border-[var(--accent)] ${active ? "border-[var(--accent)]" : LINE}`}>
            <svg aria-hidden width="16" height="16" viewBox="0 0 17 17" fill="none" stroke="var(--dim)" strokeWidth="1.8" className="shrink-0"><circle cx="7.3" cy="7.3" r="5.3" /><path d="M11.4 11.4 15.5 15.5" /></svg>
            <input
              ref={input} value={q} placeholder="搜公司、环节、主题" aria-label="搜索" autoComplete="off" spellCheck={false} enterKeyHint="go"
              className="h-full min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm"
              onPointerEnter={() => setWarm(true)} onFocus={show} onClick={show}
              onChange={(e) => change(e.target.value)}
              onCompositionStart={() => { typing.current = true; }}
              onCompositionEnd={(e) => { typing.current = false; change(e.currentTarget.value); }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || typing.current) return;
                if (e.key === "Escape") hide();
                else if (e.key === "Enter") openCur();
                else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && hits.length > 0) {
                  e.preventDefault();
                  setTrail([hits[(at + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length]!.id]);
                }
              }}
            />
            {q && <button type="button" aria-label="清空" onClick={() => { show(); clear(); }} className={`-mr-1 px-1.5 text-lg leading-none ${DIM}`}>×</button>}
          </div>
          {active ? <button type="button" onClick={hide} className={`shrink-0 px-1 text-[13px] ${DIM} hover:text-[var(--text)]`}>关闭</button>
            : q && cur && <button type="button" onClick={show} className="shrink-0 px-1 text-[13px] font-medium text-[var(--accent)]">回到搜索</button>}
        </div>
      </div>
      {active && (
        <div className="mx-auto w-full max-w-[1200px] px-5 pb-16 text-[var(--text)]">
          {!nav ? <p className={`mt-6 text-[13px] ${DIM}`}>{data.error ? "数据加载失败，请稍后重试。" : "加载中…"}</p> : (
            <>
              {hits.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {hits.map((h) => (
                    <button
                      key={h.id} type="button" aria-pressed={h.id === path[0]} onClick={() => { setTrail([h.id]); remember(h.id); }}
                      className={`rounded-lg px-2.5 py-1 text-[13px] ${h.id === path[0] ? "bg-[var(--accent)] text-white" : "bg-[var(--surface)] hover:bg-[var(--surface-hover)]"}`}
                    >
                      {h.name}<span className="ml-1.5 text-xs opacity-60">{h.type === "环节" ? h.t.name : h.type === "公司" && !h.n.includes(nz(term)) && nz(h.c.seg).includes(nz(term)) ? segName(h.c.seg) : h.type}</span>
                    </button>
                  ))}
                </div>
              )}
              {path.length > 1 && (
                <nav aria-label="搜索路径" className="mt-1.5 flex flex-wrap items-center gap-0.5 text-[13px]">
                  {path.map((id, i) => {
                    const name = nav.ix.byId.get(id)?.name;
                    return (
                      <span key={id} className="flex items-center gap-0.5">
                        {i > 0 && <span aria-hidden className={DIM}>›</span>}
                        {i < path.length - 1
                          ? <button type="button" onClick={() => { setTrail(path.slice(0, i + 1)); toTop(); }} className={`px-1 py-1 ${DIM} hover:text-[var(--accent)]`}>{name}</button>
                          : <span className="px-1 py-1 font-semibold">{name}</span>}
                      </span>
                    );
                  })}
                </nav>
              )}
              {cur ? <Card key={cur.id} e={cur} nav={nav} />
                : term.trim() ? <p className={`py-16 text-center text-sm ${DIM}`}>未收录「{term.trim()}」</p>
                : <Start recent={recent} nav={nav} />}
            </>
          )}
        </div>
      )}
      {/* 搜索时页面只是藏起来，关掉后原样还在 */}
      <div hidden={active} className="[&>div]:scroll-mt-16 [&_#panorama-map]:scroll-mt-16">{children}</div>
    </div>
  );
}
