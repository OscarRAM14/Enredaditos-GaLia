/* =====================================================================
   Enredaditos · pantallas: Hoy, Pedidos, Catálogo y Estambre
   ===================================================================== */

/* ---------- Editor de materiales (filas: material + cantidad) ---------- */
function editorLineas(cont, lineas, onChange){
  const mats = (S.d.materiales || []).filter(m => m.activo !== false).sort((a,b) => (a.categoria+a.nombre).localeCompare(b.categoria+b.nombre));
  const opts = sel => `<option value="">Elige material…</option>` + Object.keys(CAT_MAT).map(c => {
    const g = mats.filter(m => m.categoria === c); if (!g.length) return '';
    return `<optgroup label="${CAT_MAT[c][1]}">${g.map(m => `<option value="${m.id}" ${m.id===sel?'selected':''}>${esc(nombreMat(m))} (${m.unidad})</option>`).join('')}</optgroup>`;
  }).join('');
  const pintar = () => {
    cont.innerHTML = lineas.map((l,i) => `<div class="mat-fila">
        <select class="i" data-i="${i}" data-k="material_id">${opts(l.material_id)}</select>
        <input class="i" type="number" step="0.1" min="0" inputmode="decimal" placeholder="${(byId('materiales', l.material_id)||{}).unidad || 'g'}" value="${l.cantidad ?? ''}" data-i="${i}" data-k="cantidad">
        <button type="button" class="btn chico peligro" data-q="${i}" aria-label="Quitar">✕</button></div>`).join('')
      + `<button type="button" class="btn chico sec" id="addLinea">＋ Agregar material</button>`
      + (mats.length ? '' : '<p class="muted mini">Primero da de alta tu estambre en la pestaña 🧶 Estambre.</p>');
    $$('[data-k]', cont).forEach(el => el.onchange = el.oninput = () => {
      const l = lineas[+el.dataset.i]; l[el.dataset.k] = el.dataset.k === 'cantidad' ? num(el.value) : el.value;
      if (el.dataset.k === 'material_id'){ pintar(); }
      onChange && onChange();
    });
    $$('[data-q]', cont).forEach(b => b.onclick = () => { lineas.splice(+b.dataset.q, 1); pintar(); onChange && onChange(); });
    $('#addLinea', cont).onclick = () => { lineas.push({ material_id:'', cantidad:null }); pintar(); };
  };
  pintar();
}
function htmlCotizacion(q, conDetalle=true){
  return `${conDetalle && q.detalle.length ? `<table class="tabla">${q.detalle.map(x => `<tr><td>${esc(nombreMat(x.m))}</td><td class="r">${cant(x.cantidad, x.m.unidad)}</td><td class="r">${money2(x.costo)}</td></tr>`).join('')}</table>` : ''}
    <div class="res"><span>Material</span><b>${money2(q.material)}</b></div>
    <div class="res"><span>Merma (${num(S.ajustes.merma_pct)}%)</span><b>${money2(q.merma)}</b></div>
    <div class="res"><span>Mano de obra (${(Math.round(q.horas*10)/10)} h × ${money(S.ajustes.tarifa_hora)})</span><b>${money2(q.mano)}</b></div>
    <div class="res"><span>Empaque</span><b>${money2(q.empaque)}</b></div>
    <div class="res"><span>Costo total</span><b>${money2(q.costo)}</b></div>
    <div class="res"><span>Ganancia (${num(S.ajustes.margen_pct)}%)</span><b>${money2(q.ganancia)}</b></div>
    <div class="res sug"><span>Precio sugerido</span><span>${money(q.sugerido)}${q.piezas > 1 ? ` <small class="mini">× ${q.piezas} = ${money(q.total)}</small>` : ''}</span></div>`;
}

/* =====================================================================
   HOY
   ===================================================================== */
ruta('hoy', () => {
  const H = hoy();
  const activos = S.d.pedidos.filter(p => ACTIVOS.includes(p.estado));
  const empezar = activos.filter(p => p.estado === 'confirmado' && fechaInicio(p) && fechaInicio(p) <= H).sort((a,b) => a.fecha_entrega.localeCompare(b.fecha_entrega));
  const lim = ymd(addDays(new Date(), 7));
  const entregas = activos.filter(p => p.fecha_entrega && ymd(new Date(p.fecha_entrega)) <= lim).sort((a,b) => a.fecha_entrega.localeCompare(b.fecha_entrega));
  const bajos = S.d.materiales.filter(m => m.activo !== false && bajoMinimo(m));
  const compras = listaCompras().filter(x => !x.porMinimo);
  const porCobrar = S.d.pedidos.filter(p => !['cancelado','cotizacion'].includes(p.estado)).reduce((s,p) => s + saldoDe(p), 0);
  const mes = H.slice(0,7);
  const vendido = S.d.pagos.filter(x => (x.fecha||'').startsWith(mes)).reduce((s,x) => s + num(x.monto), 0);
  const hechas = S.d.modelos.reduce((s,m) => s + num(m.existencia), 0);
  const filaPed = (p, extra='') => `<a class="li" href="#/pedido/${p.id}" style="text-decoration:none;color:inherit">
      <span class="ic tejer">${p.tipo === 'personalizado' ? '✨' : '🧸'}</span>
      <div class="grow"><div class="t">${esc(p.cliente)} · #${p.folio || ''}</div><div class="muted mini">${esc(tituloPedido(p))}${extra}</div></div>
      <span class="tag ${p.estado}">${ESTADOS[p.estado]}</span></a>`;
  pagina(`Hola, ${esc((S.perfil && S.perfil.nombre) || '')} 👋`, `
    <div class="grid3" style="margin-bottom:12px">
      <div class="stat"><b>${money(vendido)}</b><small>cobrado este mes</small></div>
      <div class="stat"><b>${money(porCobrar)}</b><small>por cobrar</small></div>
      <div class="stat"><b>${hechas}</b><small>piezas listas para vender</small></div>
    </div>
    <div class="grid2" style="margin-bottom:12px">
      <a class="btn" href="#/pedido-nuevo">＋ Pedido</a>
      <button class="btn fucsia" id="bTermine">✔ Terminé una pieza</button>
      <button class="btn sec" id="bVenta">🛍️ Venta rápida</button>
      <button class="btn sec" id="bUse">🧶 Usé estambre</button>
    </div>
    ${(() => { const t = temaDelDia(); return `<a class="card lila" href="#/aprender" style="display:flex;gap:12px;align-items:center;text-decoration:none;color:inherit;padding:12px 14px">
      <span style="font-size:1.75rem">🎓</span><div class="grow"><div class="muted mini">Idea para aprender hoy</div><b>${esc(t.nombre)}</b></div><span>›</span></a>`; })()}
    ${empezar.length ? `<div class="card amarillo"><h2>🧶 Empieza a tejer ya</h2><p class="muted mini">Según tus horas de tejido al día, estos pedidos ya deberían ir en el gancho.</p>${empezar.map(p => filaPed(p, ` · entrega ${fCorta(p.fecha_entrega)}`)).join('')}</div>` : ''}
    <div class="card"><h2>📅 Entregas de los próximos 7 días</h2>
      ${entregas.length ? entregas.map(p => filaPed(p, ` · ${fLarga(p.fecha_entrega)}${saldoDe(p) > 0 ? ' · debe ' + money(saldoDe(p)) : ''}`)).join('') : '<p class="muted">Sin entregas esta semana.</p>'}</div>
    ${compras.length ? `<a class="card lila" href="#/compras" style="display:block;text-decoration:none;color:inherit"><h2>🛒 Falta material para tus pedidos</h2>
      <p>${compras.slice(0,4).map(x => `${esc(nombreMat(x.m))}: faltan <b>${cant(x.falta, x.m.unidad)}</b>`).join('<br>')}</p><span class="muted mini">Ver lista de compras ›</span></a>` : ''}
    ${bajos.length ? `<div class="card"><h2>⚠️ Se está acabando</h2>${bajos.map(m => `<a class="li" href="#/material/${m.id}" style="text-decoration:none;color:inherit">${swatch(m)}
      <div class="grow"><div class="t">${esc(nombreMat(m))}</div><div class="muted mini">Quedan ${cant(existencia(m.id), m.unidad)} · mínimo ${cant(m.minimo, m.unidad)}</div></div></a>`).join('')}</div>` : ''}
  `);
  $('#bTermine').onclick = () => modalTermine();
  $('#bVenta').onclick = () => modalVentaRapida();
  $('#bUse').onclick = () => modalUsado({});
});

