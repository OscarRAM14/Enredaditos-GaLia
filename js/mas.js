/* =====================================================================
   Enredaditos GaLia · Más: cotizador, compras, calendario, cuentas, clientes,
   ajustes, ayuda y catálogo público
   ===================================================================== */
ruta('mas', () => {
  const items = [
    ['aprender','🎓','Aprender con videos','Idea del día, tutoriales de YouTube, tu ruta y tus videos'],
    ['cotizar','🧮','Cotizar un personalizado','Calcula el precio por tamaño, dificultad y estambre'],
    ['compras','🛒','Lista de compras','Lo que falta para tus pedidos y lo que se acaba'],
    ['calendario','📅','Calendario','Entregas y cuándo empezar a tejer'],
    ...(isAdmin() ? [['cuentas','💵','Cuentas','Lo que entra, lo que sale y la ganancia']] : []),
    ['clientes','👥','Clientes','Quién te compra y cuánto'],
    ...(isAdmin() ? [['ajustes','⚙️','Ajustes','Tu negocio, precios, tiempos y usuarios']] : []),
    ['ayuda','❓','Cómo se usa','Guía rápida de la app']
  ];
  pagina('Más', `<div class="card">${items.map(i => `<a class="li" href="#/${i[0]}" style="text-decoration:none;color:inherit"><span class="ic">${i[1]}</span>
      <div class="grow"><div class="t">${i[2]}</div><div class="muted mini">${i[3]}</div></div><span>›</span></a>`).join('')}</div>
    <div class="card"><div class="row between"><span>🌙 Modo oscuro</span><input type="checkbox" id="tema" ${document.documentElement.dataset.tema==='oscuro'?'checked':''} style="width:22px;height:22px"></div></div>
    ${LOCAL ? `<div class="card"><label class="f">Estás usando la app como</label><select class="i" id="yo">${S.d.perfiles.map(p => `<option value="${p.id}" ${S.perfil && p.id===S.perfil.id?'selected':''}>${esc(p.nombre)}</option>`).join('')}</select>
      <button class="btn peligro full" id="reset" style="margin-top:10px">Borrar datos de prueba y empezar en blanco</button></div>`
      : `<button class="btn sec full" id="salir">Cerrar sesión (${esc(S.perfil && S.perfil.nombre || '')})</button>`}
    <p class="muted mini" style="text-align:center;margin-top:14px">${esc(nombreNegocio())} · versión ${APP_VERSION}</p>`);
  $('#tema').onchange = e => { const t = e.target.checked ? 'oscuro' : 'claro'; store.set('tema', t); aplicarTema(t); };
  if (LOCAL){
    $('#yo').onchange = e => { store.set('yo', e.target.value); S.perfil = byId('perfiles', e.target.value); toast('Listo'); };
    $('#reset').onclick = async () => {
      if (!await confirmar('¿Borrar TODOS los datos de prueba? (Solo afecta este aparato)')) return;
      TABLAS.forEach(t => store.put(t, t === 'perfiles' ? S.d.perfiles : [])); store.set('folio', 0);
      await cargarTodo(); toast('Listo: empezaste en blanco'); ir('#/hoy');
    };
  } else $('#salir').onclick = salir;
});

