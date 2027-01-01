// 搜索匹配：把索引整理成可搜的条目，按名称、别名、代码、拼音首字母打分。
import type { BoardSearchIndex } from "@midas/shared";
import { coName, segName } from "./research";

export type Raw = BoardSearchIndex;
export type T = Raw["themes"][number];
export type S = T["segs"][number];
export type C = T["cos"][number];
export type Earn = Raw["earn"][number];
export type Box = NonNullable<T["text"]>["map"][number]["b"][number];
type Base = { id: string; name: string; n: string; al: string[]; a: string[]; py: string };
export type Place = { t: T; label: string; s: S | null };
export type Co = Base & { type: "公司"; code: string; c: C; t: T; at: { t: T; c: C }[]; er: Earn | null; places: Place[] };
export type Firm = Base & { type: "未跟踪"; code: string; er: Earn | null; card: string | null; places: Place[] };
export type Seg = Base & { type: "环节"; code: string; t: T; s: S };
export type Theme = Base & { type: "主题"; code: string; t: T };
export type Sector = Base & { type: "板块"; code: string; keys: string[] };
export type Ent = Co | Firm | Seg | Theme | Sector;
export type Index = {
  all: Ent[]; byId: Map<string, Ent>; themes: Map<string, T>; sectorOf: (k: string) => string;
  who: (name: string, t: T | null) => Co | Firm | null; related: (a: string, b: string) => boolean;
};

export const nz = (s: string | null | undefined) => String(s ?? "").toLowerCase().replace(/[\s·.\-/（）()&]/g, "");
export const segKey = (t: T, s: string) => t.text?.alias[s] ?? s;
export const isPool = (c: C) => c.status === "池内";
export function blockOf(t: T, seg: string): { i: number; b: Box } | null {
  const k = segKey(t, seg), map = t.text?.map ?? [];
  for (let i = 0; i < map.length; i++) for (const b of map[i]!.b) if (b.s.includes(k)) return { i, b };
  return null;
}

// 拼音首字母：借浏览器自带的拼音排序，找每个字落在哪一档。
const MARK = "阿八嚓哒妸发旮哈讥咔垃痳拏噢妑七呥扨它穵夕丫帀", LETTER = "abcdefghjklmnopqrstwxyz";
const collate = new Intl.Collator("zh-Hans-CN-u-co-pinyin").compare;
const pyMemo = new Map<string, string>();
function initial(ch: string): string {
  if (/[a-z0-9]/i.test(ch)) return ch.toLowerCase();
  if (!/[\u4e00-\u9fa5]/.test(ch)) return "";
  let r = pyMemo.get(ch);
  if (r === undefined) {
    r = "";
    for (let i = 0; i < MARK.length && collate(MARK[i]!, ch) <= 0; i++) r = LETTER[i]!;
    pyMemo.set(ch, r);
  }
  return r;
}
const initials = (s: string) => [...s].map(initial).join("");

const THEME_ALIAS: Record<string, string[]> = {
  electronics: ["半导体", "芯片"], humanoid: ["机器人"], computer: ["软件"], "ai-biopharma": ["AI 制药"],
  "nev-battery": ["新能源汽车", "锂电"], "apple-chain": ["苹果链", "苹果产业链"], "digital-assets": ["加密货币", "稳定币"],
};
const SUFFIX = /^(电子|科技|股份|通信|集团|技术|半导体|控股|材料|光电|精密)$/;

