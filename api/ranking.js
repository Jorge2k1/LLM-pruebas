// Ranking compartido de Frito (función de Vercel).
// Guarda los jugadores en una base de datos Redis de Upstash (Vercel → Storage → Upstash Redis).
// GET  /api/ranking          → { id: { name, best, char, games, t }, ... }
// PUT  /api/ranking?id=p_xxx → guarda un jugador. Nunca baja un récord ni el número de partidas.
// No se puede borrar desde el juego; solo con la clave de administración (FRITO_ADMIN_KEY).

const URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = 'frito:ranking';
const MAX_PLAYERS = 3000;

async function redis(cmd) {
  const r = await fetch(URL, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).result;
}

const int = (x, max) => Math.max(0, Math.min(max, Math.floor(Number(x) || 0)));

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 4000) throw new Error('too big'); }
  return JSON.parse(raw || '{}');
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL || !TOKEN) { res.status(503).json({ error: 'sin base de datos' }); return; }
  try {
    if (req.method === 'GET') {
      const flat = (await redis(['HGETALL', KEY])) || [];
      const out = {};
      for (let i = 0; i + 1 < flat.length; i += 2) { try { out[flat[i]] = JSON.parse(flat[i + 1]); } catch (e) {} }
      res.status(200).json(out);
      return;
    }
    if (req.method === 'PUT' || req.method === 'POST') {
      const id = String((req.query && req.query.id) || '');
      if (!/^p_[a-z0-9_-]{1,60}$/.test(id)) { res.status(400).json({ error: 'id' }); return; }
      const b = await readBody(req);
      const name = String(b.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14);
      if (!name) { res.status(400).json({ error: 'nombre' }); return; }
      const prevRaw = await redis(['HGET', KEY, id]);
      if (!prevRaw && (await redis(['HLEN', KEY])) >= MAX_PLAYERS) { res.status(507).json({ error: 'lleno' }); return; }
      let prev = {};
      try { prev = prevRaw ? JSON.parse(prevRaw) : {}; } catch (e) {}
      const doc = {
        name: prev.name || name,
        best: Math.max(int(prev.best, 1e7), int(b.best, 1e7)),
        char: int(b.char, 20),
        games: Math.max(int(prev.games, 1e7), int(b.games, 1e7)),
        t: Date.now(),
      };
      await redis(['HSET', KEY, id, JSON.stringify(doc)]);
      res.status(200).json(doc);
      return;
    }
    if (req.method === 'DELETE') {   // solo administración: cabecera x-admin-key = variable FRITO_ADMIN_KEY de Vercel
      const key = process.env.FRITO_ADMIN_KEY, id = String((req.query && req.query.id) || '');
      if (!key || req.headers['x-admin-key'] !== key) { res.status(403).json({ error: 'no' }); return; }
      res.status(200).json({ borrados: await redis(['HDEL', KEY, id]) });
      return;
    }
    res.setHeader('Allow', 'GET, PUT');
    res.status(405).json({ error: 'método' });
  } catch (e) {
    res.status(500).json({ error: 'fallo' });
  }
};
