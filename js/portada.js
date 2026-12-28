/* Portada: la medalla se vuelve de oro ciudad a ciudad en el orden en que corrí, cuelga de su cinta y se puede balancear */
(() => {
  'use strict';
  const { $, globo, hms, calma } = window.SH, raiz = document.documentElement;
  const R = JSON.parse($('#carreras-datos').textContent), paso = $('#paso'), FINAL = paso.textContent;
  const li = [...document.querySelectorAll('.ciudades li')], med = $('#medalla'), sect = R.map(c => med.querySelector(`[data-c="${c.slug}"]`)), centro = med.querySelector('[data-c=centro]'), luz = med.querySelector('.brillo i');

  /* ---------- Péndulo: muelle con el peso de la medalla. Se calcula siempre desde el ángulo y la velocidad que tiene en ese momento ---------- */
  const W2 = (2 * Math.PI / 1.15) ** 2, AM = 2 * .17 * (2 * Math.PI / 1.15), TOPE = 24;   // va y viene en 1,15 s y se para sola en unos 4 s
  let ang = 0, vel = 0, cae = 0, vcae = 0, cogida = null, vivo = false, antes = 0;
  const goma = x => { const s = Math.sign(x), e = Math.abs(x) - TOPE; return e <= 0 ? x : s * (TOPE + e * 14 * .55 / (14 + .55 * e)); };
  function dibuja() { med.style.transform = `translateY(${cae.toFixed(2)}%) rotate(${ang.toFixed(3)}deg)`; luz.style.setProperty('--luz', `${Math.max(-60, Math.min(60, -45 + ang * -5.5)).toFixed(2)}%`); }
  function cuadro(now) {
    let dt = Math.min(.05, (now - antes) / 1000); antes = now;
    while (dt > 0) { const h = Math.min(dt, .004); dt -= h; if (!cogida) { vel += (-W2 * Math.sin(ang * Math.PI / 180) * 180 / Math.PI - AM * vel) * h; ang += vel * h; } vcae += (-210 * cae - 23 * vcae) * h; cae += vcae * h; }
    dibuja();
    if (cogida || Math.abs(ang) > .03 || Math.abs(vel) > .2 || Math.abs(cae) > .05 || Math.abs(vcae) > .1) requestAnimationFrame(cuadro); else { ang = vel = cae = vcae = 0; dibuja(); vivo = false; }
  }
  const mueve = () => { if (!vivo && !calma.matches) { vivo = true; antes = performance.now(); requestAnimationFrame(cuadro); } };
  const empuja = v => { vel += v; mueve(); };
  // Qué ciudad hay bajo el dedo: se deshace el giro y se mira el ángulo desde el centro del disco
  const [piv, gx, gy, gr, gr0] = med.dataset.g.split(' ').map(v => v / 100), ORDEN = ['praga', 'lisboa', 'valencia', 'cardiff', 'copenhague', 'berlin'];
  function ciudadEn(e) {
    const q = med.parentElement.getBoundingClientRect(), w = med.offsetWidth, h = med.offsetHeight, a = -ang * Math.PI / 180, dx = e.clientX - (q.left + q.width / 2 + (piv - gx) * w), dy = e.clientY - (q.top + med.offsetTop);
    const x = dx * Math.cos(a) - dy * Math.sin(a) + (piv - gx) * w, y = dx * Math.sin(a) + dy * Math.cos(a) - gy * h, d = Math.hypot(x, y); if (d > gr * w || d < gr0 * w) return null;
    const s = ORDEN[Math.floor(((Math.atan2(-y, x) * 180 / Math.PI + 390) % 360) / 60)]; return R.find(c => c.slug === s);
  }
  const angulo = e => { const q = med.parentElement.getBoundingClientRect(); return -Math.atan2(e.clientX - (q.left + q.width / 2), Math.max(90, e.clientY - q.top)) * 180 / Math.PI; };
  med.addEventListener('pointerdown', e => { if (e.button) return; med.setPointerCapture(e.pointerId); const p = ciudadEn(e); cogida = { id: e.pointerId, a0: angulo(e) - ang, x: e.clientX, y: e.clientY, h: [[e.timeStamp, ang]], lejos: false, placa: p }; vel = 0; if (p) sect[R.indexOf(p)].classList.add('cerca'); mueve(); });
  med.addEventListener('pointermove', e => {
    if (!cogida || e.pointerId !== cogida.id) return;
    if (!cogida.lejos && Math.hypot(e.clientX - cogida.x, e.clientY - cogida.y) > 8) { cogida.lejos = true; sect.forEach(p => p.classList.remove('cerca')); }
    if (cogida.lejos && !calma.matches) { ang = goma(angulo(e) - cogida.a0); cogida.h.push([e.timeStamp, ang]); if (cogida.h.length > 6) cogida.h.shift(); }
  });
  function suelta(e) {
    if (!cogida || e.pointerId !== cogida.id) return; const c = cogida; cogida = null; sect.forEach(p => p.classList.remove('cerca'));
    const [t0, a0] = c.h[0], [t1, a1] = c.h[c.h.length - 1]; vel = c.lejos && t1 > t0 && e.timeStamp - t1 < 80 ? Math.max(-420, Math.min(420, (a1 - a0) / (t1 - t0) * 1000)) : 0; mueve();   // sigue con la velocidad del dedo
    if (e.type === 'pointerup' && !c.lejos && c.placa) { const d = document.getElementById(c.placa.slug), a = d.querySelector('a.pild'); if (a) location.href = a.href; else d.scrollIntoView({ behavior: calma.matches ? 'auto' : 'smooth' }); }
  }
  med.addEventListener('pointerup', suelta); med.addEventListener('pointercancel', suelta); med.addEventListener('dragstart', e => e.preventDefault());
  li.forEach((l, i) => { const v = s => () => sect[i].classList.toggle('cerca', s); l.addEventListener('pointerenter', v(true)); l.addEventListener('pointerleave', v(false)); l.addEventListener('focusin', v(true)); l.addEventListener('focusout', v(false)); });

  /* ---------- Apertura ---------- */
  let reloj = [], abierta = false;
  function acaba() {
    if (abierta) return; abierta = true; reloj.forEach(clearTimeout);
    raiz.classList.remove('abre'); li.concat(sect, centro).forEach(e => e.classList.remove('on')); paso.textContent = FINAL;
    ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(e => removeEventListener(e, acaba, true));
  }
  if (raiz.classList.contains('abre')) {
    if (calma.matches || document.hidden) acaba();
    else {
      ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(e => addEventListener(e, acaba, { capture: true, passive: true }));   // cualquier gesto se la salta
      paso.textContent = ''; cae = -105; vcae = 0; ang = 5; dibuja(); mueve();
      const cuando = [850, 1350, 1850, 2350, 2850, 3850];   // la pausa antes de Berlín son los año y medio que tardé en cerrarla
      R.forEach((c, i) => reloj.push(setTimeout(() => { li[i].classList.add('on'); sect[i].classList.add('on'); if (i === 5) centro.classList.add('on'); paso.textContent = `${c.ciudad}, ${c.mes}: ${hms(c.t)}`; setTimeout(() => empuja((i % 2 ? 1 : -1) * (i === 5 ? 46 : 20)), 60); }, cuando[i])));   // cada ciudad da su empujón a la medalla
      reloj.push(setTimeout(acaba, 5700));
    }
  }

  // Evolución: un punto por carrera, en orden; más abajo es más rápido
  const g = $('#evolucion');
  function pinta() {
    const W = g.clientWidth, movil = W < 620, H = movil ? 270 : 320, l = movil ? 46 : 58, r = movil ? 26 : 46, a = 34, b = 58;
    const y0 = 5130, y1 = 7200, X = i => l + (W - l - r) * i / (R.length - 1), Y = s => a + (H - a - b) * (1 - (s - y0) / (y1 - y0));
    const NS = 'http://www.w3.org/2000/svg', el = (n, at, t) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); if (t != null) e.textContent = t; return e; };
    const s = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': 'Tiempo de cada carrera: ' + R.map(c => `${c.ciudad} ${hms(c.t)}`).join(', ') });
    [5400, 6000, 6600, 7200].forEach(v => { s.append(el('line', { class: 'reja', x1: l - 14, x2: W, y1: Y(v), y2: Y(v) }), el('text', { x: 0, y: Y(v) + 5 }, hms(v).slice(0, 4))); });
    s.append(el('path', { class: 'lin', d: 'M' + R.map((c, i) => `${X(i)} ${Y(c.t)}`).join('L') }));
    R.forEach((c, i) => {
      const an = i === 0 ? 'start' : i === R.length - 1 ? 'end' : 'middle', dx = i === 0 ? -8 : i === R.length - 1 ? 8 : 0, y = Y(c.t);
      const arriba = !((i === 0 || R[i - 1].t > c.t) && (i === R.length - 1 || R[i + 1].t > c.t));   // el rótulo, por el lado libre de la línea
      const gr = el('g', { tabindex: 0, role: 'img', 'aria-label': `${c.ciudad}, ${c.fecha}: ${hms(c.t)}, a ${c.ritmo} por kilómetro` });
      gr.append(el('circle', { cx: X(i), cy: y, r: 26, fill: 'transparent' }), el('circle', { class: 'pt' + (i === R.length - 1 ? ' ult' : ''), cx: X(i), cy: y, r: 7 }),
        el('text', { class: 'v', x: X(i) + dx, y: arriba ? y - 17 : y + 31, 'text-anchor': an }, hms(c.t)),
        el('text', { class: 'n', x: X(i) + dx, y: H - 24, 'text-anchor': an }, movil && c.corto ? c.corto : c.ciudad), el('text', { x: X(i) + dx, y: H - 5, 'text-anchor': an }, movil ? c.mesc : c.mes));
      const ver = () => { const q = gr.children[1].getBoundingClientRect(); globo.pon(q.left + q.width / 2, q.top, `${c.ritmo} por kilómetro`, c.fecha); };
      gr.addEventListener('pointerenter', ver); gr.addEventListener('focus', ver); gr.addEventListener('pointerleave', globo.quita); gr.addEventListener('blur', globo.quita);
      s.append(gr);
    });
    g.replaceChildren(s);
  }
  pinta(); let w0 = g.clientWidth; new ResizeObserver(() => { if (g.clientWidth !== w0) { w0 = g.clientWidth; pinta(); } }).observe(g);
})();