export function buildIndex(raw: Raw, sectors: { name: string; items: string[] }[]): Index {
  const base = (id: string, name: string, al: string[]): Base => ({ id, name, n: nz(name), al, a: al.map(nz), py: initials(name) });
  const themes = new Map(raw.themes.map((t) => [t.key, t]));
  const sectorOf = (k: string) => sectors.find((s) => s.items.includes(k))?.name ?? "";
  const exact = new Map<string, Co | Firm>();
  const erOf = new Map(raw.earn.map((r) => [r.board, r]));

  // 在册公司：同名合并，池内优先，其次有财报的
  const group = new Map<string, { t: T; c: C }[]>();
  for (const t of raw.themes) for (const c of t.cos) {
    const k = nz(coName(c));
    group.set(k, [...(group.get(k) ?? []), { t, c }]);
  }
  const cos: Co[] = [...group.values()].map((at) => {
    at.sort((a, b) => Number(isPool(b.c)) - Number(isPool(a.c)) || Number(erOf.has(b.c.code)) - Number(erOf.has(a.c.code)));
    const { t, c } = at[0]!, name = coName(c);
    const al = [...new Set([...(c.name === name ? [] : [c.name, c.name.replace(/^[\u4e00-\u9fa5]+\s+/, "")]), ...at.slice(1).map((x) => x.c.code), ...at.flatMap((x) => [...(raw.alias[x.c.code] ?? []), ...raw.earn.filter((r) => r.board === x.c.code && r.name !== name).map((r) => r.name)])])];
    return { ...base(`c:${c.code}`, name, al), type: "公司", code: c.code, c, t, at, er: at.map((x) => erOf.get(x.c.code)).find(Boolean) ?? null, places: [] };
  });
  for (const e of cos) for (const k of [e.n, ...e.a]) if (!exact.has(k)) exact.set(k, e);

  // 未跟踪：只在研究、财报或企业名片里出现的公司
  const firms: Firm[] = [];
  const addFirm = (name: string, al: string[]): Co | Firm => {
    const had = [name, ...al].map((x) => exact.get(nz(x))).find(Boolean);
    if (had) return had;
    const f: Firm = { ...base(`f:${nz(name)}`, name, al), type: "未跟踪", code: "", er: null, card: null, places: [] };
    firms.push(f);
    for (const k of [f.n, ...f.a]) if (!exact.has(k)) exact.set(k, f);
    return f;
  };
  for (const [name, ...al] of raw.firms) if (name) addFirm(name, al);
  for (const c of raw.cards) {
    const m = /^([\u4e00-\u9fa5]{2,})\s*([A-Za-z].*)$/.exec(c.name.replace(/\(.*?\)/g, ""));
    const f = addFirm(m ? m[1]! : c.name.replace(/\(.*?\)/g, ""), m ? [m[2]!, c.name] : []);
    if (f.type === "未跟踪" && (!f.card || c.code.startsWith("未上市-"))) f.card = c.code;
  }
  const codes = new Set(raw.themes.flatMap((t) => t.cos.map((c) => c.code)));
  for (const r of raw.earn) if (!codes.has(r.board)) {
    const f = addFirm(r.name, [r.code]);
    if (!f.er) f.er = r;
    if (f.type === "未跟踪") f.code = r.code;
  }

  // 名字 → 条目：先全等，再「三星 = 三星电子」这类简称，最后只在本主题里按开头认
  const memo = new Map<string, Co | Firm | null>();
  const who = (name: string, t: T | null): Co | Firm | null => {
    const n = nz(name);
    if (n.length < 2) return null;
    const hit = exact.get(n);
    if (hit) return hit;
    const k = `${t?.key ?? ""}|${n}`;
    if (!memo.has(k)) {
      const short = (e: Co | Firm) => e.n.startsWith(n) && SUFFIX.test(e.n.slice(n.length));
      const word = /^[a-z]{4,}$/.test(n) ? (e: Co | Firm) => e.name.toLowerCase().split(" ")[0] === n : () => false;
      memo.set(k, cos.find((e) => short(e) || word(e)) ?? firms.find((e) => short(e) || word(e))
        ?? (t ? cos.find((e) => e.n.startsWith(n) && e.at.some((x) => x.t.key === t.key)) : null) ?? null);
    }
    return memo.get(k)!;
  };

  // 每家公司在各主题里的位置：供货地图优先，其次环节龙头
  for (const t of raw.themes) {
    const add = (name: string, label: string, s: S | null) => {
      const e = who(name, t);
      if (e && !e.places.some((p) => p.t === t)) e.places.push({ t, label, s });
    };
    const byScore = [...t.segs].sort((a, b) => Number(!!t.text?.cc[b.name]) - Number(!!t.text?.cc[a.name]) || (b.score ?? 0) - (a.score ?? 0));
    const lead = (s: S) => String(s.leader ?? "").replace(/（.*?）|\(.*?\)/g, "").split(/[/、·,，；;]/)
      .map((x) => x.replace(/\s*\d{5,6}(\.\w+)?/g, "").trim()).filter(Boolean);
    for (const l of t.text?.map ?? []) for (const b of l.b) for (const x of b.l.split(" · ")) {
      const own = byScore.filter((s) => b.s.includes(s.name)), e = who(x, t);
      add(x, b.t, (e && own.find((s) => lead(s).some((y) => who(y, t) === e))) ?? own[0] ?? null);
    }
    for (const s of byScore) for (const x of [...lead(s), ...s.mk.map((m) => m.replace(/（.*/, ""))]) add(x, segName(s.name), s);
  }

  const list: Ent[] = [
    ...cos,
    ...firms.filter((f) => f.places.length > 0 || f.er || f.card),
    ...raw.themes.flatMap((t) => t.segs.map((s): Seg => ({ ...base(`s:${s.id}`, segName(s.name), segName(s.name) === s.name ? [] : [s.name]), type: "环节", code: "", t, s }))),
    ...raw.themes.map((t): Theme => ({ ...base(`t:${t.key}`, t.name, [...(sectors.find((s) => s.items.length === 1 && s.items[0] === t.key) ? [sectorOf(t.key)] : []), ...(THEME_ALIAS[t.key] ?? [])]), type: "主题", code: "", t })),
    ...sectors.filter((s) => s.items.length > 1).map((s): Sector => ({ ...base(`k:${s.name}`, s.name, []), type: "板块", code: "", keys: s.items })),
  ];
  return {
    all: list, byId: new Map(list.map((e) => [e.id, e])), themes, sectorOf, who,
    related: (a, b) => { const x = nz(a), y = nz(b); return x.length > 1 && y.length > 1 && (x.includes(y) || y.includes(x)); },
  };
}

