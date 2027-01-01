-- 产业链看板的信号采集：公告和新闻标题入库，再由模型判断是不是信号。试跑阶段不对外显示。
CREATE TABLE board_signal_items (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  company TEXT NOT NULL,
  source TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  published_at INTEGER NOT NULL,
  found_at INTEGER NOT NULL,
  stage TEXT NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'signal', 'skipped', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  judged_at INTEGER,
  category TEXT,
  direction TEXT,
  importance TEXT,
  event TEXT
);
CREATE INDEX board_signal_items_stage ON board_signal_items (stage, found_at);
CREATE INDEX board_signal_items_code ON board_signal_items (code, stage, published_at);
