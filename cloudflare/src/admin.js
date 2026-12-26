/* הניהול. כל בקשה נבדקת מול Cloudflare Access לפני כל דבר אחר, גם קבצים. */
import page from '../dist/admin.html';
import { PART, TYPES, day, latest, media, okId, safe } from './lib.js';

const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt());
let keys = null, keysAt = 0;
async function certs(env, kid) {
  if (!keys || !keys.some(k => k.kid === kid) && Date.now() - keysAt > 60000 || Date.now() - keysAt > 3600000) {
    const r = await fetch(env.TEAM_DOMAIN + '/cdn-cgi/access/certs');
    if (!r.ok) throw new Error('certs');
    keys = (await r.json()).keys; keysAt = Date.now();
  }
  return keys.find(k => k.kid === kid);
}
/* מחזיר את המייל של מי שמחובר, או null */
export async function who(request, env) {
  if (env.DEV_EMAIL && ['localhost', '127.0.0.1'].includes(new URL(request.url).hostname)) return env.DEV_EMAIL; // פיתוח במחשב בלבד
  if (!env.TEAM_DOMAIN || !env.POLICY_AUD) return null;
  try {
    const [h, p, s] = (request.headers.get('cf-access-jwt-assertion') || '').split('.');
    const head = JSON.parse(new TextDecoder().decode(b64(h))), c = JSON.parse(new TextDecoder().decode(b64(p))), now = Date.now() / 1000;
    if (head.alg !== 'RS256') return null;
    const jwk = await certs(env, head.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(s), new TextEncoder().encode(h + '.' + p))) return null;
    if (c.iss !== env.TEAM_DOMAIN || ![].concat(c.aud).includes(env.POLICY_AUD) || !(c.exp > now) || c.nbf > now + 60) return null;
    return c.email || null;
  } catch { return null; }
}
const out = (x, status = 200) => Response.json(x, { status, headers: { 'cache-control': 'no-store' } });

