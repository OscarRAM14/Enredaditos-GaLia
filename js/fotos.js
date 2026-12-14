/* =====================================================================
   Enredaditos GaLia · fotos: editor (recortar, girar, luz) y galerías
   Las fotos del catálogo salen cuadradas de 1080 × 1080 px.
   El logo (opcional) se pone encima en la posición que elija Elena.
   ===================================================================== */
const FOTO_SALIDA = 1080;
const fotosDe = m => (m && Array.isArray(m.fotos) && m.fotos.length) ? m.fotos.slice() : (m && m.foto_url ? [m.foto_url] : []);

/* Fotos HEIC/HEIF: formato de Samsung y iPhone que Chrome no abre. Se convierten con heic2any (se descarga solo si hace falta) */
const esHeic = f => /hei[cf]/i.test(f.type || '') || /\.hei[cf]$/i.test(f.name || '');
async function heicAJpg(file){
  if (!window.heic2any) await cargarScript('https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js');
  const r = await heic2any({ blob:file, toType:'image/jpeg', quality:0.9 });
  return Array.isArray(r) ? r[0] : r;
}

/* Abre el selector de archivos del celular (cámara o galería) */
function elegirFotos(multiple=false){
  return new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; if (multiple) inp.multiple = true;
    inp.style.display = 'none'; document.body.appendChild(inp);
    inp.onchange = () => { const fs = [...inp.files]; inp.remove(); res(fs); };
    inp.click();
  });
}

/* Logo encima de la foto: estilos, posiciones y preferencia recordada */
const SELLOS = { no:['Sin logo',null], circulo:['Círculo','img/logo.png'], nombre:['Con nombre','img/sello-horizontal.png'] };
const POSICIONES = [['ai','↖','arriba izquierda'],['ac','↑','arriba al centro'],['ad','↗','arriba derecha'],
                    ['ci','←','centro izquierda'],['cc','•','al centro'],['cd','→','centro derecha'],
                    ['bi','↙','abajo izquierda'],['bc','↓','abajo al centro'],['bd','↘','abajo derecha']];
const MARCA_DEF = { estilo:'no', pos:'bd', tam:24, opa:90 };
const _imgSello = {};
function cargarSello(estilo){
  const src = SELLOS[estilo] && SELLOS[estilo][1]; if (!src) return Promise.resolve(null);
  if (_imgSello[estilo]) return Promise.resolve(_imgSello[estilo]);
  return new Promise(res => { const im = new Image(); im.onload = () => { _imgSello[estilo] = im; res(im); }; im.onerror = () => res(null); im.src = src; });
}
/* Dibuja el logo sobre un lienzo cuadrado de lado "size" */
function dibujarSello(g, size, marca, img){
  if (!img || marca.estilo === 'no') return;
  const ancho = size * (marca.estilo === 'nombre' ? marca.tam * 1.9 : marca.tam) / 100;
  const alto = ancho * img.naturalHeight / img.naturalWidth;
  const m = size * 0.035;
  const fila = marca.pos[0], col = marca.pos[1];
  const x = col === 'i' ? m : col === 'd' ? size - ancho - m : (size - ancho) / 2;
  const y = fila === 'a' ? m : fila === 'b' ? size - alto - m : (size - alto) / 2;
  g.save(); g.globalAlpha = marca.opa / 100;
  g.shadowColor = 'rgba(0,0,0,.18)'; g.shadowBlur = size * 0.01; g.shadowOffsetY = size * 0.003;
  g.drawImage(img, x, y, ancho, alto); g.restore();
}

/* ---------- Quitar fondo ----------
   IA: modelo U²-Net pequeño (u2netp, 4.6 MB, licencia Apache-2.0) corriendo en el celular con onnxruntime-web.
   Si no carga (sin internet), se usa un método simple que funciona con fondos lisos. */
