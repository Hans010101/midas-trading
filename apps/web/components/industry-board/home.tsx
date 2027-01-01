import { useState } from "react";
import { EarningsHome } from "./earnings";
import { type Company, type HomeData, type Item, type Route, type Signal, chgClass, dateOnly, daysBetween, fmtPct, sectorAvg, sectorPoolCount } from "./model";
import { SECTORS } from "./sectors";
import { PriorityBadge, SectionTitle, SegBar, StarButton, Tag, splitEvent, useStar } from "./parts";

type MapSort = "y1" | "signals" | "bottleneck";

// 近 15 日信号逐日统计，与全局信号流同一数据源同一口径（信号表 date 字段）。
// 窗口右端取「数据截至日」与「信号表最新日期」的较晚者，避免新信号落在窗口外。
type ChartDay = {
  date: string;
  total: number;
  good: number;
  bad: number;
  neutral: number;
  hasP1: boolean;
  items: Signal[];
};

function buildSignalDays(signals: Signal[], dataAsOf: string): ChartDay[] {
  const asOf = dateOnly(dataAsOf);
  const latest = signals.reduce<string | null>((acc, s) => (acc == null || s.date > acc ? s.date : acc), null);
  const end = latest != null && (asOf == null || latest > asOf) ? latest : asOf;
  if (!end) return [];
  const days: ChartDay[] = [];
  for (let i = 14; i >= 0; i--) {
    const dt = new Date(`${end}T00:00:00`);
    dt.setDate(dt.getDate() - i);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    const items = signals.filter((s) => s.date === key);
    days.push({
      date: key,
      total: items.length,
      good: items.filter((s) => s.direction === "利好").length,
      bad: items.filter((s) => s.direction === "利空").length,
      neutral: items.filter((s) => s.direction !== "利好" && s.direction !== "利空").length,
      hasP1: items.some((s) => s.importance === "P1"),
      items,
    });
  }
  return days;
}

// 方向色（全站统一）：利好浅红、利空浅绿，中性灰段。
const GOOD_COLOR = "var(--up)";
const BAD_COLOR = "var(--down)";
const NEUTRAL_COLOR = "var(--light)";