/* ---------- Cotizador rápido ---------- */
ruta('cotizar', () => {
  const lineas = [];
  pagina('Cotizar', `
    <div class="card">
      <p class="muted">Para cuando te piden algo y quieres saber cuánto cobrar. Elige tamaño y dificultad; si ya sabes cuánto estambre lleva, agrégalo para que sea más exacto.</p>
      <form id="fq">
        <label class="f">🧸 Parecido a un modelo del catálogo (opcional)</label>
        <select class="i" name="modelo_id"><option value="">Ninguno: es algo nuevo</option>${S.d.modelos.slice().sort((a,b) => a.nombre.localeCompare(b.nombre)).map(m => `<option value="${m.id}">${esc(m.nombre)}${fotosDe(m).length ? ' 📷' : ''}</option>`).join('')}</select>
        <p class="muted mini">Si eliges uno, se copian su tamaño, dificultad y estambre, y su foto sale en la cotización formal.</p>
        <div class="grid2">
          <div><label class="f">Tamaño</label><select class="i" name="tamano">${opciones(TAMANOS, 'chico')}</select></div>
          <div><label class="f">Dificultad</label><select class="i" name="dificultad">${opciones(DIFICULTAD, 'facil')}</select></div>
          <div><label class="f">Piezas</label><input class="i" type="number" name="piezas" min="1" value="1"></div>
          <div><label class="f">Horas (opcional)</label><input class="i" type="number" name="horas" step="0.5" min="0" placeholder="automático"></div>
        </div>
        <p class="muted mini" id="ayT"></p>
        <label class="f">Estambre y material por pieza</label><div id="lin"></div>
      </form>
    </div>
    <div class="card lila" id="cot"></div>
    <div class="grid2"><button class="btn fucsia" id="bHoja">📄 Cotización formal</button><a class="btn" href="#/pedido-nuevo">＋ Convertir en pedido</a></div>
    <p style="text-align:center;margin:10px 0 0"><a href="javascript:void 0" id="cp">o copiar solo el texto</a></p>
    ${isAdmin() ? '<p class="muted mini" style="margin-top:10px">¿Los números no te cuadran? Cambia tu pago por hora, horas por tamaño o margen en Más → Ajustes → Precios.</p>' : ''}`, { atras:true, nav:'mas' });
  const fm = $('#fq'); let ult;
  const calc = () => { const f = formData(fm);
    $('#ayT').textContent = `${TAMANOS[f.tamano][1]} · ${DIFICULTAD[f.dificultad][1]}`;
    ult = cotizar({ lineas, tamano:f.tamano, dificultad:f.dificultad, horas:f.horas, piezas:f.piezas });
    const mo = byId('modelos', f.modelo_id);
    const fijo = mo && num(mo.precio) > 0 && mo.tamano === f.tamano && mo.dificultad === f.dificultad;
    if (fijo){ ult.sugerido = num(mo.precio); ult.total = ult.sugerido * Math.max(1, num(f.piezas)); }
    $('#cot').innerHTML = `<h3>🧮 Resultado</h3>${htmlCotizacion(ult)}${fijo ? `<p class="nota" style="margin-top:8px">Se usa el precio fijo de <b>${esc(mo.nombre)}</b> en el catálogo (${money(mo.precio)}). Si cambias tamaño o dificultad, se vuelve a calcular.</p>` : ''}`; };
  fm.oninput = calc; editorLineas($('#lin'), lineas, calc); calc();
  $('[name=modelo_id]', fm).onchange = e => { const m = byId('modelos', e.target.value); if (!m) return;
    $('[name=tamano]', fm).value = m.tamano || 'chico'; $('[name=dificultad]', fm).value = m.dificultad || 'facil'; $('[name=horas]', fm).value = m.horas || '';
    lineas.length = 0; recetaDe(m.id).forEach(r => lineas.push({ material_id:r.material_id, cantidad:num(r.cantidad) })); editorLineas($('#lin'), lineas, calc); calc(); };
  $('#bHoja').onclick = () => { const f = formData(fm); const n = Math.max(1, num(f.piezas)); const mo = byId('modelos', f.modelo_id);
    modalHoja({ tipo:'cotizacion', folio:folioCotizacion(), tamano:f.tamano, modelo_id: mo ? mo.id : null,
      pieza: mo ? mo.nombre : `Amigurumi ${TAMANOS[f.tamano][0].toLowerCase()} personalizado`,
      detalles: detallesPieza({ tamano:f.tamano, cm: mo && mo.tamano === f.tamano ? mo.cm : null, dificultad:f.dificultad, cantidad:n }), total:ult.total,
      anticipo: Math.round(ult.total * num(S.ajustes.anticipo_pct) / 100), dias: diasDeTejido(ult.horas * n) }); };
  $('#cp').onclick = () => { const f = formData(fm);
    const t = `¡Hola! 🧶 Tu amigurumi ${TAMANOS[f.tamano][0].toLowerCase()} (${TAMANOS[f.tamano][1]}) ${num(f.piezas) > 1 ? '× ' + f.piezas + ' ' : ''}queda en ${money(ult.total)}. Para apartarlo se deja el ${num(S.ajustes.anticipo_pct)}% de anticipo (${money(Math.round(ult.total * num(S.ajustes.anticipo_pct) / 100))}). Tiempo aproximado: ${Math.ceil(ult.horas * Math.max(1,num(f.piezas)) / Math.max(0.5, num(S.ajustes.horas_dia))) + num(S.ajustes.dias_colchon)} días. — ${nombreNegocio()}`;
    navigator.clipboard.writeText(t).then(() => toast('Mensaje copiado ✔'), () => modal(`<textarea class="i" style="min-height:160px">${esc(t)}</textarea>`)); };
});

