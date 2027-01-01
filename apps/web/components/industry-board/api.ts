import type {
  BoardBrowse, BoardCompanyDetail, BoardEarnings, BoardEarningsDetail, BoardFirmCard, BoardHome, BoardNodeDetail, BoardNodes,
  BoardPanorama, BoardResearch, BoardSearchIndex, BoardSkeleton,
} from "@midas/shared";

import { fetchWithRetry } from "@/lib/api/fetch-with-retry";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "/api-proxy";

async function request(path: string): Promise<Response> {
  return fetchWithRetry(`${API_BASE}/api/v1/industry/board/${path}`, {});
}

async function get<T>(path: string): Promise<T> {
  const response = await request(path);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.json() as T;
}

/** 没有这一份时返回 null，不当成加载失败。 */
async function find<T>(path: string): Promise<T | null> {
  const response = await request(path);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return await response.json() as T;
}

/** 研究内容的查询地址，服务端预取和浏览器共用。 */
export const researchPath = (items: string[], sector?: string) =>
  `research?${new URLSearchParams({ items: items.join(","), ...(sector ? { sector } : {}) })}`;

export const api = {
  home: () => get<BoardHome>("home"),
  browse: () => get<BoardBrowse>("browse"),
  panorama: () => get<BoardPanorama>("panorama"),
  skeleton: () => get<BoardSkeleton>("skeleton"),
  nodes: () => get<BoardNodes>("nodes"),
  search: () => get<BoardSearchIndex>("search"),
  earnings: () => get<BoardEarnings>("earnings"),
  research: (items: string[], sector?: string) => get<BoardResearch>(researchPath(items, sector)),
  node: (id: number) => find<BoardNodeDetail>(`node/${id}`),
  company: (code: string) => find<BoardCompanyDetail>(`company/${encodeURIComponent(code)}`),
  firm: (key: string) => find<BoardFirmCard>(`firm/${encodeURIComponent(key)}`),
  earningsDetail: (code: string) => find<BoardEarningsDetail>(`earnings/${encodeURIComponent(code)}`),
};
