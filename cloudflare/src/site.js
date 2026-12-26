/* האתר הציבורי. קורא תוכן, סופר כניסות ומקבל ביקורות לתור שמחכה לאישור. אין כאן שום דרך לשנות תוכן שמוצג באתר. */
import page from '../dist/site.html';
import { PAGES, day, latest, media, safe } from './lib.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const NAME = 'ישראל ישראלי נדל"ן';
const TITLES = { about: 'אודות', city: 'קריית מלאכי והסביבה', haredi: 'הקהילה החרדית', new: 'האזורים החדשים', contact: 'יצירת קשר', access: 'הצהרת נגישות', privacy: 'פרטיות ועוגיות' };
const STAT = { sale: 'למכירה', sold: 'נמכר', rent: 'להשכרה', rented: 'הושכר' };
const cut = s => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > 180 ? s.slice(0, 177).replace(/\s\S*$/, '') + '…' : s; };
const price = a => { const n = String(a.price).replace(/\D/g, ''); return n ? Number(n).toLocaleString('en-US') + ' ₪' + (a.status === 'rent' ? ' לחודש' : '') : 'מחיר לפי פנייה'; };

/* כותרת, תיאור ותמונה: לגוגל ולתצוגה המקדימה בוואטסאפ */
function about(key, D) {
  const i = D.info || {}, city = i.city || 'city.jpg';
  if (key.startsWith('apt-')) {
    const a = D.apts.find(x => x.id === key.slice(4));
    if (!a) return null;
    const gone = a.status === 'sold' || a.status === 'rented', pic = [a.main, ...a.more].find(m => m && m.t === 'i');
    return {
      title: `דירת ${a.rooms || '?'} חדרים ב${a.street || a.hood} | ${NAME}`, short: `דירת ${a.rooms || '?'} חדרים ${STAT[a.status]}, ${a.street || a.hood}`,
      desc: [a.hood, gone ? STAT[a.status] : price(a), a.rooms && a.rooms + ' חדרים', a.size && a.size + ' מ"ר', a.floor !== '' && a.floor != null && (String(a.floor) === '0' ? 'קומת קרקע' : 'קומה ' + a.floor)].filter(Boolean).join(', '),
      text: a.note, img: pic ? pic.id : city
    };
  }
  if (key === 'home') return { title: `${NAME} | ${i.h1 || 'דירות בקריית מלאכי'}`, short: i.h1 || NAME, desc: cut(i.lead || D.texts.short), text: i.lead, img: city };
  const t = D.texts[key];
  return { title: `${TITLES[key]} | ${NAME}`, short: TITLES[key], desc: cut(t || `${TITLES[key]}. ${D.texts.short}`), text: t, img: key === 'about' ? i.ariel || 'ariel.jpg' : city };
}
const path = k => k === 'home' ? '/' : k.startsWith('apt-') ? '/apt/' + encodeURIComponent(k.slice(4)) : '/' + k;
/* לתמונה שהועלתה בניהול יש גם עותק קטן, כי וואטסאפ לא מציג תמונות כבדות */
const thumb = id => '/media/' + (id.startsWith('up-') ? id.replace('.jpg', '-s.jpg') : id);

