"use client";

import type { BoardBrowse, BoardEarnings, BoardSkeleton } from "@midas/shared";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { api } from "./api";
import "./board.css";
import { CompanyPage, FirmCardPage } from "./company-page";
import { EarningsCompanyPage, EarningsListPage, lastEarningsList } from "./earnings";
import { Home } from "./home";
import { ChainPage, ItemPage, SectorPage } from "./item-page";
import { AllSegmentsPage, DeepListPage, KeyNodesPage, PoolPage, SignalFlowPage, TriggersPage } from "./lists";
import { CHAIN_TO_ITEM, type Item, type Pano, type Route, groupOfItem, matchSegmentClient, resolveNodeSegment } from "./model";
import { SECTORS } from "./sectors";
import { openHref, routeOf } from "./route";
import { SearchShell } from "./search";
import { SegmentPage, SkelSegmentPage } from "./segment-page";

// 当前页由网址决定：点开一页就是一个新网址，可以后退、分享。
export function IndustryBoard() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const route = routeOf(pathname, search);
  const push = (r: Route) => { window.history.pushState(null, "", openHref(r)); window.scrollTo({ top: 0, behavior: "instant" }); };
  return (
    <div className="industry-board">
      <SearchShell sectors={SECTORS} onOpen={push}>
        <Board route={route} push={push} />
      </SearchShell>
    </div>
  );
}

function pageLabel(r: Route, items: Item[], d?: BoardBrowse, skel?: BoardSkeleton, earnings?: BoardEarnings): string | undefined {
  switch (r.name) {
    case "home": return "产业链追踪";
    case "pool": return "标的池";
    case "deepList": return "已深度";
    case "signalFlow": return "产业链信号";
    case "triggers": return "失效 / 待复核";
    case "keyNodes": return "关键节点";
    case "allSegments": return "全部环节";
    case "earnings": return "财报解读";
    case "sector": return r.key;
    case "chain": return d?.chains.find((c) => c.key === r.key)?.name;
    case "item": return items.find((i) => i.key === r.key)?.name;
    case "segment": { const s = d?.segments.find((x) => x.id === r.id); return s && (s.scoreName ?? s.name); }
    case "skelSegment": return skel?.skeleton.find((s) => s.id === r.id)?.name;
    case "company": return d?.companies.find((c) => c.code === r.code)?.name;
    case "firmCard": return d && (d.cardIndex.find((c) => c.code === r.key)?.name ?? r.key.replace(/^未上市-/, ""));
    case "earningsCompany": { const name = earnings?.rows.find((x) => x.code === r.code)?.name; return name && `${name}财报解读`; }
  }
}

