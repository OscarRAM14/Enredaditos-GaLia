/* =====================================================================
   Enredaditos GaLia · Cotización formal / nota de pedido
   Hoja tamaño carta (1275 × 1650 px) con logo, foto, detalles y precio.
   Se comparte como imagen (WhatsApp) o como PDF.
   ===================================================================== */
const HOJA = { W:1275, H:1650 };
const JSPDF_CDN = 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js';
const COL = { morado:'#5B4A8B', teal:'#2F8F83', rosa:'#E07A9B', lila:'#B9A3E3', crema:'#FFF7EE', texto:'#2B2340', gris:'#6B6480', linea:'#E6DDF3' };

const cargarImg = cargarImgCanvas;
/* Escribe texto con saltos de línea dentro de un ancho; devuelve la y final */
function parrafo(g, txt, x, y, ancho, alto){
  const palabras = String(txt || '').split(/\s+/); let linea = '';
  for (const p of palabras){
    const prueba = linea ? linea + ' ' + p : p;
    if (g.measureText(prueba).width > ancho && linea){ g.fillText(linea, x, y); y += alto; linea = p; } else linea = prueba;
  }
  if (linea){ g.fillText(linea, x, y); y += alto; }
  return y;
}
function rectRed(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x+r, y); g.arcTo(x+w, y, x+w, y+h, r); g.arcTo(x+w, y+h, x, y+h, r); g.arcTo(x, y+h, x, y, r); g.arcTo(x, y, x+w, y, r); g.closePath(); }

