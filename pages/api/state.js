import sql from '../../lib/db';

function buildFreshQueue(drawOrder) {
  return drawOrder
    .slice()
    .sort((a, b) => a.orderNum - b.orderNum)
    .map((p) => ({ name: p.name, orderNum: p.orderNum, status: 'pending', seatNumber: null }));
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const rows = await sql`SELECT queue, assignments FROM state WHERE id = 1`;
      if (rows.length === 0) {
        return res.status(200).json({ queue: [], assignments: {} });
      }
      return res.status(200).json({ queue: rows[0].queue, assignments: rows[0].assignments });
    }

    if (req.method === 'POST') {
      const { action } = req.body;

      if (action === 'reset') {
        const cfgRows = await sql`SELECT draw_order FROM config WHERE id = 1`;
        const drawOrder = cfgRows[0]?.draw_order || [];
        const queue = buildFreshQueue(drawOrder);
        await sql`
          UPDATE state SET queue = ${JSON.stringify(queue)}, assignments = ${JSON.stringify({})}, updated_at = now()
          WHERE id = 1
        `;
        return res.status(200).json({ ok: true, queue, assignments: {} });
      }

      if (action === 'assign' || action === 'skip') {
        const { name, seatNumber } = req.body;
        if (!name) return res.status(400).json({ error: 'Thiếu tên' });

        const rows = await sql`SELECT queue, assignments FROM state WHERE id = 1`;
        if (rows.length === 0) return res.status(400).json({ error: 'Chưa có dữ liệu, vui lòng lưu cấu hình ở Mục 1 trước' });

        let queue = rows[0].queue || [];
        let assignments = { ...(rows[0].assignments || {}) };

        const idx = queue.findIndex((p) => p.name === name);
        if (idx === -1) return res.status(400).json({ error: 'Không tìm thấy người này' });

        const person = { ...queue[idx] };
        const wasProcessed = person.status !== 'pending';

        // Giải phóng chỗ cũ nếu người này đã từng được gán (đang sửa lại)
        if (person.seatNumber != null) {
          delete assignments[String(person.seatNumber)];
        }

        if (action === 'assign') {
          const seatKey = String(seatNumber);
          const seatNumParsed = Number(seatNumber);
          if (!seatNumber || Number.isNaN(seatNumParsed)) {
            return res.status(400).json({ error: 'Số ghế không hợp lệ' });
          }
          if (assignments[seatKey] && assignments[seatKey] !== name) {
            return res.status(400).json({ error: 'seat_taken', message: `Chỗ số ${seatNumber} đã có người khác` });
          }
          assignments[seatKey] = name;
          person.status = 'done';
          person.seatNumber = seatNumParsed;
        } else {
          person.status = 'skipped';
          person.seatNumber = null;
        }

        // Xóa khỏi vị trí cũ trong queue
        queue.splice(idx, 1);

        if (!wasProcessed) {
          // Lần đầu xử lý -> đưa xuống cuối
          queue.push(person);
        } else {
          // Đang sửa lại người đã xử lý -> giữ ở cuối (thêm lại vào cuối)
          queue.push(person);
        }

        await sql`
          UPDATE state SET queue = ${JSON.stringify(queue)}, assignments = ${JSON.stringify(assignments)}, updated_at = now()
          WHERE id = 1
        `;

        return res.status(200).json({ ok: true, queue, assignments });
      }

      return res.status(400).json({ error: 'Hành động không xác định' });
    }

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).end('Method Not Allowed');
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Lỗi máy chủ', detail: String(err.message || err) });
  }
}
