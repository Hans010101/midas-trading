-- 产业链结构整份存为带版本号的快照；同一时间只有一版生效，退回旧版只需切换 active。
CREATE TABLE industry_chain_snapshots (
  version INTEGER PRIMARY KEY,
  active INTEGER NOT NULL DEFAULT 0 CHECK (active IN (0, 1)),
  payload_json TEXT NOT NULL
);
CREATE UNIQUE INDEX industry_chain_snapshots_active
  ON industry_chain_snapshots (active) WHERE active = 1;

-- 链上公司近 1 月、近 1 年涨跌，收盘后分批更新；取不到时为 NULL。
CREATE TABLE industry_chain_returns (
  company_id TEXT PRIMARY KEY,
  month_pct REAL,
  year_pct REAL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX industry_chain_returns_updated ON industry_chain_returns (updated_at);