/* ---------- Terminé una pieza ---------- */
function modalTermine(pedido){
  const mods = S.d.modelos.slice().sort((a,b) => a.nombre.localeCompare(b.nombre));
  const lineas = pedido ? necesidadPedido(pedido).map(l => ({...l})) : [];
  modal(`<h2>✔ Terminé ${pedido ? 'el pedido #' + pedido.folio : 'una pieza'}</h2>
    <form id="ft">
      ${pedido ? `<p class="muted">${esc(tituloPedido(pedido))} · ${esc(pedido.cliente)}</p>` : `
      <label class="f">¿Qué modelo tejiste?</label>
      <select class="i" name="modelo_id" required><option value="">Elige…</option>${mods.map(m => `<option value="${m.id}">${esc(m.nombre)}</option>`).join('')}</select>
      <label class="f">¿Cuántas piezas?</label><input class="i" type="number" name="cantidad" min="1" value="1" inputmode="numeric">
      <p class="muted mini">Se suman a tus <b>piezas listas para vender</b>.</p>`}
      <label class="f">Material que se usó</label>
      <p class="muted mini">${pedido ? 'Revisa y corrige los gramos si usaste más o menos.' : 'Se llena solo con la receta del modelo. Corrige si usaste más o menos.'}</p>
      <div id="lin"></div>
      <button class="btn full" style="margin-top:14px">Guardar y descontar del inventario</button>
    </form>`, el => {
    const cont = $('#lin', el);
    const recalcular = () => {
      if (pedido) return;
      const mo = byId('modelos', $('[name=modelo_id]', el).value); const n = Math.max(1, num($('[name=cantidad]', el).value));
      lineas.length = 0; if (mo) recetaDe(mo.id).forEach(r => lineas.push({ material_id:r.material_id, cantidad: num(r.cantidad) * n }));
      editorLineas(cont, lineas);
    };
    if (!pedido){ $('[name=modelo_id]', el).onchange = recalcular; $('[name=cantidad]', el).oninput = recalcular; }
    editorLineas(cont, lineas);
    $('#ft', el).onsubmit = async e => {
      e.preventDefault(); const f = formData(e.target); e.target.querySelector('button.full').disabled = true;
      await guardar(async () => {
        if (pedido){
          await descontar(lineas, { pedido_id:pedido.id, modelo_id:pedido.modelo_id, nota:`Pedido #${pedido.folio} · ${pedido.cliente}` });
          await DB.upd('pedidos', pedido.id, { material_descontado:true, estado: ['confirmado','tejiendo'].includes(pedido.estado) ? 'listo' : pedido.estado });
          await recargar('pedidos');
        } else {
          const mo = byId('modelos', f.modelo_id); const n = Math.max(1, num(f.cantidad));
          await descontar(lineas, { modelo_id:mo.id, nota:`Terminé ${n} × ${mo.nombre}` });
          await DB.upd('modelos', mo.id, { existencia: num(mo.existencia) + n });
          await recargar('modelos');
        }
      }, '¡Listo! Inventario actualizado 🧶');
      closeModal(); render();
    };
  });
}

