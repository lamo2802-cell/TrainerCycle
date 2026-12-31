// Service worker: makes the app installable, opens it without internet, and shows session reminders.
//
// Everything is network first, so a new release shows as soon as it's live. The cache is only used when
// the network fails or takes too long:
//   tc-static  pages, scripts, styles, fonts and images from this site, plus supabase-js. Filled as the
//              rider uses the app, and topped up by a "warm" message (see auth.js) that follows the links
//              in the main pages, so there's no file list to keep up to date.
//   tc-data    the last answer to each Supabase read, kept apart for each signed-in rider. Reads only:
//              nothing is written from here. Finished sessions wait in the page (see pending-saves.js).

const STATIC = 'tc-static-v2', DATA = 'tc-data-v1';
const KEEP = [STATIC, DATA];
const PRECACHE = ['/logo.svg', '/icon-192.png', '/icon-512.png'];
const PAGES = ['/index.html', '/live.html', '/trainerstrength.html', '/builder.html', '/calendar.html', '/plans.html', '/trainerrun.html', '/rides.html', '/settings.html'];
const CDN = ['https://esm.sh', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
const DATA_MAX = 80;             // answers kept
const DATA_MAX_BYTES = 3000000;  // a single answer bigger than this isn't kept
const SLOW_MS = 6000;            // after this, use the saved copy if there is one

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC).then((cache) => cache.addAll(PRECACHE)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

const isRead = (url) => /\.supabase\.co$/.test(url.hostname) && url.pathname.startsWith('/rest/v1/') && !url.pathname.startsWith('/rest/v1/rpc/');
const isStatic = (url) => (url.origin === self.location.origin || CDN.includes(url.origin)) && !/\.mp4$/.test(url.pathname);

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (isRead(url)) event.respondWith(answer(event, DATA, dataKey(req, url)));
  else if (url.origin === self.location.origin && /\.mp4$/.test(url.pathname)) event.respondWith(video(req, url));
  else if (isStatic(url)) event.respondWith(answer(event, STATIC, staticKey(req, url)));
});

// A page is the same file whatever its ?ride=... says; scripts keep their ?v= so versions don't mix.
function staticKey(req, url){
  if (req.mode !== 'navigate') return req.url;
  return url.origin + (url.pathname === '/' ? '/index.html' : url.pathname);
}
// Supabase reads: per rider, and per answer shape (one row or a list, and which page of rows).
function dataKey(req, url){
  let sub = 'none';
  try {
    const part = (req.headers.get('authorization') || '').split('.')[1];
    sub = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))).sub || 'none';
  } catch (_) {}
  // "The last 28 days" is asked for as an exact time, so it's filed by how many days ago that is.
  const asked = decodeURIComponent(url.href).replace(/\d{4}-\d\d-\d\dT[\d:.]+(Z|\+00:00)?/g, (t) => 'day' + Math.round((Date.parse(t) - Date.now()) / 86400000));
  return encodeURI(asked).replace(/#/g, '%23') + (url.search ? '&' : '?') + '__k=' + encodeURIComponent([sub, req.headers.get('accept') || '', req.headers.get('range') || ''].join('|'));
}

async function answer(event, name, key){
  const net = fetch(event.request);
  // Save a copy without holding up the page.
  event.waitUntil(net.then(async (res) => {
    if (res.status !== 200 || res.redirected && event.request.mode === 'navigate') return;
    const copy = res.clone();
    if (name === DATA) await saveData(key, copy);
    else await (await caches.open(name)).put(key, copy);
  }).catch(() => {}));
  const saved = async () => {
    const cache = await caches.open(name), hit = await cache.match(key);
    if (hit || name !== DATA) return hit;
    // The same question asked on an earlier day.
    const any = (u) => u.replace(/day-?\d+/g, 'day'), want = any(key);
    const last = (await cache.keys()).filter((r) => any(r.url) === want).pop();
    return last && cache.match(last);
  };
  try {
    return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('slow')), SLOW_MS))]);
  } catch (_) {
    return (await saved()) || net;   // nothing saved: wait for the network, or fail as it did
  }
}

async function saveData(key, res){
  const body = await res.blob();
  if (body.size > DATA_MAX_BYTES) return;
  const cache = await caches.open(DATA);
  await cache.delete(key);   // so the newest answers are last
  await cache.put(key, new Response(body, { status: 200, headers: res.headers }));
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - DATA_MAX)).map((k) => cache.delete(k)));
}

