import type { BoardBrowse, BoardHome, BoardNodeDetail, BoardNodes, BoardPanorama, BoardSkeleton } from "@midas/shared";
import { type EarningsRoute } from "./earnings";
import { SECTORS } from "./sectors";
import { segmentCompanies } from "./segment-page";

export type HomeData = BoardHome;
export type Dash = BoardBrowse;
type PanoData = BoardPanorama;
export type Skel = BoardSkeleton["skeleton"][number];
export type Pano = PanoData & { skeleton: Skel[] };
export type Company = Dash["companies"][number];
export type CompanyLight = HomeData["companies"][number];
export type KeyNode = Dash["keyNodes"][number];
export type KeyNodeSummary = BoardNodes;
// 总榜小包与目录层共用的轻量形状：总榜/龙头跟踪只依赖这些字段，不等 getBrowse。
export type SegLight = Pick<Segment, "id" | "chainKey" | "name" | "scoreName">;
export type CompanyLight2 = Pick<Company, "code" | "name" | "chainKey" | "segment" | "status" | "totalScore">;
export type KeyNodeFull = NonNullable<BoardNodeDetail["node"]>;
export type Segment = Dash["segments"][number];
export type Signal = Dash["signals"][number];
export type Item = PanoData["items"][number];

export type Route =
  | { name: "home" }
  | { name: "pool" }
  | { name: "deepList" }
  | { name: "signalFlow"; date?: string }
  | { name: "triggers" }
  | { name: "keyNodes" }
  | { name: "allSegments" }
  | { name: "sector"; key: string }
  | { name: "chain"; key: string }
  | { name: "item"; key: string }
  | { name: "segment"; id: number }
  | { name: "skelSegment"; id: number }
  | { name: "company"; code: string }
  | { name: "firmCard"; key: string }
  | EarningsRoute;

export const CHAIN_TO_ITEM: Record<string, string> = {
  semiconductor: "electronics",
  cpo: "cpo",
  "humanoid-robot": "humanoid",
  "apple-supply": "apple-chain",
};
export const ITEM_TO_CHAIN: Record<string, string> = {
  electronics: "semiconductor",
  cpo: "cpo",
};
export const SCORE_LABELS = ["供给集中度", "扩产难度", "成本占比", "必经度", "认知差", "资本结构"];
export const PRIORITY_ORDER: Record<string, number> = { P1: 0, P2: 1, P3: 2 };

const ITEM_SECTOR: Record<string, string> = {};
for (const s of SECTORS) for (const k of s.items) ITEM_SECTOR[k] = s.name;

export function groupOfItem(it: Item): string {
  return ITEM_SECTOR[it.key] ?? "地产基建与综合";
}

// 板块池内家数：按公司所属链归入板块统计。新深度链 chainKey 即条目 key，直接回退。
export function sectorPoolCount(sector: string, companies: Pick<Company, "chainKey" | "status">[]): number {
  return companies.filter((c) => {
    if (c.status !== "池内") return false;
    const itemKey = CHAIN_TO_ITEM[c.chainKey] ?? c.chainKey;
    return ITEM_SECTOR[itemKey] === sector;
  }).length;
}

export function chgClass(v: number | null | undefined): string {
  if (v == null || v === 0) return "text-[var(--dim)]";
  return v > 0 ? "text-[var(--up)]" : "text-[var(--down)]";
}