/* ---------- Usé estambre (salida manual) ---------- */
function modalUsado({ material_id=null, pedido_id=null }){
  const lineas = [{ material_id: material_id || '', cantidad:null }];
  const peds = S.d.pedidos.filter(p => ACTIVOS.includes(p.estado));
  modal(`<h2>🧶 Registrar material usado</h2>
    <p class="muted mini">Úsalo para pedidos personalizados, pruebas o cuando el estambre se fue en otra cosa. Tip: pesa la bola antes y después de tejer.</p>
    <form id="fu"><div id="lin"></div>
      <label class="f">¿Para qué fue? (opcional)</label>
      <select class="i" name="pedido_id"><option value="">Sin pedido</option>${peds.map(p => `<option value="${p.id}" ${p.id===pedido_id?'selected':''}>#${p.folio} · ${esc(p.cliente)}</option>`).join('')}</select>
      <input class="i" name="nota" placeholder="Nota, ej. prueba de color" style="margin-top:8px">
      <button class="btn full" style="margin-top:14px">Descontar del inventario</button></form>`, el => {
    editorLineas($('#lin', el), lineas);
    $('#fu', el).onsubmit = async e => {
      e.preventDefault(); const f = formData(e.target);
      if (!lineas.some(l => l.material_id && num(l.cantidad) > 0)) return toast('Agrega al menos un material con cantidad');
      await guardar(() => descontar(lineas, { pedido_id: f.pedido_id || null, nota: f.nota || 'Uso manual' }), 'Descontado ✔');
      closeModal(); render();
    };
  });
}

/* ---------- Venta rápida de una pieza ya hecha ---------- */
function modalVentaRapida(modeloId){
  const mods = S.d.modelos.filter(m => num(m.existencia) > 0);
  if (!mods.length) return toast('No tienes piezas listas. Registra una con "Terminé una pieza".', 3500);
  modal(`<h2>🛍️ Venta rápida</h2><p class="muted mini">Para cuando vendes una pieza que ya tenías hecha (bazar, tianguis, en persona).</p>
    <form id="fv">
      <label class="f">Pieza</label><select class="i" name="modelo_id">${mods.map(m => `<option value="${m.id}" ${m.id===modeloId?'selected':''}>${esc(m.nombre)} (hay ${m.existencia})</option>`).join('')}</select>
      <div class="grid2"><div><label class="f">Cantidad</label><input class="i" type="number" name="cantidad" min="1" value="1"></div>
      <div><label class="f">Precio c/u</label><input class="i" type="number" name="precio" min="0" inputmode="decimal"></div></div>
      <label class="f">Cliente (opcional)</label><input class="i" name="cliente" placeholder="Venta de mostrador">
      <label class="f">Cómo pagó</label><select class="i" name="metodo"><option>efectivo</option><option>transferencia</option><option>tarjeta</option></select>
      <button class="btn full verde" style="margin-top:14px">Registrar venta</button></form>`, el => {
    const sel = $('[name=modelo_id]', el), pr = $('[name=precio]', el);
    const ponPrecio = () => { const mo = byId('modelos', sel.value); pr.value = Math.round(precioModelo(mo)); };
    sel.onchange = ponPrecio; ponPrecio();
    $('#fv', el).onsubmit = async e => {
      e.preventDefault(); const f = formData(e.target); const mo = byId('modelos', f.modelo_id); const n = Math.max(1, num(f.cantidad));
      if (n > num(mo.existencia)) return toast(`Solo hay ${mo.existencia} pieza(s) lista(s)`);
      await guardar(async () => {
        const c = await clienteDe(f.cliente || 'Venta de mostrador', '');
        const p = await DB.ins('pedidos', { cliente_id: c && c.id, cliente: c ? c.nombre : 'Venta de mostrador', telefono:'', tipo:'catalogo', modelo_id:mo.id, descripcion:mo.nombre,
          colores:'', tamano:mo.tamano, dificultad:mo.dificultad, cantidad:n, fecha_entrega:new Date().toISOString(), precio: num(f.precio) * n, estado:'entregado',
          notas:'Venta rápida', material_descontado:true, de_existencia:true });
        await DB.ins('pagos', { pedido_id:p.id, monto: num(f.precio) * n, tipo:'liquidacion', metodo:f.metodo, fecha:hoy() });
        await DB.upd('modelos', mo.id, { existencia: num(mo.existencia) - n });
        await recargar('pedidos','pagos','modelos','clientes');
      }, '¡Venta registrada! 🎉');
      closeModal(); render();
    };
  });
}

/* =====================================================================
   PEDIDOS
   ===================================================================== */
function tituloPedido(p){
  const mo = p.modelo_id ? byId('modelos', p.modelo_id) : null;
  const base = mo ? mo.nombre : (p.descripcion || 'Personalizado');
  return (num(p.cantidad) > 1 ? p.cantidad + ' × ' : '') + base;
}
ruta('pedidos', (filtro='activos') => {
  const F = { activos:['Activos', p => ACTIVOS.includes(p.estado)], cotizacion:['Cotizaciones', p => p.estado === 'cotizacion'],
    entregado:['Entregados', p => p.estado === 'entregado'], cancelado:['Cancelados', p => p.estado === 'cancelado'], todos:['Todos', () => true] };
  const lista = S.d.pedidos.filter(F[filtro] ? F[filtro][1] : F.activos[1])
    .sort((a,b) => filtro === 'entregado' || filtro === 'todos' ? String(b.fecha_entrega).localeCompare(String(a.fecha_entrega)) : String(a.fecha_entrega).localeCompare(String(b.fecha_entrega)));
  pagina('Pedidos', `
    <div class="row between" style="margin-bottom:10px"><a class="btn" href="#/pedido-nuevo">＋ Nuevo pedido</a><a class="btn sec" href="#/calendario">📅 Calendario</a></div>
    <div class="chips">${Object.entries(F).map(([k,v]) => `<a class="chip ${k===filtro?'on':''}" href="#/pedidos/${k}">${v[0]}</a>`).join('')}</div>
    ${lista.length ? `<div class="card">${lista.map(p => { const mo = p.modelo_id && byId('modelos', p.modelo_id); const sal = saldoDe(p);
      return `<a class="li" href="#/pedido/${p.id}" style="text-decoration:none;color:inherit">
        ${mo && mo.foto_url ? `<span class="swatch" style="background-image:url('${esc(mo.foto_url)}');border-radius:12px"></span>` : `<span class="ic tejer">${p.tipo==='personalizado'?'✨':'🧸'}</span>`}
        <div class="grow"><div class="t">#${p.folio || ''} · ${esc(p.cliente)}</div>
        <div class="muted mini">${esc(tituloPedido(p))} · ${p.fecha_entrega ? fCorta(p.fecha_entrega) : 'sin fecha'}${sal > 0 && p.estado !== 'cotizacion' ? ` · <b style="color:var(--error)">debe ${money(sal)}</b>` : ''}</div></div>
        <span class="tag ${p.estado}">${ESTADOS[p.estado]}</span></a>`; }).join('')}</div>`
      : vacio('🧸', 'No hay pedidos aquí.')}
  `);
});

ruta('pedido', id => {
  const p = byId('pedidos', id); if (!p) return ir('#/pedidos');
  const mo = p.modelo_id && byId('modelos', p.modelo_id);
  const pagos = S.d.pagos.filter(x => x.pedido_id === p.id).sort((a,b) => a.fecha.localeCompare(b.fecha));
  const pagado = pagadoDe(p.id), saldo = saldoDe(p);
  const nec = necesidadPedido(p);
  const ini = fechaInicio(p);
  const neg = nombreNegocio();
  const msgConfirma = `¡Hola ${p.cliente.replace(/^Ejemplo: /,'')}! Soy ${(S.perfil && S.perfil.nombre) || ''} de ${neg} 🧶\nTe confirmo tu pedido #${p.folio}: ${tituloPedido(p)}${p.colores ? ' (' + p.colores + ')' : ''}.\nEntrega: ${p.fecha_entrega ? fLarga(p.fecha_entrega) : 'por definir'}.\nTotal: ${money(p.precio)}${pagado ? `. Abonado: ${money(pagado)}. Resta: ${money(saldo)}` : `. Anticipo para apartar: ${money(Math.round(num(p.precio) * num(S.ajustes.anticipo_pct) / 100))}`}.\n¡Gracias por tu confianza! 💛`;
  const msgListo = `¡Hola ${p.cliente.replace(/^Ejemplo: /,'')}! Tu ${tituloPedido(p)} ya está listo 🧸✨${saldo > 0 ? ` Resta por pagar ${money(saldo)}.` : ''} ¿A qué hora pasas por él?`;
  const fin = p.fecha_entrega ? new Date(new Date(p.fecha_entrega).getTime() + 30*60000) : null;
  pagina(`Pedido #${p.folio || ''}`, `
    <div class="card">
      <div class="row between"><h2 style="margin:0">${esc(p.cliente)}</h2><span class="tag ${p.estado}">${ESTADOS[p.estado]}</span></div>
      <p style="margin:.4em 0"><b>${esc(tituloPedido(p))}</b>${p.tipo==='personalizado' ? ' <span class="tag cotizacion">personalizado</span>' : ''}</p>
      ${p.descripcion && mo ? `<p class="muted">${esc(p.descripcion)}</p>` : ''}
      ${p.colores ? `<p>🎨 Colores: ${esc(p.colores)}</p>` : ''}
      <p>📏 ${TAMANOS[p.tamano] ? TAMANOS[p.tamano][0] : ''} · ${DIFICULTAD[p.dificultad] ? DIFICULTAD[p.dificultad][0] : ''} · ~${Math.round(horasPedido(p)*10)/10} h de tejido</p>
      <p>📅 Entrega: <b>${p.fecha_entrega ? fLarga(p.fecha_entrega) : 'sin fecha'}</b>${ini && ['confirmado','tejiendo'].includes(p.estado) ? `<br><span class="muted mini">Empezar a tejer a más tardar: ${fCorta(ini)}</span>` : ''}</p>
      ${p.telefono ? `<p>📱 ${esc(p.telefono)}</p>` : ''}
      ${p.foto_ref_url ? `<img class="foto-det" src="${esc(p.foto_ref_url)}" alt="Foto de referencia" style="max-height:260px;object-fit:contain">` : ''}
      ${p.notas ? `<div class="nota">${esc(p.notas)}</div>` : ''}
      <div class="fr">${Object.entries(ESTADOS).map(([k,v]) => `<button class="chip ${k===p.estado?'on':''}" data-e="${k}">${v}</button>`).join('')}</div>
    </div>
    <div class="card">
      <h2>📸 Foto del trabajo terminado</h2>
      ${p.foto_final_url ? `<img class="foto-det" src="${esc(p.foto_final_url)}" alt="" style="margin-bottom:8px">` : '<p class="muted mini">Tómale foto antes de entregarlo: así tu catálogo se llena con piezas reales que ya vendiste.</p>'}
      <div class="grid2"><button class="btn sec" id="bFF">${p.foto_final_url ? '🔄 Cambiar foto' : '📸 Tomar / subir foto'}</button>
      ${p.foto_final_url ? '<button class="btn fucsia" id="bAlCat">🧸 Pasar al catálogo</button>' : ''}</div>
    </div>
    <div class="card">
      <h2>💵 Pagos</h2>
      <div class="res"><span>Precio</span><b>${money(p.precio)}</b></div>
      ${pagos.map(x => `<div class="res"><span>${fCorta(x.fecha)} · ${esc(x.tipo === 'liquidacion' ? 'liquidación' : x.tipo)} · ${esc(x.metodo)}</span><span><b>${money(x.monto)}</b> <button class="btn chico peligro" data-dp="${x.id}">✕</button></span></div>`).join('')}
      <div class="res total"><span>${saldo > 0 ? 'Resta' : 'Pagado completo ✔'}</span><span>${saldo > 0 ? money(saldo) : ''}</span></div>
      <button class="btn sec full" id="bPago" style="margin-top:8px">＋ Registrar pago</button>
    </div>
    <div class="card">
      <h2>🧶 Material</h2>
      ${p.de_existencia ? '<p class="muted">Se tomó de las piezas que ya estaban hechas.</p>'
        : p.material_descontado ? '<p class="muted">✔ El material de este pedido ya se descontó del inventario.</p>'
        : nec.length ? `<table class="tabla">${nec.map(l => { const m = byId('materiales', l.material_id); const hay = existencia(l.material_id);
            return `<tr><td>${m ? swatch(m) : ''}</td><td>${esc(nombreMat(m))}</td><td class="r">${cant(l.cantidad, m && m.unidad)}</td><td class="r" style="color:${hay >= l.cantidad ? 'var(--ok)' : 'var(--error)'}">${hay >= l.cantidad ? '✔ hay' : 'faltan ' + cant(l.cantidad - hay, m && m.unidad)}</td></tr>`; }).join('')}</table>`
        : '<p class="muted">Sin lista de materiales. Al terminar, registra lo que usaste.</p>'}
      ${!p.material_descontado && !p.de_existencia && p.estado !== 'cancelado' ? `<button class="btn fucsia full" id="bTermine" style="margin-top:8px">✔ Ya lo terminé: descontar material</button>` : ''}
    </div>
    <div class="grid2">
      ${p.telefono ? `<a class="btn verde" target="_blank" rel="noopener" href="${waLink(p.telefono, msgConfirma)}">WhatsApp: confirmar</a>
      <a class="btn verde" target="_blank" rel="noopener" href="${waLink(p.telefono, msgListo)}">WhatsApp: ya está listo</a>` : ''}
      ${p.fecha_entrega ? `<a class="btn sec" target="_blank" rel="noopener" href="${gcalLink({ titulo:`Entregar ${tituloPedido(p)} · ${p.cliente}`, inicio:p.fecha_entrega, fin, detalles:`Pedido #${p.folio}. Resta: ${money(saldo)}` })}">📅 Google Calendar</a>` : ''}
      <a class="btn sec" href="#/pedido-editar/${p.id}">✏️ Editar</a>
      <button class="btn fucsia" id="bHoja">📄 ${p.estado === 'cotizacion' ? 'Cotización formal' : 'Nota de pedido'}</button>
    </div>
    <button class="btn peligro full" id="bBorrar" style="margin-top:12px">Borrar pedido</button>
  `, { atras:true, nav:'pedidos' });
  $$('[data-e]').forEach(b => b.onclick = async () => {
    const nuevo = b.dataset.e;
    await guardar(() => DB.upd('pedidos', p.id, { estado:nuevo }), 'Estado: ' + ESTADOS[nuevo]); await recargar('pedidos');
    if (nuevo === 'listo' && !p.material_descontado && !p.de_existencia) { render(); return modalTermine(byId('pedidos', p.id)); }
    render();
  });
  $$('[data-dp]').forEach(b => b.onclick = async () => { if (!await confirmar('¿Borrar este pago?')) return; await guardar(() => DB.del('pagos', b.dataset.dp), 'Pago borrado'); await recargar('pagos'); render(); });
  $('#bPago').onclick = () => modalPago(p);
  $('#bHoja').onclick = () => { const esCot = p.estado === 'cotizacion'; const ini = p.fecha_entrega ? Math.max(1, Math.round((new Date(p.fecha_entrega) - new Date()) / 86400000)) : diasDeTejido(horasPedido(p));
    modalHoja({ tipo: esCot ? 'cotizacion' : 'nota', folio: String(p.folio || ''), modelo_id: p.modelo_id, tamano: p.tamano, cliente: p.cliente.replace(/^Ejemplo: /,''),
      pieza: tituloPedido(p), colores: p.colores || '', detalles: detallesPieza({ tamano:p.tamano, cm: mo && mo.cm, dificultad:p.dificultad, cantidad:p.cantidad }),
      fotoPropia: p.foto_final_url || p.foto_ref_url || null, fotoPropiaTxt: p.foto_final_url ? 'Foto del trabajo terminado' : 'Foto de referencia del cliente',
      fotoPropiaPie: p.foto_final_url ? 'Tu pieza terminada' : 'Referencia enviada por el cliente',
      total: num(p.precio), anticipo: Math.round(num(p.precio) * num(S.ajustes.anticipo_pct) / 100), pagado: pagado, dias: ini,
      entregaTxt: p.fecha_entrega ? 'Entrega: ' + fLarga(p.fecha_entrega) : '',
      condiciones: ['Gracias por tu compra. Conserva esta nota.', saldo > 0 ? `El resto (${money(saldo)}) se paga al recibir tu pieza.` : 'Pedido pagado por completo.', 'Cada pieza se teje a mano y es única.'] }); };
  $('#bFF').onclick = async () => {
    const [url] = await subirFotosEditadas({ multiple:false, carpeta:'trabajos', titulo:'Foto del trabajo terminado' }); if (!url) return;
    await guardar(() => DB.upd('pedidos', p.id, { foto_final_url:url }), 'Foto guardada 📸'); await recargar('pedidos'); render();
    modalAlCatalogo(byId('pedidos', p.id));
  };
  const bac = $('#bAlCat'); if (bac) bac.onclick = () => modalAlCatalogo(p);
  const bt = $('#bTermine'); if (bt) bt.onclick = () => modalTermine(p);
  $('#bBorrar').onclick = async () => {
    if (!await confirmar('¿Borrar este pedido y sus pagos? El material ya descontado NO se regresa.')) return;
    await guardar(() => DB.del('pedidos', p.id), 'Pedido borrado'); await recargar('pedidos','pagos'); ir('#/pedidos');
  };
});
function modalPago(p){
  const saldo = saldoDe(p);
  const tieneAnticipo = S.d.pagos.some(x => x.pedido_id === p.id);
  const sugerido = tieneAnticipo ? saldo : Math.min(saldo, Math.round(num(p.precio) * num(S.ajustes.anticipo_pct) / 100));
  modal(`<h2>Registrar pago</h2><form id="fp">
    <label class="f">Monto</label><input class="i" type="number" name="monto" min="1" inputmode="decimal" value="${sugerido || ''}" required>
    <div class="grid2"><div><label class="f">Tipo</label><select class="i" name="tipo"><option value="anticipo" ${!tieneAnticipo?'selected':''}>anticipo</option><option value="abono">abono</option><option value="liquidacion" ${tieneAnticipo?'selected':''}>liquidación</option></select></div>
    <div><label class="f">Método</label><select class="i" name="metodo"><option>efectivo</option><option>transferencia</option><option>tarjeta</option></select></div></div>
    <label class="f">Fecha</label><input class="i" type="date" name="fecha" value="${hoy()}">
    <button class="btn full verde" style="margin-top:14px">Guardar pago</button></form>`, el => {
    $('#fp', el).onsubmit = async e => {
      e.preventDefault(); const f = formData(e.target);
      await guardar(async () => {
        await DB.ins('pagos', { pedido_id:p.id, monto:num(f.monto), tipo:f.tipo, metodo:f.metodo, fecha:f.fecha });
        if (p.estado === 'cotizacion') await DB.upd('pedidos', p.id, { estado:'confirmado' });
      }, 'Pago guardado 💵');
      await recargar('pagos','pedidos'); closeModal(); render();
    };
  });
}