async function publish(request, env, email) {
  const { base, data } = await request.json();
  if (typeof data !== 'string' || data.length > 1500000) return out({ code: 'bad' }, 400);
  let D; try { D = JSON.parse(data); } catch { return out({ code: 'bad' }, 400); }
  if (!Array.isArray(D?.apts) || !Array.isArray(D.press) || !D.texts || !D.vids || !D.info) return out({ code: 'bad' }, 400);
  // נשמר רק אם איש לא פרסם בינתיים
  const r = await env.DB.prepare('INSERT INTO content (json, by, at) SELECT ?1, ?2, ?3 WHERE (SELECT MAX(id) FROM content) = ?4').bind(data, email, new Date().toISOString(), Number(base)).run();
  if (!r.meta.changes) return out({ code: 'conflict' }, 409);
  await env.DB.prepare('DELETE FROM content WHERE id <= (SELECT MAX(id) FROM content) - 200').run();
  // ביקורת שאושרה ופורסמה כבר לא מחכה בתור
  const ids = [].concat(D.recs || []).map(r => r?.id).filter(id => typeof id === 'string');
  await env.DB.prepare('DELETE FROM reviews WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids)).run().catch(x => console.error('reviews cleanup', x));
  return out({ version: (await latest(env)).id });
}

async function upload(request, env, id, part) {
  if (!okId(id)) return out({ code: 'bad' }, 400);
  if (part !== undefined) {
    const n = Number(part), buf = await request.arrayBuffer();
    if (!(n >= 0 && n < 16) || !buf.byteLength || buf.byteLength > PART) return out({ code: 'bad' }, 400);
    await env.MEDIA.put(`${id}/${n}`, buf);
    return out({ ok: true });
  }
  const { type, size } = await request.json();
  if (TYPES[type] !== id.split('.').pop() || !(size > 0 && size <= 32 * 1048576)) return out({ code: 'unsupported_type' }, 400);
  await env.MEDIA.put(id, JSON.stringify({ type, size }));
  return out({ id });
}

async function stats(env, all) {
  const today = day(), back = n => { const d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const from = all ? '0000' : back(29), q = (s, ...a) => env.DB.prepare(s).bind(...a);
  const [sums, ser, keys] = (await env.DB.batch([
    q(`SELECT SUM(CASE WHEN day = ?1 THEN n END) today, SUM(CASE WHEN day >= ?2 THEN n END) week, SUM(CASE WHEN day >= ?3 THEN n END) month, SUM(n) total, MIN(day) since FROM hits WHERE kind = 'visit'`, today, back(6), back(29)),
    q(`SELECT ${all ? 'substr(day, 1, 7)' : 'day'} d, SUM(n) n FROM hits WHERE kind = 'visit' AND day >= ?1 GROUP BY d`, from),
    q(`SELECT kind, key, SUM(n) n FROM hits WHERE kind <> 'visit' AND day >= ?1 GROUP BY kind, key ORDER BY n DESC`, from)
  ])).map(r => r.results);
  const got = Object.fromEntries(ser.map(r => [r.d, r.n])), series = [];
  if (all) { let [y, m] = (sums[0].since || today).split('-').map(Number); for (let k; (k = `${y}-${String(m).padStart(2, '0')}`) <= today.slice(0, 7); m === 12 ? (y++, m = 1) : m++) series.push([k, got[k] || 0]); }
  else for (let i = 29; i >= 0; i--) series.push([back(i), got[back(i)] || 0]);
  const pages = {}, total = { wa: 0, tel: 0 };
  for (const r of keys) if (['view', 'wa', 'tel'].includes(r.kind)) { (pages[r.key] ||= { k: r.key, view: 0, wa: 0, tel: 0 })[r.kind] = r.n; if (r.kind in total) total[r.kind] += r.n; }
  const list = k => keys.filter(r => r.kind === k).map(r => [r.key, r.n]);
  return { today: sums[0].today || 0, week: sums[0].week || 0, month: sums[0].month || 0, all: sums[0].total || 0, series, pages: Object.values(pages).sort((a, b) => b.view - a.view || b.wa - a.wa), ...total, src: list('src'), dev: list('dev') };
}

async function handle(request, env) {
  const email = await who(request, env);
  if (!email) return new Response('אין הרשאה', { status: 403, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  const u = new URL(request.url), p = u.pathname, get = ['GET', 'HEAD'].includes(request.method);
  if (!get) {
    // רק מהדף הזה עצמו, לא מאתר אחר
    if (request.headers.get('origin') !== u.origin || request.headers.get('x-vinet') !== '1') return out({ code: 'forbidden' }, 403);
    if (p === '/api/publish' && request.method === 'POST') return publish(request, env, email);
    const m = /^\/api\/media\/([^/]+)(?:\/(\d+))?$/.exec(p);
    if (m && request.method === 'PUT') return upload(request, env, m[1], m[2]);
    const w = /^\/api\/reviews\/(w[a-z0-9]{8,40})$/.exec(p);
    if (w && request.method === 'DELETE') { await env.DB.prepare('DELETE FROM reviews WHERE id = ?1').bind(w[1]).run(); return out({ ok: true }); }
    return out({ code: 'not_found' }, 404);
  }
  if (p === '/api/stats') return out(await stats(env, u.searchParams.has('all')));
  if (p === '/api/reviews') return out({ reviews: (await env.DB.prepare('SELECT id, name, text, at FROM reviews ORDER BY at DESC, id').all()).results });
  if (p.startsWith('/media/up-')) return media(env, p.slice(7), request);
  if (p !== '/') return env.ASSETS.fetch(request);
  const row = await latest(env);
  if (!row) return new Response('No content yet', { status: 503 });
  const parts = { '@@DATA@@': row.json.replace(/</g, '\\u003c'), '@@VERSION@@': String(row.id), '@@SITE@@': (env.SITE_URL || '').replace(/["<>&]/g, '') };
  return new Response(page.replace(/@@(DATA|VERSION|SITE)@@/g, x => parts[x]), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
export default { async fetch(request, env) { return safe(await handle(request, env)); } };
