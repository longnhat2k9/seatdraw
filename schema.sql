-- Chạy file này trên Neon Postgres (SQL Editor hoặc psql) trước khi deploy

CREATE TABLE IF NOT EXISTS config (
  id INT PRIMARY KEY DEFAULT 1,
  seats JSONB NOT NULL DEFAULT '[]',       -- layout tọa độ ghế: [{row, col, number}]
  draw_order JSONB NOT NULL DEFAULT '[]',  -- thứ tự bốc gốc: [{orderNum, name}]
  updated_at TIMESTAMP DEFAULT now()
);

CREATE TABLE IF NOT EXISTS state (
  id INT PRIMARY KEY DEFAULT 1,
  queue JSONB NOT NULL DEFAULT '[]',        -- [{name, orderNum, status, seatNumber}]
  assignments JSONB NOT NULL DEFAULT '{}',  -- { "<seatNumber>": "<name>" }
  updated_at TIMESTAMP DEFAULT now()
);

INSERT INTO config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
INSERT INTO state (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS music (
  id INT PRIMARY KEY DEFAULT 1,
  url TEXT NOT NULL DEFAULT '',
  is_playing BOOLEAN NOT NULL DEFAULT false,
  replay_token INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT now()
);

INSERT INTO music (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