const ORT_CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
const FONDOS = { original:['Original',null], blanco:['Blanco','#FFFFFF'], oscuro:['Oscuro','#1E1B24'] };
let _sesionFondo = null;
async function sesionFondo(){
  if (_sesionFondo) return _sesionFondo;
  if (!window.ort) await cargarScript(ORT_CDN + 'ort.min.js');
  ort.env.wasm.wasmPaths = ORT_CDN; ort.env.wasm.numThreads = 1;
  _sesionFondo = await ort.InferenceSession.create('modelos/u2netp.onnx', { executionProviders:['wasm'] });
  return _sesionFondo;
}
/* Devuelve un lienzo 320×320 en grises: blanco = pieza, negro = fondo */
async function mascaraIA(src){
  const N = 320, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N); const px = d.data;
  let mx = 1; for (let i = 0; i < px.length; i += 4) mx = Math.max(mx, px[i], px[i+1], px[i+2]);
  const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225], t = new Float32Array(3 * N * N);
  for (let i = 0, j = 0; i < px.length; i += 4, j++) for (let k = 0; k < 3; k++) t[k*N*N + j] = (px[i+k] / mx - mean[k]) / std[k];
  const ses = await sesionFondo();
  const out = await ses.run({ [ses.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, N, N]) });
  const m = out[ses.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity; for (const v of m){ if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let j = 0; j < N*N; j++){ const v = Math.round((m[j] - lo) / Math.max(1e-6, hi - lo) * 255); px[j*4] = px[j*4+1] = px[j*4+2] = v; px[j*4+3] = 255; }
  g.putImageData(d, 0, 0); return c;
}
/* Método simple: rellena desde las orillas todo lo que se parece al color del fondo */
function mascaraSimple(src){
  const N = 320, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'); g.drawImage(src, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N), px = d.data;
  const orilla = []; for (let i = 0; i < N; i++) orilla.push(i, (N-1)*N + i, i*N, i*N + N-1);
  let r = 0, gg = 0, b = 0; orilla.forEach(j => { r += px[j*4]; gg += px[j*4+1]; b += px[j*4+2]; }); r /= orilla.length; gg /= orilla.length; b /= orilla.length;
  const dist = j => Math.hypot(px[j*4] - r, px[j*4+1] - gg, px[j*4+2] - b);
  const fondo = new Uint8Array(N*N), cola = []; const TOL = 60;
  orilla.forEach(j => { if (!fondo[j] && dist(j) < TOL){ fondo[j] = 1; cola.push(j); } });
  while (cola.length){ const j = cola.pop(), x = j % N, y = (j / N) | 0;
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx = x+dx, ny = y+dy; if (nx<0||ny<0||nx>=N||ny>=N) continue; const k = ny*N+nx;
      if (!fondo[k] && Math.hypot(px[k*4]-px[j*4], px[k*4+1]-px[j*4+1], px[k*4+2]-px[j*4+2]) < 18 && dist(k) < TOL*1.6){ fondo[k] = 1; cola.push(k); } } }
  for (let j = 0; j < N*N; j++){ const v = fondo[j] ? 0 : 255; px[j*4] = px[j*4+1] = px[j*4+2] = v; px[j*4+3] = 255; }
  g.putImageData(d, 0, 0);
  const s2 = document.createElement('canvas'); s2.width = s2.height = N; const g2 = s2.getContext('2d'); g2.filter = 'blur(1.5px)'; g2.drawImage(c, 0, 0);
  return (g2.filter === 'blur(1.5px)') ? s2 : c;
}
/* Recorta la foto con la máscara. ajuste: −40 (quita menos) … +40 (quita más) */
function recortar(src, mascara, ajuste=0){
  const W = src.width || src.naturalWidth, H = src.height || src.naturalHeight;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.drawImage(src, 0, 0, W, H); const d = g.getImageData(0, 0, W, H);
  const mc = document.createElement('canvas'); mc.width = W; mc.height = H; const mg = mc.getContext('2d');
  mg.imageSmoothingQuality = 'high'; mg.drawImage(mascara, 0, 0, W, H); const m = mg.getImageData(0, 0, W, H).data;
  const centro = 0.5 + ajuste / 100, ancho = 0.16, lo = centro - ancho/2;
  for (let i = 3; i < d.data.length; i += 4){ const a = (m[i-3] / 255 - lo) / ancho; d.data[i] = a <= 0 ? 0 : a >= 1 ? 255 : Math.round(a * 255); }
  g.putImageData(d, 0, 0); return c;
}