/* ---------- Pasar la foto de un pedido al catálogo ---------- */
function modalAlCatalogo(p){
  const mo = p.modelo_id && byId('modelos', p.modelo_id);
  const yaEsta = mo && fotosDe(mo).includes(p.foto_final_url);
  modal(`<h2>🧸 ¿Agregar al catálogo?</h2>
    <img src="${esc(p.foto_final_url)}" alt="" style="width:120px;border-radius:12px;float:right;margin-left:10px">
    <p>Las piezas que ya vendiste son tu mejor muestra. Las clientas ven que es trabajo real.</p><div style="clear:both"></div>
    ${mo ? `<button class="btn full" id="aGal" ${yaEsta?'disabled':''} style="margin-top:8px">${yaEsta ? '✔ Ya está en la galería de ' + esc(mo.nombre) : '➕ Agregar a las fotos de “' + esc(mo.nombre) + '”'}</button>` : ''}
    <button class="btn ${mo ? 'sec' : ''} full" id="aNuevo" style="margin-top:8px">✨ Crear un modelo nuevo con esta foto</button>
    <button class="btn sec full" style="margin-top:8px" onclick="closeModal()">Ahora no</button>`, el => {
    const ag = $('#aGal', el); if (ag) ag.onclick = async () => {
      const fs = [...fotosDe(mo), p.foto_final_url];
      await guardar(() => DB.upd('modelos', mo.id, { fotos:fs, foto_url:fs[0] }), 'Agregada al catálogo 🧸'); await recargar('modelos'); closeModal();
    };
    $('#aNuevo', el).onclick = () => {
      const n = Math.max(1, num(p.cantidad));
      S._prefillModelo = { nombre: (p.descripcion || '').split(/[.,(]/)[0].trim().slice(0, 60), categoria: p.tipo === 'personalizado' ? 'Personalizados' : (mo ? mo.categoria : 'Animalitos'),
        descripcion: p.descripcion || '', tamano: p.tamano || 'chico', dificultad: p.dificultad || 'facil', horas: p.horas || null, precio: Math.round(num(p.precio) / n) || null,
        fotos:[p.foto_final_url], foto_url:p.foto_final_url, receta: (p.materiales && p.materiales.length) ? p.materiales : (mo ? recetaDe(mo.id) : []), origen:`el pedido #${p.folio}` };
      closeModal(); ir('#/modelo-nuevo');
    };
  });
}

/* ---------- Formulario de pedido (nuevo / editar) ---------- */
ruta('pedido-nuevo', (modeloId) => formPedido(null, modeloId));
ruta('pedido-editar', id => formPedido(byId('pedidos', id)));
function formPedido(p, modeloId){
  const nuevo = !p;
  p = p || { tipo: modeloId ? 'catalogo' : 'catalogo', modelo_id: modeloId || '', cantidad:1, tamano:'chico', dificultad:'facil', estado:'confirmado', materiales:null };
  const lineas = (p.materiales || []).map(l => ({...l}));
  const mods = S.d.modelos.slice().sort((a,b) => a.nombre.localeCompare(b.nombre));
  const e0 = p.fecha_entrega ? toLocalInput(p.fecha_entrega) : (() => { const d = addDays(new Date(), 7); d.setHours(17,0,0,0); return toLocalInput(d.toISOString()); })();
  pagina(nuevo ? 'Nuevo pedido' : `Editar #${p.folio}`, `
    <form id="fped" class="card">
      <div class="chips"><button type="button" class="chip ${p.tipo!=='personalizado'?'on':''}" data-t="catalogo">🧸 Del catálogo</button><button type="button" class="chip ${p.tipo==='personalizado'?'on':''}" data-t="personalizado">✨ Personalizado</button></div>
      <label class="f">Cliente</label><input class="i" name="cliente" list="dlc" required value="${esc(p.cliente||'')}" autocomplete="off">
      <datalist id="dlc">${S.d.clientes.map(c => `<option value="${esc(c.nombre)}">`).join('')}</datalist>
      <label class="f">WhatsApp</label><input class="i" name="telefono" type="tel" inputmode="tel" value="${esc(p.telefono||'')}" placeholder="10 dígitos">
      <div id="bloqueCat">
        <label class="f">Modelo</label><select class="i" name="modelo_id"><option value="">Elige…</option>${mods.map(m => `<option value="${m.id}" ${m.id===p.modelo_id?'selected':''}>${esc(m.nombre)}${num(m.existencia) ? ` (hay ${m.existencia} hechos)` : ''}</option>`).join('')}</select>
        <label class="check" id="lblExist" style="display:none"><input type="checkbox" name="de_existencia" ${p.de_existencia?'checked':''}> Tomarlo de las piezas que ya tengo hechas</label>
      </div>
      <label class="f">Descripción / detalles</label><textarea class="i" name="descripcion" placeholder="Ej. perrito parecido a su mascota, con su nombre bordado">${esc(p.descripcion||'')}</textarea>
      <label class="f">Colores</label><input class="i" name="colores" value="${esc(p.colores||'')}" placeholder="Ej. blanco y lila">
      <div class="grid2">
        <div><label class="f">Tamaño</label><select class="i" name="tamano">${opciones(TAMANOS, p.tamano)}</select></div>
        <div><label class="f">Dificultad</label><select class="i" name="dificultad">${opciones(DIFICULTAD, p.dificultad)}</select></div>
        <div><label class="f">Piezas</label><input class="i" type="number" name="cantidad" min="1" value="${p.cantidad||1}"></div>
        <div><label class="f">Horas (opcional)</label><input class="i" type="number" step="0.5" name="horas" min="0" value="${p.horas ?? ''}" placeholder="automático"></div>
      </div>
      <div id="bloquePers">
        <label class="f">Material estimado por pieza (para cotizar y apartar estambre)</label><div id="lin"></div>
      </div>
      <div class="card lila" style="margin-top:12px" id="cot"></div>
      <label class="f">Precio total acordado</label><input class="i" type="number" name="precio" min="0" inputmode="decimal" value="${p.precio ?? ''}" required>
      <label class="f">Fecha y hora de entrega</label><input class="i" type="datetime-local" name="fecha_entrega" value="${e0}" required>
      <label class="f">Estado</label><select class="i" name="estado">${opciones(ESTADOS, p.estado)}</select>
      <label class="f">Foto de referencia (opcional)</label><input class="i" type="file" accept="image/*" name="foto">
      ${p.foto_ref_url ? `<img src="${esc(p.foto_ref_url)}" style="max-width:120px;border-radius:10px;margin-top:6px">` : ''}
      <label class="f">Notas</label><textarea class="i" name="notas">${esc(p.notas||'')}</textarea>
      ${nuevo ? `<label class="f">Anticipo recibido (opcional)</label><input class="i" type="number" name="anticipo" min="0" inputmode="decimal" placeholder="0">` : ''}
      <button class="btn full" style="margin-top:14px">${nuevo ? 'Guardar pedido' : 'Guardar cambios'}</button>
    </form>`, { atras:true, nav:'pedidos' });
  const fm = $('#fped'); let tipo = p.tipo === 'personalizado' ? 'personalizado' : 'catalogo';
  const precioIn = $('[name=precio]', fm); let precioTocado = !nuevo;
  precioIn.oninput = () => precioTocado = true;
  const calc = () => {
    const f = formData(fm); const mo = byId('modelos', f.modelo_id); const n = Math.max(1, num(f.cantidad));
    $('#bloquePers').style.display = tipo === 'personalizado' ? '' : 'none';
    $('#lblExist').style.display = tipo === 'catalogo' && mo && num(mo.existencia) > 0 ? '' : 'none';
    let q;
    if (tipo === 'catalogo' && mo){
      q = cotizar({ lineas: recetaDe(mo.id), tamano:f.tamano, dificultad:f.dificultad, horas: num(f.horas) || mo.horas, piezas:n });
      if (num(mo.precio) > 0){ q.sugerido = num(mo.precio); q.total = q.sugerido * n; }
    } else q = cotizar({ lineas, tamano:f.tamano, dificultad:f.dificultad, horas: num(f.horas) || null, piezas:n });
    $('#cot').innerHTML = `<h3>🧮 Cotización</h3>${htmlCotizacion(q, tipo === 'personalizado')}
      ${tipo==='catalogo' && mo && num(mo.precio) > 0 ? '<p class="muted mini">Este modelo tiene precio fijo en el catálogo.</p>' : ''}
      <button type="button" class="btn chico sec" id="usarSug" style="margin-top:8px">Usar ${money(q.total)}</button>`;
    $('#usarSug').onclick = () => { precioIn.value = q.total; precioTocado = true; };
    if (!precioTocado) precioIn.value = q.total;
  };
  $$('[data-t]').forEach(b => b.onclick = () => { tipo = b.dataset.t; $$('[data-t]').forEach(x => x.classList.toggle('on', x === b)); calc(); });
  $('[name=modelo_id]', fm).onchange = () => { const mo = byId('modelos', $('[name=modelo_id]', fm).value);
    if (mo){ $('[name=tamano]', fm).value = mo.tamano || 'chico'; $('[name=dificultad]', fm).value = mo.dificultad || 'facil'; } calc(); };
  ['tamano','dificultad','cantidad','horas'].forEach(n => $(`[name=${n}]`, fm).addEventListener('input', calc));
  editorLineas($('#lin'), lineas, calc);
  const cli = $('[name=cliente]', fm); cli.onchange = () => { const c = S.d.clientes.find(x => x.nombre === cli.value); if (c && c.telefono && !$('[name=telefono]', fm).value) $('[name=telefono]', fm).value = c.telefono; };
  calc();
  fm.onsubmit = async e => {
    e.preventDefault(); const f = formData(fm); const btn = fm.querySelector('button.full'); btn.disabled = true;
    if (tipo === 'catalogo' && !f.modelo_id){ btn.disabled = false; return toast('Elige un modelo o cambia a "Personalizado"'); }
    try {
      await guardar(async () => {
        const file = $('[name=foto]', fm).files[0];
        const foto = file ? await DB.subir(await comprimir(file), 'referencias') : (p.foto_ref_url || '');
        const c = await clienteDe(f.cliente, f.telefono);
        const mo = byId('modelos', f.modelo_id);
        const deEx = tipo === 'catalogo' && f.de_existencia && mo && num(mo.existencia) >= Math.max(1, num(f.cantidad));
        const row = { cliente_id: c && c.id, cliente:f.cliente.trim(), telefono:f.telefono, tipo, modelo_id: tipo === 'catalogo' ? f.modelo_id : null,
          descripcion:f.descripcion || (mo ? mo.nombre : ''), colores:f.colores, tamano:f.tamano, dificultad:f.dificultad, cantidad: Math.max(1, num(f.cantidad)),
          horas: num(f.horas) || null, materiales: tipo === 'personalizado' ? lineas.filter(l => l.material_id && num(l.cantidad) > 0) : null,
          precio:num(f.precio), fecha_entrega:new Date(f.fecha_entrega).toISOString(), estado:f.estado, foto_ref_url:foto, notas:f.notas };
        let r;
        if (nuevo){
          if (deEx){ row.de_existencia = true; row.material_descontado = true; if (row.estado === 'confirmado') row.estado = 'listo'; }
          r = await DB.ins('pedidos', row);
          if (deEx) await DB.upd('modelos', mo.id, { existencia: num(mo.existencia) - row.cantidad });
          if (num(f.anticipo) > 0){ await DB.ins('pagos', { pedido_id:r.id, monto:num(f.anticipo), tipo:'anticipo', metodo:'efectivo', fecha:hoy() }); if (r.estado === 'cotizacion') await DB.upd('pedidos', r.id, { estado:'confirmado' }); }
        } else r = await DB.upd('pedidos', p.id, row);
        await recargar('pedidos','pagos','modelos','clientes');
        ir('#/pedido/' + r.id);
      }, 'Pedido guardado 🧸');
    } catch(err){ btn.disabled = false; }
  };
}

/* =====================================================================
   CATÁLOGO (modelos)
   ===================================================================== */
ruta('catalogo', (cat='Todos') => {
  const cats = ['Todos', ...CATEGORIAS.filter(c => S.d.modelos.some(m => m.categoria === c))];
  const lista = S.d.modelos.filter(m => cat === 'Todos' || m.categoria === cat).sort((a,b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity:'base' }));
  const linkPub = location.href.split('#')[0].split('?')[0] + '?catalogo';
  pagina('Catálogo', `
    <div class="grid2" style="margin-bottom:8px"><button class="btn fucsia" id="bDesdeFoto">📸 Nuevo desde una foto</button><a class="btn" href="#/modelo-nuevo">＋ Nuevo modelo</a></div>
    <div id="impCat"></div>
    <button class="btn sec full" id="bLink" style="margin-bottom:10px">🔗 Catálogo para clientes</button>
    <div class="chips">${cats.map(c => `<a class="chip ${c===cat?'on':''}" href="#/catalogo/${encodeURIComponent(c)}">${esc(c)}</a>`).join('')}</div>
    ${lista.length ? `<div class="prod-grid">${lista.map(m => `<a class="prod" href="#/modelo/${m.id}">
      <div class="ph" style="background-image:url('${esc(m.foto_url || 'img/logo.png')}')">${m.destacado ? '<span class="star">★</span>' : ''}${!m.publico ? '<span class="hid">oculto</span>' : ''}
        <span class="stock ${num(m.existencia) ? '' : 'pedido'}">${num(m.existencia) ? m.existencia + ' listo' + (m.existencia > 1 ? 's' : '') : 'sobre pedido'}</span></div>
      <div class="tx"><b>${esc(m.nombre)}</b><span>${money(precioModelo(m))}</span><div class="muted mini">${TAMANOS[m.tamano] ? TAMANOS[m.tamano][0] : ''}${m.cm ? ' · ' + m.cm + ' cm' : ''}</div></div></a>`).join('')}</div>`
      : vacio('📸', 'Tu catálogo empieza con fotos de lo que ya has vendido. Toca "Nuevo desde una foto", acomódala y ponle nombre y receta de estambre.')}
  `);
  sincronizarSugeridos();
  ofrecerImportacion();
  $('#bDesdeFoto').onclick = async () => {
    const urls = await subirFotosEditadas({ multiple:true, titulo:'Foto para el catálogo' }); if (!urls.length) return;
    S._prefillModelo = { fotos:urls, foto_url:urls[0] }; ir('#/modelo-nuevo');
  };
  $('#bLink').onclick = () => modal(`<h2>Catálogo para clientes</h2><p>Este enlace muestra tus modelos <b>públicos</b> con foto y precio, y un botón para pedir por WhatsApp. No muestra costos ni inventario.</p>
    <input class="i" readonly value="${esc(linkPub)}" onclick="this.select()">
    <div class="grid2" style="margin-top:10px"><button class="btn" id="cp">Copiar enlace</button><a class="btn sec" href="${esc(linkPub)}" target="_blank" rel="noopener">Ver cómo se ve</a></div>
    ${S.negocio.whatsapp ? '' : '<p class="nota">Pon tu WhatsApp en Más → Ajustes → Mi negocio para que funcione el botón de pedir.</p>'}`, el => {
      $('#cp', el).onclick = () => navigator.clipboard.writeText(linkPub).then(() => toast('Enlace copiado ✔'), () => toast('Mantén presionado para copiar'));
    });
});

