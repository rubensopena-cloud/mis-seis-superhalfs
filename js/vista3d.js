/* Vista 3D con CesiumJS. Se carga solo al pulsar «3D».
   Con clave de Cesium ion: ciudad con edificios (Google). Sin clave: foto de satélite sobre el relieve.
   La cámara va detrás del corredor; rueda o pellizco cambian la distancia y arrastrar la hace girar. */
window.VISTA3D = (() => {
  'use strict';
  const CDN = 'https://cdn.jsdelivr.net/npm/cesium@1.146.0/Build/Cesium/', CFG = window.SH_CONFIG || {}, G2R = Math.PI / 180;
  let edif = null, sinEdificios = false, reloj = 0, C, v, sc, K, modo = 'plano', caja, dentro = false, andando = false, mat, corredor, pos, q = null, rumbo = null, antes = 0, vivo = 0, alto = null, corr = 0, calibrada = false, suave = null;
  const cam = { d: 520, dO: 520, giro: 0, giroO: 0, pit: -28, pitO: -28 }, LIM = [160, 3200];
  const recurso = (tag, at) => new Promise((ok, no) => { const e = document.createElement(tag); Object.assign(e, at); e.onload = ok; e.onerror = () => { e.remove(); no(new Error('No se pudo cargar ' + (at.src || at.href))); }; document.head.appendChild(e); });

  /* Abierta con doble clic (file://) el navegador no deja arrancar los hilos de tipo módulo que usa Cesium y la Tierra no se dibuja.
     Se sustituyen por hilos clásicos que cargan el mismo código. En la web publicada no hace falta y no se toca nada. */
  function hilosLocales() {
    if (location.protocol !== 'file:' || window.Worker.local) return;
    const Nat = window.Worker, crea = URL.createObjectURL.bind(URL), guion = new Map(), tipo = { type: 'application/javascript' };
    const base = crea(new Blob(["const c=[];self.onmessage=e=>{const a=e.data&&e.data.__abre;if(a)import(a).then(()=>c.forEach(x=>self.onmessage(x)));else c.push(e)}"], tipo));
    URL.createObjectURL = b => { const u = crea(b); if (b instanceof Blob && b.size < 400 && /javascript/.test(b.type)) guion.set(u, b); return u; };
    window.Worker = function (u, op) {
      const b = op && op.type === 'module' && guion.get(String(u)); if (!b) return new Nat(u, op);
      const w = new Nat(base); b.text().then(t => { const m = t.match(/import "(.+?)"/); if (m) w.postMessage({ __abre: m[1].includes('://') ? m[1] : CDN + 'Workers/' + m[1].replace('.js', '') + '.js' }); }); return w;
    };
    window.Worker.prototype = Nat.prototype; window.Worker.local = true;
  }
  async function crea(el, carrera) {
    K = carrera; caja = el; hilosLocales();
    if (!window.Cesium) { window.CESIUM_BASE_URL = CDN; await Promise.all([recurso('script', { src: CDN + 'Cesium.js' }), recurso('link', { rel: 'stylesheet', href: CDN + 'Widgets/widgets.css' })]); }
    C = window.Cesium; const clave = (CFG.cesiumToken || '').trim(); if (clave) C.Ion.defaultAccessToken = clave;
    const foto = new C.ImageryLayer(new C.UrlTemplateImageryProvider({ url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', maximumLevel: 19, credit: 'Imágenes © Esri, Maxar, Earthstar Geographics' })); foto.brightness = 1.06; foto.gamma = 1.12;
    v = new C.Viewer(el, { animation: false, timeline: false, baseLayerPicker: false, geocoder: false, homeButton: false, sceneModePicker: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
      requestRenderMode: true, maximumRenderTimeChange: Infinity, msaaSamples: 1,
      baseLayer: foto });
    sc = v.scene; sc.screenSpaceCameraController.enableInputs = false; sc.postProcessStages.fxaa.enabled = true;
    const dpr = window.devicePixelRatio || 1; v.useBrowserRecommendedResolution = false; v.resolutionScale = Math.min(1, 1.5 / dpr);
    sc.globe.maximumScreenSpaceError = 2; sc.globe.showGroundAtmosphere = false; sc.globe.preloadSiblings = true; sc.globe.tileCacheSize = 300; sc.globe.depthTestAgainstTerrain = false;
    const movil = matchMedia('(pointer:coarse)').matches;
    if (clave && CFG.paisaje3D !== 'relieve') {
      try {
        const ts = await C.createGooglePhotorealistic3DTileset({ onlyUsingWithGoogleGeocoder: true }, { showCreditsOnScreen: true, maximumScreenSpaceError: movil ? 32 : 24, cacheBytes: (movil ? 200 : 700) * 1e6, maximumCacheOverflowBytes: (movil ? 150 : 400) * 1e6, cullRequestsWhileMoving: false, foveatedTimeDelay: 0, dynamicScreenSpaceError: true });
        sc.primitives.add(ts); sc.globe.show = false; modo = 'edificios'; edif = ts;
      } catch (e) { sinEdificios = true; console.warn('Edificios 3D no disponibles, se usa el relieve:', e); }
    }
    if (modo !== 'edificios') await ponRelieve();
    // Recorrido pegado al suelo: dorado lo corrido, blanco lo que falta
    // Junto a una fachada la línea teñiría la pared entera: se descarta lo que sale mucho más ancho que la propia línea
    mat = new C.Material({ translucent: true, fabric: { uniforms: { oro: C.Color.fromCssColorString('#E79B27'), borde: C.Color.fromCssColorString('#111C22'), falta: new C.Color(1, 1, 1, .8), hecho: 0 },
      source: 'uniform vec4 oro;uniform vec4 borde;uniform vec4 falta;uniform float hecho;czm_material czm_getMaterial(czm_materialInput m){czm_material r=czm_getDefaultMaterial(m);if(length(vec2(dFdx(m.st.t),dFdy(m.st.t)))<.06/czm_pixelRatio)discard;float e=abs(m.st.t-.5)*2.;if(m.st.s<=hecho){vec4 c=e>.62?borde:oro;r.diffuse=c.rgb;r.alpha=c.a;}else{if(e>.4)discard;r.diffuse=falta.rgb;r.alpha=falta.a;}return r;}' } });
    sc.groundPrimitives.add(new C.GroundPolylinePrimitive({ geometryInstances: new C.GeometryInstance({ geometry: new C.GroundPolylineGeometry({ positions: C.Cartesian3.fromDegreesArray(K.puntos.flatMap(p => [p[1], p[0]])), width: 10 }) }), appearance: new C.PolylineMaterialAppearance({ material: mat, translucent: true }) }));
    acum = [0]; for (let i = 1; i < K.puntos.length; i++) acum.push(acum[i - 1] + metros(K.puntos[i - 1], K.puntos[i]));
    const bb = sc.primitives.add(new C.BillboardCollection({ scene: sc })); pos = new C.Cartesian3();
    corredor = bb.add({ position: C.Cartesian3.fromDegrees(K.puntos[0][1], K.puntos[0][0], 0), image: chapa(), width: 34, height: 34, disableDepthTestDistance: Number.POSITIVE_INFINITY });
    gestos(); sc.preRender.addEventListener(cuadro);
  }
  let acum = [0];
  const metros = (a, b) => Math.hypot((b[1] - a[1]) * Math.cos(a[0] * G2R) * 111320, (b[0] - a[0]) * 110570);
  function chapa() {
    const k = 2, c = document.createElement('canvas'); c.width = c.height = 34 * k; const g = c.getContext('2d'); g.scale(k, k); g.translate(17, 17);
    const disco = (r, col) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = col; g.fill(); };
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 4; g.shadowOffsetY = 1; disco(14, '#fff'); g.shadowColor = 'transparent'; disco(11.6, '#111C22'); disco(7.4, '#E79B27'); return c;
  }
  // Rumbo: hacia donde va la carrera en los próximos 220 m, suavizado para que la cámara no copie cada esquina
  function rumboEn(d) {
    const P = K.puntos, i = (x => { let a = 0, b = P.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (P[m][4] <= x) a = m; else b = m - 1; } return a; }), a = P[i(Math.max(0, d - 90))], b = P[Math.min(P.length - 1, i(d + 220) + 1)];
    return Math.atan2((b[1] - a[1]) * Math.cos(a[0] * G2R), b[0] - a[0]);
  }
  const lerp = (a, b, dt, tau) => a + (b - a) * (1 - Math.exp(-dt / tau));
  function suelo() {
    const c = C.Cartographic.fromDegrees(q.lon, q.lat);
    if (modo === 'relieve') { const h = sc.globe.getHeight(c); return h == null ? alto : h; }
    if (modo === 'edificios') return q.alt + (K.geoide || 45) + corr;
    return 0;
  }
  // Ajuste fino entre la altitud del reloj y el suelo de Google. Siempre fuera del dibujo: medir dentro de un fotograma
  // hace que Cesium dé las teselas por pedidas y no las descargue nunca.
  const muestras = []; let vez = 0;
  function calibra() {
    if (!dentro || !edif || !q || !sc.sampleHeightSupported || (muestras.length >= 9 && ++vez % 5)) return;
    const h = sc.sampleHeight(C.Cartographic.fromDegrees(q.lon, q.lat), [corredor]), d = h == null ? NaN : h - q.alt - (K.geoide || 45);
    if (Math.abs(d) < 60) { muestras.push(d); if (muestras.length > 9) muestras.shift(); corr = muestras.slice().sort((a, b) => a - b)[muestras.length >> 1]; calibrada = true; }
  }
  function cuadro() {
    if (!dentro || !q) return;
    const now = performance.now(); if (antes && andando) vigila(now - antes); const dt = antes ? Math.min(.1, (now - antes) / 1000) : .016; antes = now;
    cam.d = lerp(cam.d, cam.dO, dt, .18); cam.giro = lerp(cam.giro, cam.giroO, dt, .12); cam.pit = lerp(cam.pit, cam.pitO, dt, .12);
    const h = suelo(); if (h != null) alto = alto == null ? h : lerp(alto, h, dt, .35); const H = alto || 0;
    const obj = rumboEn(q.d); if (rumbo == null) rumbo = obj; rumbo += Math.atan2(Math.sin(obj - rumbo), Math.cos(obj - rumbo)) * (1 - Math.exp(-dt / 1.3));
    if (!suave) suave = [q.lat, q.lon]; const salto = metros(suave, [q.lat, q.lon]) > 900; suave = salto ? [q.lat, q.lon] : [lerp(suave[0], q.lat, dt, .22), lerp(suave[1], q.lon, dt, .22)]; if (salto) rumbo = obj;
    C.Cartesian3.fromDegrees(q.lon, q.lat, H + 5, undefined, pos); corredor.position = pos;
    const P = K.puntos, i = q.i, f = i < P.length - 1 && P[i + 1][4] > P[i][4] ? (q.d - P[i][4]) / (P[i + 1][4] - P[i][4]) : 0;
    mat.uniforms.hecho = (acum[i] + ((acum[i + 1] || acum[i]) - acum[i]) * f) / acum[acum.length - 1] + (i >= P.length - 2 && f >= 1 ? .01 : 0);
    v.camera.lookAt(C.Cartesian3.fromDegrees(suave[1], suave[0], H), new C.HeadingPitchRange(rumbo + cam.giro, cam.pit * G2R, cam.d));
    const quieta = Math.abs(cam.d - cam.dO) < .5 && Math.abs(cam.giro - cam.giroO) < .002 && Math.abs(cam.pit - cam.pitO) < .05;
    if (andando || !quieta || now < vivo) requestAnimationFrame(() => dentro && sc.requestRender());
  }
  // Si el equipo va justo, baja la resolución poco a poco. Si bajarla no lo hace ir mejor, el freno es otro: recupera la nitidez y no insiste
  let suma = 0, n = 0, prueba = null, fijo = false;
  function vigila(ms) {
    if (fijo || ms > 250) return; suma += ms; if (++n < 90) return; const m = suma / n; suma = n = 0;
    if (prueba && m > prueba.m * .9) { v.resolutionScale = prueba.r; fijo = true; return; }
    prueba = null; if (m > 21 && v.resolutionScale > .55) { prueba = { m, r: v.resolutionScale }; v.resolutionScale = Math.max(.55, v.resolutionScale * .8); }
  }
  const pide = ms => { vivo = Math.max(vivo, performance.now() + ms); if (dentro) sc.requestRender(); };
  function gestos() {
    const zoom = f => { cam.dO = Math.min(LIM[1], Math.max(LIM[0], cam.dO * f)); pide(600); };
    caja.addEventListener('wheel', e => { e.preventDefault(); const y = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; zoom(Math.exp(Math.max(-300, Math.min(300, y)) * (e.ctrlKey ? .01 : .0012))); }, { passive: false });
    const dedos = new Map(); let sep = 0; caja.style.touchAction = 'none';
    caja.addEventListener('pointerdown', e => { if (e.target.closest('a')) return; dedos.set(e.pointerId, [e.clientX, e.clientY]); try { caja.setPointerCapture(e.pointerId); } catch (x) {} sep = 0; });
    caja.addEventListener('pointermove', e => {
      const p = dedos.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (dedos.size === 2) { const [a, b] = [...dedos.values()], s = Math.hypot(a[0] - b[0], a[1] - b[1]); if (sep) zoom(sep / Math.max(20, s)); sep = s; }
      else { cam.giroO -= dx * .006; cam.pitO = Math.max(-80, Math.min(-10, cam.pitO - dy * .18)); pide(500); }
    });
    ['pointerup', 'pointercancel'].forEach(n => caja.addEventListener(n, e => { dedos.delete(e.pointerId); sep = 0; }));
  }
  async function ponRelieve() {
    if (edif) { sc.primitives.remove(edif); edif = null; } sc.globe.show = true; modo = 'plano'; alto = null;
    try { sc.terrainProvider = await C.ArcGISTiledElevationTerrainProvider.fromUrl('https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer'); modo = 'relieve'; }
    catch (e) { console.warn('Relieve no disponible, se ve la foto en plano:', e); }
  }
  // No se enseña nada hasta que hay suelo dibujado bajo el corredor; si no llega, se avisa en vez de dejar la pantalla negra
  function hayTierra() {
    let t0 = performance.now(), desde = 0;
    const suelo = () => { const c = C.Cartographic.fromDegrees(q.lon, q.lat); return edif ? sc.sampleHeightSupported ? sc.sampleHeight(c, [corredor]) != null : edif.tilesLoaded : sc.globe.getHeight(c) != null; };
    return new Promise((ok, no) => { const mira = async () => {
      const t = performance.now(); if (!desde && suelo()) desde = t;
      if (desde && ((edif || sc.globe).tilesLoaded || t - desde > (edif ? 6000 : 3000))) return ok();
      if (!desde && edif && t - t0 > 14000) { console.warn('Los edificios no llegan (clave, permisos o cupo): se usa el satélite'); sinEdificios = true; await ponRelieve(); t0 = performance.now(); }
      else if (t - t0 > 25000) return desde ? ok() : no(new Error('El terreno no ha llegado'));
      pide(400); setTimeout(mira, 200);
    }; mira(); });
  }
  return {
    async entra(el, carrera, op) {
      if (!v) await crea(el, carrera); q = op.q; dentro = true; antes = 0; v.useDefaultRenderLoop = true; v.resize();
      try { await hayTierra(); } catch (e) { dentro = false; v.useDefaultRenderLoop = false; throw e; }
      calibra(); if (!reloj) reloj = setInterval(calibra, 900); pide(4000);
    },
    sal() { dentro = false; if (v) v.useDefaultRenderLoop = false; },
    pon(p) { q = p; if (dentro) sc.requestRender(); },
    anda(a) { andando = a; pide(1500); },
    get estado() { return { fijo, modo, sinEdificios, dentro, dist: cam.d, res: v && v.resolutionScale, alto, calibrada }; }, get visor() { return v; }
  };
})();