/* ---------- Lista de compras ---------- */
ruta('compras', () => {
  const L = listaCompras();
  const total = L.reduce((s,x) => s + x.costo, 0);
  const texto = `🛒 Lista de compras · ${nombreNegocio()}\n` + L.map(x => `• ${nombreMat(x.m)}: ${x.presentaciones} ${x.m.unidad === 'g' ? 'bola(s)' : 'paquete(s)'} de ${cant(x.m.presentacion_cantidad, x.m.unidad)}${x.porMinimo ? ' (se está acabando)' : ` (faltan ${cant(x.falta, x.m.unidad)})`}`).join('\n') + `\nAprox. ${money(total)}`;
  pagina('Lista de compras', `
    ${L.length ? `<div class="card">${L.map(x => `<a class="li" href="#/material/${x.m.id}" style="text-decoration:none;color:inherit">${swatch(x.m)}
        <div class="grow"><div class="t">${esc(nombreMat(x.m))}</div>
        <div class="muted mini">${x.porMinimo ? 'Se está acabando' : `Necesitas ${cant(x.necesita, x.m.unidad)}, hay ${cant(x.hay, x.m.unidad)}`}</div></div>
        <div style="text-align:right"><b>${x.presentaciones} ${x.m.unidad === 'g' ? 'bola' + (x.presentaciones>1?'s':'') : 'paq.'}</b><div class="muted mini">${money(x.costo)}</div></div></a>`).join('')}
        <div class="res total"><span>Aproximado</span><span>${money(total)}</span></div></div>
      <button class="btn verde full" id="cp">Copiar lista (para WhatsApp)</button>`
      : vacio('✅', 'Tienes todo el material para tus pedidos confirmados y nada está por acabarse.')}
    <p class="muted mini" style="margin-top:10px">Se calcula con los pedidos <b>Confirmados</b> y <b>Tejiendo</b> que tienen receta de material, más lo que está por debajo de su mínimo.</p>`, { atras:true, nav:'mas' });
  const b = $('#cp'); if (b) b.onclick = () => navigator.clipboard.writeText(texto).then(() => toast('Lista copiada ✔'), () => modal(`<textarea class="i" style="min-height:200px">${esc(texto)}</textarea>`));
});

/* ---------- Calendario ---------- */
ruta('calendario', (mesStr) => {
  const base = mesStr ? parseYmd(mesStr + '-01') : new Date(); base.setDate(1);
  const y = base.getFullYear(), mo = base.getMonth();
  const ev = {};
  const add = (f, x) => (ev[f] = ev[f] || []).push(x);
  S.d.pedidos.filter(p => p.fecha_entrega && !['cancelado'].includes(p.estado)).forEach(p => {
    add(ymd(new Date(p.fecha_entrega)), { tipo:'e', p });
    const ini = fechaInicio(p); if (ini && ['confirmado'].includes(p.estado)) add(ini, { tipo:'i', p });
  });
  const primero = new Date(y, mo, 1), inicio = addDays(primero, -primero.getDay());
  let sel = hoy(); try { sel = sessionStorage.getItem('calSel') || sel; } catch(e){}
  const celdas = Array.from({length:42}, (_,i) => addDays(inicio, i));
  const prev = ymd(new Date(y, mo-1, 1)).slice(0,7), next = ymd(new Date(y, mo+1, 1)).slice(0,7);
  const delDia = ev[sel] || [];
  pagina('Calendario', `
    <div class="row between" style="margin-bottom:10px"><a class="btn chico sec" href="#/calendario/${prev}">‹</a><h2 style="margin:0">${MESES[mo]} ${y}</h2><a class="btn chico sec" href="#/calendario/${next}">›</a></div>
    <div class="cal">${DIAS.map(d => `<div class="dn">${d}</div>`).join('')}
      ${celdas.map(d => { const k = ymd(d), e = ev[k] || [];
        return `<div class="d ${d.getMonth()!==mo?'fuera':''} ${k===hoy()?'hoy':''} ${k===sel?'sel':''}" data-d="${k}">${d.getDate()}<div class="dots">${e.slice(0,4).map(x => `<span class="dot ${x.tipo==='e'?'e':''}"></span>`).join('')}</div></div>`; }).join('')}
    </div>
    <p class="muted mini" style="margin-top:8px"><span class="dot e" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--fucsia)"></span> entrega &nbsp; <span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--lila)"></span> empezar a tejer</p>
    <div class="card"><h2>${fCorta(sel)}</h2>
      ${delDia.length ? delDia.map(x => `<a class="li" href="#/pedido/${x.p.id}" style="text-decoration:none;color:inherit"><span class="ic ${x.tipo==='e'?'entregar':'tejer'}">${x.tipo==='e'?'🎁':'🧶'}</span>
        <div class="grow"><div class="t">${x.tipo==='e' ? 'Entregar' : 'Empezar a tejer'} · ${esc(x.p.cliente)}</div><div class="muted mini">${esc(tituloPedido(x.p))}${x.tipo==='e' ? ' · ' + hm(new Date(x.p.fecha_entrega)) + ' h' : ''}</div></div>
        <span class="tag ${x.p.estado}">${ESTADOS[x.p.estado]}</span></a>`).join('') : '<p class="muted">Nada este día.</p>'}
    </div>`, { atras:true, nav:'pedidos' });
  $$('[data-d]').forEach(c => c.onclick = () => { try { sessionStorage.setItem('calSel', c.dataset.d); } catch(e){} render(); });
});

