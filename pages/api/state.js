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
      const rows = await sql`SELECT queue, assignments, updated_at FROM state WHERE id = 1`;
      if (rows.length === 0) {
        return res.status(200).json({ queue: [], assignments: {}, updated_at: null });
      }
      return res.status(200).json({
        queue: rows[0].queue,
        assignments: rows[0].assignments,
        updated_at: rows[0].updated_at,
      });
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

      if (action === 'shuffle') {
        const rows = await sql`SELECT queue, assignments FROM state WHERE id = 1`;
        if (rows.length === 0) return res.status(400).json({ error: 'Chưa có dữ liệu, vui lòng lưu cấu hình ở Mục 1 trước' });

        let queue = rows[0].queue || [];
        const assignments = rows[0].assignments || {};

        const pendingIndexes = [];
        queue.forEach((p, i) => {
          if (p.status === 'pending') pendingIndexes.push(i);
        });

        const pendingItems = pendingIndexes.map((i) => queue[i]);
        // Fisher-Yates shuffle
        for (let i = pendingItems.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pendingItems[i], pendingItems[j]] = [pendingItems[j], pendingItems[i]];
        }
        pendingIndexes.forEach((originalIdx, k) => {
          queue[originalIdx] = { ...pendingItems[k], orderNum: k + 1 };
        });

        await sql`
          UPDATE state SET queue = ${JSON.stringify(queue)}, updated_at = now()
          WHERE id = 1
        `;

        return res.status(200).json({ ok: true, queue, assignments });
      }

      if (action === 'assign' || action === 'skip') {
        const { name, seatNumber } = req.body;
        if (!name) return res.status(400).json({ error: 'Thiếu tên' });

        const [stateRows, cfgRows] = await Promise.all([
          sql`SELECT queue, assignments FROM state WHERE id = 1`,
          sql`SELECT seats FROM config WHERE id = 1`,
        ]);
        if (stateRows.length === 0) return res.status(400).json({ error: 'Chưa có dữ liệu, vui lòng lưu cấu hình ở Mục 1 trước' });

        const validSeatNumbers = new Set((cfgRows[0]?.seats || []).map((s) => Number(s.number)));

        let queue = stateRows[0].queue || [];
        let assignments = { ...(stateRows[0].assignments || {}) };

        const idx = queue.findIndex((p) => p.name === name);
        if (idx === -1) return res.status(400).json({ error: 'Không tìm thấy người này' });

        const person = { ...queue[idx] };
        const wasProcessed = person.status !== 'pending';

        if (action === 'assign') {
          const seatNumParsed = Number(seatNumber);
          if (seatNumber === undefined || seatNumber === null || seatNumber === '' || Number.isNaN(seatNumParsed)) {
            return res.status(400).json({ error: 'invalid', message: 'Số ghế không hợp lệ' });
          }
          if (!validSeatNumbers.has(seatNumParsed)) {
            return res.status(400).json({ error: 'seat_not_found', message: 'Ghế không tồn tại' });
          }
          const seatKey = String(seatNumParsed);
          const takenBy = assignments[seatKey];
          if (takenBy && takenBy !== name) {
            return res.status(400).json({ error: 'seat_taken', message: `Ghế đã được chọn bởi ${takenBy}` });
          }

          // Giải phóng chỗ cũ nếu người này đang sửa lại (đổi sang ghế khác)
          if (person.seatNumber != null) {
            delete assignments[String(person.seatNumber)];
          }
          assignments[seatKey] = name;
          person.status = 'done';
          person.seatNumber = seatNumParsed;
        } else {
          if (person.seatNumber != null) {
            delete assignments[String(person.seatNumber)];
          }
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
