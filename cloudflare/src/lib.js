export const PAGES = ['home', 'about', 'city', 'haredi', 'new', 'contact', 'access', 'privacy'];
export const PART = 2 * 1024 * 1024; // גודל חלק של קובץ ב-KV
export const TYPES = { 'image/jpeg': 'jpg', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
export const okId = id => /^up-[a-z0-9]{6,24}(-s)?\.(jpg|mp4|webm|mov)$/.test(id);

export const day = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

export const latest = env => env.DB.prepare('SELECT id, json FROM content ORDER BY id DESC LIMIT 1').first();

export const safe = (r, extra = {}) => {
  const h = new Headers(r.headers);
  for (const [k, v] of Object.entries({ 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY', ...extra })) h.set(k, v);
  return new Response(r.body, { status: r.status, headers: h });
};

/* קובץ שהועלה בניהול. תומך ב-Range, כי בלעדיו סרטונים לא מתנגנים באייפון */
export async function media(env, id, request) {
  const meta = okId(id) && await env.MEDIA.get(id, { type: 'json', cacheTtl: 3600 });
  if (!meta) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  const { size, type } = meta;
  let from = 0, to = size - 1, status = 200;
  const h = new Headers({ 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=31536000, immutable' });
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  if (m && (m[1] || m[2])) {
    if (m[1]) { from = +m[1]; if (m[2]) to = Math.min(+m[2], to); } else from = Math.max(0, size - +m[2]);
    if (from > to || from >= size) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    status = 206; h.set('content-range', `bytes ${from}-${to}/${size}`);
  }
  h.set('content-length', String(to - from + 1));
  if (request.method === 'HEAD') return new Response(null, { status, headers: h });
  let i = Math.floor(from / PART);
  const last = Math.floor(to / PART);
  const body = new ReadableStream({
    async pull(c) {
      const buf = await env.MEDIA.get(`${id}/${i}`, { type: 'arrayBuffer', cacheTtl: 3600 });
      if (!buf) return c.error(new Error('missing part'));
      const a = Math.max(0, from - i * PART), b = Math.min(buf.byteLength, to - i * PART + 1);
      c.enqueue(new Uint8Array(buf, a, b - a));
      if (i++ >= last) c.close();
    }
  });
  return new Response(body.pipeThrough(new FixedLengthStream(to - from + 1)), { status, headers: h });
}
