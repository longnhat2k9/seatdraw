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

CREATE TABLE IF NOT EXISTS settings (
  id INT PRIMARY KEY DEFAULT 1,
  show_turn_boxes BOOLEAN NOT NULL DEFAULT true,
  expand_seats BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMP DEFAULT now()
);

-- Nếu bảng settings đã tồn tại từ trước, chạy thêm dòng này để thêm cột mới:
ALTER TABLE settings ADD COLUMN IF NOT EXISTS expand_seats BOOLEAN NOT NULL DEFAULT true;

INSERT INTO settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
