/* Página de una carrera: mapa, reproducción, ritmo por kilómetro y altitud, todo movido por el mismo reloj */
(() => {
  'use strict';
  const VER = (document.currentScript.src.match(/\?v=\w+/) || [''])[0];
  const { $, aviso, globo, hms, ms, num, calma } = window.SH, C = window.CARRERA, P = C.puntos, N = P.length;
  const T = P[N - 1][2], D = P[N - 1][4], DUR = 60, DUR3 = 150;   // a 1× la carrera entera dura un minuto en el mapa; en 3D, dos y medio, para poder mirar
  const S = { t: 0, anda: false, vel: 1, sigue: false, tresd: false, tocado: false };
  const media = C.t / (D / 1000);

  /* ---------- Dónde estoy en cada segundo ---------- */
  function busca(col, v) { let a = 0, b = N - 1; while (a < b - 1) { const m = (a + b) >> 1; if (P[m][col] <= v) a = m; else b = m; } return a; }
  function en(t) {
    const i = busca(2, t), a = P[i], b = P[Math.min(i + 1, N - 1)], f = b[2] > a[2] ? Math.min(1, Math.max(0, (t - a[2]) / (b[2] - a[2]))) : 0;
    return { i, lat: a[0] + (b[0] - a[0]) * f, lon: a[1] + (b[1] - a[1]) * f, alt: a[3] + (b[3] - a[3]) * f, d: a[4] + (b[4] - a[4]) * f };
  }
  function tDe(d) { const i = busca(4, d), a = P[i], b = P[Math.min(i + 1, N - 1)]; return a[2] + (b[4] > a[4] ? (d - a[4]) / (b[4] - a[4]) : 0) * (b[2] - a[2]); }

  /* ---------- Mapa ---------- */
  const lnglat = P.map(p => [p[1], p[0]]), box = lnglat.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [180, 90, -180, -90]);
  let mapa = null, corredor = null, listo = false;
  // en mapas bajos y anchos el recorrido no llega a la tarjeta de datos: se le deja casi todo el alto
  const margen = () => innerWidth < 760 ? { top: 74, bottom: 26, left: 24, right: 24 } : $('.vista').clientHeight < 380 ? { top: 34, bottom: 30, left: 290, right: 70 } : { top: 82, bottom: 40, left: 60, right: 60 };
  const linea = c => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } });
  function creaMapa() {
    const L = window.maplibregl; if (!L) { sinMapa(); return; }
    try {
      mapa = new L.Map({ container: 'mapa', style: (window.SH_CONFIG || {}).estiloMapa, bounds: box, fitBoundsOptions: { padding: margen() }, attributionControl: { compact: innerWidth < 760 }, cooperativeGestures: true, dragRotate: false, pitchWithRotate: false, touchPitch: false,
        locale: { 'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl y la rueda para acercar el mapa', 'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ y la rueda para acercar el mapa', 'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa',
          'NavigationControl.ZoomIn': 'Acercar', 'NavigationControl.ZoomOut': 'Alejar', 'AttributionControl.ToggleAttribution': 'Ver créditos', 'Map.Title': 'Mapa del recorrido' } });
    } catch (e) { sinMapa(); return; }
    mapa.addControl(new L.NavigationControl({ showCompass: false }), 'top-right');
    const chapa = (txt, cls) => { const e = document.createElement('div'); e.className = 'hito ' + (cls || ''); e.textContent = txt; return e; };
    const pone = (el, i, z, op) => { el.style.zIndex = z; return new L.Marker({ element: el, ...op }).setLngLat(lnglat[i]).addTo(mapa); };
    const kmH = []; for (let k = 5; k < D / 1000; k += 5) kmH.push(pone(chapa(String(k)), busca(4, k * 1000), 1));
    // Salida y meta suelen quedar cerca: la que está más al norte lleva el rótulo encima y la otra debajo
    const nor = P[0][0] >= P[N - 1][0], op = a => ({ anchor: a ? 'bottom' : 'top', offset: [0, a ? -9 : 9] });
    pone(chapa('', 'pto'), 0, 2); pone(chapa('', 'pto'), N - 1, 2); const ext = [pone(chapa('Meta', 'ext'), N - 1, 6, op(!nor)), pone(chapa('Salida', 'ext'), 0, 6, op(nor))];
    const reparte = () => { const v = [], caja = m => m.getElement().getBoundingClientRect(), pisa = (a, b) => a.left < b.right + 2 && b.left < a.right + 2 && a.top < b.bottom + 2 && b.top < a.bottom + 2; ext.forEach(m => v.push(caja(m))); kmH.forEach(m => { const c = caja(m), no = v.some(o => pisa(c, o)); m.getElement().style.visibility = no ? 'hidden' : ''; if (!no) v.push(c); }); };
    mapa.on('moveend', reparte); mapa.once('idle', reparte);
    const c = document.createElement('div'); c.className = 'corredor'; c.style.zIndex = 7; corredor = new L.Marker({ element: c }).setLngLat(lnglat[0]).addTo(mapa);
    mapa.on('load', () => {
      const cab = { 'line-join': 'round', 'line-cap': 'round' };
      mapa.addSource('todo', { type: 'geojson', data: linea(lnglat) }); mapa.addSource('hecho', { type: 'geojson', data: linea([lnglat[0], lnglat[0]]) });
      mapa.addLayer({ id: 'todo', type: 'line', source: 'todo', layout: cab, paint: { 'line-color': '#111C22', 'line-opacity': .34, 'line-width': 4 } });
      mapa.addLayer({ id: 'hecho-b', type: 'line', source: 'hecho', layout: cab, paint: { 'line-color': '#111C22', 'line-width': 9 } });
      mapa.addLayer({ id: 'hecho', type: 'line', source: 'hecho', layout: cab, paint: { 'line-color': '#E79B27', 'line-width': 5 } });
      listo = true; pinta(true);
    });
    let fallos = 0; mapa.on('error', () => { if (++fallos === 6 && !listo) sinMapa(); });
    mapa.on('dragstart', () => { if (S.sigue) sigue(false); });
  }
  function sinMapa() { if ($('.sinmapa')) return; const p = document.createElement('p'); p.className = 'sinmapa'; p.textContent = 'No se ha podido cargar el fondo del mapa. Comprueba la conexión; el ritmo y la altitud siguen funcionando.'; $('.vista').appendChild(p); }
  function encuadra() { if (mapa) mapa.fitBounds(box, { padding: margen(), duration: calma.matches ? 0 : 900 }); }
  function sigue(v) { S.sigue = v; $('#sigue').setAttribute('aria-pressed', v); if (!mapa) return; if (v) mapa.easeTo({ center: corredor.getLngLat(), zoom: 14.6, duration: calma.matches ? 0 : 700 }); else encuadra(); S.vuelo = performance.now() + 750; }

  /* ---------- Gráfica: ritmo por kilómetro y altitud sobre la misma escala; también es la barra para avanzar ---------- */
  const caja = $('#grafica'), rango = $('#avance'), NS = 'http://www.w3.org/2000/svg';
  const el = (n, at, t) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); if (t != null) e.textContent = t; return e; };
  let G = null;
  const kms = C.km.map((s, i) => ({ n: i + 1, d0: i * 1000, d1: (i + 1) * 1000, s, dif: Math.round(s) - Math.round(media) }));
  function dibuja() {
    const W = caja.clientWidth, H = 176, l = 40, r = 6, X = d => l + (W - l - r) * d / D, tope = Math.max(20, Math.ceil(Math.max(...kms.map(k => Math.abs(k.dif))) / 10) * 10);
    const y0 = 66, alto = 40, Yp = v => y0 - alto * v / tope, aMin = Math.min(...P.map(p => p[3])), aMax = Math.max(...P.map(p => p[3])), amp = Math.max(40, aMax - aMin), ab = 156, aa = 28, Ya = v => ab - aa * (v - aMin) / amp;
    const s = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    s.append(el('text', { class: 'tg', x: l, y: 13 }, W < 520 ? 'Ritmo de cada km' : 'Ritmo de cada kilómetro frente a mi media'));
    s.append(el('line', { class: 'reja', x1: l, x2: W - r, y1: Yp(tope), y2: Yp(tope) }), el('line', { class: 'reja', x1: l, x2: W - r, y1: Yp(-tope), y2: Yp(-tope) }));
    s.append(el('text', { x: l - 7, y: Yp(tope) + 5, 'text-anchor': 'end' }, ms(media - tope)), el('text', { x: l - 7, y: y0 + 4, 'text-anchor': 'end' }, ms(media)), el('text', { x: l - 7, y: Yp(-tope) + 2, 'text-anchor': 'end' }, ms(media + tope)));
    const paso = X(1000) - X(0), ancho = Math.min(24, Math.max(4, paso - 3));
    const bar = kms.map(k => {
      const v = -k.dif, h = Math.max(1.5, Math.abs(alto * v / tope)), x = X(k.d0) + (paso - ancho) / 2, q = Math.min(4, h, ancho / 2);
      const d = v >= 0 ? `M${x} ${y0}v${-(h - q)}q0 ${-q} ${q} ${-q}h${ancho - 2 * q}q${q} 0 ${q} ${q}v${h - q}z` : `M${x} ${y0}v${h - q}q0 ${q} ${q} ${q}h${ancho - 2 * q}q${q} 0 ${q} ${-q}v${-(h - q)}z`;
      const b = el('path', { class: v >= 0 ? 'rap' : 'len', d }); s.append(b); return b;
    });
    s.append(el('line', { class: 'cero', x1: l, x2: W - r, y1: y0, y2: y0 }));
    const per = P.map(p => `${X(p[4]).toFixed(1)} ${Ya(p[3]).toFixed(1)}`).join('L'), area = `M${X(0)} ${ab}L${per}L${X(D)} ${ab}z`, id = 'cp';
    const cp = el('clipPath', { id }), cr = el('rect', { x: 0, y: 0, width: 0, height: H }); cp.append(cr);
    s.append(cp, el('path', { class: 'alt', d: area }), el('path', { class: 'alt-h', d: area, 'clip-path': `url(#${id})` }), el('path', { class: 'alt-l', d: 'M' + per }));
    s.append(el('text', { class: 'tg', x: l, y: 121 }, `Altitud: ${Math.round(aMax - aMin)} m entre lo más alto y lo más bajo`));
    for (let k = 0; k <= D / 1000; k += 5) s.append(el('text', { x: X(k * 1000), y: H - 3, 'text-anchor': k ? 'middle' : 'start' }, k ? String(k) : 'km 0'));
    const cur = el('line', { class: 'cur', y1: 20, y2: ab, x1: l, x2: l }), pt = el('circle', { class: 'cur-p', r: 6, cx: l, cy: ab }); s.append(cur, pt);
    const v = caja.querySelector('svg'); if (v) v.replaceWith(s); else caja.prepend(s);
    G = { X, W, l, r, bar, cur, pt, cr, Ya, y0 }; pinta(true);
  }
  const dDe = x => { const q = caja.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - q.left - G.l) / (G.W - G.l - G.r))) * D; };
  function globoEn(ev) {
    const d = dDe(ev.clientX), k = kms[Math.floor(d / 1000)], q = caja.getBoundingClientRect(); if (!k) { globo.quita(); return; }
    globo.pon(q.left + G.X((k.d0 + k.d1) / 2), q.top + 18, `Km ${k.n}: ${ms(k.s)}`, k.dif === 0 ? 'Clavado a mi media' : `${Math.abs(k.dif)} s más ${k.dif < 0 ? 'rápido' : 'lento'} que mi media`);
  }
  let arr = false;
  caja.addEventListener('pointermove', e => { globoEn(e); if (arr) ir(tDe(dDe(e.clientX))); });
  caja.addEventListener('pointerdown', e => { arr = true; caja.setPointerCapture(e.pointerId); ir(tDe(dDe(e.clientX))); globoEn(e); });
  ['pointerup', 'pointercancel'].forEach(n => caja.addEventListener(n, e => { arr = false; if (e.pointerType !== 'mouse') setTimeout(globo.quita, 1200); }));
  caja.addEventListener('pointerleave', () => { if (!arr) globo.quita(); });
  rango.max = Math.round(D); rango.addEventListener('input', () => ir(tDe(+rango.value)));

  /* ---------- Pintar un instante ---------- */
  let ult = 0;
  function ritmoEn(t) { const t0 = Math.max(0, Math.min(T - 60, t - 30)), m = en(t0 + 60).d - en(t0).d; return m > 5 ? 60000 / m : media; }   // media de un minuto, para que no salte con cada error del GPS
  function pinta(ya) {
    const q = en(S.t), ahora = performance.now();
    if (corredor) corredor.setLngLat([q.lon, q.lat]);
    if (mapa && S.sigue && !S.tresd && ahora > (S.vuelo || 0)) mapa.jumpTo({ center: [q.lon, q.lat] });
    if (S.tresd && window.VISTA3D) window.VISTA3D.pon(q, S.t);
    if (!ya && ahora - ult < 30) return; ult = ahora;
    if (listo && !S.tresd) mapa.getSource('hecho').setData(linea(S.t <= 0 ? [lnglat[0], lnglat[0]] : lnglat.slice(0, q.i + 1).concat([[q.lon, q.lat]])));
    $('#lKm').textContent = num(q.d / 1000, 1); $('#lT').textContent = hms(S.t >= T ? C.t : S.t); $('#lR').textContent = S.t >= T ? C.ritmo : S.t <= 0 ? '–' : ms(ritmoEn(S.t));
    if (G) { const x = G.X(q.d); G.cur.setAttribute('x1', x); G.cur.setAttribute('x2', x); G.pt.setAttribute('cx', x); G.pt.setAttribute('cy', G.Ya(q.alt)); G.cr.setAttribute('width', x); if (S.tocado) G.bar.forEach((b, i) => b.classList.toggle('fut', kms[i].d0 > q.d)); }
    meta(); rango.value = Math.round(q.d); rango.setAttribute('aria-valuetext', `Kilómetro ${num(q.d / 1000, 1)}, ${hms(S.t)} de carrera`);
  }
  const llega = $('#llegada'); let cerrada = false; llega.querySelector('button').addEventListener('click', () => { cerrada = true; meta(); });
  function meta() { const v = S.t >= T && S.tocado && !cerrada; if (S.t < T) cerrada = false; if (v !== llega.classList.contains('ver')) { llega.classList.toggle('ver', v); llega.inert = !v; } }
  const rotula = () => { bP.querySelector('span').textContent = S.anda ? 'Pausa' : S.t >= T ? 'Ver otra vez' : S.t > 0 ? 'Reanudar' : 'Reproducir'; };
  function ir(t) { S.t = Math.max(0, Math.min(T, t)); S.tocado = true; rotula(); pinta(); requestAnimationFrame(() => pinta(true)); }

  /* ---------- Reproducción ---------- */
  const bP = $('#play'), IC = { p: 'M8 5v14l11-7z', q: 'M7 5h4v14H7zM13 5h4v14h-4z' };
  let antes = 0;
  function cuadro(now) { if (!S.anda) return; const dt = Math.min(.1, (now - antes) / 1000); antes = now; S.t += dt * T / (S.tresd ? DUR3 : DUR) * S.vel; if (S.t >= T) { S.t = T; anda(false); } pinta(); if (S.anda) requestAnimationFrame(cuadro); else pinta(true); }
  function anda(v) {
    if (v && S.t >= T) S.t = 0;
    S.anda = v; S.tocado = S.tocado || v; bP.querySelector('path').setAttribute('d', v ? IC.q : IC.p); rotula();
    if (window.VISTA3D) window.VISTA3D.anda(v);
    if (v) { antes = performance.now(); requestAnimationFrame(cuadro); }
  }
  bP.addEventListener('click', () => anda(!S.anda));
  document.querySelectorAll('[data-vel]').forEach(b => b.addEventListener('click', () => { S.vel = +b.dataset.vel; b.parentElement.style.setProperty('--i', [...b.parentElement.children].indexOf(b)); document.querySelectorAll('[data-vel]').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
  $('#sigue').addEventListener('click', () => sigue(!S.sigue));
  addEventListener('keydown', e => { if (e.code === 'Space' && !/^(BUTTON|INPUT|A|SUMMARY)$/.test(e.target.tagName) && !$('#visor')?.open) { e.preventDefault(); anda(!S.anda); } });

  /* ---------- 3D: se descarga solo al pedirlo ---------- */
  const b3 = $('#b3d'), d3 = $('#tresd');
  const guion = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(src)); }; document.head.appendChild(s); });
  b3.addEventListener('click', async () => {
    if (b3.getAttribute('aria-busy') === 'true') return;
    if (S.tresd) { S.tresd = false; d3.hidden = true; b3.querySelector('span').textContent = 'Ver en 3D'; $('#sigue').disabled = false; window.VISTA3D.sal(); mapa?.resize(); pinta(true); return; }
    b3.setAttribute('aria-busy', 'true'); d3.hidden = false; const c = document.createElement('div'); c.className = 'carga'; c.textContent = 'Cargando la vista 3D…'; d3.appendChild(c);
    try {
      if (!window.VISTA3D) await guion('js/vista3d.js' + VER);
      await window.VISTA3D.entra(d3, C, { q: en(S.t) });
      S.tresd = true; b3.querySelector('span').textContent = 'Ver el mapa'; $('#sigue').disabled = true; window.VISTA3D.anda(S.anda); pinta(true);
      aviso(window.VISTA3D.estado.sinEdificios ? 'Los edificios en 3D no están disponibles ahora; se muestra la foto de satélite' : matchMedia('(pointer:coarse)').matches ? 'Pellizca para acercar o alejar la cámara' : 'Gira la rueda para acercar o alejar la cámara', 3400);
    } catch (e) { console.warn(e); d3.hidden = true; aviso('No se ha podido cargar el 3D. Comprueba la conexión y vuelve a intentarlo.', 4200); }
    c.remove(); b3.removeAttribute('aria-busy');
  });

  /* ---------- Fotos con visor a pantalla completa ---------- */
  const fotos = [...document.querySelectorAll('.fotos button')], visor = $('#visor');
  if (fotos.length && visor) {
    let i = 0; const hueco = visor.querySelector('.m'), pie = visor.querySelector('p');
    const pon = n => { i = (n + fotos.length) % fotos.length; const b = fotos[i], v = b.dataset.tipo === 'video', m = document.createElement(v ? 'video' : 'img'); if (v) { m.controls = m.autoplay = m.playsInline = true; } m.src = b.dataset.g; if (!v) m.alt = b.querySelector('img').alt; hueco.replaceChildren(m); pie.textContent = [b.querySelector('img').alt, `${i + 1} de ${fotos.length}`].filter(Boolean).join(', '); };
    fotos.forEach((b, n) => b.addEventListener('click', () => { anda(false); pon(n); visor.showModal(); }));
    visor.querySelector('.x').addEventListener('click', () => visor.close()); visor.querySelector('.a').addEventListener('click', () => pon(i - 1)); visor.querySelector('.s').addEventListener('click', () => pon(i + 1));
    visor.addEventListener('close', () => { hueco.replaceChildren(); fotos[i].focus(); });
    visor.addEventListener('keydown', e => { if (e.key === 'ArrowRight') pon(i + 1); if (e.key === 'ArrowLeft') pon(i - 1); });
    let x0 = null; visor.addEventListener('pointerdown', e => { x0 = e.clientX; }); visor.addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 60) pon(i + (e.clientX < x0 ? 1 : -1)); x0 = null; });
  }

  creaMapa(); dibuja();
  let w0 = caja.clientWidth; new ResizeObserver(() => { if (caja.clientWidth !== w0) { w0 = caja.clientWidth; dibuja(); } }).observe(caja);
  window.__sh = { S, ir, anda, en, tDe, T, D, get mapa() { return mapa; } };   // para comprobaciones desde la consola
})();