/* ---------- Cuentas ---------- */
ruta('cuentas', (mesStr) => {
  if (!isAdmin()) return ir('#/mas');
  const mes = mesStr || hoy().slice(0,7);
  const [y, m] = mes.split('-').map(Number);
  const prev = ymd(new Date(y, m-2, 1)).slice(0,7), next = ymd(new Date(y, m, 1)).slice(0,7);
  const pagos = S.d.pagos.filter(x => (x.fecha||'').startsWith(mes));
  const mov = S.d.dinero.filter(x => (x.fecha||'').startsWith(mes));
  const ingP = pagos.reduce((s,x) => s + num(x.monto), 0);
  const ingO = mov.filter(x => x.tipo === 'ingreso').reduce((s,x) => s + num(x.monto), 0);
  const gas = mov.filter(x => x.tipo === 'gasto').reduce((s,x) => s + num(x.monto), 0);
  const porCat = {}; mov.filter(x => x.tipo === 'gasto').forEach(x => porCat[x.categoria] = (porCat[x.categoria]||0) + num(x.monto));
  const vendidas = S.d.pedidos.filter(p => p.estado === 'entregado' && p.fecha_entrega && p.fecha_entrega.slice(0,7) === mes).reduce((s,p) => s + Math.max(1, num(p.cantidad)), 0);
  const filas = [
    ...pagos.map(x => { const p = byId('pedidos', x.pedido_id); return { f:x.fecha, t:'ing', c:`${p ? '#' + p.folio + ' · ' + p.cliente : 'Pago'} (${x.tipo === 'liquidacion' ? 'liquidación' : x.tipo})`, m:num(x.monto) }; }),
    ...mov.map(x => ({ f:x.fecha, t: x.tipo === 'gasto' ? 'gas' : 'ing', c:`${x.categoria} · ${x.concepto}`, m:num(x.monto), id:x.id }))
  ].sort((a,b) => b.f.localeCompare(a.f));
  pagina('Cuentas', `
    <div class="row between" style="margin-bottom:10px"><a class="btn chico sec" href="#/cuentas/${prev}">‹</a><h2 style="margin:0">${MESES[m-1]} ${y}</h2><a class="btn chico sec" href="#/cuentas/${next}">›</a></div>
    <div class="grid3" style="margin-bottom:12px">
      <div class="stat"><b style="color:var(--ok)">${money(ingP + ingO)}</b><small>entró</small></div>
      <div class="stat"><b style="color:var(--error)">${money(gas)}</b><small>salió</small></div>
      <div class="stat"><b>${money(ingP + ingO - gas)}</b><small>quedó</small></div>
    </div>
    <p class="muted mini">Piezas entregadas este mes: <b>${vendidas}</b>. Lo que "quedó" es dinero, no ganancia exacta: el estambre que compras hoy lo usas en varios meses.</p>
    <div class="grid2" style="margin-bottom:12px"><button class="btn sec" data-n="gasto">− Anotar gasto</button><button class="btn sec" data-n="ingreso">＋ Otro ingreso</button></div>
    ${Object.keys(porCat).length ? `<div class="card"><h2>Gastos por tipo</h2>${Object.entries(porCat).sort((a,b) => b[1]-a[1]).map(([k,v]) => `<div class="res"><span>${esc(k)}</span><b>${money(v)}</b></div>`).join('')}</div>` : ''}
    <div class="card"><h2>Movimientos</h2>
      ${filas.length ? filas.map(x => `<div class="res"><span>${fCorta(x.f)} · ${esc(x.c)}</span><span><b style="color:${x.t==='ing'?'var(--ok)':'var(--error)'}">${x.t==='ing'?'+':'−'}${money(x.m)}</b>${x.id ? ` <button class="btn chico peligro" data-del="${x.id}">✕</button>` : ''}</span></div>`).join('') : '<p class="muted">Sin movimientos este mes.</p>'}
    </div>`, { atras:true, nav:'mas' });
  $$('[data-n]').forEach(b => b.onclick = () => {
    const tipo = b.dataset.n; const cats = tipo === 'gasto' ? ['Material','Empaque','Envíos','Publicidad','Herramientas','Otros'] : ['Venta en bazar','Clase / taller','Otros'];
    modal(`<h2>${tipo === 'gasto' ? 'Anotar gasto' : 'Otro ingreso'}</h2><form id="fd">
      <label class="f">Tipo</label><select class="i" name="categoria">${opcionesLista(cats)}</select>
      <label class="f">Concepto</label><input class="i" name="concepto" required>
      <div class="grid2"><div><label class="f">Monto</label><input class="i" type="number" name="monto" min="0" step="0.5" required></div>
      <div><label class="f">Fecha</label><input class="i" type="date" name="fecha" value="${hoy()}"></div></div>
      ${tipo === 'gasto' ? '<p class="muted mini">Si compraste estambre, mejor regístralo en 🧶 Estambre → Compré: así sube tu inventario y se anota el gasto solo.</p>' : ''}
      <button class="btn full" style="margin-top:12px">Guardar</button></form>`, el => {
      $('#fd', el).onsubmit = async e => { e.preventDefault(); const f = formData(e.target);
        await guardar(() => DB.ins('dinero', { tipo, categoria:f.categoria, concepto:f.concepto, monto:num(f.monto), fecha:f.fecha }), 'Guardado'); await recargar('dinero'); closeModal(); render(); };
    });
  });
  $$('[data-del]').forEach(b => b.onclick = async () => { if (!await confirmar('¿Borrar este movimiento?')) return; await guardar(() => DB.del('dinero', b.dataset.del), 'Borrado'); await recargar('dinero'); render(); });
});