/* Modelos de Elena preparados (fotos con logo en /catalogo). Solo admin; se agregan una vez, sin duplicar por nombre. */
const _normNombre = t => String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
async function modelosPendientes(){
  try {
    const r = await fetch('catalogo/modelos.json?v=' + APP_VERSION, { cache:'no-cache' }); if (!r.ok) return [];
    const j = await r.json(); const lista = j.modelos || [];
    // nombres corregidos: si ya existe con el nombre de antes, se renombra en lugar de duplicarlo
    if (isAdmin()) for (const x of lista) for (const viejo of (x.antes || [])){
      const m = S.d.modelos.find(m => _normNombre(m.nombre) === _normNombre(viejo));
      if (m && !S.d.modelos.some(o => _normNombre(o.nombre) === _normNombre(x.nombre))){
        try { await DB.upd('modelos', m.id, { nombre:x.nombre }); m.nombre = x.nombre; } catch(e){ console.warn('renombrar', e); }
      }
    }
    const ya = new Set(S.d.modelos.map(m => _normNombre(m.nombre)));
    return lista.filter(x => !ya.has(_normNombre(x.nombre)) && !(x.antes || []).some(v => ya.has(_normNombre(v))));
  } catch(e){ return []; }
}
async function ofrecerImportacion(){
  if (!isAdmin()) return;
  const antes = S.d.modelos.map(m => m.nombre).join('|');
  const pend = await modelosPendientes();
  if (S.d.modelos.map(m => m.nombre).join('|') !== antes && location.hash.startsWith('#/catalogo')) return render();
  const box = $('#impCat'); if (!box || !pend.length) return;
  box.innerHTML = `<div class="card lila" style="margin-bottom:10px"><h3>🧸 ${pend.length} modelos tuyos listos para agregar</h3>
    <p class="muted mini">Ya tienen su foto con el logo. Se agregan <b>ocultos</b> para clientes: entra a cada uno, pon su precio y medida y marca "Mostrar en el catálogo para clientes".</p>
    <div class="mini-fotos" style="display:flex;gap:6px;overflow-x:auto;margin:8px 0">${pend.map(x => `<img src="${esc(x.foto)}" alt="${esc(x.nombre)}" style="width:64px;height:64px;border-radius:10px;object-fit:cover;flex:none">`).join('')}</div>
    <button class="btn fucsia full" id="bImp">Agregar ${pend.length} modelos al catálogo</button></div>`;
  $('#bImp').onclick = async () => {
    const btn = $('#bImp'); btn.disabled = true; let ok = 0, fallos = [];
    for (const x of pend){
      btn.textContent = `Agregando ${ok + fallos.length + 1} de ${pend.length}…`;
      try {
        const blob = await (await fetch(x.foto)).blob();
        const url = await DB.subir(blob, 'modelos');
        await DB.ins('modelos', { nombre:x.nombre, categoria:x.categoria || 'Otros', descripcion:x.descripcion || '', foto_url:url, fotos:[url],
          tamano:x.tamano || 'chico', cm:x.cm || null, dificultad:x.dificultad || 'media', horas:null, precio:x.precio || null,
          existencia:0, publico:false, destacado:false, orden:S.d.modelos.length + ok + 1 });
        ok++;
      } catch(e){ console.warn('importar', x.nombre, e); fallos.push(x.nombre); }
    }
    await recargar('modelos');
    toast(fallos.length ? `Se agregaron ${ok}. Faltaron: ${fallos.join(', ')}` : `Listo: ${ok} modelos agregados 🧸`);
    if (location.hash.startsWith('#/catalogo')) render(); else ir('#/catalogo');
  };
}

