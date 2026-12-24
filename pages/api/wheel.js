import sql from '../../lib/db';

const SPIN_DURATION_MS = 6000;
const SPIN_LEAD_MS = 600; // độ trễ nhỏ để các trang kịp nhận lệnh quay
const MODES = ['wheel', 'seats', 'both'];

function sanitizeItems(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x) => String(x ?? '').trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 300);
}

function shape(row) {
  return {
    items: row?.items || [],
    mode: row?.mode || 'seats',
    from_angle: Number(row?.from_angle || 0),
    to_angle: Number(row?.to_angle || 0),
    started_at: row?.started_at == null ? null : Number(row.started_at),
    duration_ms: row?.duration_ms || SPIN_DURATION_MS,
    spin_token: row?.spin_token || 0,
    result: row?.result ?? null,
    server_now: Date.now(),
  };
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const rows = await sql`SELECT * FROM wheel WHERE id = 1`;
      return res.status(200).json(shape(rows[0]));
    }

    if (req.method === 'POST') {
      await sql`INSERT INTO wheel (id) VALUES (1) ON CONFLICT (id) DO NOTHING`;
      const { action } = req.body;
      const curRows = await sql`SELECT * FROM wheel WHERE id = 1`;
      const cur = curRows[0];

      if (action === 'set_mode') {
        const { mode } = req.body;
        if (!MODES.includes(mode)) return res.status(400).json({ message: 'Chế độ không hợp lệ' });
        const rows = await sql`UPDATE wheel SET mode = ${mode}, updated_at = now() WHERE id = 1 RETURNING *`;
        return res.status(200).json(shape(rows[0]));
      }

      if (action === 'set_items') {
        // Đang có kết quả chờ xử lý thì giữ nguyên các ô để không lệch với lần quay vừa rồi
        if (cur.result != null) return res.status(200).json(shape(cur));
        const items = sanitizeItems(req.body.items);
        const rows = await sql`UPDATE wheel SET items = ${JSON.stringify(items)}, updated_at = now() WHERE id = 1 RETURNING *`;
        return res.status(200).json(shape(rows[0]));
      }

      if (action === 'spin') {
        if (cur.result != null) {
          return res.status(400).json({ message: 'Hãy bấm Xóa hoặc Bỏ qua kết quả trước khi quay tiếp' });
        }
        const items = req.body.items !== undefined ? sanitizeItems(req.body.items) : cur.items || [];
        const n = items.length;
        if (n === 0) return res.status(400).json({ message: 'Chưa có nội dung trên vòng quay' });

        // Server chọn kết quả để mọi trang cùng thấy một kết quả
        const winner = Math.floor(Math.random() * n);
        const frac = 0.12 + 0.76 * Math.random(); // dừng trong lòng ô, không sát mép
        const slice = 360 / n;
        const from = ((Number(cur.to_angle) % 360) + 360) % 360;
        // Mũi tên cố định ở trên cùng: sau khi quay R độ, mũi tên chỉ vào góc (360 - R) của vòng
        const desired = (((360 - (winner + frac) * slice) % 360) + 360) % 360;
        const base = (((desired - from) % 360) + 360) % 360;
        const turns = 5 + Math.floor(Math.random() * 3);
        const to = from + base + 360 * turns;
        const startedAt = Date.now() + SPIN_LEAD_MS;

        const rows = await sql`
          UPDATE wheel SET
            items = ${JSON.stringify(items)},
            from_angle = ${from},
            to_angle = ${to},
            started_at = ${startedAt},
            duration_ms = ${SPIN_DURATION_MS},
            spin_token = spin_token + 1,
            result = ${items[winner]},
            updated_at = now()
          WHERE id = 1
          RETURNING *
        `;
        return res.status(200).json(shape(rows[0]));
      }

      if (action === 'dismiss') {
        if (cur.result == null) return res.status(200).json(shape(cur));
        let items = cur.items || [];
        if (req.body.remove === true) {
          const idx = items.indexOf(cur.result);
          if (idx >= 0) items = items.filter((_, i) => i !== idx);
        }
        const rows = await sql`
          UPDATE wheel SET items = ${JSON.stringify(items)}, result = NULL, updated_at = now()
          WHERE id = 1 RETURNING *
        `;
        return res.status(200).json(shape(rows[0]));
      }

      return res.status(400).json({ message: 'Hành động không xác định' });
    }

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).end('Method Not Allowed');
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Lỗi máy chủ', detail: String(err.message || err) });
  }
}
