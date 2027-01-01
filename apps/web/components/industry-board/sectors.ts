// 12 板块按投资主线分组：31 个申万行业 + 12 条主题链（含数字资产）全部并入对应板块。
export const SECTORS: { name: string; items: string[] }[] = [
  { name: "半导体", items: ["electronics"] },
  { name: "AI 算力与硬件", items: ["telecom", "ai-compute", "cpo"] },
  { name: "AI 与软件", items: ["computer"] },
  { name: "互联网、消费电子与传媒", items: ["media", "apple-chain"] },
  { name: "新能源与电力", items: ["power-equip", "utilities", "pv-storage", "grid-power"] },
  { name: "汽车与出行", items: ["auto", "transport", "nev-battery", "low-altitude"] },
  { name: "高端制造与机器人", items: ["machinery", "defense", "humanoid", "military-aero"] },
  { name: "医药医疗", items: ["ai-biopharma", "pharma", "innovative-drug"] },
  { name: "金融与数字资产", items: ["bank", "nonbank", "digital-assets"] },
  { name: "大消费", items: ["food-beverage", "home-appliance", "beauty", "textile", "retail", "social-service", "agri", "light-mfg"] },
  { name: "周期资源", items: ["nonferrous", "steel", "coal", "petrochem", "basic-chem", "building-materials"] },
  { name: "地产基建与综合", items: ["real-estate", "construction", "env", "conglomerate"] },
];

/** 有独立页面的行业和主题。 */
export const ITEM_KEYS = new Set(SECTORS.flatMap((sector) => sector.items));