/* ---------- Clientes ---------- */
ruta('clientes', () => {
  const datos = S.d.clientes.map(c => { const ps = S.d.pedidos.filter(p => p.cliente_id === c.id && p.estado !== 'cancelado');
    return { c, n:ps.length, total: ps.reduce((s,p) => s + num(p.precio), 0), debe: ps.filter(p => p.estado !== 'cotizacion').reduce((s,p) => s + saldoDe(p), 0) }; })
    .sort((a,b) => b.total - a.total);
  pagina('Clientes', datos.length ? `<div class="card">${datos.map(x => `<div class="li"><span class="ic">👤</span>
      <div class="grow"><div class="t">${esc(x.c.nombre)}</div><div class="muted mini">${x.n} pedido${x.n===1?'':'s'} · ${money(x.total)}${x.debe ? ` · <b style="color:var(--error)">debe ${money(x.debe)}</b>` : ''}</div></div>
      ${x.c.telefono ? `<a class="btn chico verde" target="_blank" rel="noopener" href="${waLink(x.c.telefono, `¡Hola ${x.c.nombre}! Te saluda ${(S.perfil&&S.perfil.nombre)||''} de ${nombreNegocio()} 🧶`)}">WhatsApp</a>` : ''}</div>`).join('')}</div>`
    : vacio('👥', 'Los clientes se guardan solos cuando registras un pedido.'), { atras:true, nav:'mas' });
});

