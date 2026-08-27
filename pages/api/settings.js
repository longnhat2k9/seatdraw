import sql from '../../lib/db';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const rows = await sql`SELECT show_turn_boxes FROM settings WHERE id = 1`;
      if (rows.length === 0) {
        return res.status(200).json({ show_turn_boxes: true });
      }
      return res.status(200).json(rows[0]);
    }

    if (req.method === 'POST') {
      const { show_turn_boxes } = req.body;
      if (typeof show_turn_boxes !== 'boolean') {
        return res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
      }
      const rows = await sql`
        UPDATE settings SET show_turn_boxes = ${show_turn_boxes}, updated_at = now()
        WHERE id = 1
        RETURNING show_turn_boxes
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