/* Editor: devuelve un Blob JPEG cuadrado, o null si se cancela */
function editarFoto(fuente, { titulo='Ajusta tu foto', paso='' } = {}){
  return new Promise(async resolve => {
    const abrir = u => new Promise((ok, err) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => err(new Error('No se pudo abrir la foto')); im.src = u; });
    let url = fuente instanceof Blob ? URL.createObjectURL(fuente) : fuente, img;
    try {
      if (fuente instanceof Blob && esHeic(fuente)) throw new Error('heic');
      img = await abrir(url);
    } catch(e){
      // Fotos HEIC/HEIF (Samsung, iPhone): se convierten a JPG dentro del celular
      if (!(fuente instanceof Blob)){ toast('⚠️ No se pudo abrir la foto', 3500); return resolve(null); }
      try {
        toast('Convirtiendo la foto a JPG…', 4000);
        const jpg = await heicAJpg(fuente); URL.revokeObjectURL(url); url = URL.createObjectURL(jpg); img = await abrir(url);
      } catch(e2){
        console.warn(e2);
        modal(`<h2>No se pudo abrir esa foto</h2><p>Parece que está en formato <b>HEIC</b> y este celular no pudo convertirla.</p>
          <p><b>Cómo arreglarlo:</b></p><ul><li>Samsung: Cámara → ⚙️ Ajustes → <b>Formatos de imagen</b> → apaga "Fotos HEIF".</li>
          <li>iPhone: Ajustes → Cámara → Formatos → <b>Más compatible</b>.</li>
          <li>O envíate la foto por WhatsApp y súbela desde ahí: WhatsApp la convierte a JPG.</li></ul>
          <button class="btn full" onclick="closeModal()">Entendido</button>`);
        return resolve(null);
      }
    }
    // Fotos enormes del celular: se reducen para que el editor vaya fluido
    let src = img; const w0 = img.naturalWidth || 1080, h0 = img.naturalHeight || 1080; const big = Math.max(w0, h0);
    if (big > 2400){ const k = 2400 / big; const c = document.createElement('canvas'); c.width = Math.round(w0*k); c.height = Math.round(h0*k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); src = c; }
    const W = src.width || w0, H = src.height || h0;
    const st = { rot:0, zoom:1, ox:0, oy:0, bri:100, con:100, sat:100 };
    const marca = { ...MARCA_DEF, ...store.json('marca_agua', {}) };
    const fondo = { modo:'original', ajuste:0, sombra:true, ...store.json('fondo_foto', {}) };
    let mascara = null, recorte = null, metodo = '';
    let sello = await cargarSello(marca.estilo);
    const capa = document.createElement('div'); capa.className = 'modal-bg'; capa.style.zIndex = 80;
    capa.innerHTML = `<div class="modal" style="max-width:560px">
      <div class="row between"><h2 style="margin:0">${esc(titulo)}</h2><span class="muted mini">${esc(paso)}</span></div>
      <p class="muted mini" style="margin:4px 0 8px">Arrastra para acomodar · pellizca o usa "Acercar" · así se verá en el catálogo</p>
      <div class="editor-wrap"><div class="cv-fondo"></div><canvas class="cv-foto" width="720" height="720"></canvas><canvas class="cv-sello" width="720" height="720"></canvas><div class="guia"></div></div>
      <div class="chips" style="margin:10px 0 0"><button type="button" class="chip on" data-tab="foto">📷 Foto</button><button type="button" class="chip" data-tab="fondo">✂️ Fondo</button><button type="button" class="chip" data-tab="logo">🏷️ Logo</button></div>
      <div data-panel="foto">
        <div class="grid3" style="margin-top:4px"><button type="button" class="btn chico sec" data-a="izq">⟲ Girar</button><button type="button" class="btn chico sec" data-a="der">⟳ Girar</button><button type="button" class="btn chico sec" data-a="reset">↺ Original</button></div>
        <label class="f">🔍 Acercar</label><input type="range" min="1" max="4" step="0.01" value="1" data-k="zoom">
        <label class="f">☀️ Brillo</label><input type="range" min="60" max="150" step="1" value="100" data-k="bri">
        <label class="f">◐ Contraste</label><input type="range" min="60" max="150" step="1" value="100" data-k="con">
        <label class="f">🎨 Color</label><input type="range" min="0" max="180" step="1" value="100" data-k="sat">
      </div>
      <div data-panel="fondo" style="display:none">
        <label class="f">Fondo</label>
        <div class="fr" style="margin-top:0">${Object.entries(FONDOS).map(([k,v]) => `<button type="button" class="chip ${k===fondo.modo?'on':''}" data-fondo="${k}">${k==='blanco'?'⬜ ':k==='oscuro'?'⬛ ':''}${v[0]}</button>`).join('')}</div>
        <p class="muted mini estado-fondo" style="min-height:1.4em"></p>
        <div class="fondo-opc" ${fondo.modo==='original'?'style="display:none"':''}>
          <label class="f">Ajustar borde</label>
          <input type="range" min="-35" max="35" step="1" value="${fondo.ajuste}" data-f="ajuste">
          <div class="row between muted mini"><span>← deja más</span><span>quita más →</span></div>
          <label class="check"><input type="checkbox" data-f="sombra" ${fondo.sombra?'checked':''}> Sombra suave debajo de la pieza</label>
          <label class="f">¿Quedó algo de más o faltó un pedacito?</label>
          <div class="fr" style="margin-top:0"><button type="button" class="chip on" data-h="mover">✋ Mover</button><button type="button" class="chip" data-h="borrar">🧽 Borrar</button><button type="button" class="chip" data-h="recuperar">🖌️ Recuperar</button><button type="button" class="chip" data-a="deshacer">↶ Deshacer</button></div>
          <div class="pincel-opc" style="display:none"><label class="f">Tamaño del pincel</label><input type="range" min="2" max="16" step="1" value="6" data-pincel="tam">
            <p class="muted mini">Pinta con el dedo sobre la foto. Para acomodar la foto, vuelve a ✋ Mover. Tip: acerca la foto para pintar detalles.</p></div>
          <p class="muted mini">Si mueves "Ajustar borde" después de pintar, se reinicia lo pintado.</p>
        </div>
        <p class="muted mini">Funciona mejor con la pieza completa y un fondo distinto a sus colores.</p>
      </div>
      <div data-panel="logo" style="display:none">
        <label class="f">Estilo</label>
        <div class="fr" style="margin-top:0">${Object.entries(SELLOS).map(([k,v]) => `<button type="button" class="chip ${k===marca.estilo?'on':''}" data-estilo="${k}">${v[0]}</button>`).join('')}</div>
        <div class="sello-opc" ${marca.estilo==='no'?'style="display:none"':''}>
          <label class="f">¿Dónde va?</label>
          <div class="pos-grid">${POSICIONES.map(([k,e,t]) => `<button type="button" class="${k===marca.pos?'on':''}" data-pos="${k}" title="${t}" aria-label="${t}">${e}</button>`).join('')}</div>
          <label class="f">Tamaño</label><input type="range" min="12" max="40" step="1" value="${marca.tam}" data-m="tam">
          <label class="f">Transparencia</label><input type="range" min="35" max="100" step="1" value="${marca.opa}" data-m="opa">
          <p class="muted mini">Tu elección se recuerda para las siguientes fotos.</p>
        </div>
      </div>
      <div class="grid2" style="margin-top:14px"><button type="button" class="btn sec" data-a="cancelar">Cancelar</button><button type="button" class="btn" data-a="ok">✔ Usar foto</button></div>
    </div>`;
    document.body.appendChild(capa);
    const cv = capa.querySelector('.cv-foto'), cvS = capa.querySelector('.cv-sello');
    const rotDims = () => st.rot % 180 ? [H, W] : [W, H];
    const escala = size => { const [rw, rh] = rotDims(); return Math.max(size / rw, size / rh) * st.zoom; };
    const limitar = () => { const [rw, rh] = rotDims(); const s = escala(FOTO_SALIDA);
      const mx = Math.max(0, (rw * s - FOTO_SALIDA) / 2), my = Math.max(0, (rh * s - FOTO_SALIDA) / 2);
      st.ox = Math.max(-mx, Math.min(mx, st.ox)); st.oy = Math.max(-my, Math.min(my, st.oy)); };
    const conRecorte = () => fondo.modo !== 'original' && recorte;
    const dibujar = (c, size) => {
      const g = c.getContext('2d'); const k = size / FOTO_SALIDA; const s = escala(size);
      g.save(); g.clearRect(0, 0, size, size);
      if (!conRecorte()){ g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); }
      g.translate(size/2 + st.ox*k, size/2 + st.oy*k); g.rotate(st.rot * Math.PI / 180);
      g.imageSmoothingQuality = 'high'; g.drawImage(conRecorte() ? recorte : src, -W*s/2, -H*s/2, W*s, H*s); g.restore();
    };
    const sombraCss = () => conRecorte() && fondo.sombra ? ` drop-shadow(0 ${fondo.modo==='oscuro'?6:5}px 9px rgba(0,0,0,${fondo.modo==='oscuro'?.6:.28}))` : '';
    const pintarSello = () => { const g = cvS.getContext('2d'); g.clearRect(0, 0, cvS.width, cvS.height); dibujarSello(g, cvS.width, marca, sello); };
    const capaFondo = capa.querySelector('.cv-fondo');
    const pintar = () => { limitar(); dibujar(cv, cv.width);
      cv.style.filter = `brightness(${st.bri}%) contrast(${st.con}%) saturate(${st.sat}%)` + sombraCss();
      capaFondo.style.background = conRecorte() ? FONDOS[fondo.modo][1] : 'transparent'; pintarSello(); };
    pintar();
    const guardarMarca = () => store.put('marca_agua', marca);
    // pestañas Foto / Logo
    capa.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
      capa.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('on', x === b));
      capa.querySelectorAll('[data-panel]').forEach(p => p.style.display = p.dataset.panel === b.dataset.tab ? '' : 'none');
    });
    const estado = capa.querySelector('.estado-fondo');
    let herramienta = 'mover', tamPincel = 6; const historial = [];
    const aFoto = e => {   // punto del dedo → coordenadas en la foto original
      const r = cvS.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width * FOTO_SALIDA, py = (e.clientY - r.top) / r.height * FOTO_SALIDA;
      const dx = px - (FOTO_SALIDA/2 + st.ox), dy = py - (FOTO_SALIDA/2 + st.oy); const a = -st.rot * Math.PI / 180, s = escala(FOTO_SALIDA);
      return { x: (dx*Math.cos(a) - dy*Math.sin(a)) / s + W/2, y: (dx*Math.sin(a) + dy*Math.cos(a)) / s + H/2, r: tamPincel / 100 * FOTO_SALIDA / 2 / s };
    };
    const guardarPaso = () => { const c = document.createElement('canvas'); c.width = recorte.width; c.height = recorte.height; c.getContext('2d').drawImage(recorte, 0, 0); historial.push(c); if (historial.length > 3) historial.shift(); };
    let ultimo = null;
    const pintarPincel = (e, nuevo) => {
      const p = aFoto(e); const g = recorte.getContext('2d');
      const puntos = []; if (ultimo && !nuevo){ const d = Math.hypot(p.x - ultimo.x, p.y - ultimo.y), n = Math.max(1, Math.ceil(d / (p.r / 3))); for (let i = 1; i <= n; i++) puntos.push({ x: ultimo.x + (p.x-ultimo.x)*i/n, y: ultimo.y + (p.y-ultimo.y)*i/n }); } else puntos.push(p);
      for (const q of puntos){
        g.save();
        if (herramienta === 'borrar'){ g.globalCompositeOperation = 'destination-out'; const gr = g.createRadialGradient(q.x, q.y, p.r*0.55, q.x, q.y, p.r);
          gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, p.r, 0, Math.PI*2); g.fill(); }
        else { g.beginPath(); g.arc(q.x, q.y, p.r, 0, Math.PI*2); g.clip(); g.clearRect(q.x-p.r, q.y-p.r, p.r*2, p.r*2); g.drawImage(src, 0, 0, W, H); }
        g.restore();
      }
      ultimo = p; pintar();
    };
    capa.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { herramienta = b.dataset.h;
      capa.querySelectorAll('[data-h]').forEach(x => x.classList.toggle('on', x === b));
      capa.querySelector('.pincel-opc').style.display = herramienta === 'mover' ? 'none' : ''; cvS.style.cursor = herramienta === 'mover' ? 'grab' : 'crosshair'; });
    capa.querySelector('[data-pincel=tam]').oninput = e => tamPincel = num(e.target.value);
    const guardarFondo = () => store.put('fondo_foto', { modo:fondo.modo, ajuste:fondo.ajuste, sombra:fondo.sombra });
    const aplicarFondo = async () => {
      capa.querySelectorAll('[data-fondo]').forEach(x => x.classList.toggle('on', x.dataset.fondo === fondo.modo));
      capa.querySelector('.fondo-opc').style.display = fondo.modo === 'original' ? 'none' : '';
      if (fondo.modo !== 'original' && !mascara){
        const ok = capa.querySelector('[data-a=ok]'); ok.disabled = true;
        estado.textContent = '✂️ Quitando fondo… la primera vez tarda un poco más (descarga unos 5 MB).';
        try { mascara = await mascaraIA(src); metodo = 'ia'; }
        catch(e){ console.warn('IA de fondo no disponible', e); mascara = mascaraSimple(src); metodo = 'simple'; }
        ok.disabled = false;
      }
      if (fondo.modo !== 'original'){ recorte = recortar(src, mascara, fondo.ajuste); historial.length = 0;
        estado.textContent = metodo === 'ia' ? '✔ Fondo quitado. Si cortó de más o de menos, usa "Ajustar borde".' : '✔ Fondo quitado (modo sin internet: funciona mejor con fondo liso).'; }
      else estado.textContent = '';
      guardarFondo(); pintar();
    };
    capa.querySelectorAll('[data-fondo]').forEach(b => b.onclick = () => { fondo.modo = b.dataset.fondo; aplicarFondo(); });
    capa.querySelector('[data-f=ajuste]').onchange = e => { fondo.ajuste = num(e.target.value); aplicarFondo(); };
    capa.querySelector('[data-f=sombra]').onchange = e => { fondo.sombra = e.target.checked; guardarFondo(); pintar(); };
    if (fondo.modo !== 'original') aplicarFondo();
    capa.querySelectorAll('[data-estilo]').forEach(b => b.onclick = async () => {
      marca.estilo = b.dataset.estilo; capa.querySelectorAll('[data-estilo]').forEach(x => x.classList.toggle('on', x === b));
      capa.querySelector('.sello-opc').style.display = marca.estilo === 'no' ? 'none' : '';
      sello = await cargarSello(marca.estilo); guardarMarca(); pintarSello();
    });
    capa.querySelectorAll('[data-pos]').forEach(b => b.onclick = () => {
      marca.pos = b.dataset.pos; capa.querySelectorAll('[data-pos]').forEach(x => x.classList.toggle('on', x === b)); guardarMarca(); pintarSello();
    });
    capa.querySelectorAll('[data-m]').forEach(r => r.oninput = () => { marca[r.dataset.m] = num(r.value); guardarMarca(); pintarSello(); });
    // arrastrar y pellizcar (sobre la capa del logo, que está encima)
    const ptrs = new Map(); let dist0 = 0, zoom0 = 1;
    const factor = () => FOTO_SALIDA / cv.clientWidth;
    const pintando = () => herramienta !== 'mover' && conRecorte() && ptrs.size === 1;
    cvS.addEventListener('pointerdown', e => { cvS.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
      if (pintando()){ guardarPaso(); pintarPincel(e, true); }
      if (ptrs.size === 2){ const [a,b] = [...ptrs.values()]; dist0 = Math.hypot(a.x-b.x, a.y-b.y); zoom0 = st.zoom; } });
    cvS.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; const p = ptrs.get(e.pointerId);
      if (pintando()){ ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY}); return pintarPincel(e, false); }
      if (ptrs.size === 1){ st.ox += (e.clientX - p.x) * factor(); st.oy += (e.clientY - p.y) * factor(); }
      ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
      if (ptrs.size === 2 && dist0){ const [a,b] = [...ptrs.values()]; st.zoom = Math.max(1, Math.min(4, zoom0 * Math.hypot(a.x-b.x, a.y-b.y) / dist0)); capa.querySelector('[data-k=zoom]').value = st.zoom; }
      pintar(); });
    const soltar = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) dist0 = 0; ultimo = null; };
    cvS.addEventListener('pointerup', soltar); cvS.addEventListener('pointercancel', soltar);
    cvS.addEventListener('wheel', e => { e.preventDefault(); st.zoom = Math.max(1, Math.min(4, st.zoom * (e.deltaY < 0 ? 1.08 : 0.93))); capa.querySelector('[data-k=zoom]').value = st.zoom; pintar(); }, { passive:false });
    capa.querySelectorAll('[data-k]').forEach(r => r.oninput = () => { st[r.dataset.k] = num(r.value); pintar(); });
    const cerrar = v => { capa.remove(); if (url.startsWith('blob:')) URL.revokeObjectURL(url); resolve(v); };
    capa.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a;
      if (a === 'izq'){ st.rot = (st.rot + 270) % 360; st.ox = st.oy = 0; }
      else if (a === 'der'){ st.rot = (st.rot + 90) % 360; st.ox = st.oy = 0; }
      else if (a === 'reset'){ Object.assign(st, { rot:0, zoom:1, ox:0, oy:0, bri:100, con:100, sat:100 }); capa.querySelectorAll('[data-k]').forEach(r => r.value = st[r.dataset.k]); }
      else if (a === 'cancelar') return cerrar(null);
      else if (a === 'deshacer'){ if (historial.length && recorte){ const h = historial.pop(); const g = recorte.getContext('2d'); g.clearRect(0, 0, recorte.width, recorte.height); g.drawImage(h, 0, 0); } else toast('No hay nada que deshacer'); }
      else if (a === 'ok'){
        b.disabled = true; b.textContent = 'Preparando…';
        try { cerrar(await exportarFoto(dibujar, st, marca, sello, conRecorte() ? { color:FONDOS[fondo.modo][1], sombra:fondo.sombra, oscuro:fondo.modo==='oscuro' } : null)); } catch(e){ toast('⚠️ ' + e.message, 4000); cerrar(null); }
        return;
      }
      pintar();
    });
  });
}
/* Dibuja en grande, aplica brillo/contraste/color píxel por píxel (igual en iPhone y Android) y al final pone el logo */
function exportarFoto(dibujar, st, marca, sello, fondoNuevo){
  const capaFoto = document.createElement('canvas'); capaFoto.width = capaFoto.height = FOTO_SALIDA; dibujar(capaFoto, FOTO_SALIDA);
  const g = capaFoto.getContext('2d');
  if (st.bri !== 100 || st.con !== 100 || st.sat !== 100){
    const d = g.getImageData(0, 0, FOTO_SALIDA, FOTO_SALIDA); const p = d.data;
    const b = st.bri / 100, k = st.con / 100, s = st.sat / 100;
    for (let i = 0; i < p.length; i += 4){
      let r = p[i]*b, gg = p[i+1]*b, bb = p[i+2]*b;
      r = (r - 128) * k + 128; gg = (gg - 128) * k + 128; bb = (bb - 128) * k + 128;
      const L = 0.2126*r + 0.7152*gg + 0.0722*bb;
      p[i] = L + (r - L) * s; p[i+1] = L + (gg - L) * s; p[i+2] = L + (bb - L) * s;
    }
    g.putImageData(d, 0, 0);
  }
  const c = document.createElement('canvas'); c.width = c.height = FOTO_SALIDA; const gf = c.getContext('2d');
  if (fondoNuevo){
    gf.fillStyle = fondoNuevo.color; gf.fillRect(0, 0, FOTO_SALIDA, FOTO_SALIDA);
    if (fondoNuevo.sombra){ gf.save(); gf.shadowColor = fondoNuevo.oscuro ? 'rgba(0,0,0,.6)' : 'rgba(0,0,0,.28)'; gf.shadowBlur = FOTO_SALIDA * 0.018; gf.shadowOffsetY = FOTO_SALIDA * 0.009;
      gf.drawImage(capaFoto, 0, 0); gf.restore(); }
    else gf.drawImage(capaFoto, 0, 0);
  } else gf.drawImage(capaFoto, 0, 0);
  if (marca && sello) dibujarSello(gf, FOTO_SALIDA, marca, sello);
  return new Promise((res, rej) => c.toBlob(bl => bl ? res(bl) : rej(new Error('No se pudo guardar la foto (si es de internet, descárgala primero)')), 'image/jpeg', 0.86));
}
/* Elegir → editar → subir. Devuelve la lista de URLs subidas */
async function subirFotosEditadas({ multiple=true, carpeta='modelos', titulo='Ajusta tu foto' } = {}){
  const files = await elegirFotos(multiple); const urls = [];
  for (let i = 0; i < files.length; i++){
    const blob = await editarFoto(files[i], { titulo, paso: files.length > 1 ? `${i+1} de ${files.length}` : '' });
    if (!blob) continue;
    toast('Subiendo foto…', 1500);
    try { urls.push(await DB.subir(blob, carpeta)); } catch(e){ toast('⚠️ No se pudo subir: ' + (e.message || ''), 4000); }
  }
  return urls;
}