/* ---------- Ajustes ---------- */
ruta('ajustes', (sec='negocio') => {
  if (!isAdmin()) return ir('#/mas');
  const A = S.ajustes, N = S.negocio;
  const secs = { negocio:'Mi negocio', precios:'Precios', tiempos:'Tiempos', usuarios:'Usuarios', respaldo:'Respaldo' };
  let html = '';
  if (sec === 'negocio') html = `<form id="fa" class="card">
      <label class="f">Nombre de la marca</label><input class="i" name="nombre" value="${esc(N.nombre)}" required>
      <label class="f">Lema</label><input class="i" name="lema" value="${esc(N.lema)}">
      <label class="f">WhatsApp para pedidos</label><input class="i" name="whatsapp" type="tel" value="${esc(N.whatsapp||'')}" placeholder="10 dígitos">
      <label class="f">Facebook (enlace)</label><input class="i" name="facebook" value="${esc(N.facebook||'')}">
      <label class="f">Instagram (enlace)</label><input class="i" name="instagram" value="${esc(N.instagram||'')}">
      <label class="f">Mensaje del catálogo para clientes</label><textarea class="i" name="mensaje_catalogo">${esc(N.mensaje_catalogo||'')}</textarea>
      <button class="btn full" style="margin-top:14px">Guardar</button></form>`;
  if (sec === 'precios') html = `<form id="fa" class="card">
      <p class="muted">Así se calcula el precio sugerido:<br><b>material + merma + (horas × pago por hora) + empaque + ganancia</b>.</p>
      <label class="f">💰 Pago por hora de tejido</label><input class="i" type="number" name="tarifa_hora" min="0" value="${num(A.tarifa_hora)}">
      <h3 style="margin-top:14px">⏱️ Horas que tarda un modelo FÁCIL según su tamaño</h3>
      <div class="grid2">${Object.entries(TAMANOS).map(([k,v]) => `<div><label class="f">${v[0]} <span class="muted mini">${v[1]}</span></label><input class="i" type="number" step="0.5" min="0" name="h_${k}" value="${num((A.horas||{})[k])}"></div>`).join('')}</div>
      <h3 style="margin-top:14px">🧩 Cuánto más tarda según la dificultad</h3>
      <div class="grid3">${Object.entries(DIFICULTAD).map(([k,v]) => `<div><label class="f">${v[0]} ×</label><input class="i" type="number" step="0.1" min="0.1" name="f_${k}" value="${num((A.factor||{})[k])}"></div>`).join('')}</div>
      <p class="muted mini">Ejemplo: si un chico fácil tarda 4 h y "Difícil" es ×1.9, un chico difícil se calcula en 7.6 h.</p>
      <div class="grid2">
        <div><label class="f">Merma de estambre %</label><input class="i" type="number" name="merma_pct" min="0" value="${num(A.merma_pct)}"></div>
        <div><label class="f">Empaque por pieza $</label><input class="i" type="number" name="empaque" min="0" value="${num(A.empaque)}"></div>
        <div><label class="f">Ganancia %</label><input class="i" type="number" name="margen_pct" min="0" value="${num(A.margen_pct)}"></div>
        <div><label class="f">Redondear a</label><input class="i" type="number" name="redondeo" min="1" value="${num(A.redondeo)}"></div>
        <div><label class="f">Anticipo %</label><input class="i" type="number" name="anticipo_pct" min="0" max="100" value="${num(A.anticipo_pct)}"></div>
      </div>
      <button class="btn full" style="margin-top:14px">Guardar</button></form>`;
  if (sec === 'tiempos') html = `<form id="fa" class="card">
      <label class="f">¿Cuántas horas al día puedes tejer?</label><input class="i" type="number" step="0.5" min="0.5" name="horas_dia" value="${num(A.horas_dia)}">
      <label class="f">Días de margen antes de cada entrega</label><input class="i" type="number" min="0" name="dias_colchon" value="${num(A.dias_colchon)}">
      <p class="muted mini">Con esto la app calcula cuándo empezar cada pedido. Ejemplo: 9 h de tejido ÷ 3 h al día = 3 días, + 1 de margen = empezar 4 días antes.</p>
      <button class="btn full" style="margin-top:14px">Guardar</button></form>`;
  if (sec === 'usuarios') html = `<div class="card">${S.d.perfiles.map(p => `<div class="li"><span class="ic">${p.rol==='admin'?'⭐':'👤'}</span>
      <div class="grow"><div class="t">${esc(p.nombre)}</div><div class="muted mini">${esc(p.email||'')} · ${p.activo ? (p.rol==='admin' ? 'administradora' : 'ayudante') : '<b style="color:var(--alerta)">esperando aprobación</b>'}</div></div>
      ${S.perfil && p.id === S.perfil.id ? '<span class="muted mini">tú</span>' : `<select class="i" style="width:auto" data-u="${p.id}">
        <option value="off" ${!p.activo?'selected':''}>Sin acceso</option><option value="ayuda" ${p.activo&&p.rol!=='admin'?'selected':''}>Ayudante</option><option value="admin" ${p.activo&&p.rol==='admin'?'selected':''}>Admin</option></select>`}</div>`).join('')}
      <p class="muted mini">Las ayudantes ven pedidos, catálogo y estambre, pero no Cuentas ni Ajustes. Para agregar a alguien, que abra la app y toque "Crear cuenta".</p></div>`;
  if (sec === 'respaldo') html = `<div class="card"><p>Descarga una copia de toda la información (pedidos, estambre, modelos, pagos) en un archivo. Guárdala en Drive de vez en cuando.</p>
      <button class="btn full" id="bk">⬇️ Descargar respaldo</button></div>`;
  pagina('Ajustes', `<div class="chips">${Object.entries(secs).map(([k,v]) => `<a class="chip ${k===sec?'on':''}" href="#/ajustes/${k}">${v}</a>`).join('')}</div>${html}`, { atras:true, nav:'mas' });
  const fa = $('#fa');
  if (fa) fa.onsubmit = async e => {
    e.preventDefault(); const f = formData(fa);
    if (sec === 'negocio'){ await guardar(async () => { const r = await DB.saveOne('negocio', f); S.negocio = { ...S.negocio, ...(r || f) }; }, 'Guardado ✔'); }
    else {
      const patch = {};
      Object.entries(f).forEach(([k,v]) => {
        if (k.startsWith('h_')) (patch.horas = patch.horas || { ...A.horas })[k.slice(2)] = num(v);
        else if (k.startsWith('f_')) (patch.factor = patch.factor || { ...A.factor })[k.slice(2)] = num(v);
        else patch[k] = num(v);
      });
      await guardar(() => guardarAjustes(patch), 'Guardado ✔');
    }
    render();
  };
  $$('[data-u]').forEach(s => s.onchange = async () => {
    const v = s.value; const patch = v === 'off' ? { activo:false } : { activo:true, rol:v };
    await guardar(() => DB.upd('perfiles', s.dataset.u, patch), 'Usuario actualizado'); await recargar('perfiles'); render();
  });
  const bk = $('#bk'); if (bk) bk.onclick = () => {
    const data = { app:'enredaditos-galia', version:APP_VERSION, fecha:new Date().toISOString(), negocio:S.negocio, ajustes:S.ajustes };
    TABLAS.forEach(t => data[t] = S.d[t]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type:'application/json' }));
    a.download = `respaldo-${nombreNegocio().toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${hoy()}.json`; a.click();
  };
});

