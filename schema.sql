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

-- Vòng quay số thứ tự (Mục 3 ở trang điều khiển)
CREATE TABLE IF NOT EXISTS wheel (
  id INT PRIMARY KEY DEFAULT 1,
  items JSONB NOT NULL DEFAULT '[]',               -- các ô trên vòng quay
  mode TEXT NOT NULL DEFAULT 'seats',              -- trang xem hiển thị: 'wheel' | 'seats' | 'both'
  from_angle DOUBLE PRECISION NOT NULL DEFAULT 0,  -- góc bắt đầu của lần quay gần nhất
  to_angle DOUBLE PRECISION NOT NULL DEFAULT 0,    -- góc dừng của lần quay gần nhất
  started_at BIGINT,                               -- mốc bắt đầu quay (epoch ms, giờ server)
  duration_ms INT NOT NULL DEFAULT 6000,
  spin_token INT NOT NULL DEFAULT 0,
  result TEXT,                                     -- kết quả đang chờ Xóa/Bỏ qua (null = không có)
  updated_at TIMESTAMP DEFAULT now()
);

INSERT INTO wheel (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