/* Guarda el precio sugerido en cada modelo para que el catálogo público lo muestre sin ver costos */
let _sincronizando = false;
async function sincronizarSugeridos(){
  if (_sincronizando || LOCAL) return; _sincronizando = true;
  try { for (const m of S.d.modelos){ const s = cotizarModelo(m).sugerido; if (num(m.precio_sugerido) !== s){ await DB.upd('modelos', m.id, { precio_sugerido:s }); m.precio_sugerido = s; } } }
  catch(e){ console.warn('sugeridos', e); } finally { _sincronizando = false; }
}
ruta('modelo', id => {
  const m = byId('modelos', id); if (!m) return ir('#/catalogo');
  const q = cotizarModelo(m);
  const rec = recetaDe(m.id);
  const alcanza = rec.length ? Math.floor(Math.min(...rec.map(r => num(r.cantidad) > 0 ? existencia(r.material_id) / num(r.cantidad) : Infinity))) : null;
  pagina(m.nombre, `
    ${fotosDe(m).length ? htmlGaleria(fotosDe(m), m.nombre) : `<div class="card amarillo" style="text-align:center">📸 Este modelo aún no tiene fotos.</div>`}
    <button class="btn sec full" id="bFoto" style="margin:8px 0 12px">📸 Agregar fotos</button>
    <div class="card">
      <div class="row between"><h2 style="margin:0">${esc(m.nombre)}</h2><span class="big">${money(precioModelo(m))}</span></div>
      <p class="muted">${esc(m.categoria)} · ${TAMANOS[m.tamano] ? TAMANOS[m.tamano][0] : ''}${m.cm ? ' (' + m.cm + ' cm)' : ''} · ${DIFICULTAD[m.dificultad] ? DIFICULTAD[m.dificultad][0] : ''}</p>
      ${m.descripcion ? `<p>${esc(m.descripcion)}</p>` : ''}
      <div class="grid3">
        <div class="stat"><b>${num(m.existencia)}</b><small>listos</small></div>
        <div class="stat"><b>${alcanza === null ? '—' : alcanza === Infinity ? '∞' : alcanza}</b><small>alcanza el material para</small></div>
        <div class="stat"><b>${Math.round(q.horas*10)/10} h</b><small>de tejido</small></div>
      </div>
      <div class="grid2" style="margin-top:10px">
        <a class="btn" href="#/pedido-nuevo/${m.id}">＋ Pedido</a>
        ${num(m.existencia) ? `<button class="btn verde" id="bV">🛍️ Vender uno</button>` : `<button class="btn fucsia" id="bT">✔ Terminé uno</button>`}
      </div>
    </div>
    <div class="card"><h2>🧶 Receta de material (por pieza)</h2>
      ${rec.length ? '' : '<p class="muted">Sin receta. Edita el modelo y agrega cuántos gramos de cada color lleva.</p>'}
      ${htmlCotizacion(q)}
      ${num(m.precio) > 0 ? `<p class="nota">Precio fijo en catálogo: <b>${money(m.precio)}</b> (sugerido ${money(q.sugerido)}). ${num(m.precio) < q.costo ? '⚠️ ¡Está por debajo del costo!' : ''}</p>` : '<p class="muted mini">Usa el precio sugerido. Para fijar uno, edita el modelo.</p>'}
    </div>
    <button class="btn fucsia full" id="bHoja" style="margin-bottom:10px">📄 Cotización formal de este modelo</button>
    <div class="grid2"><a class="btn sec" href="#/modelo-editar/${m.id}">✏️ Editar</a><button class="btn sec" id="bAj">± Ajustar piezas listas</button></div>
    <button class="btn peligro full" id="bBorrar" style="margin-top:12px">Borrar modelo</button>
  `, { atras:true, nav:'catalogo' });
  activarGalerias();
  $('#bHoja').onclick = () => { const pr = precioModelo(m);
    modalHoja({ tipo:'cotizacion', folio:folioCotizacion(), modelo_id:m.id, tamano:m.tamano, pieza:m.nombre, colores:'',
      detalles: detallesPieza({ tamano:m.tamano, cm:m.cm, dificultad:m.dificultad, cantidad:1 }), total:pr, anticipo: Math.round(pr * num(S.ajustes.anticipo_pct) / 100),
      dias: diasDeTejido(q.horas), inmediata: num(m.existencia) > 0, nota: m.descripcion || '' }); };
  $('#bFoto').onclick = async () => {
    const urls = await subirFotosEditadas({ multiple:true }); if (!urls.length) return;
    const fs = [...fotosDe(m), ...urls];
    await guardar(() => DB.upd('modelos', m.id, { fotos:fs, foto_url:fs[0] }), urls.length > 1 ? 'Fotos agregadas 📸' : 'Foto agregada 📸');
    await recargar('modelos'); render();
  };
  const bv = $('#bV'); if (bv) bv.onclick = () => modalVentaRapida(m.id);
  const bt = $('#bT'); if (bt) bt.onclick = () => { modalTermine(); const s = $('[name=modelo_id]'); s.value = m.id; s.onchange(); };
  $('#bAj').onclick = () => modal(`<h2>Piezas listas de ${esc(m.nombre)}</h2><p class="muted">Corrige el número sin tocar el inventario de estambre (por ejemplo, si regalaste una).</p>
    <form id="fa"><input class="i" type="number" name="n" min="0" value="${num(m.existencia)}"><button class="btn full" style="margin-top:10px">Guardar</button></form>`, el => {
      $('#fa', el).onsubmit = async e => { e.preventDefault(); await guardar(() => DB.upd('modelos', m.id, { existencia: Math.max(0, num(formData(e.target).n)) }), 'Guardado'); await recargar('modelos'); closeModal(); render(); };
    });
  $('#bBorrar').onclick = async () => {
    if (!await confirmar('¿Borrar este modelo? Los pedidos que lo usan se quedan, pero sin modelo.')) return;
    await guardar(() => DB.del('modelos', m.id), 'Modelo borrado');
    if (LOCAL) await DB.delWhere('modelo_materiales', 'modelo_id', m.id);
    await recargar('modelos','modelo_materiales'); ir('#/catalogo');
  };
});

ruta('modelo-nuevo', () => formModelo(null));
ruta('modelo-editar', id => formModelo(byId('modelos', id)));
function formModelo(m){
  const nuevo = !m;
  const pre = nuevo ? (S._prefillModelo || null) : null; S._prefillModelo = null;
  m = m || { categoria:'Animalitos', tamano:'chico', dificultad:'facil', publico:true, destacado:false, existencia:0, ...(pre || {}) };
  const lineas = nuevo ? ((pre && pre.receta) || []).map(l => ({ material_id:l.material_id, cantidad:l.cantidad })) : recetaDe(m.id).map(r => ({ material_id:r.material_id, cantidad:r.cantidad }));
  const fotos = fotosDe(m);
  pagina(nuevo ? 'Nuevo modelo' : 'Editar modelo', `
    <form id="fm" class="card">
      ${pre && pre.origen ? `<div class="nota">📸 Creando el modelo con la foto de ${esc(pre.origen)}. Revisa nombre, precio y receta.</div>` : ''}
      <label class="f">Fotos de la pieza</label><div id="gfotos"></div>
      <label class="f">Nombre</label><input class="i" name="nombre" required value="${esc(m.nombre||'')}" placeholder="Ej. Osito con moño">
      <label class="f">Categoría</label><select class="i" name="categoria">${opcionesLista(CATEGORIAS, m.categoria)}</select>
      <label class="f">Descripción (la ven tus clientes)</label><textarea class="i" name="descripcion">${esc(m.descripcion||'')}</textarea>
      <div class="grid2">
        <div><label class="f">Tamaño</label><select class="i" name="tamano">${opciones(TAMANOS, m.tamano)}</select></div>
        <div><label class="f">Medida (cm)</label><input class="i" type="number" name="cm" min="0" value="${m.cm ?? ''}"></div>
        <div><label class="f">Dificultad</label><select class="i" name="dificultad">${opciones(DIFICULTAD, m.dificultad)}</select></div>
        <div><label class="f">Horas reales (opcional)</label><input class="i" type="number" step="0.5" name="horas" min="0" value="${m.horas ?? ''}" placeholder="automático"></div>
      </div>
      <label class="f">Receta: material por pieza</label>
      <p class="muted mini">Pesa una pieza terminada por color, o pesa la bola antes y después de tejerla.</p>
      <div id="lin"></div>
      <div class="card lila" style="margin-top:12px" id="cot"></div>
      <label class="f">Precio fijo (déjalo vacío para usar el sugerido)</label><input class="i" type="number" name="precio" min="0" value="${m.precio ?? ''}">
      <label class="f">Piezas ya hechas</label><input class="i" type="number" name="existencia" min="0" value="${num(m.existencia)}">
      <label class="check"><input type="checkbox" name="publico" ${m.publico?'checked':''}> Mostrar en el catálogo para clientes</label>
      <label class="check"><input type="checkbox" name="destacado" ${m.destacado?'checked':''}> Destacado ★</label>
      <button class="btn full" style="margin-top:14px">Guardar modelo</button>
    </form>`, { atras:true, nav:'catalogo' });
  const fm = $('#fm');
  const calc = () => { const f = formData(fm); $('#cot').innerHTML = `<h3>🧮 Cuánto te cuesta</h3>${htmlCotizacion(cotizar({ lineas, tamano:f.tamano, dificultad:f.dificultad, horas:f.horas }), false)}`; };
  editorLineas($('#lin'), lineas, calc);
  ['tamano','dificultad','horas'].forEach(n => $(`[name=${n}]`, fm).addEventListener('input', calc)); calc();
  gestorFotos($('#gfotos'), fotos);
  fm.onsubmit = async e => {
    e.preventDefault(); const f = formData(fm); const btn = fm.querySelector('button.full'); btn.disabled = true;
    try { await guardar(async () => {
      const row = { nombre:f.nombre.trim(), categoria:f.categoria, descripcion:f.descripcion, foto_url: fotos[0] || '', fotos: fotos.slice(), tamano:f.tamano, cm: f.cm || null, dificultad:f.dificultad,
        horas: num(f.horas) || null, precio: num(f.precio) || null, existencia: Math.max(0, num(f.existencia)), publico:f.publico, destacado:f.destacado,
        precio_sugerido: cotizar({ lineas: lineas.filter(l => l.material_id), tamano:f.tamano, dificultad:f.dificultad, horas:f.horas }).sugerido };
      let r;
      if (nuevo){ row.orden = S.d.modelos.length + 1; r = await DB.ins('modelos', row); }
      else r = await DB.upd('modelos', m.id, row);
      await DB.delWhere('modelo_materiales', 'modelo_id', r.id);
      for (const l of lineas.filter(l => l.material_id && num(l.cantidad) > 0)) await DB.ins('modelo_materiales', { modelo_id:r.id, material_id:l.material_id, cantidad:num(l.cantidad) });
      await recargar('modelos','modelo_materiales');
      ir('#/modelo/' + r.id);
    }, 'Modelo guardado 🧸'); } catch(err){ btn.disabled = false; }
  };
}