/* ---------- Ayuda ---------- */
ruta('ayuda', () => pagina('Cómo se usa', `
  <div class="card"><h2>1. Da de alta tu estambre 🧶</h2><p>En <b>Estambre → Nuevo material</b> registra cada color: marca, cuánto trae la bola (ej. 50 g) y cuánto te costó. La app saca el <b>costo por gramo</b>. Pesa lo que ya tienes y ponlo en "¿Cuánto tienes ahorita?".</p></div>
  <div class="card"><h2>2. Crea tus modelos con su receta 🧸</h2><p>En <b>Catálogo → Nuevo modelo</b> sube la foto y anota cuántos gramos de cada color lleva una pieza, más relleno, ojos y empaque. La app te dice cuánto te cuesta y un precio sugerido.</p>
    <p class="muted mini">¿No sabes cuántos gramos lleva? Pesa la bola antes de empezar y al terminar: la diferencia es lo que usaste.</p></div>
  <div class="card"><h2>3. Registra pedidos 📋</h2><p><b>Del catálogo</b>: eliges el modelo y ya trae precio y material. <b>Personalizado</b>: eliges tamaño y dificultad, agregas el estambre estimado y la app te cotiza. Puedes registrar anticipo y mandar la confirmación por WhatsApp.</p></div>
  <div class="card"><h2>4. Cuando termines una pieza ✔</h2><p>Toca <b>Terminé una pieza</b> (en Hoy) o <b>Ya lo terminé</b> (en el pedido). El estambre se descuenta solo. Si es para vender después, se suma a tus <b>piezas listas</b>.</p></div>
  <div class="card"><h2>5. Compras y avisos 🛒</h2><p>Cuando compres, usa <b>Compré</b> en el material. La <b>Lista de compras</b> te dice qué falta para tus pedidos y qué se está acabando. Cada mes, pesa tu estambre con <b>Pesar</b> para corregir diferencias.</p></div>
  <div class="card"><h2>6. Precios por tamaño y dificultad 💰</h2><p>En <b>Más → Ajustes → Precios</b> pones cuánto vale tu hora y cuántas horas tarda cada tamaño. Así el precio de lo personalizado sale parejo y justo.</p></div>
`, { atras:true, nav:'mas' }));

/* =====================================================================
   CATÁLOGO PÚBLICO (?catalogo) · lo que ven las clientas
   ===================================================================== */
