-- 每个广场号独立的发布间隔（分钟）。点金 Midas 号在一天第 7 条之后平台几乎不再分发
-- （30 天均值：前 3 条 57 次阅读，第 7 条起约 2 次），改为每 90 分钟一条、每天 10 条。
ALTER TABLE social_automation_accounts
  ADD COLUMN slot_interval_minutes INTEGER NOT NULL DEFAULT 10
    CHECK (slot_interval_minutes BETWEEN 10 AND 240 AND slot_interval_minutes % 10 = 0);

UPDATE social_automation_accounts
SET slot_interval_minutes = 90, daily_limit = 10,
    updated_at = CAST(strftime('%s', 'now') AS INTEGER) * 1000
WHERE account_key = 'legacy_midas';
