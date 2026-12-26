/* ניהול באחסון העצמאי: מחליף את שירותי Claude בשמירה לשרת של האתר */
(() => {
  if (!location.hash) location.hash = 'admin';
  let version = document.documentElement.dataset.version;
  const PART = 2097152, fail = code => Object.assign(new Error(code), { code });
  const call = async (path, method, body) => {
    let r;
    try { r = await fetch(path, { method, body, redirect: 'manual', headers: method === 'GET' ? {} : { 'x-vinet': '1' } }); } catch { throw fail('network'); }
    if (r.type === 'opaqueredirect' || r.status === 401 || r.status === 403) throw fail('auth');
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw fail(j.code || 'failed');
    return j;
  };
  const send = async (id, blob) => {
    for (let i = 0; i * PART < blob.size; i++) {
      const go = () => call(`/api/media/${id}/${i}`, 'PUT', blob.slice(i * PART, (i + 1) * PART));
      await go().catch(x => { if (x.code === 'auth') throw x; return go(); });
    }
    return call('/api/media/' + id, 'PUT', JSON.stringify({ type: blob.type, size: blob.size }));
  };
  const small = async b => {
    const i = await createImageBitmap(b), k = Math.min(1, 800 / Math.max(i.width, i.height)), c = document.createElement('canvas');
    c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    return new Promise(r => c.toBlob(r, 'image/jpeg', .8));
  };
  const api = {
    user: { canEdit: async () => true },
    assets: { upload: async b => {
      const x = { 'image/jpeg': 'jpg', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' }[b.type];
      if (!x) throw Object.assign(fail('unsupported_type'), { message: 'אפשר להעלות תמונות או סרטוני MP4, WebM ו-MOV.' });
      const id = 'up-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      if (x === 'jpg') await send(id + '-s.jpg', await small(b));
      await send(`${id}.${x}`, b);
      return { id: `${id}.${x}` };
    } },
    artifact: { publish: async out => {
      const data = out.split('id="data">')[1].split('</' + 'script>')[0];
      version = (await call('/api/publish', 'POST', JSON.stringify({ base: version, data }))).version;
    } },
    stats: { get: all => call('/api/stats' + (all ? '?all=1' : ''), 'GET') },
    reviews: { list: () => call('/api/reviews', 'GET'), remove: id => call('/api/reviews/' + id, 'DELETE') }
  };
  window.vinetStats = true;
  window.claude = { use: async n => api[n] || null };
})();