function score(e: Ent, q: string, lat: boolean): number {
  const code = nz(e.code), long = q.length > 1;
  const s = e.n === q ? 100
    : code && (code === q || e.code.toLowerCase().split(".")[0] === q) ? 96
    : e.a.includes(q) ? 94
    : e.n.startsWith(q) ? 82
    : lat && long && e.py === q ? 80
    : e.a.some((a) => a.startsWith(q)) ? 70
    : long && e.n.includes(q) ? 64
    : long && !lat && e.a.some((a) => a.includes(q)) ? 60
    : lat && q.length > 2 && code.startsWith(q) ? 62
    : lat && long && e.py.startsWith(q) ? 55
    : long && [e.n, ...e.a].some((a) => a.length > 1 && q.startsWith(a)) ? 40 // 多打了字，如「英伟达财报」
    : long && e.type === "公司" && nz(e.c.seg).includes(q) ? 30 : 0;
  if (!s) return 0;
  const len = Math.max(0, 3 - Math.abs(e.n.length - q.length) * 0.3); // 名字长短越接近越靠前
  return s + len + (e.type === "公司" ? (isPool(e.c) ? 3 : 0) + (e.er ? 2 : 0) + 2
    : e.type === "主题" ? 6 : e.type === "板块" ? 5 : e.type === "环节" ? (e.s.score ?? 0) / 10 : 0);
}
export function search(ix: Index, text: string): Ent[] {
  const q = nz(text);
  if (!q) return [];
  const lat = /^[a-z0-9]+$/.test(q);
  const hits = ix.all.map((e) => [score(e, q, lat), e] as const).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).map(([, e]) => e);
  return hits.slice(0, 8);
}