/* =====================================================================
   ESTAMBRE (inventario de materiales)
   ===================================================================== */
ruta('estambre', (cat='estambre') => {
  const lista = S.d.materiales.filter(m => m.activo !== false && (cat === 'todo' || m.categoria === cat)).sort((a,b) => a.nombre.localeCompare(b.nombre));
  const valor = S.d.materiales.reduce((s,m) => s + Math.max(0, existencia(m.id)) * costoUnit(m), 0);
  const gEst = S.d.materiales.filter(m => m.categoria === 'estambre').reduce((s,m) => s + Math.max(0, existencia(m.id)), 0);
  pagina('Estambre y material', `
    <div class="grid2" style="margin-bottom:10px">
      <div class="stat"><b>${cant(gEst,'g')}</b><small>de estambre en casa</small></div>
      <div class="stat"><b>${money(valor)}</b><small>vale todo tu material</small></div>
    </div>
    <div class="grid2" style="margin-bottom:10px"><a class="btn" href="#/material-nuevo/${cat==='todo'?'estambre':cat}">＋ Nuevo material</a><a class="btn sec" href="#/compras">🛒 Lista de compras</a></div>
    <div class="chips"><a class="chip ${cat==='todo'?'on':''}" href="#/estambre/todo">Todo</a>${Object.entries(CAT_MAT).map(([k,v]) => `<a class="chip ${k===cat?'on':''}" href="#/estambre/${k}">${v[0]} ${v[1]}</a>`).join('')}</div>
    ${lista.length ? `<div class="card">${lista.map(m => { const ex = existencia(m.id); const ref = Math.max(num(m.presentacion_cantidad), num(m.minimo) * 3, ex, 1);
      return `<a class="li" href="#/material/${m.id}" style="text-decoration:none;color:inherit">${swatch(m)}
        <div class="grow"><div class="row between"><span class="t">${esc(nombreMat(m))}</span><b>${cant(ex, m.unidad)}</b></div>
        <div class="barra ${bajoMinimo(m)?'baja':''}"><i style="width:${Math.max(2, Math.min(100, ex / ref * 100))}%"></i></div>
        <div class="muted mini">${[m.tipo, m.grosor].filter(Boolean).map(esc).join(' · ')}${m.tipo||m.grosor ? ' · ' : ''}${money2(costoUnit(m))} por ${m.unidad === 'g' ? 'gramo' : m.unidad === 'pz' ? 'pieza' : 'metro'}${bajoMinimo(m) ? ' · <b style="color:var(--error)">por acabarse</b>' : ''}</div></div></a>`; }).join('')}</div>`
      : vacio('🧶', 'Aquí va tu estambre. Da de alta cada color con lo que te costó la bola, y pésalo con una báscula de cocina.')}
    <div class="nota">💡 <b>Cómo llevar el estambre:</b> todo se mide en <b>gramos</b>. Cuando compres, registra las bolas con <b>Compré</b>. Al terminar una pieza se descuenta sola según la receta. Cada cierto tiempo pesa lo que te queda con <b>Pesar</b> para que el número sea exacto.</div>
  `);
});