/* Administrador de fotos de un modelo (portada, editar, quitar, agregar) */
function gestorFotos(cont, fotos, onChange){
  const pintar = () => {
    cont.innerHTML = `<div class="fotos-grid">${fotos.map((u,i) => `<div class="ft ${i===0?'portada':''}" style="background-image:url('${esc(u)}')">
        ${i===0 ? '<span class="por">Portada</span>' : ''}
        <div class="acc">${i ? `<button type="button" data-p="${i}" title="Hacer portada">★</button>` : '<span></span>'}<button type="button" data-e="${i}" title="Editar">✏️</button><button type="button" data-x="${i}" title="Quitar">✕</button></div></div>`).join('')}
      <button type="button" class="ft nueva" id="addFoto"><span>📸</span>Agregar fotos</button></div>
      <p class="muted mini">La primera es la portada del catálogo. Usa fotos reales de tus piezas, con buena luz y fondo liso.</p>`;
    $$('[data-p]', cont).forEach(b => b.onclick = () => { const [f] = fotos.splice(+b.dataset.p, 1); fotos.unshift(f); pintar(); onChange && onChange(); });
    $$('[data-x]', cont).forEach(b => b.onclick = async () => { if (!await confirmar('¿Quitar esta foto del modelo?')) return; fotos.splice(+b.dataset.x, 1); pintar(); onChange && onChange(); });
    $$('[data-e]', cont).forEach(b => b.onclick = async () => {
      const i = +b.dataset.e; const blob = await editarFoto(fotos[i], { titulo:'Editar foto' }); if (!blob) return;
      toast('Subiendo foto…', 1500);
      try { fotos[i] = await DB.subir(blob, 'modelos'); pintar(); onChange && onChange(); } catch(e){ toast('⚠️ No se pudo subir: ' + (e.message || ''), 4000); }
    });
    $('#addFoto', cont).onclick = async () => { const urls = await subirFotosEditadas({ multiple:true }); if (urls.length){ fotos.push(...urls); pintar(); onChange && onChange(); } };
  };
  pintar();
}

/* Carrusel de fotos para ver (detalle y catálogo público) */
function htmlGaleria(fotos, alt=''){
  if (!fotos.length) return '';
  return `<div class="galeria-wrap"><div class="galeria">${fotos.map(u => `<img src="${esc(u)}" alt="${esc(alt)}" loading="lazy">`).join('')}</div>
    ${fotos.length > 1 ? `<div class="gal-puntos">${fotos.map((_,i) => `<i class="${i?'':'on'}"></i>`).join('')}</div>` : ''}</div>`;
}
function activarGalerias(root=document){
  $$('.galeria', root).forEach(g => {
    const puntos = g.parentElement.querySelectorAll('.gal-puntos i'); if (!puntos.length) return;
    g.addEventListener('scroll', () => { const i = Math.round(g.scrollLeft / g.clientWidth); puntos.forEach((p,j) => p.classList.toggle('on', i === j)); }, { passive:true });
  });
}