/* d = { tipo:'cotizacion'|'nota', folio, cliente, pieza, detalles:[[etiqueta,valor]], foto, fotoPie, total, anticipo, pagado, entregaTxt, condiciones:[], nota } */
async function dibujarHoja(d){
  try { await Promise.all([document.fonts.load('700 60px Fredoka'), document.fonts.load('600 30px Nunito'), document.fonts.load('800 30px Nunito')]); } catch(e){}
  const c = document.createElement('canvas'); c.width = HOJA.W; c.height = 2600; const g = c.getContext('2d');
  const M = 80, N = S.negocio;
  const F = (peso, px, fam='Nunito') => `${peso} ${px}px ${fam}, system-ui, sans-serif`;
  // fondo y franja superior
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, HOJA.W, c.height);
  g.fillStyle = COL.crema; g.fillRect(0, 0, HOJA.W, 250);
  g.fillStyle = COL.lila; g.fillRect(0, 250, HOJA.W, 6);
  const logo = await cargarImg('img/logo-horizontal.png');
  if (logo){ const w = 560, h = w * logo.naturalHeight / logo.naturalWidth; g.drawImage(logo, M - 20, (250 - h) / 2, w, h); }
  g.textAlign = 'right'; g.fillStyle = COL.morado; g.font = F(700, 64, 'Fredoka');
  g.fillText(d.tipo === 'nota' ? 'NOTA DE PEDIDO' : 'COTIZACIÓN', HOJA.W - M, 118);
  g.font = F(700, 28); g.fillStyle = COL.gris;
  g.fillText(`Folio ${d.folio}`, HOJA.W - M, 166);
  const hoyD = new Date(); g.fillText(`${hoyD.getDate()} de ${MESES[hoyD.getMonth()]} de ${hoyD.getFullYear()}`, HOJA.W - M, 206);
  g.textAlign = 'left';
  // cliente y pieza
  let y = 330;
  if (d.cliente){ g.font = F(700, 26); g.fillStyle = COL.gris; g.fillText('PARA', M, y); g.font = F(800, 40); g.fillStyle = COL.texto; g.fillText(d.cliente, M, y + 48); y += 100; }
  g.font = F(700, 26); g.fillStyle = COL.gris; g.fillText('PIEZA', M, y);
  g.font = F(700, 52, 'Fredoka'); g.fillStyle = COL.morado; y = parrafo(g, d.pieza, M, y + 58, HOJA.W - 2*M, 60) + 10;
  // foto + detalles
  const top = y + 10; const foto = await cargarImg(d.foto); const fw = foto ? 520 : 0;
  if (foto){
    g.save(); rectRed(g, M, top, fw, fw, 28); g.clip();
    const s = Math.max(fw / foto.naturalWidth, fw / foto.naturalHeight); const w = foto.naturalWidth * s, h = foto.naturalHeight * s;
    g.drawImage(foto, M + (fw - w) / 2, top + (fw - h) / 2, w, h); g.restore();
    g.strokeStyle = COL.linea; g.lineWidth = 4; rectRed(g, M, top, fw, fw, 28); g.stroke();
    if (d.fotoPie){ g.font = F(600, 22); g.fillStyle = COL.gris; parrafo(g, d.fotoPie, M, top + fw + 36, fw, 28); }
  }
  const dx = foto ? M + fw + 50 : M, dw = HOJA.W - M - dx; let yy = top + 10;
  for (const [et, val] of d.detalles.filter(r => r[1])){
    g.font = F(700, 22); g.fillStyle = COL.gris; g.fillText(et.toUpperCase(), dx, yy + 22);
    g.font = F(800, 32); g.fillStyle = COL.texto; yy = parrafo(g, val, dx, yy + 62, dw, 38) + 18;
    g.fillStyle = COL.linea; g.fillRect(dx, yy - 8, dw, 2); yy += 14;
  }
  y = Math.max(top + (foto ? fw + (d.fotoPie ? 70 : 30) : 0), yy) + 20;
  // caja de precio
  const bh = 230;
  g.fillStyle = '#F3EEFB'; rectRed(g, M, y, HOJA.W - 2*M, bh, 28); g.fill();
  g.fillStyle = COL.morado; rectRed(g, M, y, 16, bh, 8); g.fill();
  g.font = F(700, 28); g.fillStyle = COL.gris; g.fillText('TOTAL', M + 50, y + 64);
  g.font = F(700, 96, 'Fredoka'); g.fillStyle = COL.morado; g.fillText(money(d.total), M + 46, y + 160);
  g.font = F(600, 24); g.fillStyle = COL.gris; g.fillText('pesos mexicanos', M + 52, y + 200);
  g.textAlign = 'right'; const rx = HOJA.W - M - 40;
  const filas = d.tipo === 'nota'
    ? [['Pagado', money(d.pagado)], ['Resta', money(Math.max(0, d.total - d.pagado))]]
    : [[`Anticipo para apartar (${num(S.ajustes.anticipo_pct)}%)`, money(d.anticipo)], ['Resta al entregar', money(Math.max(0, d.total - d.anticipo))]];
  filas.forEach(([e, v], i) => { const fy = y + 70 + i * 82; g.font = F(700, 24); g.fillStyle = COL.gris; g.fillText(e, rx, fy); g.font = F(800, 40); g.fillStyle = i ? COL.teal : COL.texto; g.fillText(v, rx, fy + 44); });
  g.textAlign = 'left'; y += bh + 50;
  // entrega y condiciones
  if (d.entregaTxt){ g.font = F(800, 30); g.fillStyle = COL.texto; g.fillText(d.entregaTxt, M, y); y += 56; }
  if (d.nota){ g.font = F(600, 26); g.fillStyle = COL.texto; y = parrafo(g, d.nota, M, y, HOJA.W - 2*M, 34) + 12; }
  g.font = F(700, 22); g.fillStyle = COL.gris; g.fillText('CONDICIONES', M, y); y += 36;
  g.font = F(600, 24);
  for (const cnd of d.condiciones){ g.fillStyle = COL.rosa; g.fillText('•', M, y); g.fillStyle = COL.texto; y = parrafo(g, cnd, M + 28, y, HOJA.W - 2*M - 28, 32) + 6; }
  // pie con contacto: la hoja mide lo que necesite (mínimo tamaño carta)
  const alto = Math.max(HOJA.H, Math.ceil(y + 50 + 150)); const py = alto - 150; g.fillStyle = COL.morado; g.fillRect(0, py, HOJA.W, 150);
  g.fillStyle = '#FFFFFF'; g.font = F(700, 34, 'Fredoka'); g.fillText(N.nombre || 'Enredaditos GaLia', M, py + 62);
  g.font = F(600, 24); g.fillStyle = '#E3DBF7'; g.fillText(N.lema || 'Amigurumis hechos a mano', M, py + 104);
  g.textAlign = 'right'; g.font = F(700, 26); g.fillStyle = '#FFFFFF';
  const contacto = [N.whatsapp ? 'WhatsApp ' + N.whatsapp : '', (N.instagram || '').replace(/^https?:\/\/(www\.)?/, ''), (N.facebook || '').replace(/^https?:\/\/(www\.)?/, '')].filter(Boolean).slice(0, 2);
  contacto.forEach((t, i) => g.fillText(t.length > 40 ? t.slice(0, 39) + '…' : t, HOJA.W - M, py + 62 + i * 42));
  g.textAlign = 'left';
  const out = document.createElement('canvas'); out.width = HOJA.W; out.height = alto; out.getContext('2d').drawImage(c, 0, 0);
  out._conFoto = !!foto; return out;
}
const canvasABlob = (c, tipo='image/jpeg', q=0.92) => new Promise(r => c.toBlob(r, tipo, q));
async function hojaAPdf(c){
  if (!window.jspdf) await cargarScript(JSPDF_CDN);
  const alto = 612 * c.height / c.width;   // ancho carta; alto según el contenido
  const pdf = new window.jspdf.jsPDF({ unit:'pt', format:[612, alto], orientation:'portrait' });
  pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 612, alto);
  return pdf.output('blob');
}
async function compartirArchivo(blob, nombre, texto, soloDescargar=false){
  const file = new File([blob], nombre, { type: blob.type });
  if (!soloDescargar) try { if (navigator.canShare && navigator.canShare({ files:[file] })){ await navigator.share({ files:[file], title:nombre, text:texto }); return 'compartido'; } }
  catch(e){ if (e && e.name === 'AbortError') return 'cancelado'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); return 'descargado';
}
const nombreArchivo = (base, ext) => `${base}-${(S.negocio.nombre || 'Enredaditos').replace(/[^A-Za-z0-9áéíóúñÁÉÍÓÚÑ ]+/g,'').trim().replace(/\s+/g,'-')}.${ext}`;
const CONDICIONES_BASE = dias => [
  `Cotización válida por ${dias} días.`,
  `El pedido se aparta con el anticipo; el resto se paga al entregar.`,
  'Cada pieza se teje a mano, por lo que puede variar un poco respecto a la foto.',
  'Si cambian el tamaño, los colores o los detalles, el precio puede cambiar.'
];

