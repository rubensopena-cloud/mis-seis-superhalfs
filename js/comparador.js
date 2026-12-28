/* Las seis carreras sobre los mismos 21,0975 km: todas salen a la vez y las mueve un único reloj */
(() => {
  'use strict';
  const { $, globo, hms, ms, num } = window.SH, D = 21.0975, C = window.SEIS.c, AD = window.SEIS.ad, TM = Math.max(...C.map(c => c.t)), DUR = 60, B = C.find(c => c.slug === 'berlin');
  const S = { t: 0, anda: false, vel: 1 };
  const kmH = i => i < 211 ? i / 10 : D;
  // Kilómetro en un instante, e instante en un kilómetro (h guarda el tiempo cada 100 m)
  function km(c, t) { if (t >= c.t) return D; let a = 0, b = c.h.length - 1; while (a < b - 1) { const m = (a + b) >> 1; if (c.h[m] <= t) a = m; else b = m; } const f = c.h[b] > c.h[a] ? (t - c.h[a]) / (c.h[b] - c.h[a]) : 0; return kmH(a) + (kmH(b) - kmH(a)) * f; }
  function tEn(c, k) { if (k >= D) return c.t; const i = Math.min(210, Math.floor(k * 10)), a = kmH(i), b = kmH(i + 1); return c.h[i] + (c.h[i + 1] - c.h[i]) * (k - a) / (b - a); }

  const V = C.map(c => { const li = $(`[data-c="${c.slug}"]`); return { c, li, pista: li.querySelector('.pista'), hecho: li.querySelector('.hecho'), bola: li.querySelector('.bola'), dif: li.querySelector('.dif b'), sub: li.querySelector('.dif small') }; });
  const rango = $('#barra'), narra = $('#narra'), reloj = $('#reloj'); let ancho = 0, ult = 0;
  const mide = () => { ancho = V[0].pista.clientWidth; };

  function relato(E) {
    if (S.t <= 0) return 'Las seis esperan en la salida.';
    if (S.t >= TM) { const o = [...C].sort((a, b) => a.t - b.t), s = TM - o[0].t; return `${o[0].ciudad} gana. ${o[5].ciudad} llega ${Math.floor(s / 60)} minutos y ${s % 60} segundos después.`; }
    const a = [...AD].reverse().find(x => S.t >= x.t && S.t < x.t + 330); if (a) return `Km ${num(a.km, 1)}: ${a.g} adelanta a ${a.p}.`;
    const ll = E.filter(e => e.k >= D).sort((x, y) => y.c.t - x.c.t); if (ll.length && S.t - ll[0].c.t < 200) return `${ll[0].c.ciudad} cruza la meta en ${hms(ll[0].c.t)}.`;
    const o = [...E].sort((x, y) => y.k - x.k), l = o[0], z = o[5]; return l.k >= D ? ll.length === 5 ? `Solo queda ${z.c.ciudad}, por el kilómetro ${num(z.k, 1)}.` : `Quedan ${6 - ll.length} en carrera. ${z.c.ciudad} va por el kilómetro ${num(z.k, 1)}.` : `${l.c.ciudad} va por el kilómetro ${num(l.k, 1)} y ${z.c.ciudad}, por el ${num(z.k, 1)}.`;
  }
  function pinta(ya) {
    const E = V.map(v => ({ c: v.c, k: km(v.c, S.t) })), max = Math.max(...E.map(e => e.k)), lider = S.t > 0 ? (max >= D ? C.reduce((a, b) => b.t < a.t ? b : a) : E.find(e => e.k === max).c) : null;
    V.forEach((v, i) => { const f = E[i].k / D; v.bola.style.transform = `translateX(${(f * ancho).toFixed(2)}px)`; v.hecho.style.transform = `scaleX(${f.toFixed(5)})`; });
    const now = performance.now(); if (!ya && now - ult < 60) return; ult = now;
    V.forEach((v, i) => {
      const e = E[i], fin = e.k >= D, li = v.li.classList; li.toggle('lider', v.c === lider); li.toggle('llego', fin);
      const g = lider ? Math.max(0, S.t - tEn(lider, e.k)) : 0;
      v.dif.textContent = fin ? hms(v.c.t) : !lider ? '0:00' : v.c === lider ? 'Primera' : '+' + ms(g);
      v.sub.textContent = fin ? (v.c === lider ? 'la más rápida' : '+' + ms(v.c.t - lider.t)) : S.t > 0 ? `km ${num(e.k, 1)}` : '';
    });
    reloj.textContent = hms(S.t); const r = relato(E); if (r !== narra.textContent) narra.textContent = r;
    rango.value = S.t; rango.style.setProperty('--p', (S.t / TM * 100).toFixed(2) + '%'); rango.setAttribute('aria-valuetext', `${hms(S.t)} de carrera`); puntos(E);
  }

  /* ---------- Reproducción ---------- */
  const bP = $('#play'), IC = { p: 'M8 5v14l11-7z', q: 'M7 5h4v14H7zM13 5h4v14h-4z' }; let antes = 0;
  const rotula = () => { bP.querySelector('path').setAttribute('d', S.anda ? IC.q : IC.p); bP.querySelector('span').textContent = S.anda ? 'Pausa' : S.t >= TM ? 'Ver otra vez' : S.t > 0 ? 'Reanudar' : 'Dar la salida'; };
  function cuadro(now) { if (!S.anda) return; S.t += Math.min(.1, (now - antes) / 1000) * TM / DUR * S.vel; antes = now; if (S.t >= TM) { S.t = TM; S.anda = false; rotula(); } pinta(!S.anda); if (S.anda) requestAnimationFrame(cuadro); }
  function anda(v) { if (v && S.t >= TM) S.t = 0; S.anda = v; rotula(); if (v) { antes = performance.now(); requestAnimationFrame(cuadro); } }
  function ir(t) { S.t = Math.max(0, Math.min(TM, t)); rotula(); pinta(true); }
  bP.addEventListener('click', () => anda(!S.anda)); rango.addEventListener('input', () => ir(+rango.value));
  document.querySelectorAll('[data-vel]').forEach((b, i, L) => b.addEventListener('click', () => { S.vel = +b.dataset.vel; b.parentElement.style.setProperty('--i', i); L.forEach(x => x.setAttribute('aria-pressed', x === b)); }));
  addEventListener('keydown', e => { if (e.code === 'Space' && !/^(BUTTON|INPUT|A|SUMMARY)$/.test(e.target.tagName)) { e.preventDefault(); anda(!S.anda); } });

  /* ---------- Diferencia con Berlín, kilómetro a kilómetro ---------- */
  const caja = $('#difs'), NS = 'http://www.w3.org/2000/svg'; let G = null;
  const el = (n, at, t) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); if (t != null) e.textContent = t; return e; };
  function dibuja() {
    const W = caja.clientWidth, m = W < 620, H = m ? 350 : 430, l = m ? 34 : 52, r = m ? 84 : 168, a = 26, b = 34, yM = 23 * 60, X = k => l + (W - l - r) * k / D, Y = s => a + (H - a - b) * s / yM;
    const s = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': 'Diferencia en meta con Berlín: ' + C.filter(c => c !== B).map(c => `${c.ciudad}, ${ms(c.t - B.t)}`).join('; ') });
    [0, 5, 10, 15, 20].forEach(v => s.append(el('line', { class: 'reja', x1: l, x2: W - r, y1: Y(v * 60), y2: Y(v * 60) }), el('text', { x: 0, y: Y(v * 60) + 5 }, v ? `${v}${m ? '' : ' min'}` : '0')));
    [0, 5, 10, 15, 20].forEach(k => s.append(el('text', { x: X(k), y: H - 6, 'text-anchor': k ? 'middle' : 'start' }, k ? String(k) : 'km 0')));
    const pts = C.map(c => {
      const d = 'M' + c.h.map((t, i) => `${X(kmH(i)).toFixed(1)} ${Y(Math.max(0, t - B.h[i])).toFixed(1)}`).join('L'), cl = c === B ? ' b0' : ''; s.append(el('path', { class: 'l' + cl, d }));
      const n = el('text', { class: 'n', x: W - r + 14, y: Y(c.t - B.t) + 5 }, m ? c.corto : c.ciudad); if (!m) n.append(el('tspan', { class: 'g', dx: 7 }, c === B ? hms(c.t) : '+' + ms(c.t - B.t))); s.append(n); return null;
    });
    const guia = el('line', { class: 'guia', y1: a, y2: H - b, x1: 0, x2: 0, visibility: 'hidden' }); s.append(guia);
    const pt = C.map(c => { const e = el('circle', { class: 'p' + (c === B ? ' b0' : ''), r: 6.5, cx: X(0), cy: Y(0) }); s.append(e); return e; });
    caja.replaceChildren(s); G = { X, Y, W, l, r, guia, pt }; pinta(true);
  }
  function puntos(E) { if (!G) return; E.forEach((e, i) => { const y = e.c === B ? 0 : Math.max(0, tEn(e.c, e.k) - tEn(B, e.k)); G.pt[i].setAttribute('cx', G.X(e.k)); G.pt[i].setAttribute('cy', G.Y(y)); }); }
  caja.addEventListener('pointermove', e => {
    if (!G) return; const q = caja.getBoundingClientRect(), k = Math.max(0, Math.min(D, (e.clientX - q.left - G.l) / (G.W - G.l - G.r) * D)); G.guia.setAttribute('visibility', 'visible'); G.guia.setAttribute('x1', G.X(k)); G.guia.setAttribute('x2', G.X(k));
    const f = C.filter(c => c !== B).map(c => [c.ciudad, tEn(c, k) - tEn(B, k)]).sort((a, b) => a[1] - b[1]); globo.pon(q.left + G.X(k), q.top + 34, `Kilómetro ${num(k, 1)}`, f.map(([n, s]) => `${s < 0 ? '−' : '+'}${ms(Math.abs(s))}  ${n}`).join('\n'));
  });
  const fuera = () => { globo.quita(); if (G) G.guia.setAttribute('visibility', 'hidden'); }; caja.addEventListener('pointerleave', fuera); caja.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') setTimeout(fuera, 1600); });

  mide(); dibuja(); let w0 = caja.clientWidth; new ResizeObserver(() => { mide(); if (caja.clientWidth !== w0) { w0 = caja.clientWidth; dibuja(); } else pinta(true); }).observe(caja);
  window.__cmp = { S, ir, anda, km, tEn, TM, C };
})();
