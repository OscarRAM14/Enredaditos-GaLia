/* =====================================================================
   Enredaditos GaLia · fotos: editor (recortar, girar, luz) y galerías
   Las fotos del catálogo salen cuadradas de 1080 × 1080 px.
   ===================================================================== */
const FOTO_SALIDA = 1080;
const fotosDe = m => (m && Array.isArray(m.fotos) && m.fotos.length) ? m.fotos.slice() : (m && m.foto_url ? [m.foto_url] : []);

/* Abre el selector de archivos del celular (cámara o galería) */
function elegirFotos(multiple=false){
  return new Promise(res => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; if (multiple) inp.multiple = true;
    inp.style.display = 'none'; document.body.appendChild(inp);
    inp.onchange = () => { const fs = [...inp.files]; inp.remove(); res(fs); };
    inp.click();
  });
}

/* Editor: devuelve un Blob JPEG cuadrado, o null si se cancela */
function editarFoto(fuente, { titulo='Ajusta tu foto', paso='' } = {}){
  return new Promise(async resolve => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    const url = fuente instanceof Blob ? URL.createObjectURL(fuente) : fuente;
    try { await new Promise((ok, err) => { img.onload = ok; img.onerror = () => err(new Error('No se pudo abrir la foto')); img.src = url; }); }
    catch(e){ toast('⚠️ ' + e.message, 3500); return resolve(null); }
    // Fotos enormes del celular: se reducen para que el editor vaya fluido
    let src = img; const w0 = img.naturalWidth || 1080, h0 = img.naturalHeight || 1080; const big = Math.max(w0, h0);
    if (big > 2400){ const k = 2400 / big; const c = document.createElement('canvas'); c.width = Math.round(w0*k); c.height = Math.round(h0*k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); src = c; }
    const W = src.width || w0, H = src.height || h0;
    const st = { rot:0, zoom:1, ox:0, oy:0, bri:100, con:100, sat:100 };
    const capa = document.createElement('div'); capa.className = 'modal-bg'; capa.style.zIndex = 80;
    capa.innerHTML = `<div class="modal" style="max-width:560px">
      <div class="row between"><h2 style="margin:0">${esc(titulo)}</h2><span class="muted mini">${esc(paso)}</span></div>
      <p class="muted mini" style="margin:4px 0 8px">Arrastra para acomodar · pellizca o usa "Acercar" · así se verá en el catálogo</p>
      <div class="editor-wrap"><canvas width="720" height="720"></canvas><div class="guia"></div></div>
      <div class="grid3" style="margin-top:10px"><button type="button" class="btn chico sec" data-a="izq">⟲ Girar</button><button type="button" class="btn chico sec" data-a="der">⟳ Girar</button><button type="button" class="btn chico sec" data-a="reset">↺ Original</button></div>
      <label class="f">🔍 Acercar</label><input type="range" min="1" max="4" step="0.01" value="1" data-k="zoom">
      <label class="f">☀️ Brillo</label><input type="range" min="60" max="150" step="1" value="100" data-k="bri">
      <label class="f">◐ Contraste</label><input type="range" min="60" max="150" step="1" value="100" data-k="con">
      <label class="f">🎨 Color</label><input type="range" min="0" max="180" step="1" value="100" data-k="sat">
      <div class="grid2" style="margin-top:14px"><button type="button" class="btn sec" data-a="cancelar">Cancelar</button><button type="button" class="btn" data-a="ok">✔ Usar foto</button></div>
    </div>`;
    document.body.appendChild(capa);
    const cv = capa.querySelector('canvas'), ctx = cv.getContext('2d');
    const rotDims = () => st.rot % 180 ? [H, W] : [W, H];
    const escala = size => { const [rw, rh] = rotDims(); return Math.max(size / rw, size / rh) * st.zoom; };
    const limitar = () => { const [rw, rh] = rotDims(); const s = escala(FOTO_SALIDA);
      const mx = Math.max(0, (rw * s - FOTO_SALIDA) / 2), my = Math.max(0, (rh * s - FOTO_SALIDA) / 2);
      st.ox = Math.max(-mx, Math.min(mx, st.ox)); st.oy = Math.max(-my, Math.min(my, st.oy)); };
    const dibujar = (c, size) => {
      const g = c.getContext('2d'); const k = size / FOTO_SALIDA; const s = escala(size);
      g.save(); g.fillStyle = '#fff'; g.fillRect(0, 0, size, size);
      g.translate(size/2 + st.ox*k, size/2 + st.oy*k); g.rotate(st.rot * Math.PI / 180);
      g.imageSmoothingQuality = 'high'; g.drawImage(src, -W*s/2, -H*s/2, W*s, H*s); g.restore();
    };
    const pintar = () => { limitar(); dibujar(cv, cv.width); cv.style.filter = `brightness(${st.bri}%) contrast(${st.con}%) saturate(${st.sat}%)`; };
    pintar();
    // arrastrar y pellizcar
    const ptrs = new Map(); let dist0 = 0, zoom0 = 1;
    const factor = () => FOTO_SALIDA / cv.clientWidth;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
      if (ptrs.size === 2){ const [a,b] = [...ptrs.values()]; dist0 = Math.hypot(a.x-b.x, a.y-b.y); zoom0 = st.zoom; } });
    cv.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; const p = ptrs.get(e.pointerId);
      if (ptrs.size === 1){ st.ox += (e.clientX - p.x) * factor(); st.oy += (e.clientY - p.y) * factor(); }
      ptrs.set(e.pointerId, {x:e.clientX, y:e.clientY});
      if (ptrs.size === 2 && dist0){ const [a,b] = [...ptrs.values()]; st.zoom = Math.max(1, Math.min(4, zoom0 * Math.hypot(a.x-b.x, a.y-b.y) / dist0)); capa.querySelector('[data-k=zoom]').value = st.zoom; }
      pintar(); });
    const soltar = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) dist0 = 0; };
    cv.addEventListener('pointerup', soltar); cv.addEventListener('pointercancel', soltar);
    cv.addEventListener('wheel', e => { e.preventDefault(); st.zoom = Math.max(1, Math.min(4, st.zoom * (e.deltaY < 0 ? 1.08 : 0.93))); capa.querySelector('[data-k=zoom]').value = st.zoom; pintar(); }, { passive:false });
    capa.querySelectorAll('[data-k]').forEach(r => r.oninput = () => { st[r.dataset.k] = num(r.value); pintar(); });
    const cerrar = v => { capa.remove(); if (fuente instanceof Blob) URL.revokeObjectURL(url); resolve(v); };
    capa.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a;
      if (a === 'izq'){ st.rot = (st.rot + 270) % 360; st.ox = st.oy = 0; }
      else if (a === 'der'){ st.rot = (st.rot + 90) % 360; st.ox = st.oy = 0; }
      else if (a === 'reset'){ Object.assign(st, { rot:0, zoom:1, ox:0, oy:0, bri:100, con:100, sat:100 }); capa.querySelectorAll('[data-k]').forEach(r => r.value = st[r.dataset.k]); }
      else if (a === 'cancelar') return cerrar(null);
      else if (a === 'ok'){
        b.disabled = true; b.textContent = 'Preparando…';
        try { cerrar(await exportarFoto(dibujar, st)); } catch(e){ toast('⚠️ ' + e.message, 4000); cerrar(null); }
        return;
      }
      pintar();
    });
  });
}
/* Dibuja en grande y aplica brillo, contraste y color píxel por píxel (funciona igual en iPhone y Android) */
function exportarFoto(dibujar, st){
  const c = document.createElement('canvas'); c.width = c.height = FOTO_SALIDA; dibujar(c, FOTO_SALIDA);
  if (st.bri !== 100 || st.con !== 100 || st.sat !== 100){
    const g = c.getContext('2d'); const d = g.getImageData(0, 0, FOTO_SALIDA, FOTO_SALIDA); const p = d.data;
    const b = st.bri / 100, k = st.con / 100, s = st.sat / 100;
    for (let i = 0; i < p.length; i += 4){
      let r = p[i]*b, gg = p[i+1]*b, bb = p[i+2]*b;
      r = (r - 128) * k + 128; gg = (gg - 128) * k + 128; bb = (bb - 128) * k + 128;
      const L = 0.2126*r + 0.7152*gg + 0.0722*bb;
      p[i] = L + (r - L) * s; p[i+1] = L + (gg - L) * s; p[i+2] = L + (bb - L) * s;
    }
    g.putImageData(d, 0, 0);
  }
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
