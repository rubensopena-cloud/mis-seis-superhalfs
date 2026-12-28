/* Guarda lo ya visitado para poder abrirlo sin cobertura. La página se pide siempre primero a la red. */
const VER = '02f0d0808f', BASE = 'sh-base-' + VER, VISTO = 'sh-visto-1', MAPA = 'sh-mapa-1', PRE = ["./", "index.html", "css/web.css", "css/carrera.css", "js/comun.js", "js/portada.js", "js/carrera.js", "js/config.js", "tipos/archivo.woff2", "img/icono.svg", "manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(BASE).then(c => c.addAll(PRE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('sh-base-') && n !== BASE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
const guarda = async (n, r, s) => { if (s && s.status === 200 && s.type !== 'opaque') (await caches.open(n)).put(r, s.clone()).catch(() => {}); return s; };
async function redPrimero(r) {
  try { return await guarda(VISTO, r, await fetch(r)); }
  catch (e) { const u = new URL(r.url), op = { ignoreSearch: true }; return await caches.match(r, op) || await caches.match(u.pathname + '.html', op) || (u.pathname.endsWith('/') && await caches.match(u.pathname + 'index.html', op)) || await caches.match('index.html') || Response.error(); }
}
async function copiaPrimero(r, n) { return await caches.match(r) || guarda(n, r, await fetch(r)); }
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || r.headers.has('range')) return;
  if (u.origin === location.origin) { if (/\.mp4$|\/sw\.js$/.test(u.pathname)) return; e.respondWith(r.mode === 'navigate' || /\.(js|css|html)$/.test(u.pathname) ? redPrimero(r) : copiaPrimero(r, VISTO)); }
  else if (u.hostname === 'tiles.openfreemap.org') e.respondWith(copiaPrimero(r, MAPA));
});
