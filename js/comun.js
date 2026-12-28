/* Utilidades compartidas por todas las páginas */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  let tAviso;
  function aviso(txt, ms = 2600) {
    let a = $('#aviso'); if (!a) { a = document.createElement('div'); a.id = 'aviso'; a.setAttribute('role', 'status'); document.body.appendChild(a); }
    a.textContent = txt; requestAnimationFrame(() => a.classList.add('ver')); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('ver'), ms);
  }
  async function comparte() {
    const url = location.href.split('#')[0], datos = { title: document.title, url };
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share(datos); } catch (e) {} return; }
    try { await navigator.clipboard.writeText(url); aviso('Enlace copiado'); }
    catch (e) { prompt('Copia el enlace:', url); }
  }
  document.querySelectorAll('[data-comparte]').forEach(b => b.addEventListener('click', comparte));
  // Globo de datos de las gráficas: valor primero, detalle después (texto plano, nunca HTML)
  const globo = {
    pon(x, y, valor, detalle) {
      let g = $('#globo'); if (!g) { g = document.createElement('div'); g.id = 'globo'; g.setAttribute('aria-hidden', 'true'); g.append(document.createElement('b'), document.createElement('span')); document.body.appendChild(g); }
      g.children[0].textContent = valor;  g.children[1].textContent = detalle; g.classList.add('ver');
      const w = g.offsetWidth, h = g.offsetHeight; g.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; g.style.top = (y - h - 12 < 8 ? y + 18 : y - h - 12) + 'px';
    },
    quita() { const g = $('#globo'); if (g) g.classList.remove('ver'); }
  };
  const hms = s => { s = Math.round(s); return `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const ms = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const num = (v, d = 0) => v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
  window.SH = { $, aviso, globo, hms, ms, num, calma: matchMedia('(prefers-reduced-motion: reduce)') };
  // Sin cobertura: la página, el mapa y las fotos ya vistos quedan guardados (solo en la web publicada)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /[?&]sw=1/.test(location.search))) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