function Board({ route, push }: { route: Route; push: (r: Route) => void }) {
  // 面包屑给的是一条路径，打开最后一页。
  const setStack = (stack: Route[]) => push(stack[stack.length - 1]!);

  // 分层加载 + 预加载：首页只等 getHome（汇总层）；关键节点总榜小包
  // （getKeyNodeSummary，31 行汇总+龙头跟踪索引）与全景轻量层随首页并行预加载，
  // 点「关键节点」/进板块页直接出、不等目录层；目录层 getBrowse 与骨架层
  // getSkeleton 在首页数据到手后后台预加载（不阻塞首页），行业页点进去时多半已缓存。
  // 企业名片与走势走 getCompanyDetail/getFirmCard 在公司页按需加载。
  const isHome = route.name === "home";
  const gatePano = ["deepList", "allSegments", "chain", "item", "skelSegment"].includes(route.name);
  const needSkel = ["allSegments", "chain", "item", "skelSegment"].includes(route.name);
  const home = useQuery({ queryKey: ["board", "home"], queryFn: () => api.home() });
  const nodeSummary = useQuery({ queryKey: ["board", "keyNodeSummary"], queryFn: () => api.nodes() });
  const pano = useQuery({ queryKey: ["board", "panorama"], queryFn: () => api.panorama() });
  const browse = useQuery({ queryKey: ["board", "browse"], queryFn: () => api.browse(), enabled: !isHome || home.isSuccess });
  const skel = useQuery({ queryKey: ["board", "skeleton"], queryFn: () => api.skeleton(), enabled: needSkel || home.isSuccess });

  // 站内翻页不重新请求网页，标签页标题在这里跟着换；首次打开用服务端给的标题。
  const earnings = useQuery({ queryKey: ["board", "earnings"], queryFn: api.earnings });
  const label = pageLabel(route, pano.data?.items ?? home.data?.items ?? [], browse.data, skel.data, earnings.data);
  const opened = useRef(route);
  useEffect(() => {
    if (label && route !== opened.current) { document.title = `${label} · 点金 Midas`; opened.current = { ...route }; }
  }, [label, route]);

  // 财报模块：只依赖自己的数据，不等目录层。
  if (route.name === "earnings" || route.name === "earningsCompany") {
    const boardFirms = browse.data?.companies ?? [];
    return (
      <div className="mx-auto w-full max-w-[1200px] px-5 pb-16" style={{ background: "var(--bg)", color: "var(--text)" }}>
        <nav aria-label="面包屑" className="flex flex-wrap items-center gap-0.5 pt-3 text-[13px]">
          <button type="button" onClick={() => setStack([{ name: "home" }])} className="px-1 py-1 text-[var(--dim)] hover:text-[var(--accent)]">全产业</button>
          <span aria-hidden className="text-[var(--dim)]">›</span>
          {route.name === "earnings" ? (
            <span className="px-1 py-1 font-semibold text-[var(--text)]">财报</span>
          ) : (
            <button type="button" onClick={() => push(lastEarningsList())} className="px-1 py-1 text-[var(--dim)] hover:text-[var(--accent)]">财报</button>
          )}
        </nav>
        {route.name === "earnings" ? (
          <EarningsListPage route={route} push={push} />
        ) : (
          <EarningsCompanyPage
            key={route.code}
            code={route.code}
            inBoard={(c) => boardFirms.find((x) => x.code === c)?.segment ?? null}
            onCompany={(c) => push({ name: "company", code: c })}
          />
        )}
      </div>
    );
  }
  if (isHome) {
    if (home.isPending) {
      return <div className="mx-auto max-w-[1200px] px-5 py-10 text-[13px] text-[var(--dim)]">加载中…</div>;
    }
    if (home.error || !home.data) {
      return <div className="mx-auto max-w-[1200px] px-5 py-10 text-[13px]">数据加载失败，请稍后重试。</div>;
    }
    return (
      <div className="mx-auto w-full max-w-[1200px] px-5 pb-16" style={{ background: "var(--bg)", color: "var(--text)" }}>
        <Home
          h={home.data}
          push={push}
          onMap={() => document.getElementById("panorama-map")?.scrollIntoView({ behavior: "smooth", block: "start" })}
          goSector={(g) => setStack([{ name: "home" }, { name: "sector", key: g }])}
        />
      </div>
    );
  }
  // 关键节点总榜只等小包（已随首页预加载），不等目录层。
  if (route.name === "keyNodes") {
    if (nodeSummary.isPending) {
      return <div className="mx-auto max-w-[1200px] px-5 py-10 text-[13px] text-[var(--dim)]">加载中…</div>;
    }
    if (nodeSummary.error || !nodeSummary.data) {
      return <div className="mx-auto max-w-[1200px] px-5 py-10 text-[13px]">数据加载失败，请稍后重试。</div>;
    }
    return (
      <div className="mx-auto w-full max-w-[1200px] px-5 pb-16" style={{ background: "var(--bg)", color: "var(--text)" }}>
        <nav aria-label="面包屑" className="flex flex-wrap items-center gap-0.5 pt-3 text-[13px]">
          <button type="button" onClick={() => setStack([{ name: "home" }])} className="px-1 py-1 text-[var(--dim)] hover:text-[var(--accent)]">全产业</button>
          <span aria-hidden className="text-[var(--dim)]">›</span>
          <span className="px-1 py-1 font-semibold text-[var(--text)]">关键节点</span>
        </nav>
        <KeyNodesPage s={nodeSummary.data} push={push} />
      </div>
    );
  }
  // 板块页只等全景轻量层（已随首页预加载），不等目录层。
  if (route.name === "sector") {
    if (pano.isPending) {
      return <div className="mx-auto max-w-[1200px] px-5 py-10 text-[13px] text-[var(--dim)]">加载中…</div>;
    }
    if (pano.error || !pano.data) {
      return <div className="mx-auto max-w-[1200px] px-5 py-10 text-[13px]">数据加载失败，请稍后重试。</div>;
    }
    const sp: Pano = { ...pano.data, skeleton: skel.data?.skeleton ?? [] };
    return (
      <div className="mx-auto w-full max-w-[1200px] px-5 pb-16" style={{ background: "var(--bg)", color: "var(--text)" }}>
        <nav aria-label="面包屑" className="flex flex-wrap items-center gap-0.5 pt-3 text-[13px]">
          <button type="button" onClick={() => setStack([{ name: "home" }])} className="px-1 py-1 text-[var(--dim)] hover:text-[var(--accent)]">全产业</button>
          <span aria-hidden className="text-[var(--dim)]">›</span>
          <span className="px-1 py-1 font-semibold text-[var(--text)]">{route.key}</span>
        </nav>
        <SectorPage p={sp} group={route.key} push={push} />
      </div>
    );
  }
  if (browse.isPending || (gatePano && pano.isPending) || (needSkel && skel.isPending)) {
    return <div className="mx-auto max-w-[1200px] px-5 py-10 text-[13px] text-[var(--dim)]">加载中…</div>;
  }
  if (browse.error || !browse.data || (gatePano && (pano.error || !pano.data)) || (needSkel && (skel.error || !skel.data))) {
    return <div className="mx-auto max-w-[1200px] px-5 py-10 text-[13px]">数据加载失败，请稍后重试。</div>;
  }
  const d = browse.data;
  const p: Pano = {
    seeded: pano.data?.seeded ?? true,
    items: pano.data?.items ?? home.data?.items ?? [],
    links: pano.data?.links ?? [],
    deepQueue: pano.data?.deepQueue ?? [],
    sectorEtfs: pano.data?.sectorEtfs ?? [],
    skeleton: skel.data?.skeleton ?? [],
  };

  // 链 → 条目：既有两链走映射表，新深度链 chainKey 即条目 key，直接回退命中。
  const itemKeyForChain = (ck: string): string | undefined =>
    CHAIN_TO_ITEM[ck] ?? (p.items.some((i) => i.key === ck) ? ck : undefined);

  // 面包屑按当前页合成完整层级（含板块中间层），点击回到对应层级。
  type Crumb = { label: string; stack: Route[] };
  const homeCrumb: Crumb = { label: "全产业", stack: [{ name: "home" }] };
  const groupCrumb = (g: string): Crumb => ({ label: g, stack: [{ name: "home" }, { name: "sector", key: g }] });
  const itemTrail = (it: Item): Crumb[] => {
    const g = groupOfItem(it);
    const single = SECTORS.find((s) => s.name === g)?.items.length === 1;
    return [homeCrumb, ...(single ? [] : [groupCrumb(g)]), { label: it.name, stack: [{ name: "home" }, { name: "sector", key: g }, { name: "item", key: it.key }] }];
  };
  const chainTrail = (chainKey: string): Crumb[] => {
    const itemKey = itemKeyForChain(chainKey);
    const it = itemKey ? p.items.find((i) => i.key === itemKey) : undefined;
    const chain = d.chains.find((c) => c.key === chainKey);
    if (it) {
      const t = itemTrail(it);
      // 链名与板块名或行业名相同（如半导体链 vs 半导体板块）时不再重复加一层。
      if (chain && chain.name !== it.name && chain.name !== groupOfItem(it)) {
        t.push({ label: chain.name, stack: [...t[t.length - 1]!.stack, { name: "chain", key: chainKey }] });
      }
      return t;
    }
    return [homeCrumb, { label: chain?.name ?? chainKey, stack: [{ name: "home" }, { name: "chain", key: chainKey }] }];
  };
  const crumbsFor = (r: Route): Crumb[] => {
    switch (r.name) {
      case "home": return [];
      case "earnings":
      case "earningsCompany": return [homeCrumb];
      case "pool": return [homeCrumb, { label: "池内名单", stack: [{ name: "home" }, r] }];
      case "deepList": return [homeCrumb, { label: "已深度", stack: [{ name: "home" }, r] }];
      case "signalFlow": return [homeCrumb, { label: "信号流", stack: [{ name: "home" }, r] }];
      case "triggers": return [homeCrumb, { label: "失效 / 待复核", stack: [{ name: "home" }, r] }];
      case "keyNodes": return [homeCrumb, { label: "关键节点", stack: [{ name: "home" }, r] }];
      case "allSegments": return [homeCrumb, { label: "全部环节", stack: [{ name: "home" }, r] }];
      case "sector": return [homeCrumb, { label: r.key, stack: [{ name: "home" }, r] }];
      case "chain": return chainTrail(r.key);
      case "item": {
        const it = p.items.find((i) => i.key === r.key);
        return it ? itemTrail(it) : [homeCrumb];
      }
      case "segment": {
        const s = d.segments.find((x) => x.id === r.id);
        if (!s) return [homeCrumb];
        const t = chainTrail(s.chainKey);
        // 面包屑末级与档案标题同名：命中关键节点的环节用节点名。
        const kn = d.keyNodes.find((k) => resolveNodeSegment(k, d)?.id === s.id);
        return [...t, { label: kn ? kn.node : (s.scoreName ?? s.name), stack: [...t[t.length - 1]!.stack, r] }];
      }
      case "skelSegment": {
        const sk = p.skeleton.find((x) => x.id === r.id);
        const it = sk ? p.items.find((i) => i.key === sk.itemKey) : undefined;
        if (!sk || !it) return [homeCrumb];
        const t = itemTrail(it);
        return [...t, { label: sk.name, stack: [...t[t.length - 1]!.stack, r] }];
      }
      case "company": {
        const c = d.companies.find((x) => x.code === r.code);
        if (!c) return [homeCrumb];
        // 公司层面包屑带环节层：全产业 › 板块 › 行业 › 环节 › 公司。
        const seg = matchSegmentClient(c, d.segments);
        const itemKey = itemKeyForChain(c.chainKey);
        const it = itemKey ? p.items.find((i) => i.key === itemKey) : undefined;
        if (it && seg) {
          const t = itemTrail(it);
          const kn = d.keyNodes.find((k) => resolveNodeSegment(k, d)?.id === seg.id);
          const segCrumb: Crumb = { label: kn ? kn.node : (seg.scoreName ?? seg.name), stack: [...t[t.length - 1]!.stack, { name: "segment", id: seg.id }] };
          return [...t, segCrumb, { label: c.name, stack: [...segCrumb.stack, r] }];
        }
        const t = chainTrail(c.chainKey);
        return [...t, { label: c.name, stack: [...t[t.length - 1]!.stack, r] }];
      }
      case "firmCard": {
        const ci = d.cardIndex.find((x) => x.code === r.key);
        const label = ci?.name ?? r.key.replace(/^未上市-/, "");
        return [homeCrumb, { label, stack: [{ name: "home" }, r] }];
      }
    }
  };
  const crumbs = crumbsFor(route);

  return (
    <div className="mx-auto w-full max-w-[1200px] px-5 pb-16" style={{ background: "var(--bg)", color: "var(--text)" }}>
      {crumbs.length > 1 && (
        <nav aria-label="面包屑" className="flex flex-wrap items-center gap-0.5 pt-3 text-[13px]">
          {crumbs.map((cr, i) => (
            <span key={i} className="flex items-center gap-0.5">
              {i > 0 && <span aria-hidden className="text-[var(--dim)]">›</span>}
              {i < crumbs.length - 1 ? (
                <button type="button" onClick={() => setStack(cr.stack)} className="px-1 py-1 text-[var(--dim)] hover:text-[var(--accent)]">
                  {cr.label}
                </button>
              ) : (
                <span className="px-1 py-1 font-semibold text-[var(--text)]">{cr.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}

      {route.name === "pool" && <PoolPage d={d} push={push} />}
      {route.name === "deepList" && <DeepListPage d={d} p={p} push={push} />}
      {route.name === "signalFlow" && <SignalFlowPage d={d} initialDate={route.date} />}
      {route.name === "triggers" && <TriggersPage d={d} push={push} />}
      {route.name === "allSegments" && <AllSegmentsPage d={d} p={p} push={push} />}
      {route.name === "chain" && <ChainPage d={d} p={p} chainKey={route.key} push={push} />}
      {route.name === "item" && <ItemPage key={route.key} d={d} p={p} itemKey={route.key} push={push} />}
      {route.name === "segment" && <SegmentPage d={d} segId={route.id} push={push} />}
      {route.name === "skelSegment" && <SkelSegmentPage p={p} skelId={route.id} push={push} />}
      {route.name === "company" && <CompanyPage d={d} code={route.code} push={push} />}
      {route.name === "firmCard" && <FirmCardPage d={d} push={push} cardKey={route.key} />}
    </div>
  );
}