// Exercise loops are asked for in pieces (Range), which can't be cached as they come. The strength page
// asks for whole copies ("keep"), and without internet the piece is cut from that.
async function video(req, url){
  try { return await fetch(req); }
  catch (e) {
    const hit = await caches.open(STATIC).then((c) => c.match(url.href));
    if (!hit) throw e;
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || '');
    if (!m) return hit;
    const buf = await hit.arrayBuffer(), from = Number(m[1]), to = m[2] ? Math.min(Number(m[2]), buf.byteLength - 1) : buf.byteLength - 1;
    return new Response(buf.slice(from, to + 1), { status: 206, headers: {
      'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': String(to - from + 1), 'Content-Range': 'bytes ' + from + '-' + to + '/' + buf.byteLength } });
  }
}

self.addEventListener('message', (event) => {
  const m = event.data || {};
  if (m.type === 'warm') event.waitUntil(warm(PAGES.map((p) => self.location.origin + p)));
  if (m.type === 'keep' && Array.isArray(m.urls)) event.waitUntil(keep(m.urls.map((u) => new URL(u, self.location.origin)).filter((u) => u.origin === self.location.origin).map((u) => u.href)));
});

// Fetch the main pages and everything they load: scripts and their imports, styles, fonts and images.
async function warm(start){
  const cache = await caches.open(STATIC), seen = new Set(start);
  let todo = start.slice();
  while (todo.length && seen.size < 400) {
    const batch = todo.splice(0, 6);
    await Promise.all(batch.map(async (href) => {
      try {
        const res = await fetch(href);
        if (res.status !== 200) return;
        await cache.put(href, res.clone());
        if (!/html|javascript|css/.test(res.headers.get('content-type') || '')) return;
        for (const ref of links(await res.text(), /html/.test(res.headers.get('content-type')))) {
          let u; try { u = new URL(ref, href); } catch (_) { continue; }
          u.hash = '';
          if (!isStatic(u) || /\.html$|\/$/.test(u.pathname) || seen.has(u.href)) continue;
          seen.add(u.href); todo.push(u.href);
        }
      } catch (_) {}
    }));
  }
}
function links(text, html){
  const out = [], add = (re) => { for (const m of text.matchAll(re)) out.push(m[1]); };
  add(/\b(?:from|import)\s*\(?\s*["']([^"'\s]+)["']/g);
  add(/url\(["']?((?:https?:|\/|\.)[^"')\s]+|[\w-]+\.(?:jpg|png|svg|webp|woff2))["']?\)/g);
  if (html) { add(/<script[^>]+src="([^"]+)"/g); add(/<link[^>]+rel="(?:stylesheet|manifest|icon)"[^>]*href="([^"]+)"/g); add(/<img[^>]+src="([\w./-]+)"/g); }
  return out.filter((r) => /^(https?:|\.|\/)|\.(jpg|png|svg|webp|woff2|css|js|json)(\?|$)/.test(r));
}
// Kept once per address: a new ?v= fetches the file again and drops the older copy.
async function keep(urls){
  const cache = await caches.open(STATIC);
  for (const href of urls) {
    try { if (!(await cache.match(href))) { const r = await fetch(href); if (r.status === 200) { await cache.delete(href, { ignoreSearch: true }); await cache.put(href, r); } } } catch (_) { return; }
  }
}

// Session reminders: { title, body, url, tag, actions? }. The 'move' action opens Today ready to move
// the missed session to tomorrow.
self.addEventListener('push', (event) => {
  let m = {};
  try { m = event.data ? event.data.json() : {}; } catch (_) { m = { body: event.data && event.data.text() }; }
  event.waitUntil(self.registration.showNotification(m.title || 'TrainerCycle', {
    body: m.body || '', tag: m.tag, icon: '/icon-192.png',
    data: { url: m.url || '/index.html' }, actions: m.actions || [],
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  let url = (event.notification.data && event.notification.data.url) || '/index.html';
  if (event.action === 'move') url += (url.includes('?') ? '&' : '?') + 'confirm=1';
  url = new URL(url, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => c.url.startsWith(self.location.origin) && 'navigate' in c);
    if (open) return open.navigate(url).then((c) => (c || open).focus().catch(() => {}), () => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  }));
});
