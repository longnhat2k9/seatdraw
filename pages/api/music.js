import sql from '../../lib/db';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const rows = await sql`SELECT url, is_playing, replay_token FROM music WHERE id = 1`;
      if (rows.length === 0) {
        return res.status(200).json({ url: '', is_playing: false, replay_token: 0 });
      }
      return res.status(200).json(rows[0]);
    }

    if (req.method === 'POST') {
      const { action, url } = req.body;

      if (action === 'load') {
        if (typeof url !== 'string' || !url.trim()) {
          return res.status(400).json({ error: 'Thiếu link nhạc' });
        }
        const rows = await sql`
          UPDATE music SET url = ${url.trim()}, is_playing = false, replay_token = replay_token + 1, updated_at = now()
          WHERE id = 1
          RETURNING url, is_playing, replay_token
        `;
        return res.status(200).json(rows[0]);
      }

      if (action === 'play' || action === 'pause') {
        const rows = await sql`
          UPDATE music SET is_playing = ${action === 'play'}, updated_at = now()
          WHERE id = 1
          RETURNING url, is_playing, replay_token
        `;
        return res.status(200).json(rows[0]);
      }

      if (action === 'replay') {
        const rows = await sql`
          UPDATE music SET is_playing = false, replay_token = replay_token + 1, updated_at = now()
          WHERE id = 1
          RETURNING url, is_playing, replay_token
        `;
        return res.status(200).json(rows[0]);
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
