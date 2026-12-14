/* =====================================================================
   Enredaditos GaLia · Aprender: búsquedas en YouTube, ruta por niveles,
   video sorpresa, videos guardados y canales favoritos
   ===================================================================== */
const NIVELES = {
  basico: { nombre:'🌱 Básico', temas: [
    ['anillo-magico','Anillo mágico','amigurumi anillo mágico paso a paso'],
    ['punto-bajo','Punto bajo (medio punto)','punto bajo crochet amigurumi principiantes'],
    ['aumentos','Aumentos','aumentos amigurumi crochet paso a paso'],
    ['disminucion-invisible','Disminución invisible','disminución invisible amigurumi'],
    ['marcador','Marcador y contar vueltas','marcador de puntos amigurumi contar vueltas'],
    ['espiral','Tejer en espiral sin escalón','amigurumi tejer en espiral sin escalón'],
    ['cerrar','Cerrar una pieza y esconder hilos','cerrar pieza amigurumi esconder hilo'],
    ['leer-patron','Leer un patrón (abreviaturas)','cómo leer un patrón de amigurumi abreviaturas'],
    ['esfera','Tejer una esfera perfecta','esfera amigurumi paso a paso']
  ]},
  intermedio: { nombre:'🌿 Intermedio', temas: [
    ['cambio-color','Cambio de color limpio','cambio de color amigurumi sin escalón'],
    ['unir-piezas','Unir piezas (coser bonito)','cómo unir piezas amigurumi coser'],
    ['ojos','Colocar ojos de seguridad','colocar ojos de seguridad amigurumi'],
    ['bordar-cara','Bordar la carita','bordar cara amigurumi boca nariz'],
    ['rellenar','Rellenar parejo','cómo rellenar amigurumi sin bolas'],
    ['orejas','Orejas y piezas planas','orejas amigurumi paso a paso'],
    ['bucle-trasero','Hebra trasera / delantera','tejer por la hebra trasera amigurumi'],
    ['cadena-base','Empezar sobre cadeneta (óvalo)','amigurumi base ovalada cadeneta'],
    ['pupilas','Ojos bordados para bebé','ojos bordados amigurumi para bebé seguro']
  ]},
  avanzado: { nombre:'🌳 Avanzado', temas: [
    ['sin-coser','Técnica sin coser (piezas unidas al tejer)','amigurumi sin coser técnica unir piezas tejiendo'],
    ['cabello','Cabello para muñecas','cabello muñeca amigurumi'],
    ['ropa','Ropa para muñecos','ropa para muñeca amigurumi crochet'],
    ['alambre','Alambre para que posen','amigurumi con alambre articulado'],
    ['jacquard','Dibujos con colores (tapestry)','tapestry crochet amigurumi'],
    ['patron-propio','Crear tus propios patrones','cómo diseñar patrones de amigurumi propios'],
    ['personaje','Hacer un personaje desde una foto','amigurumi personalizado desde foto mascota'],
    ['gigante','Amigurumis gigantes con chenille','amigurumi gigante estambre chenille']
  ]},
  negocio: { nombre:'💼 Para vender', temas: [
    ['fotos','Tomar buenas fotos de tus piezas','fotografía de amigurumis con celular'],
    ['precio','Cómo poner precio a tus amigurumis','cómo cobrar amigurumis precio'],
    ['empaque','Empaque bonito y etiquetas','empaque para amigurumis ideas'],
    ['seguridad-bebe','Amigurumis seguros para bebés','amigurumi seguro para bebés recomendaciones'],
    ['lavado','Cuidado y lavado','cómo lavar amigurumis']
  ]},
  proyectos: { nombre:'🧸 Proyectos para practicar', temas: [
    ['p-llavero','Llavero sencillo','llavero amigurumi fácil'],
    ['p-ballena','Ballenita','ballena amigurumi paso a paso'],
    ['p-pulpo','Pulpito','pulpo amigurumi paso a paso'],
    ['p-oso','Osito clásico','osito amigurumi paso a paso'],
    ['p-conejo','Conejito','conejo amigurumi paso a paso'],
    ['p-pollito','Pollito','pollito amigurumi paso a paso'],
    ['p-dino','Dinosaurio','dinosaurio amigurumi paso a paso'],
    ['p-frutas','Frutas kawaii','frutas amigurumi kawaii'],
    ['p-flores','Flores en maceta','flor en maceta amigurumi'],
    ['p-navidad','Adornos de Navidad','adornos navideños amigurumi'],
    ['p-calabaza','Calabaza','calabaza amigurumi crochet'],
    ['p-perrito','Perrito','perrito amigurumi paso a paso'],
    ['p-gatito','Gatito','gatito amigurumi paso a paso'],
    ['p-muneca','Muñeca básica','muñeca amigurumi cuerpo básico']
  ]}
};
const TODOS_TEMAS = Object.entries(NIVELES).flatMap(([nv, n]) => n.temas.map(([clave, nombre, q]) => ({ nivel:nv, clave, nombre, q })));
const FILTROS_YT = [['','Todo'],['paso a paso','Paso a paso'],['para principiantes','Principiantes'],['patrón gratis','Patrón gratis'],['zurdos','Para zurdas']];
const ytBuscar = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
function ytId(url){
  const m = String(url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/))([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}
const ytMini = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
const temaHecho = clave => (S.d.aprender || []).some(r => r.tipo === 'tema' && r.clave === clave && r.hecho);
const canales = () => (S.d.aprender || []).filter(r => r.tipo === 'canal');
/* Tema del día: el mismo todo el día, distinto cada día; prefiere los que aún no aprende */
function temaDelDia(){
  const pend = TODOS_TEMAS.filter(t => !temaHecho(t.clave)); const lista = pend.length ? pend : TODOS_TEMAS;
  const d = new Date(); const n = d.getFullYear()*372 + d.getMonth()*31 + d.getDate();
  return lista[n % lista.length];
}
function temaAlAzar(nivel){
  let lista = TODOS_TEMAS.filter(t => (!nivel || t.nivel === nivel) && !temaHecho(t.clave));
  if (!lista.length) lista = TODOS_TEMAS.filter(t => !nivel || t.nivel === nivel);
  return lista[Math.floor(Math.random() * lista.length)];
}

ruta('aprender', (sec='inicio') => {
  const secs = { inicio:'🎲 Explorar', ruta:'🪜 Mi ruta', videos:'📌 Mis videos', canales:'📺 Canales' };
  let html = '';
  if (sec === 'inicio'){
    const t = temaDelDia();
    html = `
    <div class="card">
      <h2>🔎 Buscar en YouTube</h2>
      <form id="fbus"><input class="i" name="q" placeholder="Ej. conejo, orejas, cambio de color…" autocomplete="off">
      <div class="fr">${FILTROS_YT.map(([v,n],i) => `<button type="button" class="chip ${i===0?'on':''}" data-fil="${esc(v)}">${n}</button>`).join('')}</div>
      <button class="btn full" style="margin-top:10px">Buscar videos de amigurumi ▶</button></form>
      <p class="muted mini">Se abre YouTube con la búsqueda. Si ves uno que te gusta, compártelo a la app o copia su enlace y guárdalo en 📌 Mis videos.</p>
    </div>
    <div class="card amarillo"><h2>💡 Idea para aprender hoy</h2>
      <p style="font-size:1.125rem;font-weight:800;margin:.2em 0">${esc(t.nombre)}</p><p class="muted mini">${esc(NIVELES[t.nivel].nombre)}</p>
      <div class="grid2"><a class="btn" target="_blank" rel="noopener" href="${ytBuscar(t.q)}">▶ Ver videos</a><button class="btn sec" data-hecho="${t.clave}">✔ Ya lo sé</button></div></div>
    <div class="card"><h2>🎲 Sorpréndeme</h2><p class="muted">Un tema al azar para seguir aprendiendo. Elige de qué tipo:</p>
      <div class="fr"><button class="chip on" data-az="">Cualquiera</button>${Object.entries(NIVELES).map(([k,n]) => `<button class="chip" data-az="${k}">${n.nombre}</button>`).join('')}</div>
      <div id="azar" style="margin-top:10px"></div>
      <div class="grid2" style="margin-top:8px"><button class="btn fucsia" id="bAzar">🎲 Dame un tema</button><button class="btn sec" id="bAzarVid">🎬 Uno de mis videos</button></div></div>`;
  }
  if (sec === 'ruta'){
    html = Object.entries(NIVELES).map(([k, n]) => {
      const hechos = n.temas.filter(t => temaHecho(t[0])).length;
      return `<div class="card"><div class="row between"><h2 style="margin:0">${n.nombre}</h2><b>${hechos}/${n.temas.length}</b></div>
        <div class="barra" style="margin:8px 0 6px"><i style="width:${Math.round(hechos / n.temas.length * 100)}%;background:var(--fucsia)"></i></div>
        ${n.temas.map(([clave, nombre, q]) => `<div class="li"><input type="checkbox" data-rtema="${clave}" ${temaHecho(clave)?'checked':''} style="width:24px;height:24px;flex:none" aria-label="Ya lo aprendí">
          <div class="grow"><div class="t" style="${temaHecho(clave)?'text-decoration:line-through;opacity:.6':''}">${esc(nombre)}</div></div>
          <a class="btn chico sec" target="_blank" rel="noopener" href="${ytBuscar(q)}">▶ Videos</a></div>`).join('')}</div>`;
    }).join('') + '<p class="muted mini">Marca ✔ lo que ya dominas. "Idea para aprender hoy" y "Sorpréndeme" te sugieren primero lo que te falta.</p>';
  }
  if (sec === 'videos'){
    const EST = { porver:'Por ver', visto:'Visto', tejer:'Lo quiero tejer' };
    const vids = (S.d.videos || []).slice().sort((a,b) => String(b.creado).localeCompare(String(a.creado)));
    html = `<button class="btn full" id="bNuevoVid" style="margin-bottom:10px">＋ Guardar un video</button>
      ${vids.length ? `<div class="vid-grid">${vids.map(v => `<div class="vid" data-vid="${v.id}">
          <div class="mini-vid" style="background-image:url('${esc(v.video_id ? ytMini(v.video_id) : 'img/logo.png')}')"><span>▶</span></div>
          <div class="tx"><b>${esc(v.titulo || 'Video')}</b><span class="tag ${v.estado==='visto'?'entregado':v.estado==='tejer'?'listo':'cotizacion'}">${EST[v.estado] || 'Por ver'}</span>
          ${v.categoria ? `<div class="muted mini">${esc(v.categoria)}</div>` : ''}</div></div>`).join('')}</div>`
        : vacio('📌', 'Aquí se guardan los videos que te gusten. En Android, desde YouTube toca Compartir → Enredaditos. En iPhone, copia el enlace y toca "Guardar un video".')}`;
  }
  if (sec === 'canales'){
    const cs = canales();
    html = `<div class="card"><h2>📺 Mis canales favoritos</h2>
      ${cs.length ? cs.map(c => `<div class="li"><span class="ic">📺</span><div class="grow"><div class="t">${esc(c.nombre)}</div></div>
        <a class="btn chico verde" target="_blank" rel="noopener" href="${esc(c.url)}">Abrir</a><button class="btn chico peligro" data-delc="${c.id}" aria-label="Quitar">✕</button></div>`).join('')
        : '<p class="muted">Guarda aquí los canales de YouTube que más te gusten para encontrarlos rápido.</p>'}
      <form id="fcan" style="margin-top:10px"><input class="i" name="nombre" placeholder="Nombre del canal" required>
      <input class="i" name="url" placeholder="Enlace del canal (cópialo de YouTube)" required style="margin-top:8px">
      <button class="btn full" style="margin-top:8px">＋ Agregar canal</button></form></div>`;
  }
  pagina('Aprender', `<div class="chips">${Object.entries(secs).map(([k,v]) => `<a class="chip ${k===sec?'on':''}" href="#/aprender/${k}">${v}</a>`).join('')}</div>${html}`, { nav:'mas' });

  // --- eventos
  let filtro = '';
  $$('[data-fil]').forEach(b => b.onclick = () => { filtro = b.dataset.fil; $$('[data-fil]').forEach(x => x.classList.toggle('on', x === b)); });
  const fb = $('#fbus'); if (fb) fb.onsubmit = e => { e.preventDefault(); const q = formData(fb).q.trim();
    window.open(ytBuscar(['amigurumi', q, filtro].filter(Boolean).join(' ')), '_blank', 'noopener'); };
  let nivelAz = '';
  $$('[data-az]').forEach(b => b.onclick = () => { nivelAz = b.dataset.az; $$('[data-az]').forEach(x => x.classList.toggle('on', x === b)); });
  const ba = $('#bAzar'); if (ba) ba.onclick = () => { const t = temaAlAzar(nivelAz);
    $('#azar').innerHTML = `<div class="nota" style="margin:0"><b style="font-size:1.0625rem">${esc(t.nombre)}</b><br><span class="muted mini">${esc(NIVELES[t.nivel].nombre)}</span>
      <div class="grid2" style="margin-top:8px"><a class="btn chico" target="_blank" rel="noopener" href="${ytBuscar(t.q)}">▶ Ver videos</a><button class="btn chico sec" data-hecho="${t.clave}">✔ Ya lo sé</button></div></div>`;
    enlazarHecho(); };
  const bav = $('#bAzarVid'); if (bav) bav.onclick = () => {
    const vs = (S.d.videos || []).filter(v => v.video_id); const pv = vs.filter(v => v.estado !== 'visto');
    const lista = pv.length ? pv : vs; if (!lista.length) return toast('Aún no tienes videos guardados');
    verVideo(lista[Math.floor(Math.random() * lista.length)]); };
  const enlazarHecho = () => $$('[data-hecho]').forEach(b => b.onclick = async () => { await marcarTema(b.dataset.hecho, true); toast('¡Bien! Uno menos 🎉'); render(); });
  enlazarHecho();
  $$("input[data-rtema]").forEach(c => c.onchange = async () => { await marcarTema(c.dataset.rtema, c.checked); render(); });
  const bn = $('#bNuevoVid'); if (bn) bn.onclick = () => modalVideo({});
  $$('[data-vid]').forEach(d => d.onclick = () => verVideo(byId('videos', d.dataset.vid)));
  const fc = $('#fcan'); if (fc) fc.onsubmit = async e => { e.preventDefault(); const f = formData(fc);
    let url = f.url.trim(); if (!/^https?:\/\//.test(url)) url = 'https://' + url;
    await guardar(() => DB.ins('aprender', { tipo:'canal', clave:'', nombre:f.nombre.trim(), url, hecho:false }), 'Canal guardado 📺'); await recargar('aprender'); render(); };
  $$('[data-delc]').forEach(b => b.onclick = async () => { if (!await confirmar('¿Quitar este canal?')) return; await guardar(() => DB.del('aprender', b.dataset.delc), 'Quitado'); await recargar('aprender'); render(); });
});
async function marcarTema(clave, hecho){
  const r = (S.d.aprender || []).find(x => x.tipo === 'tema' && x.clave === clave);
  await guardar(() => r ? DB.upd('aprender', r.id, { hecho }) : DB.ins('aprender', { tipo:'tema', clave, nombre:(TODOS_TEMAS.find(t => t.clave === clave) || {}).nombre || clave, url:'', hecho }));
  await recargar('aprender');
}
/* Guardar o editar un video */
function modalVideo(v){
  const nuevo = !v.id; const mods = S.d.modelos.slice().sort((a,b) => a.nombre.localeCompare(b.nombre));
  modal(`<h2>${nuevo ? '📌 Guardar un video' : '✏️ Editar video'}</h2><form id="fvid">
    <label class="f">Enlace del video</label><input class="i" name="url" required value="${esc(v.url||'')}" placeholder="https://youtu.be/…" inputmode="url">
    <div id="prevVid" style="margin-top:8px"></div>
    <label class="f">Título</label><input class="i" name="titulo" value="${esc(v.titulo||'')}" placeholder="Ej. Conejito orejón paso a paso">
    <div class="grid2"><div><label class="f">Tipo</label><select class="i" name="categoria">${opcionesLista(['Técnica','Proyecto','Patrón','Ideas para vender','Otro'], v.categoria || 'Proyecto')}</select></div>
    <div><label class="f">Estado</label><select class="i" name="estado">${opciones({ porver:'Por ver', visto:'Visto', tejer:'Lo quiero tejer' }, v.estado || 'porver')}</select></div></div>
    <label class="f">Para el modelo (opcional)</label><select class="i" name="modelo_id"><option value="">—</option>${mods.map(m => `<option value="${m.id}" ${m.id===v.modelo_id?'selected':''}>${esc(m.nombre)}</option>`).join('')}</select>
    <label class="f">Notas</label><textarea class="i" name="nota" placeholder="Ej. usar gancho de 2.5 mm, minuto 12 explica las orejas">${esc(v.nota||'')}</textarea>
    <button class="btn full" style="margin-top:12px">Guardar</button>
    ${nuevo ? '' : '<button type="button" class="btn peligro full" id="borrarVid" style="margin-top:8px">Borrar video</button>'}</form>`, el => {
    const u = $('[name=url]', el), prev = $('#prevVid', el);
    const ver = () => { const id = ytId(u.value); prev.innerHTML = id ? `<img src="${ytMini(id)}" alt="" style="width:100%;border-radius:12px;aspect-ratio:16/9;object-fit:cover">` : (u.value ? '<p class="muted mini">No reconozco ese enlace como video de YouTube, pero se puede guardar igual.</p>' : ''); };
    u.oninput = ver; ver();
    $('#fvid', el).onsubmit = async e => { e.preventDefault(); const f = formData(e.target); let url = f.url.trim(); const m = url.match(/https?:\/\/\S+/); if (m) url = m[0];
      const row = { url, video_id: ytId(url), titulo: f.titulo.trim() || 'Video de amigurumi', categoria:f.categoria, estado:f.estado, modelo_id: f.modelo_id || null, nota:f.nota };
      await guardar(() => nuevo ? DB.ins('videos', row) : DB.upd('videos', v.id, row), 'Video guardado 📌');
      await recargar('videos'); closeModal(); ir('#/aprender/videos'); render(); };
    const bd = $('#borrarVid', el); if (bd) bd.onclick = async () => { if (!await confirmar('¿Borrar este video de tu lista?')) return;
      await guardar(() => DB.del('videos', v.id), 'Borrado'); await recargar('videos'); closeModal(); render(); };
  });
}
/* Ver un video dentro de la app */
function verVideo(v){
  if (!v) return;
  const mo = v.modelo_id && byId('modelos', v.modelo_id);
  modal(`${v.video_id ? `<div class="yt"><iframe src="https://www.youtube-nocookie.com/embed/${esc(v.video_id)}?rel=0&playsinline=1" title="${esc(v.titulo)}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>` : ''}
    <h2 style="margin-top:10px">${esc(v.titulo)}</h2>
    ${mo ? `<p>🧸 Para: <a href="#/modelo/${mo.id}" onclick="closeModal()">${esc(mo.nombre)}</a></p>` : ''}
    ${v.nota ? `<div class="nota">${esc(v.nota)}</div>` : ''}
    <div class="grid2" style="margin-top:10px">
      ${v.estado !== 'visto' ? '<button class="btn verde" id="yaVi">✔ Ya lo vi</button>' : '<button class="btn sec" id="yaVi">↺ Marcar por ver</button>'}
      <a class="btn sec" target="_blank" rel="noopener" href="${esc(v.url)}">Abrir en YouTube</a>
      <button class="btn sec" id="edVid">✏️ Editar</button><button class="btn sec" onclick="closeModal()">Cerrar</button></div>`, el => {
    $('#yaVi', el).onclick = async () => { await guardar(() => DB.upd('videos', v.id, { estado: v.estado === 'visto' ? 'porver' : 'visto' }), 'Listo'); await recargar('videos'); closeModal(); render(); };
    $('#edVid', el).onclick = () => modalVideo(v);
  });
}
/* Videos compartidos desde YouTube (Android: Compartir → Enredaditos) */
function revisarCompartido(){
  const p = new URLSearchParams(location.search);
  if (!p.has('enlace') && !p.has('texto') && !p.has('titulo')) return false;
  const texto = [p.get('enlace'), p.get('texto'), p.get('titulo')].filter(Boolean).join(' ');
  const url = (texto.match(/https?:\/\/\S+/) || [''])[0];
  const titulo = (p.get('titulo') || '').replace(/\s*-\s*YouTube\s*$/i, '');
  history.replaceState(null, '', location.pathname + '#/aprender/videos');
  setTimeout(() => modalVideo({ url, titulo: titulo && !/^https?:/.test(titulo) ? titulo : '' }), 300);
  return true;
}
