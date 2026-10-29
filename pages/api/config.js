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
      const rows = await sql`SELECT seats, draw_order FROM config WHERE id = 1`;
      if (rows.length === 0) {
        return res.status(200).json({ seats: [], draw_order: [] });
      }
      return res.status(200).json({ seats: rows[0].seats, draw_order: rows[0].draw_order });
    }

    if (req.method === 'POST') {
      const { seats, draw_order, swap, shuffle_seats } = req.body;

      if (shuffle_seats === true) {
        const rows = await sql`SELECT seats FROM config WHERE id = 1`;
        const currentSeats = rows[0]?.seats || [];
        if (currentSeats.length < 2) {
          return res.status(400).json({ message: 'Chưa có đủ sơ đồ ghế để xáo trộn' });
        }

        // Xáo trộn ngẫu nhiên (Fisher-Yates) các số ghế, giữ nguyên vị trí các ô
        const numbers = currentSeats.map((s) => s.number);
        for (let i = numbers.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
        }
        const newSeats = currentSeats.map((s, i) => ({ ...s, number: numbers[i] }));

        await sql`UPDATE config SET seats = ${JSON.stringify(newSeats)}, updated_at = now() WHERE id = 1`;
        return res.status(200).json({ ok: true, seats: newSeats });
      }

      if (swap !== undefined) {
        const a = Number(swap?.a);
        const b = Number(swap?.b);
        if (swap?.a === '' || swap?.b === '' || !Number.isFinite(a) || !Number.isFinite(b)) {
          return res.status(400).json({ message: 'Vui lòng nhập đủ 2 số ghế hợp lệ' });
        }
        if (a === b) {
          return res.status(400).json({ message: 'Hai số ghế phải khác nhau' });
        }

        const rows = await sql`SELECT seats FROM config WHERE id = 1`;
        const currentSeats = rows[0]?.seats || [];
        const idxA = currentSeats.findIndex((s) => Number(s.number) === a);
        const idxB = currentSeats.findIndex((s) => Number(s.number) === b);
        if (idxA === -1 || idxB === -1) {
          const missing = [idxA === -1 ? a : null, idxB === -1 ? b : null].filter((x) => x !== null);
          return res.status(400).json({ message: `Ghế ${missing.join(', ')} không tồn tại` });
        }

        const newSeats = currentSeats.map((s, i) => {
          if (i === idxA) return { ...s, number: b };
          if (i === idxB) return { ...s, number: a };
          return s;
        });

        await sql`UPDATE config SET seats = ${JSON.stringify(newSeats)}, updated_at = now() WHERE id = 1`;
        return res.status(200).json({ ok: true, seats: newSeats });
      }

      if (seats === undefined && draw_order === undefined) {
        return res.status(400).json({ error: 'Không có dữ liệu để lưu' });
      }
      if (seats !== undefined && !Array.isArray(seats)) {
        return res.status(400).json({ error: 'Dữ liệu sơ đồ chỗ ngồi không hợp lệ' });
      }
      if (draw_order !== undefined && !Array.isArray(draw_order)) {
        return res.status(400).json({ error: 'Dữ liệu thứ tự bốc không hợp lệ' });
      }

      const currentRows = await sql`SELECT seats, draw_order FROM config WHERE id = 1`;
      const finalSeats = seats !== undefined ? seats : currentRows[0]?.seats || [];
      const finalDrawOrder = draw_order !== undefined ? draw_order : currentRows[0]?.draw_order || [];

      await sql`
        INSERT INTO config (id, seats, draw_order, updated_at)
        VALUES (1, ${JSON.stringify(finalSeats)}, ${JSON.stringify(finalDrawOrder)}, now())
        ON CONFLICT (id) DO UPDATE SET
          seats = EXCLUDED.seats,
          draw_order = EXCLUDED.draw_order,
          updated_at = now()
      `;

      const queue = buildFreshQueue(finalDrawOrder);
      await sql`
        INSERT INTO state (id, queue, assignments, updated_at)
        VALUES (1, ${JSON.stringify(queue)}, ${JSON.stringify({})}, now())
        ON CONFLICT (id) DO UPDATE SET
          queue = EXCLUDED.queue,
          assignments = EXCLUDED.assignments,
          updated_at = now()
      `;

      return res.status(200).json({ ok: true, seats: finalSeats, draw_order: finalDrawOrder });
    }

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).end('Method Not Allowed');
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Lỗi máy chủ', detail: String(err.message || err) });
  }
}