function html(key, D, json, env, origin, status = 200) {
  const m = about(key, D) || { title: 'הדירה לא נמצאה | ' + NAME, short: 'הדירה לא נמצאה', desc: 'ייתכן שהמודעה הוסרה.', img: 'city.jpg' };
  const base = env.SITE_URL || origin, url = base + path(key), hide = status !== 200 || D.info?.google !== true;
  const head = `<title>${esc(m.title)}</title><meta name="description" content="${esc(m.desc)}">${hide ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(url)}">`}<meta property="og:type" content="website"><meta property="og:locale" content="he_IL"><meta property="og:site_name" content="${esc(NAME)}"><meta property="og:title" content="${esc(m.short)}"><meta property="og:description" content="${esc(m.desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(base + thumb(m.img))}"><meta name="twitter:card" content="summary_large_image">`;
  const nav = [...PAGES, ...D.apts.map(a => 'apt-' + a.id)].map(k => `<li><a href="${path(k)}">${esc(about(k, D).short)}</a></li>`).join('');
  const body = `<main><h1>${esc(m.short)}</h1><p>${esc(m.desc)}</p>${String(m.text || '').split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}<ul>${nav}</ul></main>`;
  const parts = { '@@HEAD@@': head, '@@BODY@@': body, '@@DATA@@': json, '@@ADMIN@@': esc(env.ADMIN_URL || '') };
  return new Response(page.replace(/@@(HEAD|BODY|DATA|ADMIN)@@/g, x => parts[x]), {
    status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache, no-transform', /* no-transform: בלי קוד מדידה ש-Cloudflare מוסיף */ 'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" }
  });
}

const source = (r, u) => {
  const s = `${u} ${r}`.toLowerCase();
  if (!s.trim()) return 'direct';
  for (const [k, x] of [['whatsapp', /whatsapp|wa\.me/], ['instagram', /instagram/], ['facebook', /facebook|fb\.(com|me)/], ['google', /google\./], ['search', /bing\.|duckduckgo|yahoo\.|yandex|ecosia|brave\./]]) if (x.test(s)) return k;
  return 'other';
};
async function hit(request, env, origin) {
  const no = new Response(null, { status: 204 }), ua = request.headers.get('user-agent') || '';
  if (request.headers.get('origin') !== origin || !ua || /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit/i.test(ua)) return no;
  if (env.LIMIT && !(await env.LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'local' })).success) return no;
  const raw = await request.text();
  if (raw.length > 600) return no;
  let b; try { b = JSON.parse(raw); } catch { return no; }
  const { t, k } = b || {};
  if (!['visit', 'view', 'wa', 'tel'].includes(t) || typeof k !== 'string') return no;
  if (!PAGES.includes(k)) {
    const row = k.startsWith('apt-') && await latest(env);
    if (!row || !JSON.parse(row.json).apts.some(a => !a.demo && 'apt-' + a.id === k)) return no;
  }
  const rows = t === 'visit' ? [['visit', ''], ['view', k], ['src', source(String(b.r || '').slice(0, 100), String(b.u || '').slice(0, 40))], ['dev', /mobi|android|iphone|ipad/i.test(ua) ? 'mobile' : 'desktop']] : [[t, k]];
  const q = env.DB.prepare('INSERT INTO hits (day, kind, key, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, kind, key) DO UPDATE SET n = n + 1'), d = day();
  await env.DB.batch(rows.map(([kind, key]) => q.bind(d, kind, key)));
  return no;
}

/* ביקורת של לקוח. נכנסת רק לטבלה reviews, ומופיעה באתר רק אחרי אישור ופרסום בניהול */
const WAITING = 300; // מעבר לזה לא מקבלים, כדי שהצפה לא תמלא את המסד
async function review(request, env, origin) {
  const no = (code, status) => Response.json({ code }, { status, headers: { 'cache-control': 'no-store' } }), ok = () => Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
  if (request.headers.get('origin') !== origin) return no('forbidden', 403);
  if (env.REVIEW_LIMIT && !(await env.REVIEW_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'local' })).success) return no('rate_limited', 429);
  if (Number(request.headers.get('content-length')) > 8000) return no('bad', 413);
  const raw = await request.text();
  if (raw.length > 8000) return no('bad', 413);
  let b; try { b = JSON.parse(raw); } catch { return no('bad', 400); }
  if (!b || typeof b.name !== 'string' || typeof b.text !== 'string' || b.ok !== true) return no('bad', 400);
  if (b.site) return ok(); // שדה נסתר שרק רובוט ממלא
  const clean = s => s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ');
  const name = clean(b.name).replace(/\s+/g, ' ').trim(), text = clean(b.text).replace(/\n{3,}/g, '\n\n').trim();
  if (name.length < 2 || name.length > 60 || text.length < 10 || text.length > 600) return no('bad', 400);
  const r = await env.DB.prepare('INSERT INTO reviews (id, name, text, at) SELECT ?1, ?2, ?3, ?4 WHERE (SELECT COUNT(*) FROM reviews) < ?5').bind('w' + crypto.randomUUID().replace(/-/g, ''), name, text, new Date().toISOString(), WAITING).run();
  return r.meta.changes ? ok() : no('full', 503);
}

async function handle(request, env) {
  const u = new URL(request.url), p = u.pathname;
  if (p === '/api/hit' && request.method === 'POST') return hit(request, env, u.origin);
  if (p === '/api/review' && request.method === 'POST') return review(request, env, u.origin);
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Method not allowed', { status: 405 });
  // http, www והכתובת הישנה מובילים לכתובת הראשית, לאותו עמוד
  if (env.SITE_URL && u.origin !== new URL(env.SITE_URL).origin) return Response.redirect(env.SITE_URL + p + u.search, 301);
  if (p.startsWith('/media/')) return media(env, p.slice(7), request);
  if (p === '/admin') return env.ADMIN_URL ? Response.redirect(env.ADMIN_URL, 302) : new Response('Not found', { status: 404 });
  if (p.length > 1 && p.endsWith('/')) return Response.redirect(u.origin + p.replace(/\/+$/, '') + u.search, 301);
  const row = await latest(env);
  if (!row) return new Response('האתר עוד לא הוגדר', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const D = JSON.parse(row.json);
  D.apts = D.apts.filter(a => !a.demo); // דוגמאות נשארות בניהול בלבד
  const open = D.info?.google === true, base = env.SITE_URL || u.origin;
  if (p === '/robots.txt') return new Response(`User-agent: *\nAllow: /\n${open ? `Sitemap: ${base}/sitemap.xml\n` : ''}`, { headers: { 'content-type': 'text/plain' } });
  if (p === '/sitemap.xml') return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${(open ? [...PAGES, ...D.apts.map(a => 'apt-' + a.id)] : []).map(k => `<url><loc>${esc(base + path(k))}</loc></url>`).join('')}</urlset>`, { headers: { 'content-type': 'application/xml' } });
  const json = JSON.stringify(D).replace(/</g, '\\u003c');
  let key = null;
  if (p === '/') key = 'home';
  else if (p.startsWith('/apt/')) { try { key = 'apt-' + decodeURIComponent(p.slice(5)); } catch { key = 'apt-'; } }
  else if (PAGES.includes(p.slice(1)) && p !== '/home') key = p.slice(1);
  if (!key) return html('apt-', D, json, env, u.origin, 404);
  return html(key, D, json, env, u.origin, about(key, D) ? 200 : 404);
}
export default { async fetch(request, env) { return safe(await handle(request, env)); } };
