-- 产业链研究内容：一份内容一行，导入脚本按 key 覆盖。
-- companies、sectors、signals、earnings 各一份；theme:<产业>、earnings:<代码>、card:<公司> 每个一份。
CREATE TABLE industry_research (
  key TEXT PRIMARY KEY,
  data_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