function vistaPublica(cat='Todos'){
  const N = S.negocio;
  const mods = S.d.modelos.filter(m => m.publico).sort((a,b) => (b.destacado - a.destacado) || a.nombre.localeCompare(b.nombre, 'es', { sensitivity:'base' }));
  const cats = ['Todos', ...CATEGORIAS.filter(c => mods.some(m => m.categoria === c))];
  const lista = mods.filter(m => cat === 'Todos' || m.categoria === cat);
  const precio = m => num(m.precio) > 0 ? num(m.precio) : num(m.precio_sugerido) > 0 ? num(m.precio_sugerido) : (S.d.materiales.length ? cotizarModelo(m).sugerido : 0);
  const wa = N.whatsapp ? waLink(N.whatsapp, `¡Hola ${N.nombre}! 🧶 Quiero pedir un amigurumi personalizado.`) : '';
  document.title = `${N.nombre} · Catálogo`;
  $('#app').innerHTML = `
    <div class="pub-hero"><img src="img/logo.png" alt=""><h1>${nombreHtml()}</h1><p class="muted">${esc(N.lema)}</p><p>${esc(N.mensaje_catalogo||'')}</p>
      <div class="row" style="justify-content:center;gap:8px">${N.facebook ? `<a class="btn chico sec" href="${esc(N.facebook)}" target="_blank" rel="noopener">Facebook</a>` : ''}${N.instagram ? `<a class="btn chico sec" href="${esc(N.instagram)}" target="_blank" rel="noopener">Instagram</a>` : ''}</div></div>
    <main>
      <div class="chips">${cats.map(c => `<button class="chip ${c===cat?'on':''}" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      ${lista.length ? `<div class="prod-grid">${lista.map(m => `<a class="prod" href="javascript:void 0" data-m="${m.id}">
        <div class="ph" style="background-image:url('${esc(m.foto_url || 'img/logo.png')}')">${m.destacado ? '<span class="star">★</span>' : ''}<span class="stock ${num(m.existencia) ? '' : 'pedido'}">${num(m.existencia) ? 'Disponible ya' : 'Sobre pedido'}</span></div>
        <div class="tx"><b>${esc(m.nombre)}</b>${precio(m) ? `<span>${money(precio(m))}</span>` : ''}<div class="muted mini">${TAMANOS[m.tamano] ? TAMANOS[m.tamano][0] : ''}${m.cm ? ' · ' + m.cm + ' cm' : ''}</div></div></a>`).join('')}</div>`
        : vacio('🧸', 'Pronto agregaremos modelos.')}
      <div class="card amarillo" style="margin-top:14px;text-align:center"><h2>✨ ¿Quieres uno personalizado?</h2><p>Mándanos una foto de lo que te gustaría (tu mascota, tu personaje favorito, tus colores) y te cotizamos según tamaño y dificultad.</p></div>
    </main>
    ${wa ? `<a class="wa-float" href="${wa}" target="_blank" rel="noopener">💬 Pedir por WhatsApp</a>` : ''}`;
  $$('[data-c]').forEach(b => b.onclick = () => vistaPublica(b.dataset.c));
  $$('[data-m]').forEach(a => a.onclick = () => {
    const m = byId('modelos', a.dataset.m);
    const t = `¡Hola ${N.nombre}! 🧶 Me interesa el *${m.nombre}*${precio(m) ? ' (' + money(precio(m)) + ')' : ''}. ¿Me das más información?`;
    modal(`${htmlGaleria(fotosDe(m), m.nombre)}
      <h2>${esc(m.nombre)}</h2>${precio(m) ? `<div class="big">${money(precio(m))}</div>` : ''}
      <p class="muted">${TAMANOS[m.tamano] ? TAMANOS[m.tamano][0] + ' · ' + TAMANOS[m.tamano][1] : ''}${m.cm ? ' · ' + m.cm + ' cm aprox.' : ''}</p>
      ${m.descripcion ? `<p>${esc(m.descripcion)}</p>` : ''}
      <p><b>${num(m.existencia) ? '✅ Disponible para entrega inmediata' : '🧶 Se teje sobre pedido'}</b></p>
      ${N.whatsapp ? `<a class="btn verde full" target="_blank" rel="noopener" href="${waLink(N.whatsapp, t)}">💬 Lo quiero</a>` : ''}
      <button class="btn sec full" style="margin-top:8px" onclick="closeModal()">Cerrar</button>`, el => activarGalerias(el));
  });
}