/* Ventana para armar, ver y compartir la hoja */
function modalHoja(base){
  const conFoto = S.d.modelos.filter(m => fotosDe(m).length).sort((a,b) => a.nombre.localeCompare(b.nombre));
  const sugerido = base.modelo_id ? base.modelo_id : (conFoto.find(m => m.tamano === base.tamano) || {}).id || '';
  let fotoSubida = null, formato = store.get('hoja_formato', 'imagen');
  modal(`<h2>📄 ${base.tipo === 'nota' ? 'Nota de pedido' : 'Cotización formal'}</h2>
    <form id="fhoja">
      <label class="f">Para (cliente)</label><input class="i" name="cliente" value="${esc(base.cliente || '')}" placeholder="Opcional">
      <label class="f">Pieza</label><input class="i" name="pieza" value="${esc(base.pieza || '')}" required>
      <label class="f">Colores / detalles</label><input class="i" name="colores" value="${esc(base.colores || '')}" placeholder="Ej. verde y amarillo, con moñito">
      <label class="f">Foto</label>
      <select class="i" name="foto"><option value="">Sin foto</option>
        ${base.fotoPropia ? `<option value="propia" selected>${esc(base.fotoPropiaTxt || 'Foto del pedido')}</option>` : ''}
        ${conFoto.map(m => `<option value="${m.id}" ${!base.fotoPropia && m.id===sugerido?'selected':''}>Catálogo: ${esc(m.nombre)}</option>`).join('')}
        <option value="subir">📸 Subir otra foto…</option></select>
      ${base.tipo === 'nota' ? '' : `<div class="grid2"><div><label class="f">Válida por (días)</label><input class="i" type="number" name="vigencia" min="1" value="${num(store.get('hoja_vigencia', 15))}"></div>
        <div><label class="f">Tiempo de entrega (días)</label><input class="i" type="number" name="dias" min="1" value="${base.dias || ''}"></div></div>`}
      <label class="f">Nota para el cliente (opcional)</label><input class="i" name="nota" value="${esc(base.nota || '')}" placeholder="Ej. Incluye bolsita de regalo">
      <label class="f">Formato</label>
      <div class="fr" style="margin-top:0"><button type="button" class="chip ${formato==='imagen'?'on':''}" data-fmt="imagen">🖼️ Imagen</button><button type="button" class="chip ${formato==='pdf'?'on':''}" data-fmt="pdf">📄 PDF</button></div>
      <p class="muted mini">La imagen se ve directo en WhatsApp. El PDF es mejor para imprimir o mandar por correo.</p>
      <div class="hoja-prev"><canvas></canvas></div>
      <div class="grid2" style="margin-top:12px"><button type="button" class="btn sec" data-acc="descargar">⬇️ Descargar</button><button type="button" class="btn" data-acc="compartir">📤 Compartir</button></div>
    </form>`, el => {
    const fm = $('#fhoja', el), prev = $('.hoja-prev canvas', el); let hoja = null, t = null;
    const datos = () => {
      const f = formData(fm); let foto = null, pie = '';
      if (f.foto === 'propia'){ foto = base.fotoPropia; pie = base.fotoPropiaPie || ''; }
      else if (f.foto === 'subir'){ foto = fotoSubida; pie = 'Foto de referencia'; }
      else if (f.foto){ const m = byId('modelos', f.foto); foto = m && fotosDe(m)[0]; pie = m && m.nombre !== f.pieza ? `Ejemplo de nuestro trabajo: ${m.nombre}` : 'Pieza tejida por nosotros'; }
      const vig = num(f.vigencia) || 15;
      return { ...base, cliente:f.cliente.trim(), pieza:f.pieza.trim() || 'Amigurumi', foto, fotoPie:pie, nota:f.nota.trim(),
        detalles: [...base.detalles.filter(r => r[0] !== 'Colores'), ['Colores', f.colores.trim()]],
        entregaTxt: base.tipo === 'nota' ? base.entregaTxt : base.inmediata ? 'Entrega inmediata: la pieza ya está hecha' : (num(f.dias) ? `Tiempo de entrega: ${num(f.dias)} ${num(f.dias) === 1 ? 'día' : 'días'} a partir del anticipo` : ''),
        condiciones: base.tipo === 'nota' ? base.condiciones : CONDICIONES_BASE(vig) };
    };
    const avisoFoto = document.createElement('p'); avisoFoto.className = 'muted mini'; $('[name=foto]', fm).after(avisoFoto);
    const pintar = async () => { const d = datos(); hoja = await dibujarHoja(d);
      avisoFoto.textContent = d.foto && !hoja._conFoto ? '⚠️ No se pudo cargar esa foto. Revisa tu internet o elige otra.' : '';
      prev.width = hoja.width; prev.height = hoja.height; prev.getContext('2d').drawImage(hoja, 0, 0); };
    const repintar = () => { clearTimeout(t); t = setTimeout(pintar, 250); };
    fm.oninput = repintar;
    $('[name=foto]', fm).onchange = async e => {
      if (e.target.value === 'subir'){ const [f] = await elegirFotos(false); if (f){ try { const b = esHeic(f) ? await heicAJpg(f) : f; fotoSubida = await blobToDataURL(await comprimir(b, 1000, 0.85)); } catch(err){ toast('⚠️ No se pudo abrir esa foto'); } } }
      pintar();
    };
    $$('[data-fmt]', el).forEach(b => b.onclick = () => { formato = b.dataset.fmt; store.set('hoja_formato', formato); $$('[data-fmt]', el).forEach(x => x.classList.toggle('on', x === b)); });
    $$('[data-acc]', el).forEach(b => b.onclick = async () => {
      if (!fm.reportValidity()) return;
      const f = formData(fm); if (f.vigencia) store.set('hoja_vigencia', num(f.vigencia));
      b.disabled = true; const txt = b.textContent; b.textContent = 'Preparando…';
      try {
        await pintar(); const d = datos();
        const nombre = `${d.tipo === 'nota' ? 'Nota' : 'Cotizacion'}-${d.folio}`;
        const blob = formato === 'pdf' ? await hojaAPdf(hoja) : await canvasABlob(hoja);
        const texto = `${d.tipo === 'nota' ? 'Nota de pedido' : 'Cotización'} de ${S.negocio.nombre || 'Enredaditos GaLia'} 🧶`;
        const r = await compartirArchivo(blob, nombreArchivo(nombre, formato === 'pdf' ? 'pdf' : 'jpg'), texto, b.dataset.acc === 'descargar');
        if (r === 'descargado') toast('Guardado en tus descargas ⬇️');
      } catch(e){ console.error(e); toast('⚠️ ' + (e.message || 'No se pudo preparar el archivo'), 4000); }
      b.disabled = false; b.textContent = txt;
    });
    pintar();
  });
}

const NIVEL_CLIENTE = { facil:'Sencillo', media:'Medio', dificil:'Alto (muchos detalles)' };
const folioCotizacion = () => { const d = new Date(); return `C${String(d.getFullYear()).slice(2)}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`; };
const diasDeTejido = horas => Math.ceil(num(horas) / Math.max(0.5, num(S.ajustes.horas_dia))) + num(S.ajustes.dias_colchon);
function detallesPieza({ tamano, cm, dificultad, cantidad }){
  return [['Tamaño', TAMANOS[tamano] ? `${TAMANOS[tamano][0]} (${cm ? 'aprox. ' + cm + ' cm' : TAMANOS[tamano][1]})` : ''],
          ['Nivel de detalle', NIVEL_CLIENTE[dificultad] || ''],
          ['Cantidad', Math.max(1, num(cantidad)) > 1 ? `${cantidad} piezas` : '1 pieza']];
}
