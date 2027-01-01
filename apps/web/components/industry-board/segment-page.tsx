import { useQuery } from "@tanstack/react-query";
import { useMemo, type ReactNode } from "react";
import { api } from "./api";
import { type Company, type Dash, type DisplayFirm, type FirmLike, type KeyNodeFull, type Pano, type Route, SCORE_LABELS, type SegLight, chgClass, cleanFirmName, cleanText, cr3Label, dateOnly, demandStats, displayFirms, expansionCycle, extractPct, firmCodeLabel, firmCountry, firmTarget, firstSentence, isCharSplit, leaderQualifies, parseMakersFromText, resolveNodeSegment, trackingRows, whyCapsules, whySentence } from "./model";
import { CompanyCard, PageTitle, SectionTitle, Tag } from "./parts";

// 龙头跟踪标签只给已上市且超市值门槛的企业：未上市头部、市值未过门槛者
// （如 Joby/Archer 市值低于 50 亿美元）不进标签集合，未上市头部不打标签。
function leaderKeySet(node: KeyNodeFull): Set<string> {
  const keys = new Set<string>();
  for (const raw of node.leaderTracking) {
    if (!leaderQualifies(raw)) continue;
    const name = cleanFirmName(raw.name);
    if (name) keys.add(name);
    if (raw.code) keys.add(raw.code);
  }
  if (isCharSplit(node.leaderTracking)) {
    const joined = node.leaderTracking.map((f) => f.name).join("");
    if (joined.slice(0, 2)) keys.add(`prefix:${joined.slice(0, 2)}`);
    if (joined.slice(0, 4)) keys.add(`prefix:${joined.slice(0, 4)}`);
  }
  return keys;
}

function isLeaderFirm(f: DisplayFirm, keys: Set<string>): boolean {
  if (keys.has(f.name) || (f.code && keys.has(f.code))) return true;
  for (const k of keys) {
    if (k.startsWith("prefix:") && f.name.startsWith(k.slice("prefix:".length))) return true;
  }
  return false;
}

// 公司小卡一排：点开进企业名片（在册公司才可点）；已上市且超市值门槛者标「龙头跟踪」，
// 未上市头部（unlisted 按原文标注判定）不打标签。
// metric: 头部企业卡显示份额（share）；核心标的卡统一显示「近1年」涨幅（change1y），
// 不再混排份额/市值等无标注数字。
function FirmCards({ firms, d, push, leaderKeys, metric = "share" }: {
  firms: FirmLike[]; d: Dash; push: (r: Route) => void; leaderKeys: Set<string>; metric?: "share" | "change1y";
}) {
  const list = displayFirms(firms);
  if (list.length === 0) return <p className="text-[13px] text-[var(--dim)]">暂无</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((f, i) => {
        const comp =
          (f.code ? d.companies.find((c) => c.code === f.code) : undefined) ??
          d.companies.find((c) => f.name === c.name || f.name.startsWith(c.name)) ??
          null;
        const target = firmTarget(f, d);
        const leader = !f.unlisted && isLeaderFirm(f, leaderKeys);
        const codeLabel = firmCodeLabel(f, d.companies);
        const showPct = metric === "share" ? f.pct : null;
        const changeText = metric === "change1y" ? (comp?.change1yText ?? null) : null;
        const body = (
          <>
            <span className="flex items-center gap-1.5">
              <span className="text-[13px] font-medium">{f.name}</span>
              {leader && <Tag tone="warn">龙头跟踪</Tag>}
              {comp?.status === "池内" && <Tag tone="pool">已入池</Tag>}
            </span>
            {(codeLabel || showPct || changeText) && (
              <span className="num mt-0.5 block text-xs text-[var(--dim)]">
                {codeLabel}
                {showPct ? `${codeLabel ? " · " : ""}${showPct.label}` : ""}
                {changeText ? (
                  <>
                    {codeLabel ? " · " : ""}近1年{" "}
                    <b className={chgClass(comp?.change1yNum)}>{changeText}</b>
                  </>
                ) : ""}
              </span>
            )}
          </>
        );
        return target ? (
          <button
            key={`${f.name}-${i}`}
            type="button"
            aria-label={`${f.name} 企业名片`}
            onClick={() => push(target)}
            className="min-w-0 rounded-lg bg-[var(--surface)] px-2.5 py-1.5 text-left hover:bg-[var(--surface-hover)]"
          >
            {body}
          </button>
        ) : (
          <div key={`${f.name}-${i}`} className="min-w-0 rounded-lg bg-[var(--surface)] px-2.5 py-1.5">
            {body}
          </div>
        );
      })}
    </div>
  );
}

function NodeCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg bg-[var(--surface)] px-3 py-2.5">
      <h3 className="text-xs font-semibold text-[var(--dim)]">{title}</h3>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function NodeProfile({ node, d, push }: { node: KeyNodeFull; d: Dash; push: (r: Route) => void }) {
  const p = node.pattern;
  const conclusion = cleanText(node.conclusion);
  const makers: FirmLike[] = p
    ? p.makers.length > 0
      ? p.makers.map((m) => ({ name: m.name, code: m.code, share: m.share }))
      : p.text
        ? parseMakersFromText(p.text)
        : []
    : [];
  const makerList = displayFirms(makers);
  const cr3 = cr3Label(node);
  const makerCount = p?.makerCount ? cleanText(p.makerCount) : "";
  const caps = node.why ? whyCapsules(node.why) : [];
  const whyText = node.why ? whySentence(node.why) : "";
  const expText = firstSentence(node.expansionBarrier);
  const cycle = expansionCycle(node.expansionBarrier);
  const stats = demandStats(node.demandPrice);
  const locRaw = node.localization ?? "";
  const locIdx = locRaw.indexOf("%");
  const locPct = locIdx > 0 && /待核实|未证实/.test(locRaw.slice(0, locIdx)) ? null : extractPct(locRaw);
  const locText = cleanText(locRaw);
  const subText = firstSentence(node.substitutionRisk);
  const track = trackingRows(node);
  const leaders = leaderKeySet(node);
  return (
    <section aria-label="节点档案" className="mt-5 border-t border-[var(--border)] pt-4">
      <h2 className="text-sm font-bold">节点档案</h2>

      {conclusion && (
        <p className="mt-2.5 rounded-lg bg-[var(--surface)] px-3 py-2.5 text-[13px] font-semibold leading-relaxed">{conclusion}</p>
      )}

      {p && (makerList.length > 0 || cr3 || makerCount) && (
        <div className="mt-3">
          <h3 className="text-xs font-semibold text-[var(--dim)]">全球格局</h3>
          {makerCount && makerCount.length <= 14 && <p className="mt-1 text-xs text-[var(--dim)]">{makerCount}</p>}
          <div className="mt-2 space-y-2.5">
            {makerList.map((f, i) => {
              const country = f.country || firmCountry(f);
              const codeLabel = firmCodeLabel(f, d.companies);
              return (
                <div key={`${f.name}-${i}`}>
                  <div className="flex items-baseline gap-1.5 text-[13px]">
                    <span className="min-w-0 truncate font-medium">{f.name}</span>
                    {country && (
                      <>
                        <span aria-hidden className="shrink-0 text-[var(--dim)]">·</span>
                        <span className="num shrink-0 text-xs text-[var(--dim)]">{country}</span>
                      </>
                    )}
                    {codeLabel && (
                      <>
                        <span aria-hidden className="shrink-0 text-[var(--dim)]">·</span>
                        <span className="num shrink-0 text-xs text-[var(--dim)]">{codeLabel}</span>
                      </>
                    )}
                    {f.pct && <span className="num ml-auto shrink-0 font-semibold">{f.pct.label}</span>}
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-[var(--line)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.min(100, Math.max(0, f.pct?.value ?? 0))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {makerList.length === 0 && p.text && (
            <p className="mt-1.5 text-[13px] leading-relaxed">{firstSentence(p.text)}</p>
          )}
          {cr3 && <p className="num mt-2.5 text-xl font-bold leading-7">{cr3}</p>}
        </div>
      )}

      <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {(caps.length > 0 || whyText) && (
          <NodeCard title="为什么卡">
            {caps.length > 0 && (
              <span className="mb-1.5 flex flex-wrap gap-1">
                {caps.map((c) => (
                  <span key={c} className="inline-block rounded-full bg-[var(--chip)] px-2 py-px text-[11px] font-medium leading-4 text-[var(--text)]">{c}</span>
                ))}
              </span>
            )}
            {whyText && <p className="text-[13px] leading-relaxed">{whyText}</p>}
          </NodeCard>
        )}
        {(expText || cycle) && (
          <NodeCard title="扩产壁垒">
            {expText && <p className="text-[13px] leading-relaxed">{expText}</p>}
            {cycle && <p className="mt-1.5"><Tag>{cycle}</Tag></p>}
          </NodeCard>
        )}
        {stats.length > 0 && (
          <NodeCard title="需求与量价">
            <div className="space-y-1">
              {stats.map((s, i) => (
                <p key={i} className="flex items-baseline gap-2 text-[13px]">
                  <span className="min-w-0 flex-1 truncate text-[var(--dim)]">{s.label}</span>
                  <span className="num shrink-0 font-semibold">{s.value}</span>
                </p>
              ))}
            </div>
          </NodeCard>
        )}
        {(locPct || locText) && (
          <NodeCard title="国产化率">
            {locPct ? (
              <>
                <p className="num text-xl font-bold leading-7">{locPct.label}</p>
                <div className="mt-1.5 h-1.5 rounded-full bg-[var(--line)]">
                  <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.min(100, Math.max(0, locPct.value))}%` }} />
                </div>
              </>
            ) : (
              <p className="text-[13px] leading-relaxed">{locText}</p>
            )}
          </NodeCard>
        )}
        {subText && (
          <NodeCard title="替代风险">
            <p className="text-[13px] leading-relaxed">{subText}</p>
          </NodeCard>
        )}
        {track.length > 0 && (
          <NodeCard title="跟踪指标">
            <div className="space-y-1.5">
              {track.map((r, i) => (
                <p key={i} className="text-[13px] leading-relaxed">
                  <span className="font-medium">{r.name}</span>
                  {r.value && <><span aria-hidden className="text-[var(--dim)]"> · </span><span className="num">{r.value}</span></>}
                  {r.date && <><span aria-hidden className="text-[var(--dim)]"> · </span><span className="num text-xs text-[var(--dim)]">{r.date}</span></>}
                  {r.arrow && (
                    <span aria-hidden className={`ml-1 text-xs ${r.arrow === "↑" ? "text-[var(--up)]" : r.arrow === "↓" ? "text-[var(--down)]" : "text-[var(--dim)]"}`}>{r.arrow}</span>
                  )}
                </p>
              ))}
            </div>
          </NodeCard>
        )}
      </div>

      {displayFirms(node.heads).length > 0 && (
        <>
          <h3 className="mb-1.5 mt-4 text-xs font-semibold text-[var(--dim)]">头部企业</h3>
          <FirmCards firms={node.heads} d={d} push={push} leaderKeys={leaders} />
        </>
      )}
      {displayFirms(node.coreTargets).length > 0 && (
        <>
          <h3 className="mb-1.5 mt-4 text-xs font-semibold text-[var(--dim)]">核心标的</h3>
          <FirmCards firms={node.coreTargets} d={d} push={push} leaderKeys={leaders} metric="change1y" />
        </>
      )}
    </section>
  );
}

// ---------- segment pages ----------

export function segmentCompanies<T extends Pick<Company, "chainKey" | "segment">>(seg: SegLight, companies: T[]): T[] {
  return companies.filter((c) => {
    if (c.chainKey !== seg.chainKey) return false;
    if (c.segment.includes(seg.name)) return true;
    const tokens = c.segment.split(/[·/、\s]+/).filter((t) => t.length >= 2);
    const hay = `${seg.name} ${seg.scoreName ?? ""}`;
    return tokens.some((t) => hay.includes(t));
  });
}

export function SegmentPage({ d, segId, push }: { d: Dash; segId: number; push: (r: Route) => void }) {
  const seg = d.segments.find((s) => s.id === segId);
  const deepKeys = useMemo(() => new Set(d.chains.filter((c) => c.status === "active").map((c) => c.key)), [d.chains]);
  // 节点档案归属与总榜/行业页直达共用同一解析（resolveNodeSegment），保证一个节点只有一个落点。
  // 目录层只有轻量节点名单，档案全文按节点 id 单独加载（getKeyNodeDetail）。
  const nodeSummary = seg ? d.keyNodes.find((k) => resolveNodeSegment(k, d)?.id === seg.id) ?? null : null;
  const nodeDetail = useQuery({
    queryKey: ["board", "keyNode", nodeSummary?.id ?? 0],
    queryFn: () => api.node(nodeSummary!.id),
    enabled: nodeSummary != null,
  });
  if (!seg) return <p className="mt-6 text-[13px] text-[var(--dim)]">未找到</p>;
  const chain = d.chains.find((c) => c.key === seg.chainKey);
  const companies = segmentCompanies(seg, d.companies);
  const node = nodeDetail.data?.node ?? null;
  // 评分历史：标签只留日期（去掉层级/版本/复算等过程字样），同日同分去重。
  const historyRows = (() => {
    const seen = new Set<string>();
    return (seg.history ?? [])
      .map((h) => ({ date: dateOnly(h.label) ?? cleanText(h.label), score: h.score }))
      .filter((h) => {
        if (!h.date) return false;
        const k = `${h.date}|${h.score}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
  })();
  // 档案标题以节点名为准：承载关键节点档案的环节页，标题与总榜节点名一致。
  const title = nodeSummary ? nodeSummary.node : (seg.scoreName ?? seg.name);
  return (
    <div>
      <PageTitle>{title}</PageTitle>
      <p className="mt-1 text-xs text-[var(--dim)]">{chain?.name} · {seg.stage}{title !== seg.name ? ` · ${seg.name}` : ""}</p>
      {seg.score != null && (
        <div className="mt-4">
          <span className="num block whitespace-nowrap text-[28px] font-bold leading-8">{seg.score}<span className="text-base text-[var(--dim)]"> / 30</span></span>
          <span className="text-xs text-[var(--dim)]">瓶颈总分</span>
        </div>
      )}
      {seg.scores && (
        <div className="mt-4 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {seg.scores.map((v, i) => (
            <div key={i} className="rounded-lg bg-[var(--surface)] px-2 py-2">
              <span className="num block text-xl font-bold leading-6">{v}</span>
              <span className="text-[11px] text-[var(--dim)]">{SCORE_LABELS[i] ?? ""}</span>
            </div>
          ))}
        </div>
      )}
      {nodeSummary && (
        node ? (
          <NodeProfile node={node} d={d} push={push} />
        ) : (
          <p className="mt-5 border-t border-[var(--border)] pt-4 text-[13px] text-[var(--dim)]">节点档案加载中…</p>
        )
      )}
      {companies.length > 0 && (
        <>
          <SectionTitle>公司</SectionTitle>
          <div className="space-y-1.5">
            {companies.map((c) => <CompanyCard key={c.code} c={c} deepKeys={deepKeys} push={push} showStatus />)}
          </div>
        </>
      )}
      {historyRows.length > 0 && (
        <>
          <SectionTitle>评分历史</SectionTitle>
          <div className="space-y-1 text-xs">
            {historyRows.map((h, i) => (
              <p key={i} className="flex justify-between gap-4"><span className="num text-[var(--dim)]">{h.date}</span><b className="num">{h.score}</b></p>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function SkelSegmentPage({ p, skelId, push }: { p: Pano; skelId: number; push: (r: Route) => void }) {
  const sk = p.skeleton.find((s) => s.id === skelId);
  if (!sk) return <p className="mt-6 text-[13px] text-[var(--dim)]">未找到</p>;
  const item = p.items.find((i) => i.key === sk.itemKey);
  const siblings = p.skeleton.filter((s) => s.itemKey === sk.itemKey && s.id !== sk.id);
  return (
    <div>
      <PageTitle>{sk.name}</PageTitle>
      <p className="mt-1 text-xs text-[var(--dim)]">{item?.name} · {sk.stage}</p>
      {sk.prosperity && <p className="mt-2.5 text-[15px] font-semibold">{sk.prosperity}</p>}
      <dl className="mt-4 space-y-3 text-[13px]">
        {sk.leaders && <div><dt className="mb-0.5 text-xs text-[var(--dim)]">龙头</dt><dd className="leading-relaxed">{sk.leaders}</dd></div>}
        {sk.listed && <div><dt className="mb-0.5 text-xs text-[var(--dim)]">上市地对应</dt><dd className="leading-relaxed">{sk.listed}</dd></div>}
      </dl>
      {item && (
        <button type="button" onClick={() => push({ name: "item", key: item.key })} className="mt-5 rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--dim)] hover:bg-[var(--surface-hover)]">
          {item.name} 全部 {siblings.length + 1} 个环节
        </button>
      )}
    </div>
  );
}
