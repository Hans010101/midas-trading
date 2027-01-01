import { expect, it } from "vitest";

import type { Route } from "./model";
import { hrefOf, parseRoute } from "./route";

const parse = (href: string) => { const [path, search = ""] = href.split("?"); return parseRoute(path!, search); };

it("每个页面都有自己的网址，打开网址回到同一页", () => {
  const routes: Route[] = [
    { name: "home" }, { name: "pool" }, { name: "deepList" }, { name: "signalFlow" }, { name: "signalFlow", date: "2026-12-28" },
    { name: "triggers" }, { name: "keyNodes" }, { name: "allSegments" }, { name: "sector", key: "医药医疗" }, { name: "chain", key: "cpo" },
    { name: "item", key: "ai-biopharma" }, { name: "segment", id: 112 }, { name: "skelSegment", id: 7 }, { name: "company", code: "089030.KQ" },
    { name: "firmCard", key: "未上市-华为" }, { name: "firmCard", key: "GE/SAF.PA" }, { name: "earnings" }, { name: "earnings", sig: "承压" },
    { name: "earningsCompany", code: "MU" },
  ];
  for (const route of routes) expect(parse(hrefOf(route))).toEqual(route);
  expect(new Set(routes.map(hrefOf)).size).toBe(routes.length);
});

it("只有一个行业的板块直接进行业页", () => {
  expect(hrefOf({ name: "sector", key: "半导体" })).toBe("/chain/electronics");
});

it("认不出来的网址不乱猜", () => {
  for (const href of ["/chain/pcb", "/chain/sector/none", "/chain/segment/x", "/chain/company/MU/x", "/chain/other/x"]) expect(parse(href)).toBeNull();
  expect(parse("/chain/signals?date=bad")).toEqual({ name: "signalFlow" });
});