ruta('material', id => {
  const m = byId('materiales', id); if (!m) return ir('#/estambre');
  const ex = existencia(m.id);
  const movs = S.d.movimientos.filter(x => x.material_id === m.id).sort((a,b) => String(b.creado||b.fecha).localeCompare(String(a.creado||a.fecha)));
  const usos = S.d.modelo_materiales.filter(r => r.material_id === m.id).map(r => byId('modelos', r.modelo_id)).filter(Boolean);
  const TIPO = { entrada:['🛒','Compra'], salida:['🧶','Usado'], ajuste:['⚖️','Pesaje'] };
  pagina(nombreMat(m), `
    <div class="card">
      <div class="row">${swatch(m)}<div class="grow"><h2 style="margin:0">${esc(nombreMat(m))}</h2>
        <div class="muted mini">${esc(CAT_MAT[m.categoria] ? CAT_MAT[m.categoria][1] : '')}${m.color ? ' · ' + esc(m.color) : ''}${m.tipo ? ' · ' + esc(m.tipo) : ''}${m.grosor ? ' · ' + esc(m.grosor) : ''}${m.lote ? ' · lote ' + esc(m.lote) : ''}</div></div></div>
      <div class="grid3" style="margin-top:12px">
        <div class="stat"><b>${cant(ex, m.unidad)}</b><small>hay</small></div>
        <div class="stat"><b>${money2(costoUnit(m))}</b><small>por ${m.unidad === 'g' ? 'gramo' : m.unidad}</small></div>
        <div class="stat"><b>${cant(m.minimo, m.unidad)}</b><small>mínimo</small></div>
      </div>
      <p class="muted mini" style="margin-top:8px">Presentación: ${cant(m.presentacion_cantidad, m.unidad)} por ${money(m.presentacion_precio)}${m.proveedor ? ' · ' + esc(m.proveedor) : ''}</p>
      <div class="grid3" style="margin-top:8px">
        <button class="btn verde" id="bCompra">🛒 Compré</button>
        ${m.unidad === 'g' ? '<button class="btn" id="bPesar">⚖️ Pesar</button>' : '<button class="btn" id="bContar">🔢 Contar</button>'}
        <button class="btn fucsia" id="bUse">🧶 Usé</button>
      </div>
    </div>
    ${usos.length ? `<div class="card"><h2>Se usa en</h2>${usos.map(mo => { const r = S.d.modelo_materiales.find(x => x.modelo_id === mo.id && x.material_id === m.id);
      return `<a class="res" href="#/modelo/${mo.id}" style="text-decoration:none;color:inherit"><span>${esc(mo.nombre)}</span><b>${cant(r.cantidad, m.unidad)}</b></a>`; }).join('')}</div>` : ''}
    <div class="card"><h2>Movimientos</h2>
      ${movs.length ? movs.map(x => { const [e, t] = TIPO[x.tipo] || ['•', x.tipo]; const ped = x.pedido_id && byId('pedidos', x.pedido_id);
        return `<div class="li"><span class="ic">${e}</span><div class="grow"><div class="t">${t} · ${fCorta(x.fecha)}</div>
          <div class="muted mini">${esc(x.nota || '')}${ped ? ` · <a href="#/pedido/${ped.id}">pedido #${ped.folio}</a>` : ''}${x.costo ? ' · ' + money(x.costo) : ''}</div></div>
          <b style="color:${num(x.cantidad) >= 0 ? 'var(--ok)' : 'var(--error)'}">${num(x.cantidad) >= 0 ? '+' : ''}${cant(x.cantidad, m.unidad)}</b>
          <button class="btn chico peligro" data-dm="${x.id}" aria-label="Borrar">✕</button></div>`; }).join('') : '<p class="muted">Sin movimientos todavía.</p>'}
    </div>
    <div class="grid2"><a class="btn sec" href="#/material-editar/${m.id}">✏️ Editar</a><button class="btn peligro" id="bArch">${m.activo === false ? 'Reactivar' : 'Ya no lo uso'}</button></div>
  `, { atras:true, nav:'estambre' });
  $('#bCompra').onclick = () => modalCompra(m);
  const bp = $('#bPesar') || $('#bContar'); bp.onclick = () => modalPesar(m);
  $('#bUse').onclick = () => modalUsado({ material_id:m.id });
  $$('[data-dm]').forEach(b => b.onclick = async () => { if (!await confirmar('¿Borrar este movimiento? La cantidad se recalcula.')) return; await guardar(() => DB.del('movimientos', b.dataset.dm), 'Borrado'); await recargar('movimientos'); render(); });
  $('#bArch').onclick = async () => { await guardar(() => DB.upd('materiales', m.id, { activo: m.activo === false }), 'Guardado'); await recargar('materiales'); ir('#/estambre'); };
});
function modalCompra(m){
  modal(`<h2>🛒 Compré ${esc(nombreMat(m))}</h2><form id="fc">
    <div class="grid2"><div><label class="f">¿Cuántas ${m.unidad === 'g' ? 'bolas' : 'presentaciones'}?</label><input class="i" type="number" name="n" min="0" step="1" value="1"></div>
    <div><label class="f">De cuánto c/u (${m.unidad})</label><input class="i" type="number" name="pres" min="0" step="0.1" value="${num(m.presentacion_cantidad)}"></div></div>
    <label class="f">Precio por ${m.unidad === 'g' ? 'bola' : 'presentación'}</label><input class="i" type="number" name="precio" min="0" step="0.5" value="${num(m.presentacion_precio)}">
    <label class="f">Lote / tono (opcional)</label><input class="i" name="lote" value="${esc(m.lote||'')}" placeholder="Viene en la etiqueta">
    <label class="check"><input type="checkbox" name="gasto" checked> Anotarlo también como gasto en Cuentas</label>
    <div class="res total"><span>Entra al inventario</span><span id="tot"></span></div>
    <button class="btn full verde" style="margin-top:10px">Guardar compra</button></form>`, el => {
    const f0 = $('#fc', el); const upd = () => { const f = formData(f0); $('#tot', el).textContent = `+${cant(num(f.n)*num(f.pres), m.unidad)} · ${money(num(f.n)*num(f.precio))}`; };
    f0.oninput = upd; upd();
    f0.onsubmit = async e => {
      e.preventDefault(); const f = formData(f0); const total = num(f.n) * num(f.pres), costo = num(f.n) * num(f.precio);
      if (!(total > 0)) return toast('Pon cuántas compraste');
      await guardar(async () => {
        await DB.ins('movimientos', { material_id:m.id, tipo:'entrada', cantidad:total, costo, fecha:hoy(), nota:`${f.n} × ${cant(f.pres, m.unidad)}${f.lote ? ' · lote ' + f.lote : ''}` });
        await DB.upd('materiales', m.id, { presentacion_cantidad:num(f.pres), presentacion_precio:num(f.precio), lote:f.lote || m.lote || '' });
        if (f.gasto && costo > 0 && isAdmin()) await DB.ins('dinero', { tipo:'gasto', categoria:'Material', concepto:`${nombreMat(m)} (${f.n} × ${cant(f.pres, m.unidad)})`, monto:costo, fecha:hoy() });
      }, 'Compra guardada 🛒');
      await recargar('movimientos','materiales','dinero'); closeModal(); render();
    };
  });
}
function modalPesar(m){
  const ex = existencia(m.id); const g = m.unidad === 'g';
  modal(`<h2>${g ? '⚖️ Pesar' : '🔢 Contar'} ${esc(nombreMat(m))}</h2>
    <p class="muted">${g ? 'Pon en la báscula todo lo que te queda de este color (bolas empezadas y completas). Si lo pesas con el cono o tubo de cartón, réstale su peso.' : 'Cuenta cuántas piezas te quedan.'}</p>
    <form id="fpz"><label class="f">${g ? '¿Cuántos gramos hay?' : '¿Cuántas hay?'}</label><input class="i" type="number" name="real" min="0" step="0.1" inputmode="decimal" required>
    <p class="muted mini">La app dice que hay ${cant(ex, m.unidad)}. Se registra la diferencia.</p>
    <button class="btn full" style="margin-top:10px">Guardar</button></form>`, el => {
    $('#fpz', el).onsubmit = async e => {
      e.preventDefault(); const real = num(formData(e.target).real); const dif = Math.round((real - ex) * 10) / 10;
      if (!dif) { closeModal(); return toast('¡Cuadra exacto! 👌'); }
      await guardar(() => DB.ins('movimientos', { material_id:m.id, tipo:'ajuste', cantidad:dif, costo:null, fecha:hoy(), nota:`${g ? 'Pesaje' : 'Conteo'}: había ${cant(real, m.unidad)}` }), `Ajustado (${dif > 0 ? '+' : ''}${cant(dif, m.unidad)})`);
      await recargar('movimientos'); closeModal(); render();
    };
  });
}
ruta('material-nuevo', cat => formMaterial(null, cat));
ruta('material-editar', id => formMaterial(byId('materiales', id)));
function formMaterial(m, cat='estambre'){
  const nuevo = !m;
  m = m || { categoria: CAT_MAT[cat] ? cat : 'estambre', unidad: cat === 'ojos' || cat === 'accesorio' || cat === 'empaque' ? 'pz' : 'g', presentacion_cantidad: cat === 'relleno' ? 1000 : 50, color_hex:'#B9A3E3', activo:true };
  pagina(nuevo ? 'Nuevo material' : 'Editar material', `
    <form id="fmat" class="card">
      <label class="f">Tipo de material</label><select class="i" name="categoria">${Object.entries(CAT_MAT).map(([k,v]) => `<option value="${k}" ${k===m.categoria?'selected':''}>${v[0]} ${v[1]}</option>`).join('')}</select>
      <label class="f">Nombre o color</label><input class="i" name="nombre" required value="${esc(m.nombre||'')}" placeholder="Ej. Rosa pastel">
      <div id="soloEst">
        <div class="grid2">
          <div><label class="f">Marca</label><input class="i" name="marca" value="${esc(m.marca||'')}" placeholder="Ej. Omega, Hilos Iris"></div>
          <div><label class="f">Color en pantalla</label><input class="i" type="color" name="color_hex" value="${esc(m.color_hex||'#B9A3E3')}" style="height:46px;padding:4px"></div>
          <div><label class="f">Fibra</label><select class="i" name="tipo"><option value="">—</option>${opcionesLista(TIPOS_ESTAMBRE, m.tipo)}</select></div>
          <div><label class="f">Grosor</label><input class="i" name="grosor" value="${esc(m.grosor||'')}" placeholder="Ej. 3 mm, sport"></div>
        </div>
      </div>
      <input type="hidden" name="color" value="${esc(m.color||'')}">
      <div class="grid2">
        <div><label class="f">Se mide en</label><select class="i" name="unidad">${opciones(UNIDADES, m.unidad)}</select></div>
        <div><label class="f">Avisar cuando queden menos de</label><input class="i" type="number" name="minimo" min="0" value="${m.minimo ?? ''}" placeholder="Ej. 30"></div>
        <div><label class="f">Presentación (cuánto trae)</label><input class="i" type="number" name="presentacion_cantidad" min="0" step="0.1" value="${m.presentacion_cantidad ?? ''}"></div>
        <div><label class="f">Precio de la presentación</label><input class="i" type="number" name="presentacion_precio" min="0" step="0.5" value="${m.presentacion_precio ?? ''}"></div>
      </div>
      <p class="muted mini" id="cu"></p>
      <label class="f">Dónde lo compras</label><input class="i" name="proveedor" value="${esc(m.proveedor||'')}">
      <label class="f">Foto (opcional, útil para colores parecidos)</label><input class="i" type="file" accept="image/*" name="foto">
      <label class="f">Notas</label><textarea class="i" name="notas">${esc(m.notas||'')}</textarea>
      ${nuevo ? `<label class="f">¿Cuánto tienes ahorita? (opcional)</label><input class="i" type="number" name="inicial" min="0" step="0.1" placeholder="Pésalo en gramos">` : ''}
      <button class="btn full" style="margin-top:14px">Guardar</button>
    </form>`, { atras:true, nav:'estambre' });
  const fm = $('#fmat');
  const upd = () => { const f = formData(fm); $('#soloEst').style.display = f.categoria === 'estambre' ? '' : 'none';
    $('#cu').textContent = num(f.presentacion_cantidad) > 0 ? `= ${money2(num(f.presentacion_precio) / num(f.presentacion_cantidad))} por ${f.unidad === 'g' ? 'gramo' : f.unidad === 'pz' ? 'pieza' : 'metro'}` : ''; };
  fm.oninput = upd; upd();
  $('[name=categoria]', fm).onchange = () => { const c = $('[name=categoria]', fm).value; $('[name=unidad]', fm).value = ['ojos','accesorio','empaque'].includes(c) ? 'pz' : 'g'; upd(); };
  fm.onsubmit = async e => {
    e.preventDefault(); const f = formData(fm); const btn = fm.querySelector('button.full'); btn.disabled = true;
    try { await guardar(async () => {
      const file = $('[name=foto]', fm).files[0];
      const foto = file ? await DB.subir(await comprimir(file, 600), 'materiales') : (m.foto_url || '');
      const row = { categoria:f.categoria, nombre:f.nombre.trim(), marca:f.marca || '', color: f.categoria === 'estambre' ? f.nombre.trim() : (f.color || ''), color_hex:f.color_hex, tipo: f.categoria === 'estambre' ? f.tipo : '',
        grosor: f.categoria === 'estambre' ? f.grosor : '', unidad:f.unidad, presentacion_cantidad:num(f.presentacion_cantidad), presentacion_precio:num(f.presentacion_precio),
        minimo:num(f.minimo), proveedor:f.proveedor, foto_url:foto, notas:f.notas, activo:true };
      let r;
      if (nuevo){ r = await DB.ins('materiales', row); if (num(f.inicial) > 0) await DB.ins('movimientos', { material_id:r.id, tipo:'ajuste', cantidad:num(f.inicial), costo:null, fecha:hoy(), nota:'Inventario inicial' }); }
      else r = await DB.upd('materiales', m.id, row);
      await recargar('materiales','movimientos'); ir('#/material/' + r.id);
    }, 'Material guardado 🧶'); } catch(err){ btn.disabled = false; }
  };
}
