import sql from '../../lib/db';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const rows = await sql`SELECT show_turn_boxes, expand_seats FROM settings WHERE id = 1`;
      if (rows.length === 0) {
        return res.status(200).json({ show_turn_boxes: true, expand_seats: true });
      }
      return res.status(200).json(rows[0]);
    }

    if (req.method === 'POST') {
      const { show_turn_boxes, expand_seats } = req.body;
      if (show_turn_boxes !== undefined && typeof show_turn_boxes !== 'boolean') {
        return res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
      }
      if (expand_seats !== undefined && typeof expand_seats !== 'boolean') {
        return res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
      }
      if (show_turn_boxes === undefined && expand_seats === undefined) {
        return res.status(400).json({ error: 'Không có dữ liệu để cập nhật' });
      }

      const rows = await sql`
        UPDATE settings SET
          show_turn_boxes = COALESCE(${show_turn_boxes ?? null}::boolean, show_turn_boxes),
          expand_seats = COALESCE(${expand_seats ?? null}::boolean, expand_seats),
          updated_at = now()
        WHERE id = 1
        RETURNING show_turn_boxes, expand_seats
      `;
      return res.status(200).json(rows[0]);
    }

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).end('Method Not Allowed');
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Lỗi máy chủ', detail: String(err.message || err) });
  }
}
