import type { Route } from "./model";
import { ITEM_KEYS, SECTORS } from "./sectors";

/** 板块在网址里的写法，沿用已上线的地址。 */
const SECTOR_IDS: Record<string, string> = {
  semiconductors: "半导体", "ai-hardware": "AI 算力与硬件", "ai-software": "AI 与软件", "internet-electronics": "互联网、消费电子与传媒",
  energy: "新能源与电力", mobility: "汽车与出行", manufacturing: "高端制造与机器人", healthcare: "医药医疗",
  finance: "金融与数字资产", consumer: "大消费", resources: "周期资源", property: "地产基建与综合",
};
const PAGES = {
  pool: "pool", deep: "deepList", signals: "signalFlow", triggers: "triggers", nodes: "keyNodes", segments: "allSegments", earnings: "earnings",
} as const;
const SIGS = ["强劲", "稳健", "分化", "承压"] as const;

const path = (...parts: (string | number)[]) => ["/chain", ...parts.map((part) => encodeURIComponent(part))].join("/");

export function hrefOf(route: Route): string {
  switch (route.name) {
    case "home": return "/chain";
    case "signalFlow": return path("signals") + (route.date ? `?date=${route.date}` : "");
    case "earnings": return path("earnings") + (route.sig ? `?sig=${encodeURIComponent(route.sig)}` : "");
    case "earningsCompany": return path("earnings", route.code);
    case "sector": {
      // 只有一个行业的板块直接进行业页。
      const items = SECTORS.find((sector) => sector.name === route.key)?.items ?? [];
      const id = Object.keys(SECTOR_IDS).find((key) => SECTOR_IDS[key] === route.key);
      return items.length === 1 ? path(items[0]!) : path("sector", id ?? route.key);
    }
    case "chain": return path("deep", route.key);
    case "item": return path(route.key);
    case "segment": return path("segment", route.id);
    case "skelSegment": return path("skeleton", route.id);
    case "company": return path("company", route.code);
    case "firmCard": return path("firm", route.key);
    default: return path(Object.keys(PAGES).find((key) => PAGES[key as keyof typeof PAGES] === route.name)!);
  }
}

/** 网址对应的页面；认不出来返回 null。 */
export function parseRoute(pathname: string, search: string): Route | null {
  const parts = pathname.split("/").filter(Boolean).slice(1).map((part) => { try { return decodeURIComponent(part); } catch { return part; } });
  const query = new URLSearchParams(search);
  const [kind, id] = parts;
  if (!kind) return { name: "home" };
  if (parts.length > 2) return null;
  if (id === undefined) {
    if (kind === "signals") {
      const date = query.get("date") ?? "";
      return /^\d{4}-\d\d-\d\d$/.test(date) ? { name: "signalFlow", date } : { name: "signalFlow" };
    }
    if (kind === "earnings") {
      const sig = SIGS.find((item) => item === query.get("sig"));
      return sig ? { name: "earnings", sig } : { name: "earnings" };
    }
    if (kind in PAGES) return { name: PAGES[kind as Exclude<keyof typeof PAGES, "signals" | "earnings">] };
    return ITEM_KEYS.has(kind) ? { name: "item", key: kind } : null;
  }
  switch (kind) {
    case "deep": return { name: "chain", key: id };
    case "sector": return SECTOR_IDS[id] ? { name: "sector", key: SECTOR_IDS[id] } : null;
    case "segment": return /^\d{1,6}$/.test(id) ? { name: "segment", id: Number(id) } : null;
    case "skeleton": return /^\d{1,6}$/.test(id) ? { name: "skelSegment", id: Number(id) } : null;
    case "company": return { name: "company", code: id };
    case "firm": return { name: "firmCard", key: id };
    case "earnings": return { name: "earningsCompany", code: id };
    default: return null;
  }
}

// 同一网址返回同一个对象：财报列表靠它判断是不是回到刚才那一份，从而保留筛选。
const seen = new Map<string, Route>();

export function routeOf(pathname: string, search: string): Route {
  const href = pathname + (search ? `?${search}` : "");
  const route = seen.get(href) ?? parseRoute(pathname, search) ?? { name: "home" };
  if (typeof window !== "undefined") seen.set(href, route);
  return route;
}

/** 从入口重新点进财报列表时按新的一份打开，不带上次的筛选。 */
export function openHref(route: Route): string {
  const href = hrefOf(route);
  if (route.name === "earnings" && ![...seen.values()].includes(route)) seen.delete(sameForm(href));
  return href;
}

const sameForm = (href: string) => {
  const [pathname, search] = href.split("?");
  return pathname + (search ? `?${new URLSearchParams(search)}` : "");
};