// 近 15 日信号柱图：15 个等宽槽位铺满宽度，柱宽约槽位 55%，按方向严格比例堆叠、无最小高度；
// 圆角只在整根柱子最上方；多方向的天在段内居中写段数（白字 10px，段高不够不写），单方向只写柱顶总数；
// 柱顶数字 11px 灰、紧贴柱顶上方 4px；没信号的天在槽位底部留一条同宽 2px 浅灰短线；
// 图表左右各留 12px 内边距，首尾日期完整不贴边；日期在槽位正下方，每 3 天一个、最后一天必显示；
// 纵轴上限 = 最大日总数 ×1.3，2 条极浅参考线、无刻度。P1 不在图上标，只在悬停提示里以小胶囊标出。
// 悬停槽位显示当天日期、利好/利空计数与信号标题列表，点击跳全局信号流并筛选当天。
function SignalChart({ days, onPick }: { days: ChartDay[]; onPick: (date: string) => void }) {
  const max = Math.max(1, ...days.map((x) => x.total));
  const yMax = max * 1.3;
  return (
    <div className="flex flex-1 flex-col">
      <div className="relative flex min-h-36 flex-1 px-3">
        <div aria-hidden className="pointer-events-none absolute inset-x-3 top-0 bottom-4">
          <div className="absolute inset-x-0 border-t border-[var(--border)]" style={{ bottom: "33.333%" }} />
          <div className="absolute inset-x-0 border-t border-[var(--border)]" style={{ bottom: "66.666%" }} />
        </div>
        {days.map((x, idx) => {
          const showDate = idx % 3 === 0 || idx === days.length - 1;
          const barPct = (x.total / yMax) * 100;
          const segPct = (n: number) => (x.total > 0 ? (n / x.total) * 100 : 0);
          const segs = [
            { n: x.bad, color: BAD_COLOR },
            { n: x.neutral, color: NEUTRAL_COLOR },
            { n: x.good, color: GOOD_COLOR },
          ].filter((sg) => sg.n > 0);
          const multiSeg = segs.length >= 2;
          const tipCls = idx <= 1 ? "left-0" : idx >= days.length - 2 ? "right-0" : "left-1/2 -translate-x-1/2";
          return (
            <button
              key={x.date}
              type="button"
              onClick={() => onPick(x.date)}
              aria-label={`${x.date} 信号 ${x.total} 条，查看当天信号流`}
              className="group relative flex min-w-0 flex-1 flex-col overflow-visible rounded-sm hover:bg-[var(--surface)]"
            >
              <span className="relative block w-full flex-1 overflow-visible">
                {x.total > 0 ? (
                  <>
                    <span
                      className="absolute bottom-0 left-1/2 flex w-[55%] -translate-x-1/2 flex-col"
                      style={{ height: `${barPct}%` }}
                    >
                      {segs.map((sg, si) => (
                        <span
                          key={si}
                          className={`flex items-center justify-center overflow-hidden ${si === 0 ? "rounded-t-[3px]" : ""}`}
                          style={{ height: `${segPct(sg.n)}%`, background: sg.color }}
                        >
                          {multiSeg && sg.n / yMax >= 0.075 && (
                            <span className="num text-[10px] font-medium leading-none text-white">{sg.n}</span>
                          )}
                        </span>
                      ))}
                    </span>
                    <span
                      className="num absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] leading-none text-[var(--dim)]"
                      style={{ bottom: `calc(${barPct}% + 4px)` }}
                    >
                      {x.total}
                    </span>
                  </>
                ) : (
                  <span aria-hidden className="absolute bottom-0 left-1/2 h-[2px] w-[55%] -translate-x-1/2 rounded-full bg-[var(--line)]" />
                )}
              </span>
              <span className="num flex h-4 items-center justify-center whitespace-nowrap text-[9px] leading-none text-[var(--dim)] sm:text-[10px]">
                {showDate ? x.date.slice(5) : ""}
              </span>
              {x.total > 0 && (
                <span className={`pointer-events-none absolute bottom-full z-20 mb-1 hidden w-52 rounded-lg border border-[var(--border)] bg-white p-2 text-left shadow-lg group-hover:block ${tipCls}`}>
                  <span className="num block text-[11px] font-semibold">
                    {x.date} · 利好 {x.good} · 利空 {x.bad}
                    {x.neutral > 0 && <> · 中性 {x.neutral}</>}
                  </span>
                  {x.items.map((s) => (
                    <span key={s.id} className="mt-1 flex items-start gap-1 text-[11px] leading-snug text-[var(--dim)]">
                      {s.importance === "P1" && <PriorityBadge p="P1" />}
                      <span className="min-w-0">
                        <span className={s.direction === "利好" ? "text-[var(--up)]" : s.direction === "利空" ? "text-[var(--down)]" : ""}>{s.direction}</span>{" "}
                        {s.company}：{splitEvent(s.event).main}
                      </span>
                    </span>
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Home({ h, push, onMap, goSector }: {
  h: HomeData; push: (r: Route) => void; onMap: () => void; goSector: (g: string) => void;
}) {
  const [mapSort, setMapSort] = useState<MapSort>("y1");
  const [weeklyPoolOpen, setWeeklyPoolOpen] = useState(false);
  const pending = h.pendingCompanies;
  // 失效/待复核卡与失效页、本周核心同一数据源：直接数 companies 上的待复核/失效标记，
  // 以待复核标记实际数为准，不用另一路统计，避免两边对不齐。
  const triggerTotal = h.companies.filter((c) => c.review || c.triggered).length;

  const stats: { label: string; value: number; action: () => void }[] = [
    { label: "池内", value: h.stats.pool, action: () => push({ name: "pool" }) },
    { label: "已深度", value: h.stats.deepDone, action: () => push({ name: "deepList" }) },
    { label: "本周信号", value: h.stats.signalsCount, action: () => push({ name: "signalFlow" }) },
    { label: "失效 / 待复核", value: triggerTotal, action: () => push({ name: "triggers" }) },
    { label: "关键节点", value: h.stats.keyNodes, action: () => push({ name: "keyNodes" }) },
    { label: "行业 / 主题", value: h.stats.itemCount, action: onMap },
  ];

  // 本周核心：第 1 条合并全部新入池为一行「本周新入池 N 家」，点开展开名单；其余各条随数据包更新。
  const { newPool } = h.weekly;
  const weeklyCore: { badge?: string; text: string; target: Route }[] = h.weekly.core.map((w) => ({
    badge: w.badge, text: w.text, target: w.item ? { name: "item", key: w.item } : { name: "company", code: w.company ?? "" },
  }));
  const poolRows = newPool.length > 0 ? 1 : 0;

  // 近 15 日信号汇总（与柱图、全局信号流同一口径）。
  const chartDays = buildSignalDays(h.signals, h.dataAsOf);
  const chartTotal = chartDays.reduce((a, x) => a + x.total, 0);
  const chartGood = chartDays.reduce((a, x) => a + x.good, 0);
  const chartBad = chartDays.reduce((a, x) => a + x.bad, 0);
  const chartNeutral = chartDays.reduce((a, x) => a + x.neutral, 0);

  // 财报横条：只显示 3 天内要发或刚发布的一家。
  const refDate = dateOnly(h.dataAsOf) ?? new Date().toISOString().slice(0, 10);
  const earningsBar = h.companies
    .map((c) => ({ c, date: dateOnly(c.nextEarnings) }))
    .filter((x): x is { c: Company; date: string } => x.date != null)
    .map((x) => ({ ...x, diff: daysBetween(refDate, x.date) }))
    .filter((x) => x.diff >= -3 && x.diff <= 3)
    .sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff) || a.diff - b.diff)[0];

  const groups: { name: string; items: Item[] }[] = SECTORS.map((s) => ({
    name: s.name,
    items: s.items.map((k) => h.items.find((i) => i.key === k)).filter((i): i is Item => !!i),
  }));
  const sortItems = (items: Item[]) =>
    [...items].sort((a, b) =>
      mapSort === "y1"
        ? (b.change1yNum ?? -9999) - (a.change1yNum ?? -9999)
        : mapSort === "signals"
          ? b.goodSignals + b.badSignals - (a.goodSignals + a.badSignals)
          : b.bottleneckCount - a.bottleneckCount,
    );

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 pt-4">
        <h1 className="text-base font-semibold">产业链追踪</h1>
        <span className="num shrink-0 text-xs text-[var(--dim)]">{h.dataAsOf}</span>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-1.5 lg:grid-cols-6">
        {stats.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={s.action}
            aria-label={`${s.label} ${s.value}，查看列表`}
            className="min-w-0 rounded-lg bg-[var(--surface)] px-2 py-2 text-left hover:bg-[var(--surface-hover)]"
          >
            <span className="block truncate text-[11px] text-[var(--dim)]">{s.label}</span>
            <span className="num mt-0.5 block whitespace-nowrap text-xl font-bold leading-7">{s.value}</span>
          </button>
        ))}
      </div>

      {pending.length > 0 && (
        <>
          <SectionTitle>建议入池</SectionTitle>
          <div className="overflow-hidden rounded-lg bg-[var(--surface)]">
            {pending.map((c, i) => (
              <div key={c.code} className={`px-3 py-2 ${i > 0 ? "border-t border-[var(--line)]" : ""}`}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" className="text-[13px] font-semibold hover:text-[var(--accent)]" onClick={() => push({ name: "company", code: c.code })}>
                    {c.name}
                  </button>
                  <span className="num text-xs text-[var(--dim)]">{c.code} · {c.segment}</span>
                </div>
                {c.hypothesis && <p className="mt-0.5 text-xs leading-relaxed text-[var(--dim)]">{c.hypothesis}</p>}
              </div>
            ))}
          </div>
        </>
      )}

      <div className="mt-5 grid items-stretch gap-5 border-t border-[var(--border)] pt-4 lg:grid-cols-2 lg:gap-6">
        <div className="flex min-w-0 flex-col">
          <h2 className="mb-2.5 text-sm font-bold">本周核心</h2>
          <div className="flex-1 overflow-hidden rounded-lg bg-[var(--surface)]">
            {newPool.length > 0 && <button
              type="button"
              aria-expanded={weeklyPoolOpen}
              aria-label={`本周新入池 ${newPool.length} 家，展开新入池名单`}
              onClick={() => setWeeklyPoolOpen((v) => !v)}
              className="flex min-h-9 w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--surface-hover)]"
            >
              <span className="num shrink-0 text-xs text-[var(--dim)]">1</span>
              <span className="min-w-0 truncate text-[13px] font-medium leading-snug">本周新入池 {newPool.length} 家</span>
              <span aria-hidden className="ml-auto shrink-0 text-xs text-[var(--dim)]">{weeklyPoolOpen ? "−" : "+"}</span>
            </button>}
            {weeklyPoolOpen && (
              <div className="border-t border-[var(--line)] px-3 py-2">
                <div className="flex flex-wrap gap-1.5">
                  {newPool.map((n) => (
                    <button
                      key={n.code}
                      type="button"
                      aria-label={`${n.name} 公司页`}
                      onClick={() => push({ name: "company", code: n.code })}
                      className="rounded-full bg-white px-2.5 py-1 text-xs font-medium hover:bg-[var(--surface-hover)]"
                    >
                      {n.name}
                      <span className="num ml-1 text-[var(--dim)]">{n.code}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {weeklyCore.map((w, i) => (
              <button
                key={i}
                type="button"
                onClick={() => push(w.target)}
                className={`flex min-h-9 w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-[var(--surface-hover)] ${i + poolRows > 0 ? "border-t border-[var(--line)]" : ""}`}
              >
                <span className="num shrink-0 text-xs text-[var(--dim)]">{i + 1 + poolRows}</span>
                {w.badge && <PriorityBadge p={w.badge} />}
                <span className="min-w-0 text-[13px] font-medium leading-snug">{w.text}</span>
                <span aria-hidden className="ml-auto shrink-0 text-[var(--dim)]">→</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex min-w-0 flex-col">
          <div className="mb-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="shrink-0 text-sm font-bold">近 15 日信号</h2>
            <span className="num ml-auto min-w-0 text-right text-xs leading-snug text-[var(--dim)]">
              15 日 {chartTotal} · <span style={{ color: "var(--up)" }}>利好 {chartGood}</span> · <span style={{ color: "var(--down)" }}>利空 {chartBad}</span>
              {chartNeutral > 0 && <> · 中性 {chartNeutral}</>}
            </span>
          </div>
          <SignalChart days={chartDays} onPick={(date) => push({ name: "signalFlow", date })} />
        </div>
      </div>

      {earningsBar && (
        <button
          type="button"
          onClick={() => push({ name: "company", code: earningsBar.c.code })}
          className="mt-3 flex min-h-9 w-full items-center gap-2.5 rounded-lg bg-[var(--surface)] px-3 py-2 text-left hover:bg-[var(--surface-hover)]"
        >
          <Tag>财报</Tag>
          <span className="min-w-0 text-[13px] font-medium leading-snug">
            {earningsBar.diff >= 0
              ? `${earningsBar.c.name} · ${earningsBar.date} 发布财报`
              : `${earningsBar.c.name} 财报已发布 · ${earningsBar.date}`}
          </span>
          <span aria-hidden className="ml-auto shrink-0 text-[var(--dim)]">→</span>
        </button>
      )}

      <EarningsHome push={push} />

      <SectionTitle>板块</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 xl:grid-cols-6">
        {SECTORS.map((s) => {
          const items = s.items.map((k) => h.items.find((i) => i.key === k)).filter((i): i is Item => !!i);
          const avg = sectorAvg(items);
          const poolN = sectorPoolCount(s.name, h.companies);
          const bottleN = items.reduce((a, i) => a + i.bottleneckCount, 0);
          return (
            <button
              key={s.name}
              type="button"
              onClick={() => goSector(s.name)}
              className="w-full min-w-0 rounded-lg bg-[var(--surface)] px-2 py-1.5 text-left hover:bg-[var(--surface-hover)]"
            >
              <span className="block truncate text-xs text-[var(--dim)]">{s.name}</span>
              <span className={`num mt-0.5 block whitespace-nowrap text-[15px] font-bold ${chgClass(avg.y1)}`}>{fmtPct(avg.y1)}</span>
              <span className="mt-0.5 block text-xs leading-snug text-[var(--dim)]">
                近1月 <span className={`num ${chgClass(avg.m1)}`}>{fmtPct(avg.m1)}</span>
                {bottleN > 0 && <> · 瓶颈 <span className="num">{bottleN}</span></>}
                {poolN > 0 && <> · 池内 <span className="num">{poolN}</span></>}
              </span>
            </button>
          );
        })}
      </div>

      <div id="panorama-map" className="scroll-mt-4">
        <SectionTitle>全产业</SectionTitle>
        <SegBar<MapSort>
          ariaLabel="地图排序"
          value={mapSort}
          onChange={setMapSort}
          options={[
            { value: "y1", label: "近1年涨跌" },
            { value: "signals", label: "信号数" },
            { value: "bottleneck", label: "瓶颈数" },
          ]}
        />
        <div className="mt-4 space-y-5">
          {groups.map((g) => {
            const avg = sectorAvg(g.items);
            return (
              <div key={g.name}>
                <div className="mb-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <button type="button" onClick={() => goSector(g.name)} className="text-[13px] font-semibold hover:underline">
                    {g.name}
                  </button>
                  <span className="ml-auto flex gap-x-3 text-xs text-[var(--dim)]">
                    <span>近1月 <b className={`num font-semibold ${chgClass(avg.m1)}`}>{fmtPct(avg.m1)}</b></span>
                    <span>近1年 <b className={`num font-semibold ${chgClass(avg.y1)}`}>{fmtPct(avg.y1)}</b></span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                  {sortItems(g.items).map((it) => <ItemCard key={it.key} it={it} push={push} />)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// 行业方块（环球指数款）：名称 12px 灰 + 右上角小标签/星标 / 近1年 15px 粗体等宽 /
// 近1月与 ↑↓·瓶颈·池内 一行 12px（0 不显示）。
function ItemCard({ it, push }: { it: Item; push: (r: Route) => void }) {
  const star = useStar("item", it.key);
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${it.name} 行业页`}
      onClick={() => push({ name: "item", key: it.key })}
      onKeyDown={(e) => { if (e.key === "Enter") push({ name: "item", key: it.key }); }}
      className="min-w-0 cursor-pointer rounded-lg bg-[var(--surface)] px-2 py-1.5 hover:bg-[var(--surface-hover)]"
    >
      <div className="flex flex-wrap items-start gap-x-1 gap-y-0.5">
        <span className="min-w-0 flex-1 truncate pt-px text-xs text-[var(--dim)]">{it.name}</span>
        <span className="ml-auto flex shrink-0 items-center gap-1">
          {it.poolCount > 0 && <Tag tone="pool">已入池</Tag>}
          {it.depth !== "骨架" && <Tag>深度</Tag>}
          <StarButton small {...star} label={`星标 ${it.name}`} />
        </span>
      </div>
      <div className={`num mt-0.5 whitespace-nowrap text-[15px] font-bold ${chgClass(it.change1yNum)}`}>{it.change1yText ?? "—"}</div>
      <div className="mt-0.5 text-xs leading-snug text-[var(--dim)]">
        近1月 <span className={`num ${chgClass(it.change1mNum)}`}>{it.change1mText ?? "—"}</span>
        {it.goodSignals > 0 && <> · <span className="num text-[var(--up)]">↑{it.goodSignals}</span></>}
        {it.badSignals > 0 && <> · <span className="num text-[var(--down)]">↓{it.badSignals}</span></>}
        {it.bottleneckCount > 0 && <> · 瓶颈 <span className="num">{it.bottleneckCount}</span></>}
        {it.poolCount > 0 && <> · 池内 <span className="num">{it.poolCount}</span></>}
      </div>
    </div>
  );
}