export function fmtPct(v: number | null): string {
  if (v == null) return "—";
  return `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;
}

// 板块近1月/近1年 = 组内行业涨跌简单平均。
export function sectorAvg(items: Item[]): { m1: number | null; y1: number | null } {
  const avg = (vals: (number | null)[]) => {
    const xs = vals.filter((v): v is number => v != null);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  };
  return { m1: avg(items.map((i) => i.change1mNum)), y1: avg(items.map((i) => i.change1yNum)) };
}

export function dateOnly(s: string | null | undefined): string | null {
  if (!s) return null;
  const m = s.match(/\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : null;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(`${b}T00:00:00`).getTime() - new Date(`${a}T00:00:00`).getTime()) / 86400000);
}

// 财报日期只显示日期本身，去掉（预期）（预估）（待公告）与「预计」前缀。
export function cleanEarnings(s: string | null): string | null {
  if (!s) return null;
  const full = s.match(/\d{4}-\d{2}-\d{2}/);
  if (full) return full[0];
  const ym = s.match(/\d{4}-\d{2}/);
  if (ym) return ym[0];
  return s.replace(/（[^）]*）/g, "").replace(/^预计\s*/, "").trim() || null;
}


// 数据格只放数字：PE/PS 等比率格渲染时只取首个数字（如「约3.0倍（…÷…）」→「3.0」），
// 去掉「约/倍/x」与括号算式解释；标注不适用/无意义、负值或无数字时返回 null 不占格。
export function cleanRatioDisplay(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.includes("不适用") || raw.includes("无意义") || raw.includes("负值")) return null;
  const m = raw.match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const v = Number.parseFloat(m[0]);
  return Number.isFinite(v) && v > 0 ? m[0] : null;
}

// 公司备注展示口径：去掉「证据状态」过程段（note 以「；」分段，证据状态段及其续段不显示），
// 降观察原因与重新提入池条件保留；过滤后为空则整个备注区不显示。
export function displayNote(note: string): string {
  if (!note) return "";
  const parts = note.split("；").map((s) => s.trim()).filter(Boolean);
  const kept: string[] = [];
  let inEvidence = false;
  for (const part of parts) {
    if (part.startsWith("证据状态")) {
      inEvidence = true;
      continue;
    }
    if (inEvidence && !part.startsWith("降观察") && !part.startsWith("重新提入池条件") && !part.startsWith("再提入池条件")) {
      continue;
    }
    inEvidence = false;
    kept.push(part);
  }
  return kept.join("；");
}

// ---------- 节点档案展示清洗：来源/口径括号/过程话只留研究文件，看板不显示 ----------

const PROCESS_RE = /复算|上次|原研究|投行估算|待核实|未证实|未核实|待核|交叉验证|硬门槛|双过|双门槛|只做研究|只做多|证据缺口|原始机构|二手|证实|证据|例外|建议入池/;
const SOURCE_NAMES = [
  "TrendForce", "集邦咨询", "Mordor Intelligence", "Global Market Insights", "Animal Health India",
  "DefiLlama", "Proof of Custody", "Cambridge", "USGS", "BGS", "IAEA PRIS", "IAEA", "WNA", "Yole",
  "Global Info Research", "天风证券", "开源证券", "平安证券", "华泰证券", "联合资信", "卓创资讯",
  "第一财经", "每财网", "未来研究所", "36氪", "隆众资讯", "PW Consulting", "eFeedLink", "Spark",
];

function stripParens(text: string): string {
  let out = text;
  for (let i = 0; i < 3; i++) out = out.replace(/（[^（）]*）/g, "").replace(/\([^()]*\)/g, "");
  return out;
}

// 清洗一段展示文本：去掉全部括号、来源名、过程话分句与「口径」字样。
export function cleanText(raw: string | null | undefined): string {
  if (!raw) return "";
  let t = raw;
  const verifyIdx = t.search(/核验[：:]/);
  if (verifyIdx > 0) t = t.slice(0, verifyIdx);
  t = stripParens(t);
  for (const s of SOURCE_NAMES) t = t.split(s).join("");
  t = t.replace(/公司(口径|披露|公告|自述)/g, "");
  // 词组级过程话先摘除，避免连带删掉同句里的真实数据。
  t = t.replace(/双过硬门槛/g, "").replace(/双过\d+(?:\.\d+)?%线/g, "").replace(/双门槛过关/g, "").replace(/门槛过关/g, "");
  const clauses = t
    .split(/[。；;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .flatMap((s) => {
      if (!PROCESS_RE.test(s)) return [s];
      const subs = s.split(/[，,]/).map((x) => x.trim()).filter(Boolean).filter((x) => !PROCESS_RE.test(x));
      return subs.length ? [subs.join("，")] : [];
    });
  t = clauses.join("；");
  t = t.replace(/口径/g, "").replace(/\s+/g, " ").replace(/^[：:，、；\s]+/, "").trim();
  for (let i = 0; i < 3; i++) t = t.replace(/^(纳入|保留|过关|pass=true)[：:，、]*/i, "").trim();
  t = t.replace(/^但/, "").trim();
  return t;
}

// 小卡文字取清洗后的第一句完整显示，不做字符截断（长度靠数据侧压缩）。
export function firstSentence(raw: string | null | undefined): string {
  const t = cleanText(raw);
  const first = t.split(/[；。]/).map((s) => s.trim()).filter(Boolean)[0] ?? "";
  return first.replace(/^[，、：:但]/, "").replace(/[，,；;、]+$/, "").trim();
}

export function extractPct(text: string | null | undefined): { label: string; value: number } | null {
  if (!text) return null;
  const range = text.match(/(\d+(?:\.\d+)?)\s*[-–~—]\s*(\d+(?:\.\d+)?)\s*%/);
  if (range) {
    const a = Number.parseFloat(range[1]!);
    const b = Number.parseFloat(range[2]!);
    return { label: `${range[1]}–${range[2]}%`, value: (a + b) / 2 };
  }
  const single = text.match(/(\d+(?:\.\d+)?)\s*%/);
  if (single) return { label: `${single[1]}%`, value: Number.parseFloat(single[1]!) };
  return null;
}

// 厂商类条目（头部/核心/格局厂商共用形状；note 与 share 二选一带份额文本）。
export type FirmLike = { name: string; code: string | null; note?: string | null; share?: string | null };
// cap/unlisted 均在清洗名称之前从原文计算：名称里的括号市值与「未上市」标注清洗后会丢失。
export type DisplayFirm = FirmLike & {
  pct: { label: string; value: number } | null;
  cap: MarketCap | null;
  unlisted: boolean;
  country: string; // 在名称清洗前从原文计算（清洗会剥掉「· CN」等国家尾段）
};

// 市值单值：从原文取第一个「数字+币种单位」，区间只取首值（如 172–178 亿美元 → 172亿美元）；
// 紧跟「门槛」的数字是门槛线本身、不是该公司市值，跳过；取不到单值返回 null（该行不显示市值段）。
type MarketCap = { display: string; usdBn: number | null; cnyYi: number | null };

function extractMarketCap(raw: string | null | undefined): MarketCap | null {
  if (!raw) return null;
  const re = /([\d,]+(?:\.\d+)?)(?:\s*[-–~—]\s*[\d,]+(?:\.\d+)?)?\s*(万亿美元|亿美元|亿元)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    if (/^\s*门槛/.test(raw.slice(re.lastIndex, re.lastIndex + 4))) continue;
    const numStr = m[1]!;
    const unit = m[2]!;
    const v = Number.parseFloat(numStr.replace(/,/g, ""));
    if (!Number.isFinite(v)) continue;
    const display = `${numStr}${unit}`;
    if (unit === "万亿美元") return { display, usdBn: v * 10000, cnyYi: null };
    if (unit === "亿美元") return { display, usdBn: v, cnyYi: null };
    return { display, usdBn: null, cnyYi: v };
  }
  return null;
}

function firmRawText(f: FirmLike): string {
  return `${f.name} ${f.code ?? ""} ${f.note ?? ""} ${f.share ?? ""}`;
}

function firmMarketCap(f: FirmLike): MarketCap | null {
  return extractMarketCap(firmRawText(f));
}

export function firmMarkedUnlisted(f: FirmLike): boolean {
  return /未上市/.test(firmRawText(f));
}

// 市值是否明确超门槛（美元口径 >50 亿美元、人民币口径 >300 亿元）；无单值市值返回 null。
function capOverThreshold(cap: MarketCap | null): boolean | null {
  if (!cap) return null;
  if (cap.usdBn != null) return cap.usdBn > 50;
  if (cap.cnyYi != null) return cap.cnyYi > 300;
  return null;
}

// 龙头跟踪资格：已上市且超市值门槛。有单值市值按单值判；无单值时，原文明确写了
// 超门槛断言（或已归入龙头跟踪且无待核实标记）才算过，市值待核实且无断言的不算。
export function leaderQualifies(raw: FirmLike): boolean {
  if (firmMarkedUnlisted(raw)) return false;
  const over = capOverThreshold(firmMarketCap(raw));
  if (over != null) return over;
  const t = firmRawText(raw);
  if (/市值待核实|市值未核|市值待核/.test(t) && !/超[^，。；]{0,12}门槛|远超/.test(t)) return false;
  return true;
}

function firmPctRaw(f: FirmLike): { label: string; value: number } | null {
  const text = `${f.share ?? ""} ${f.note ?? ""} ${f.name}`;
  const idx = text.indexOf("%");
  if (idx > 0 && /待核实|未证实|待核/.test(text.slice(0, idx))) return null;
  return extractPct(text);
}

// 名称清洗：去掉括号、尾部份额，以及「· 国家/代码/未上市」尾段（国家与代码另有列位，
// 不在名称里重复）；三段以上且带份额/未上市标记的拼凑名只留第一段（如 Tether·萨尔瓦多·未上市·61.80%）。
const COUNTRY_PARTS = new Set([
  "CN", "US", "JP", "KR", "TW", "DE", "FR", "GB", "CH", "RU", "TJ", "AU", "BE", "NO", "NL", "CA", "SV", "VN", "KZ",
  "中国", "美国", "日本", "韩国", "德国", "法国", "英国", "瑞士", "中国台湾", "台湾", "俄罗斯", "塔吉克斯坦",
  "澳大利亚", "比利时", "挪威", "荷兰", "加拿大", "萨尔瓦多", "越南", "哈萨克斯坦", "多国", "未上市", "香港", "中国香港",
]);

export function cleanFirmName(name: string): string {
  let t = stripParens(name).trim();
  t = t.replace(/\s*约?\d+(?:\.\d+)?\s*(?:[-–~]\s*\d+(?:\.\d+)?)?\s*%.*$/, "").trim();
  t = t.replace(/[，,；;].*$/, "").trim();
  const parts = t.split(/\s*·\s*/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 3 && parts.some((p) => /%$|未上市/.test(p))) {
    return parts[0]!;
  }
  while (parts.length > 1) {
    const last = parts[parts.length - 1]!;
    if (COUNTRY_PARTS.has(last) || /^[A-Z]{2}(\/[A-Z]{2})+$/.test(last)) parts.pop();
    else break;
  }
  return parts.join(" · ");
}

// 种子里个别数组是整串被逐字拆开的（单字条目占多数）：展示层判为碎片，不成行。
export function isCharSplit(firms: FirmLike[]): boolean {
  return firms.length >= 5 && firms.filter((f) => f.name.trim().length <= 1).length >= firms.length * 0.6;
}

export function displayFirms(firms: FirmLike[]): DisplayFirm[] {
  if (isCharSplit(firms)) return [];
  const seen = new Set<string>();
  const out: DisplayFirm[] = [];
  for (const f of firms) {
    if (/未证实|待核实|未核实|第三名|无单一/.test(f.name)) continue;
    const name = cleanFirmName(f.name);
    if (!name || name.length > 28 || seen.has(name)) continue;
    seen.add(name);
    out.push({ ...f, name, pct: firmPctRaw(f), cap: firmMarketCap(f), unlisted: firmMarkedUnlisted(f), country: firmCountry(f) });
  }
  return out;
}

// 国家统一两位代码（CN/US/JP/KR/TW/DE/FR/GB/CH…）；判不出返回空串，渲染时整段省略。
export function firmCountry(f: FirmLike): string {
  const t = `${f.name} ${f.code ?? ""} ${f.note ?? ""} ${f.share ?? ""}`;
  const suf = t.match(/·\s*(CN|US|JP|KR|TW|DE|FR|GB|CH|RU|TJ|AU|BE|NO|NL|CA|SV|VN|KZ)\b/);
  if (suf) return suf[1]!;
  if (/台湾|台玻|台积电|TSMC|日月光|\.TW|2330/.test(t)) return "TW";
  if (/日本|日东纺|住友|三菱|信越|SUMCO|板硝子|佳能|尼康|Canon|Nikon/.test(t) || /\d{4}\.T\b/.test(t)) return "JP";
  if (/韩国|三星|Samsung|SK海力士|\.KS|005930/.test(t)) return "KR";
  if (/德国|巴斯夫|BASF|科思创|莱茵豪森/.test(t)) return "DE";
  if (/法国|圣戈班|赛峰/.test(t)) return "FR";
  if (/英国|Doncasters|罗尔斯|Rolls/.test(t)) return "GB";
  if (/瑞士|日立能源/.test(t)) return "CH";
  if (/俄罗斯|Polyus/.test(t)) return "RU";
  if (/塔吉克/.test(t)) return "TJ";
  if (/澳大利亚|Lynas/.test(t)) return "AU";
  if (/比利时|矽比科/.test(t)) return "BE";
  if (/挪威|TQC/.test(t)) return "NO";
  if (/荷兰|ASML/.test(t)) return "NL";
  if (/越南/.test(t)) return "VN";
  if (/哈萨克斯坦/.test(t)) return "KZ";
  if (/萨尔瓦多|Tether/.test(t)) return "SV";
  if (/美国|Intel|英特尔|Lumentum|Broadcom|博通|Credo|MaxLinear|Marvell|Coinbase|Gemini|BitGo|Galaxy|Kulicke|Joby|Archer|Tyson|Howmet|Precision|PCC|Charles River|Labcorp|Fidelity|CFM|普惠|Pratt|Novanta|Huntsman|陶氏/.test(t)) return "US";
  if (/中国|国产|益生|圣农|民和|福耀|湖南黄金|华钰|中国核建|嘉楠|比特大陆|MicroBT|神马|宏和|巨石|长光华芯|源杰|甬矽|云南锗业|中芯|SMIC/.test(t)) return "CN";
  const code = (f.code ?? "").trim();
  if (/^\d{6}/.test(code) || /\.(SZ|SH|BJ)/.test(code)) return "CN";
  if (/^[A-Z]{2,5}$/.test(code)) return "US";
  return "";
}

export function firmCodeLabel(f: FirmLike, companies: Pick<Company, "code" | "name">[]): string {
  const raw = (f.code ?? "").trim();
  const combined = `${f.name} ${raw} ${f.note ?? ""} ${f.share ?? ""}`;
  if (/未上市/.test(raw)) return "未上市";
  if (raw && raw.length <= 16 && !/[一-龥]/.test(raw)) {
    const m = raw.match(/^([A-Z0-9]{2,6}(?:\.(?:TW|KS|SZ|SH|BJ|HK|T))?|\d{6}(?:\.(?:SZ|SH|BJ))?)/);
    if (m) return m[1]!;
  }
  const listed = combined.match(/上市\s*[:：]?\s*([A-Z0-9.\/]{2,20})/);
  if (listed) {
    const tok = listed[1]!.split("/")[0];
    if (tok) return tok;
  }
  const parenCode = combined.match(/[（(]([A-Z]{2,5})[,，]/);
  if (parenCode) return parenCode[1]!;
  const m2 = combined.match(/\b(\d{6}(?:\.SZ|\.SH|\.BJ)?|\d{4,5}\.(?:T|KS|TW|HK))\b/);
  if (m2) return m2[1]!;
  const comp = companies.find((c) => c.code === raw || f.name === c.name || f.name.startsWith(c.name));
  if (comp) return comp.code;
  if (/^[A-Z]{2,5}$/.test(raw)) return raw;
  // 只有数据明确标注未上市才写「未上市」；代码确认不了的不下结论，返回空串（渲染时整段省略）。
  if (/未上市/.test(combined)) return "未上市";
  return "";
}

export function parseMakersFromText(text: string): FirmLike[] {
  const cleaned = stripParens(text);
  const out: FirmLike[] = [];
  for (const part of cleaned.split(/[、，,；;]/)) {
    const m = part.match(/^(.*?)(?:约)?\s*(\d+(?:\.\d+)?)\s*%/);
    if (!m) continue;
    const nm = (m[1] ?? "").replace(/^.*[：:]/, "").replace(/^(全球|国内|其余)/, "").trim();
    if (!nm || nm.length > 16 || nm === "其他" || /合计|前五|前三|CR\d|[>＞<]/.test(nm)) continue;
    out.push({ name: nm, code: null, share: `${m[2]}%` });
  }
  return out;
}

export function cr3Label(node: KeyNodeFull): string | null {
  const p = node.pattern;
  if (!p?.cr3 || /不适用/.test(p.cr3)) return null;
  const raw = stripParens(p.cr3);
  const tag = /CR2/.test(raw) ? "CR2" : /CR5/.test(raw) ? "CR5" : "CR3";
  const pct = extractPct(raw);
  if (pct) return `${tag} ${pct.label}`;
  const cleaned = cleanText(p.cr3);
  return cleaned ? `${tag} ${cleaned.slice(0, 24)}` : null;
}

export function whyCapsules(raw: string): string[] {
  const head = raw.split(/[：:]/)[0] ?? "";
  const src = raw.includes("卡类型") ? raw : head.length <= 26 ? head : raw;
  const caps: string[] = [];
  if (/技术|良率|工艺|算法|专利|配方|基因|杂交/.test(src)) caps.push("技术");
  if (/资质|牌照|许可|准入|配额|审定|取证|检疫/.test(src)) caps.push("资质");
  if (/产能|量产|供给|产量|扩产/.test(src)) caps.push("产能");
  if (/认证|客户导入|客户验证/.test(src)) caps.push("认证");
  return caps.slice(0, 4);
}

export function whySentence(raw: string): string {
  let t = stripParens(raw);
  const cardTypeIdx = t.indexOf("卡类型");
  if (cardTypeIdx >= 0 && cardTypeIdx <= 12) {
    const c = t.indexOf("：", cardTypeIdx);
    if (c > 0) t = t.slice(c + 1);
    return firstSentence(t);
  }
  const colonIdx = t.search(/[：:]/);
  if (colonIdx > 0 && colonIdx <= 24 && !PROCESS_RE.test(t.slice(0, colonIdx)) && !/过关/.test(t.slice(0, colonIdx))) {
    t = t.slice(colonIdx + 1);
  }
  return firstSentence(t);
}

export function expansionCycle(raw: string | null): string | null {
  if (!raw) return null;
  const t = cleanText(raw);
  const re = /(\d+(?:\.\d+)?)\s*[-–~]\s*(\d+(?:\.\d+)?)\s*年|(\d+(?:\.\d+)?)\s*年|(\d+(?:\.\d+)?)\s*个月|十年|数年|以年计/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t)) !== null) {
    if (m[1] && m[2]) return `周期 ${m[1]}–${m[2]} 年`;
    if (m[3]) {
      const v = Number.parseFloat(m[3]);
      if (v > 0 && v < 100) return `周期 ${m[3]} 年`;
      continue;
    }
    if (m[4]) {
      const months = Number.parseFloat(m[4]);
      if (months > 0) {
        const years = months / 12;
        return `周期 ${Number.isInteger(years) ? years : years.toFixed(1)} 年`;
      }
      continue;
    }
    if (m[0] === "十年") return "周期 10 年";
    if (m[0] === "数年") return "周期 数年";
    if (m[0] === "以年计") return "周期 以年计";
  }
  return null;
}

export function demandStats(raw: string | null): { label: string; value: string }[] {
  if (!raw) return [];
  const cleaned = cleanText(raw);
  const clauses = cleaned.split(/[；;。]/).flatMap((c) => c.split(/[，,、]/)).map((s) => s.trim()).filter((s) => /\d/.test(s));
  const valueRe = /[+-]?\d+(?:\.\d+)?(?:\s*[-–~]\s*\d+(?:\.\d+)?)?\s*(?:%|亿美元|亿元|万元|万片|万套|万颗|EH\/s|J\/TH|元\/吨|美元\/磅|美元|架|台|颗|倍|周|个月|亿米|元\/米|元|万吨|万辆)/;
  const out: { label: string; value: string }[] = [];
  for (const c of clauses) {
    const m = c.match(valueRe);
    if (!m) continue;
    const value = m[0].replace(/\s+/g, "");
    // 标签 = 数值前的部分，尾部残留的连接词/数字碎片去掉；标签以数字或「万」结尾说明切坏了，整条跳过。
    const label = c.slice(0, m.index).replace(/[：:，、\s]+$/, "").replace(/[约至达\-–~]\s*$/, "").trim();
    if (!label || /[\d万]$/.test(label)) continue;
    out.push({ label: label.slice(0, 16), value });
    if (out.length >= 3) break;
  }
  return out;
}

// 跟踪指标统一格式：指标名（≤10 字）· 最新值 · 日期 · ↑↓。结构化条目直接渲染；
// 旧字符串条目走兼容解析（清洗全文作名、抽第一个数值作值），不编造日期。
type TrackRow = { name: string; value: string; date: string | null; arrow: string };

export function trackingRows(node: KeyNodeFull): TrackRow[] {
  return node.trackingIndicators
    .slice(0, 4)
    .map((t): TrackRow | null => {
      if (typeof t !== "string") {
        return {
          name: t.name,
          value: t.value,
          date: t.date,
          arrow: t.dir === "up" ? "↑" : t.dir === "down" ? "↓" : t.dir === "flat" ? "→" : "",
        };
      }
      const cleaned = cleanText(t);
      if (!cleaned) return null;
      const pct = extractPct(cleaned);
      const numM = cleaned.match(/\d+(?:\.\d+)?\s*(?:%|亿美元|亿元|万片|万吨|架|台|EH\/s)/);
      const value = pct?.label ?? (numM ? numM[0].replace(/\s+/g, "") : "");
      const arrow = /上升|增长|上行|提升|新高/.test(cleaned) ? "↑" : /下降|回落|下跌|减少|下修/.test(cleaned) ? "↓" : "";
      return { name: cleaned, value, date: null, arrow };
    })
    .filter((r): r is TrackRow => r != null && r.name !== "");
}

// 与服务端 matchSegmentFor 同口径：公司 segment 文本 → 所属环节。
export function matchSegmentClient(c: Pick<Company, "chainKey" | "segment">, segs: SegLight[]): SegLight | null {
  const same = segs.filter((s) => s.chainKey === c.chainKey);
  for (const s of same) {
    if (c.segment.includes(s.name)) return s;
  }
  const tokens = c.segment.split(/[·/、\s]+/).filter((t) => t.length >= 2);
  for (const s of same) {
    const hay = `${s.name} ${s.scoreName ?? ""}`;
    if (tokens.some((t) => hay.includes(t))) return s;
  }
  return null;
}

// 观察名单瘦身口径：公司在关键节点上 = 所属环节命中关键节点，或代码出现在某节点的
// 头部企业/核心标的名录里。不在关键节点上的观察公司归档不显示（数据保留，池内不动）。
export function onKeyNode(c: Company, d: Dash): boolean {
  const keySegIds = new Set(d.keyNodes.map((k) => k.segmentId).filter((v): v is number => v != null));
  const seg = matchSegmentClient(c, d.segments);
  if (seg && keySegIds.has(seg.id)) return true;
  return d.keyNodes.some(
    (k) =>
      k.coreTargets.some((t) => t.code === c.code) ||
      k.heads.some((t) => t.code === c.code),
  );
}

// 某关键节点的池内标的：核心标的中已在池内的公司 + 所属环节就是该节点且在池内的公司。
export function nodePoolCompanies(k: KeyNode, d: { companies: CompanyLight2[]; segments: SegLight[] }): CompanyLight2[] {
  const codes = new Set(k.coreTargets.map((t) => t.code).filter((v): v is string => !!v));
  return d.companies.filter(
    (c) =>
      c.status === "池内" &&
      (codes.has(c.code) || (k.segmentId != null && matchSegmentClient(c, d.segments)?.id === k.segmentId)),
  );
}

// 关键节点 → 承载其档案的环节页：存量 segmentId 优先，其次同链环节名互含/片段命中，
// 最后按节点厂商代码与环节公司重合兜底。总榜与行业页的关键节点行都走这里直达档案。
export function resolveNodeSegment(k: KeyNode, d: { segments: SegLight[]; companies: CompanyLight2[] }): SegLight | null {
  if (k.segmentId != null) {
    const s = d.segments.find((x) => x.id === k.segmentId);
    if (s) return s;
  }
  if (!k.chainKey) return null;
  const segs = d.segments.filter((s) => s.chainKey === k.chainKey);
  const flat = (t: string) => t.replace(/\s+/g, "");
  const fn = flat(k.node);
  for (const s of segs) {
    const fs = flat(s.name);
    const fsc = flat(s.scoreName ?? "");
    if (fn.includes(fs) || fs.includes(fn) || (fsc !== "" && (fn.includes(fsc) || fsc.includes(fn)))) return s;
  }
  for (const s of segs) {
    const names = [flat(s.name), flat(s.scoreName ?? "")];
    if (fn.length >= 4 && names.some((sn) => sn.includes(fn.slice(0, 2)) && sn.includes(fn.slice(-2)))) return s;
  }
  const codes = new Set([...k.coreTargets, ...k.heads].map((f) => f.code).filter((v): v is string => !!v));
  if (codes.size > 0) {
    // 加权取主环节：公司环节文本与环节名精确对应的重合权重高，宽松分词蹭到的
    // （如矿场托管靠「托管」二字蹭到 COIN/GLXY）权重低，避免同名近名环节串位。
    let best: SegLight | null = null;
    let bestScore = 0;
    for (const s of segs) {
      const exact = d.companies.filter(
        (c) => c.chainKey === s.chainKey && c.segment.includes(s.name) && codes.has(c.code),
      ).length;
      const loose = segmentCompanies(s, d.companies).filter((c) => codes.has(c.code)).length;
      const score = exact * 10 + loose;
      if (score > bestScore) {
        bestScore = score;
        best = s;
      }
    }
    if (best) return best;
  }
  return null;
}

// 企业名片「所在关键节点」：以 key-nodes-map 映射（code → 节点名数组）为准，
// 代码匹配容忍交易所后缀差异（如 600309.SH ↔ 600309、6501 ↔ 6501.T）；映射未覆盖的
// 厂商再用节点名单命中兜底（厂商出现在头部企业、核心标的、龙头跟踪或格局厂商名单，
// 代码优先、名称清洗后互含，与 firmTarget 同口径）。合并去重后按瓶颈分降序。
export function keyNodesForFirm(d: Dash, firm: { code?: string | null; name?: string | null }): KeyNode[] {
  const code = firm.code ?? null;
  const name = firm.name ? cleanFirmName(firm.name) : "";
  const hit = (f: FirmLike): boolean => {
    if (code && f.code && f.code === code) return true;
    if (name) {
      const fn = cleanFirmName(f.name);
      if (fn && (fn === name || fn.startsWith(name) || name.startsWith(fn))) return true;
    }
    return false;
  };
  const byId = new Map<number, KeyNode>();
  for (const k of d.keyNodes) {
    if ([...k.heads, ...k.coreTargets, ...k.leaderTracking, ...(k.pattern?.makers ?? [])].some(hit)) byId.set(k.id, k);
  }
  if (code) {
    const base = (c: string) => c.replace(/\.(SH|SZ|BJ|KS|KQ|T|TW|HK|DE|PA|L|AX)$/i, "");
    const nodeNames = new Set<string>();
    for (const [mapCode, names] of Object.entries(d.keyNodeMap)) {
      if (mapCode === code || base(mapCode) === base(code)) names.forEach((n) => nodeNames.add(n));
    }
    for (const n of nodeNames) {
      const kn = d.keyNodes.find((k) => k.node === n);
      if (kn) byId.set(kn.id, kn);
    }
  }
  return [...byId.values()].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
}

// 多节点头部名片文案：一家公司在 ≥2 个关键节点做头部时，副标题与核心结论把
// 所在节点列全（如「晶圆代工+CoWoS 双头部，市值超门槛只跟踪」），不只写单个节点。
// 节点名取短名（去括号与冗余后缀），中文名排前、英文缩写随后，同类按名称排序。
function shortNodeName(node: string): string {
  return node
    .replace(/（[^）]*）/g, "")
    .replace(/^先进封装/, "")
    .replace(/与直流控保$/, "")
    .replace(/^人形机器人/, "")
    .replace(/传感器$/, "")
    .trim();
}

export function multiHeadLabel(
  d: Dash,
  firm: { code?: string | null; name?: string | null },
): { short: string; full: string } | null {
  const code = firm.code ?? null;
  const name = firm.name ? cleanFirmName(firm.name) : "";
  const hit = (f: FirmLike): boolean => {
    if (code && f.code && f.code === code) return true;
    if (name) {
      const fn = cleanFirmName(f.name);
      if (fn && (fn === name || fn.startsWith(name) || name.startsWith(fn))) return true;
    }
    return false;
  };
  const headNodes = d.keyNodes.filter((k) => k.heads.some(hit));
  if (headNodes.length < 2) return null;
  const names = headNodes
    .map((k) => shortNodeName(k.node))
    .sort((a, b) => {
      const aCjk = /^[\u4e00-\u9fff]/.test(a) ? 0 : 1;
      const bCjk = /^[\u4e00-\u9fff]/.test(b) ? 0 : 1;
      return aCjk - bCjk || a.localeCompare(b);
    });
  const over = headNodes.some((k) => k.leaderTracking.some((f) => hit(f) && leaderQualifies(f)));
  const short = `${names.join("+")} ${names.length === 2 ? "双" : "多"}头部`;
  return { short, full: over ? `${short}，市值超门槛只跟踪` : short };
}

// 点胶囊回到节点档案：与关键节点总榜同一落点（承载节点档案的环节页，无环节回退链页）。
export function openNodeArchive(k: KeyNode, d: { segments: SegLight[]; companies: CompanyLight2[] }, push: (r: Route) => void) {
  const seg = resolveNodeSegment(k, d);
  if (seg) push({ name: "segment", id: seg.id });
  else if (k.chainKey) push({ name: "chain", key: k.chainKey });
}

// 厂商条目的落点：在册公司进公司页；有企业名片（上市公司代码键或未上市名称键）进名片页；都没有则不可点。
export function firmTarget(f: DisplayFirm, d: { companies: Pick<Company, "code" | "name">[]; cardIndex: Dash["cardIndex"] }): Route | null {
  const comp =
    (f.code ? d.companies.find((c) => c.code === f.code) : undefined) ??
    d.companies.find((c) => f.name === c.name || f.name.startsWith(c.name)) ??
    null;
  if (comp) return { name: "company", code: comp.code };
  const idx = d.cardIndex;
  const hit =
    (f.code ? idx.find((ci) => ci.code === f.code) : undefined) ??
    idx.find((ci) => ci.code === `未上市-${f.name}`) ??
    idx.find((ci) => ci.name != null && (ci.name === f.name || f.name.startsWith(ci.name) || ci.name.startsWith(f.name)));
  return hit ? { name: "firmCard", key: hit.code } : null;
}

// Resolve which company a free-text line refers to (for home de-dup + linking).
export function resolveCompany(text: string, companies: Company[]): Company | null {
  for (const c of companies) {
    if (text.includes(c.name) || text.includes(c.code)) return c;
  }
  return null;
}

export function resolveSegment(text: string, segments: Segment[]): Segment | null {
  for (const s of segments) {
    if (text.includes(s.name) || (s.scoreName && text.includes(s.scoreName))) return s;
  }
  return null;
}
