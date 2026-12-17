/* =====================================================================
   Enredaditos GaLia · núcleo: utilidades, base de datos, cálculos, sesión y rutas
   Base: app Cocoa y Betún (misma estructura, adaptada a amigurumis)
   ===================================================================== */
const APP_VERSION = '1.6.0';
const LOCAL = !(window.CONFIG && CONFIG.SUPABASE_URL && CONFIG.SUPABASE_KEY);
const PFX = 'enr_';
const TABLAS = ['perfiles','materiales','movimientos','modelos','modelo_materiales','clientes','pedidos','pagos','dinero','videos','aprender'];

const CATEGORIAS = ['Animalitos','Muñecas','Llaveros','Bebé','Temporada','Personalizados','Otros'];
const CAT_MAT = { estambre:['🧶','Estambre'], relleno:['☁️','Relleno'], ojos:['👀','Ojos de seguridad'], accesorio:['🎀','Accesorios'], empaque:['🎁','Empaque'] };
const TIPOS_ESTAMBRE = ['Acrílico','Algodón','Algodón mercerizado','Chenille / pachoncito','Otro'];
const UNIDADES = { g:'gramos', pz:'piezas', m:'metros' };
const TAMANOS = { mini:['Mini','hasta 10 cm (llavero)'], chico:['Chico','10 a 20 cm'], mediano:['Mediano','20 a 30 cm'], grande:['Grande','30 a 45 cm'], gigante:['Gigante','más de 45 cm'] };
const DIFICULTAD = { facil:['Fácil','formas sencillas, pocos colores'], media:['Media','varias piezas y colores'], dificil:['Difícil','muchos detalles, ropa o cabello'] };
const ESTADOS = { cotizacion:'Cotización', confirmado:'Confirmado', tejiendo:'Tejiendo', listo:'Listo', entregado:'Entregado', cancelado:'Cancelado' };
const ACTIVOS = ['confirmado','tejiendo','listo'];

const S = { user:null, perfil:null, d:{}, ajustes:{}, negocio:{}, sb:null };

/* ---------- utilidades ---------- */
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
const money = n => (num(n) < 0 ? '−$' : '$') + Math.abs(Math.round(num(n))).toLocaleString('es-MX');
const money2 = n => (num(n) < 0 ? '−$' : '$') + Math.abs(num(n)).toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2});
const cant = (n, u='g') => (Math.round(num(n)*10)/10).toLocaleString('es-MX') + ' ' + (u === 'g' ? 'g' : u === 'pz' ? 'pz' : u);
const pad = n => String(n).padStart(2,'0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const hoy = () => ymd(new Date());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const parseYmd = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const DIAS = ['dom','lun','mar','mié','jue','vie','sáb'];
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const fCorta = d => { d = typeof d === 'string' && d.length === 10 ? parseYmd(d) : new Date(d); return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()].slice(0,3)}`; };
const fLarga = d => { d = new Date(d); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}, ${hm(d)} h`; };
const toLocalInput = iso => { const d = new Date(iso); return `${ymd(d)}T${hm(d)}`; };
const isAdmin = () => S.perfil && S.perfil.rol === 'admin';
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
const byId = (t, id) => (S.d[t] || []).find(r => r.id === id);
const nombreNegocio = () => S.negocio.nombre || 'Enredaditos GaLia';
const nombreHtml = () => esc(nombreNegocio()).replace('GaLia', '<span class="marca"><span class="g">G</span>a<span class="l">L</span>ia</span>');
const lemaNegocio = () => S.negocio.lema || 'Amigurumis hechos a mano';
const store = {
  get(k, def=null){ try { const v = localStorage.getItem(PFX+k); return v === null ? def : v; } catch(e){ return def; } },
  set(k, v){ try { localStorage.setItem(PFX+k, v); } catch(e){} },
  json(k, def){ try { return JSON.parse(localStorage.getItem(PFX+k)) ?? def; } catch(e){ return def; } },
  put(k, v){ try { localStorage.setItem(PFX+k, JSON.stringify(v)); } catch(e){} }
};

function toast(msg, ms=2400){
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), ms);
}
function modal(html, onMount){
  closeModal();
  const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
  bg.innerHTML = `<div class="modal">${html}</div>`;
  bg.addEventListener('click', e => { if (e.target === bg) closeModal(); });
  document.body.appendChild(bg);
  if (onMount) onMount(bg.firstElementChild);
  return bg.firstElementChild;
}
function closeModal(){ const m = $('#modal'); if (m) m.remove(); }
function confirmar(msg){
  return new Promise(res => {
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.style.zIndex = 70;
    bg.innerHTML = `<div class="modal" style="max-width:420px"><p style="font-weight:700;font-size:1.0625rem">${esc(msg)}</p>
      <div class="grid2"><button class="btn sec" data-r="0">Cancelar</button><button class="btn peligro" data-r="1" style="background:var(--error);color:#fff;border:0">Sí, continuar</button></div></div>`;
    const fin = v => { bg.remove(); res(v); };
    bg.addEventListener('click', e => { if (e.target === bg) fin(false); });
    bg.querySelectorAll('[data-r]').forEach(b => b.onclick = () => fin(b.dataset.r === '1'));
    document.body.appendChild(bg);
  });
}
function formData(form){
  const o = {};
  for (const el of form.elements){
    if (!el.name) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'radio'){ if (el.checked) o[el.name] = el.value; }
    else if (el.type === 'file') continue;
    else if (el.type === 'number') o[el.name] = el.value === '' ? null : num(el.value);
    else o[el.name] = el.value;
  }
  return o;
}
function telWa(t){ let d = String(t||'').replace(/\D/g,''); if (d.length === 10) d = '52' + d; return d; }
function waLink(tel, texto){ const t = telWa(tel); return `https://wa.me/${t}?text=${encodeURIComponent(texto)}`; }
function gcalLink({titulo, inicio, fin, detalles='', lugar=''}){
  const f = d => new Date(d).toISOString().replace(/[-:]/g,'').split('.')[0] + 'Z';
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE'
    + `&text=${encodeURIComponent(titulo)}&dates=${f(inicio)}/${f(fin)}&details=${encodeURIComponent(detalles)}&location=${encodeURIComponent(lugar)}&ctz=America/Mexico_City`;
}
function opciones(obj, sel){ return Object.entries(obj).map(([k,v]) => `<option value="${k}" ${k===sel?'selected':''}>${esc(Array.isArray(v)?v[0]:v)}</option>`).join(''); }
function opcionesLista(arr, sel){ return arr.map(v => `<option ${v===sel?'selected':''}>${esc(v)}</option>`).join(''); }

/* Comprime una foto del celular antes de subirla */
function comprimir(file, max=1400, calidad=0.84){
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth*k); c.height = Math.round(img.naturalHeight*k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob(b => b ? res(b) : rej(new Error('No se pudo procesar la foto')), 'image/jpeg', calidad);
    };
    img.onerror = () => rej(new Error('No se pudo leer la foto'));
    img.src = url;
  });
}
/* Carga una foto para dibujarla en un lienzo. Las fotos de internet se piden con una marca
   distinta para no usar la copia guardada del catálogo (esa copia no se deja dibujar). */
function cargarImgCanvas(src){
  return new Promise(res => {
    if (!src) return res(null);
    const intentar = (u, cors, fallo) => { const im = new Image(); if (cors) im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = fallo; im.src = u; };
    if (!/^https?:/i.test(src)) return intentar(src, false, () => res(null));
    const u = src + (src.includes('?') ? '&' : '?') + 'lienzo=1';
    intentar(u, true, () => fetch(src, { mode:'cors', cache:'reload' }).then(r => r.ok ? r.blob() : Promise.reject())
      .then(b => intentar(URL.createObjectURL(b), false, () => res(null))).catch(() => res(null)));
  });
}
const blobToDataURL = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });

/* =====================================================================
   BASE DE DATOS: Supabase o modo demo (localStorage)
   ===================================================================== */
const DB = {
  async all(t){
    if (LOCAL) return store.json(t, []);
    const { data, error } = await S.sb.from(t).select('*');
    if (error) throw error; return data || [];
  },
  async one(t){
    if (LOCAL) return store.json(t, {});
    const { data, error } = await S.sb.from(t).select('*').eq('id',1).maybeSingle();
    if (error) throw error; return data || {};
  },
  async saveOne(t, patch){
    if (LOCAL){ const o = {...await DB.one(t), ...patch}; store.put(t, o); return o; }
    const { data, error } = await S.sb.from(t).update(patch).eq('id',1).select().single();
    if (error) throw error; return data;
  },
  async ins(t, row){
    if (LOCAL){
      const rows = await DB.all(t); const r = { id: uid(), creado: new Date().toISOString(), ...row };
      if (t === 'pedidos'){ const n = num(store.get('folio', 0)) + 1; store.set('folio', n); r.folio = n; }
      rows.push(r); store.put(t, rows); return r;
    }
    const { data, error } = await S.sb.from(t).insert(row).select().single();
    if (error) throw error; return data;
  },
  async upd(t, id, patch){
    if (LOCAL){ const rows = await DB.all(t); const i = rows.findIndex(r => r.id === id); if (i >= 0){ rows[i] = {...rows[i], ...patch}; store.put(t, rows); return rows[i]; } return null; }
    const { data, error } = await S.sb.from(t).update(patch).eq('id', id).select().single();
    if (error) throw error; return data;
  },
  async del(t, id){
    if (LOCAL){ store.put(t, (await DB.all(t)).filter(r => r.id !== id)); return; }
    const { error } = await S.sb.from(t).delete().eq('id', id); if (error) throw error;
  },
  async delWhere(t, campo, valor){
    if (LOCAL){ store.put(t, (await DB.all(t)).filter(r => r[campo] !== valor)); return; }
    const { error } = await S.sb.from(t).delete().eq(campo, valor); if (error) throw error;
  },
  async subir(blob, carpeta='modelos'){
    if (LOCAL){ const c = await comprimir(blob, 900, 0.75); return await blobToDataURL(c); }
    const path = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`;
    const { error } = await S.sb.storage.from('fotos').upload(path, blob, { contentType:'image/jpeg', upsert:false });
    if (error) throw error;
    return S.sb.storage.from('fotos').getPublicUrl(path).data.publicUrl;
  }
};

async function recargar(...tablas){
  const ts = tablas.length ? tablas : TABLAS;
  await Promise.all(ts.map(async t => {
    if (t === 'dinero' && !isAdmin()){ S.d[t] = []; return; }
    try { S.d[t] = await DB.all(t); S['_err_'+t] = false; } catch(e){ console.warn(t, e); S.d[t] = []; S['_err_'+t] = true; }
  }));
}
async function cargarTodo(){
  const [aj, ng] = await Promise.all([DB.one('ajustes').catch(() => ({})), DB.one('negocio').catch(() => ({}))]);
  S.ajustes = { ...AJUSTES_DEF, ...(aj.datos || {}) };
  S.negocio = { ...NEGOCIO_DEF, ...ng };
  S._sinBase = !LOCAL && !('datos' in aj);
  await recargar();
}
async function guardarAjustes(patch){
  S.ajustes = { ...S.ajustes, ...patch };
  await DB.saveOne('ajustes', { datos: S.ajustes });
}
async function guardar(fn, okMsg){
  try { const r = await fn(); if (okMsg) toast(okMsg); return r; }
  catch(e){ console.error(e); toast('⚠️ ' + (e.message || 'Error al guardar'), 4000); throw e; }
}

/* =====================================================================
   AJUSTES POR DEFECTO (Elena los cambia en Más → Ajustes)
   ===================================================================== */
const AJUSTES_DEF = {
  tarifa_hora: 40,                       // lo que vale 1 hora de tejido
  horas: { mini:2, chico:4, mediano:8, grande:14, gigante:24 },   // horas base por tamaño (dificultad fácil)
  factor: { facil:1, media:1.4, dificil:1.9 },                    // cuánto más tarda según dificultad
  merma_pct: 10,                         // estambre que se pierde en colas, nudos y pruebas
  empaque: 15,                           // bolsita, etiqueta, moño
  margen_pct: 20,                        // ganancia del negocio encima del costo
  redondeo: 10,
  anticipo_pct: 50,
  horas_dia: 3,                          // horas que Elena puede tejer al día
  dias_colchon: 1,                       // días de margen antes de la entrega
  tema: 'claro'
};
const NEGOCIO_DEF = { nombre:'Enredaditos GaLia', lema:'Amigurumis hechos a mano', whatsapp:'', facebook:'', instagram:'',
  mensaje_catalogo:'Muñequitos tejidos a mano con mucho cariño. Pide el tuyo o uno personalizado.' };

/* =====================================================================
   CÁLCULOS: existencias, costos, precio sugerido y fechas
   ===================================================================== */
const costoUnit = m => m && num(m.presentacion_cantidad) > 0 ? num(m.presentacion_precio) / num(m.presentacion_cantidad) : 0;
function existencia(materialId){
  return (S.d.movimientos || []).filter(x => x.material_id === materialId).reduce((s, x) => s + num(x.cantidad), 0);
}
function bajoMinimo(m){ return num(m.minimo) > 0 && existencia(m.id) <= num(m.minimo); }
const recetaDe = modeloId => (S.d.modelo_materiales || []).filter(r => r.modelo_id === modeloId);

function horasEstimadas(tamano, dificultad, override){
  if (num(override) > 0) return num(override);
  const A = S.ajustes;
  return num((A.horas || {})[tamano] ?? AJUSTES_DEF.horas[tamano] ?? 4) * num((A.factor || {})[dificultad] ?? AJUSTES_DEF.factor[dificultad] ?? 1);
}
/* lineas: [{material_id, cantidad}] por pieza */
function cotizar({ lineas=[], tamano='chico', dificultad='facil', horas=null, piezas=1 }){
  const A = S.ajustes;
  const detalle = lineas.map(l => { const m = byId('materiales', l.material_id); const c = num(l.cantidad) * costoUnit(m); return { m, cantidad:num(l.cantidad), costo:c }; }).filter(x => x.m);
  const material0 = detalle.reduce((s,x) => s + x.costo, 0);
  const merma = material0 * num(A.merma_pct) / 100;
  const h = horasEstimadas(tamano, dificultad, horas);
  const mano = h * num(A.tarifa_hora);
  const empaque = num(A.empaque);
  const costo = material0 + merma + mano + empaque;
  const ganancia = costo * num(A.margen_pct) / 100;
  const r = Math.max(1, num(A.redondeo));
  const sugerido = Math.ceil((costo + ganancia) / r) * r;
  return { detalle, material:material0, merma, horas:h, mano, empaque, costo, ganancia, sugerido, piezas, total: sugerido * Math.max(1, num(piezas)) };
}
function cotizarModelo(mo){
  return cotizar({ lineas: recetaDe(mo.id), tamano: mo.tamano, dificultad: mo.dificultad, horas: mo.horas });
}
const precioModelo = mo => num(mo.precio) > 0 ? num(mo.precio) : cotizarModelo(mo).sugerido;

/* material que necesita un pedido (solo si viene de un modelo con receta o tiene materiales propios) */
function necesidadPedido(p){
  if (p.material_descontado || p.de_existencia) return [];
  const lineas = (p.materiales && p.materiales.length) ? p.materiales : (p.modelo_id ? recetaDe(p.modelo_id) : []);
  const piezas = Math.max(1, num(p.cantidad));
  return lineas.map(l => ({ material_id:l.material_id, cantidad: num(l.cantidad) * piezas }));
}
/* Lista de compras: lo que falta para todos los pedidos activos */
function listaCompras(){
  const req = {};
  (S.d.pedidos || []).filter(p => ['confirmado','tejiendo'].includes(p.estado)).forEach(p => {
    necesidadPedido(p).forEach(l => { req[l.material_id] = (req[l.material_id] || 0) + l.cantidad; });
  });
  const out = [];
  Object.entries(req).forEach(([id, c]) => {
    const m = byId('materiales', id); if (!m) return;
    const hay = existencia(id); const falta = c - hay;
    if (falta > 0){
      const pres = Math.max(1, num(m.presentacion_cantidad));
      out.push({ m, necesita:c, hay, falta, presentaciones: Math.ceil(falta / pres), costo: Math.ceil(falta / pres) * num(m.presentacion_precio) });
    }
  });
  (S.d.materiales || []).filter(m => m.activo !== false && bajoMinimo(m) && !req[m.id]).forEach(m => {
    out.push({ m, necesita:0, hay:existencia(m.id), falta:0, presentaciones:1, costo:num(m.presentacion_precio), porMinimo:true });
  });
  return out;
}
/* Cuándo empezar a tejer un pedido */
function horasPedido(p){
  const mo = p.modelo_id ? byId('modelos', p.modelo_id) : null;
  const h = num(p.horas) > 0 ? num(p.horas) : horasEstimadas(p.tamano || (mo && mo.tamano) || 'chico', p.dificultad || (mo && mo.dificultad) || 'facil', mo && mo.horas);
  return h * Math.max(1, num(p.cantidad));
}
function fechaInicio(p){
  if (!p.fecha_entrega) return null;
  const dias = Math.ceil(horasPedido(p) / Math.max(0.5, num(S.ajustes.horas_dia))) + num(S.ajustes.dias_colchon);
  return ymd(addDays(new Date(p.fecha_entrega), -dias));
}
const pagadoDe = pid => (S.d.pagos || []).filter(x => x.pedido_id === pid).reduce((s,x) => s + num(x.monto), 0);
const saldoDe = p => Math.max(0, num(p.precio) - pagadoDe(p.id));

/* Registra salidas de material (descuenta del inventario) */
async function descontar(lineas, { pedido_id=null, modelo_id=null, nota='' } = {}){
  for (const l of lineas){
    if (!l.material_id || !(num(l.cantidad) > 0)) continue;
    await DB.ins('movimientos', { material_id:l.material_id, tipo:'salida', cantidad: -num(l.cantidad), costo:null, fecha:hoy(), pedido_id, modelo_id, nota });
  }
  await recargar('movimientos');
}
/* Busca o crea un cliente por nombre */
async function clienteDe(nombre, telefono){
  nombre = (nombre || '').trim(); if (!nombre) return null;
  let c = (S.d.clientes || []).find(x => x.nombre.toLowerCase() === nombre.toLowerCase());
  if (!c){ c = await DB.ins('clientes', { nombre, telefono: telefono || '', notas:'' }); S.d.clientes.push(c); }
  else if (telefono && !c.telefono){ await DB.upd('clientes', c.id, { telefono }); c.telefono = telefono; }
  return c;
}

/* =====================================================================
   MODO DEMO: datos de ejemplo (solo cuando no hay Supabase)
   ===================================================================== */
function sembrarDemo(){
  const ng = store.json('negocio', null); if (ng && ng.nombre === 'Enredaditos'){ ng.nombre = 'Enredaditos GaLia'; store.put('negocio', ng); }
  if (store.get('sembrado')) return;
  store.put('ajustes', { datos: AJUSTES_DEF }); store.put('negocio', NEGOCIO_DEF);
  const P = [{nombre:'Elena',rol:'admin'},{nombre:'Nacho',rol:'admin'}].map(p => ({ id:uid(), email:'', activo:true, ...p }));
  store.put('perfiles', P);
  const hoyIso = new Date().toISOString();
  // [categoria, nombre, marca, color, hex, tipo, unidad, pres_cant, pres_precio, minimo, existencia]
  const mats = [
    ['estambre','Blanco','Hilos Iris','Blanco','#F7F5F0','Acrílico','g',50,32,40,180],
    ['estambre','Café claro','Hilos Iris','Café claro','#C49A6C','Acrílico','g',50,32,40,95],
    ['estambre','Rosa pastel','Omega','Rosa pastel','#F4B6C8','Algodón','g',50,45,30,25],
    ['estambre','Amarillo','Omega','Amarillo','#F6D55C','Algodón','g',50,45,30,120],
    ['estambre','Negro','Hilos Iris','Negro','#2B2B2B','Acrílico','g',50,32,20,60],
    ['estambre','Azul cielo','Omega','Azul cielo','#8EC9F0','Algodón','g',50,45,30,70],
    ['relleno','Relleno siliconado','—','','#FFFFFF','','g',1000,120,200,650],
    ['ojos','Ojos de seguridad 9 mm','—','Negro','#111111','','pz',50,60,10,34],
    ['accesorio','Argolla de llavero','—','Plata','#C0C0C0','','pz',20,40,5,12],
    ['empaque','Bolsita con etiqueta','—','','#FFFFFF','','pz',50,75,10,40]
  ].map(r => ({ id:uid(), categoria:r[0], nombre:r[1], marca:r[2], color:r[3], color_hex:r[4], tipo:r[5], grosor:'', unidad:r[6],
      presentacion_cantidad:r[7], presentacion_precio:r[8], minimo:r[9], lote:'', proveedor:'', foto_url:'', notas:'Ejemplo: cámbialo por tu material real', activo:true, creado:hoyIso, _ex:r[10] }));
  const movs = mats.map(m => ({ id:uid(), material_id:m.id, tipo:'entrada', cantidad:m._ex, costo: Math.round(m._ex * costoUnit(m)), fecha:hoy(), pedido_id:null, modelo_id:null, nota:'Inventario inicial (ejemplo)', creado:hoyIso }));
  mats.forEach(m => delete m._ex);
  store.put('materiales', mats); store.put('movimientos', movs);
  const mid = n => mats.find(m => m.nombre === n).id;
  const mods = [
    { nombre:'Osito clásico', categoria:'Animalitos', descripcion:'Osito café con moñito. Ideal para regalo.', tamano:'chico', cm:18, dificultad:'facil', existencia:2, destacado:true,
      foto:'img/ejemplos/osito.svg', receta:[['Café claro',45],['Negro',3],['Relleno siliconado',35],['Ojos de seguridad 9 mm',2],['Bolsita con etiqueta',1]] },
    { nombre:'Pollito llavero', categoria:'Llaveros', descripcion:'Pollito amarillo con argolla de llavero.', tamano:'mini', cm:8, dificultad:'facil', existencia:5, destacado:false,
      foto:'img/ejemplos/pollito.svg', receta:[['Amarillo',12],['Negro',1],['Relleno siliconado',6],['Argolla de llavero',1]] },
    { nombre:'Conejita con vestido', categoria:'Muñecas', descripcion:'Conejita blanca con vestido rosa. Puedes elegir los colores.', tamano:'mediano', cm:26, dificultad:'media', existencia:0, destacado:true,
      foto:'img/ejemplos/conejita.svg', receta:[['Blanco',60],['Rosa pastel',35],['Negro',2],['Relleno siliconado',50],['Ojos de seguridad 9 mm',2],['Bolsita con etiqueta',1]] },
    { nombre:'Ballena bebé', categoria:'Bebé', descripcion:'Ballenita suave para bebé (sin ojos de plástico, bordados).', tamano:'chico', cm:15, dificultad:'facil', existencia:1, destacado:false,
      foto:'img/ejemplos/ballena.svg', receta:[['Azul cielo',40],['Blanco',10],['Negro',1],['Relleno siliconado',30],['Bolsita con etiqueta',1]] }
  ];
  const M = [], MM = [];
  mods.forEach((x,i) => { const id = uid();
    M.push({ id, nombre:x.nombre, categoria:x.categoria, descripcion:x.descripcion, foto_url:x.foto, fotos:[x.foto], tamano:x.tamano, cm:x.cm, dificultad:x.dificultad, horas:null, precio:null,
      publico:true, destacado:x.destacado, existencia:x.existencia, orden:i+1, creado:hoyIso });
    x.receta.forEach(([n,c]) => MM.push({ id:uid(), modelo_id:id, material_id:mid(n), cantidad:c })); });
  store.put('modelos', M); store.put('modelo_materiales', MM);
  const c1 = { id:uid(), nombre:'Ejemplo: Karla Ruiz', telefono:'4770000000', notas:'', creado:hoyIso };
  const c2 = { id:uid(), nombre:'Ejemplo: Don Adolfo', telefono:'4770000001', notas:'', creado:hoyIso };
  store.put('clientes', [c1, c2]);
  const e1 = addDays(new Date(), 6); e1.setHours(17,0,0,0);
  const e2 = addDays(new Date(), 12); e2.setHours(12,0,0,0);
  const peds = [
    { id:uid(), folio:1, cliente_id:c1.id, cliente:c1.nombre, telefono:c1.telefono, tipo:'catalogo', modelo_id:M[2].id, descripcion:'Conejita con vestido lila en lugar de rosa', colores:'Blanco y lila',
      tamano:'mediano', dificultad:'media', cantidad:1, horas:null, materiales:null, fecha_entrega:e1.toISOString(), precio:520, estado:'confirmado', foto_ref_url:'', notas:'Pedido de ejemplo, se puede borrar',
      material_descontado:false, de_existencia:false, creado:hoyIso },
    { id:uid(), folio:2, cliente_id:c2.id, cliente:c2.nombre, telefono:c2.telefono, tipo:'personalizado', modelo_id:null, descripcion:'Perrito parecido a su mascota (schnauzer gris) con su nombre: Rocky', colores:'Gris, blanco y negro',
      tamano:'mediano', dificultad:'dificil', cantidad:1, horas:null, materiales:null, fecha_entrega:e2.toISOString(), precio:780, estado:'cotizacion', foto_ref_url:'', notas:'Mandó foto por WhatsApp',
      material_descontado:false, de_existencia:false, creado:hoyIso }
  ];
  store.put('pedidos', peds); store.set('folio', 2);
  store.put('pagos', [{ id:uid(), pedido_id:peds[0].id, monto:260, tipo:'anticipo', metodo:'transferencia', fecha:hoy(), creado:hoyIso }]);
  store.put('dinero', [{ id:uid(), tipo:'gasto', categoria:'Material', concepto:'Ejemplo: estambre en la mercería', monto:310, fecha:hoy(), creado:hoyIso }]);
  store.set('yo', P[0].id);
  store.set('sembrado', '1');
}

/* =====================================================================
   SESIÓN
   ===================================================================== */
async function iniciar(){
  aplicarTema(store.get('tema'));
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(()=>{});
  const publico = new URLSearchParams(location.search).has('catalogo');
  if (LOCAL){
    sembrarDemo();
    if (publico){ await cargarTodo(); S.d.modelos = S.d.modelos.filter(m => m.publico); return vistaPublica(); }
    await cargarTodo();
    S.perfil = byId('perfiles', store.get('yo')) || S.d.perfiles[0];
    return arrancarRutas();
  }
  // Enlaces que llegan por correo: confirmar cuenta, cambiar contraseña o enlace vencido
  const h0 = location.hash;
  S._recovery = /type=recovery/.test(h0);
  const errLink = /error_code=otp_expired|error=access_denied/.test(h0);
  await cargarScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
  S.sb = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
  S.sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY'){ S._recovery = true; vistaNuevaPass(); } });
  if (errLink){ history.replaceState(null, '', location.pathname + location.search); setTimeout(() => toast('⚠️ Ese enlace ya venció o ya se usó. Pide uno nuevo.', 5000), 600); }
  if (publico){
    S.negocio = { ...NEGOCIO_DEF, ...(await DB.one('negocio').catch(() => ({}))) };
    S.ajustes = { ...AJUSTES_DEF };
    S.d.modelos = (await DB.all('modelos').catch(() => [])).filter(p => p.publico);
    S.d.modelo_materiales = []; S.d.materiales = [];
    return vistaPublica();
  }
  const { data:{ session } } = await S.sb.auth.getSession();
  if (!session) return vistaLogin();
  await entrar(session.user);
}
async function entrar(user){
  S.user = user;
  if (S._recovery) return vistaNuevaPass();
  const { data:perfil, error:errPerfil } = await S.sb.from('perfiles').select('*').eq('id', user.id).maybeSingle();
  if (errPerfil) return vistaSinServidor(errPerfil);
  S.perfil = perfil;
  if (!perfil || !perfil.activo) return vistaEspera();
  await cargarTodo();
  arrancarRutas();
}
function cargarScript(src){
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Sin internet: no se pudo cargar ' + src)); document.head.appendChild(s); });
}
function vistaLogin(modo='entrar'){
  $('#app').innerHTML = `
  <div class="login">
    <img class="logo" src="img/logo.png" alt="">
    <h1 style="text-align:center">${nombreHtml()}</h1>
    <div class="card">
      <div class="chips"><button class="chip ${modo==='entrar'?'on':''}" data-m="entrar">Entrar</button><button class="chip ${modo==='registro'?'on':''}" data-m="registro">Crear cuenta</button></div>
      <form id="fl">
        ${modo==='registro' ? `<label class="f">Tu nombre</label><input class="i" name="nombre" required placeholder="Ej. Elena">` : ''}
        <label class="f">Correo</label><input class="i" name="email" type="email" required autocomplete="email">
        <label class="f">Contraseña</label><input class="i" name="pass" type="password" required minlength="6" autocomplete="${modo==='registro'?'new-password':'current-password'}">
        <button class="btn full" style="margin-top:14px">${modo==='registro' ? 'Crear cuenta' : 'Entrar'}</button>
      </form>
      ${modo==='entrar' ? '<p style="text-align:center;margin:12px 0 0"><a href="javascript:void 0" id="olvide">¿Olvidaste tu contraseña?</a></p>' : ''}
      ${modo==='registro' ? '<p class="muted">Usa una contraseña que recuerdes (mínimo 6 letras o números). Si eres parte del equipo, la administradora aprobará tu cuenta.</p>' : ''}
    </div>
  </div>`;
  $$('[data-m]').forEach(b => b.onclick = () => vistaLogin(b.dataset.m));
  $('#fl').onsubmit = async e => {
    e.preventDefault(); const f = formData(e.target); const btn = e.target.querySelector('button'); btn.disabled = true;
    try {
      if (modo === 'registro'){
        const { data, error } = await S.sb.auth.signUp({ email:f.email.trim(), password:f.pass, options:{ data:{ nombre:f.nombre }, emailRedirectTo: urlApp() } });
        if (error) throw error;
        if (!data.session) return vistaRevisaCorreo(f.email.trim());
        await entrar(data.user);
      } else {
        const { data, error } = await S.sb.auth.signInWithPassword({ email:f.email.trim(), password:f.pass });
        if (error) throw error; await entrar(data.user);
      }
    } catch(err){ toast('⚠️ ' + traducirError(err.message), 5000); btn.disabled = false; }
  };
  const olv = $('#olvide'); if (olv) olv.onclick = () => modal(`<h2>¿Olvidaste tu contraseña?</h2>
    <p>Escribe tu correo. Te llegará un enlace para poner una contraseña nueva (revisa también "Spam" o "Promociones").</p>
    <form id="fo"><input class="i" name="email" type="email" required autocomplete="email" value="${esc(($('#fl [name=email]') || {}).value || '')}">
    <button class="btn full" style="margin-top:12px">Enviarme el enlace</button></form>`, el => {
      $('#fo', el).onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true;
        const { error } = await S.sb.auth.resetPasswordForEmail(formData(e.target).email.trim(), { redirectTo: urlApp() });
        if (error){ toast('⚠️ ' + traducirError(error.message), 5000); b.disabled = false; return; }
        closeModal(); toast('Listo: revisa tu correo 📧', 5000); };
    });
}
const urlApp = () => location.origin + location.pathname;
function traducirError(m=''){
  if (/Invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos';
  if (/Email not confirmed/i.test(m)) return 'Falta confirmar tu correo: abre el mensaje que te llegó y toca el enlace';
  if (/already registered|already been registered/i.test(m)) return 'Ese correo ya tiene cuenta: usa "Entrar"';
  if (/Password should be at least/i.test(m)) return 'La contraseña debe tener al menos 6 caracteres';
  if (/rate limit|security purposes/i.test(m)) return 'Espera un minuto antes de volver a intentarlo';
  if (/Failed to fetch|NetworkError|Load failed|fetch/i.test(m)) return 'No se pudo conectar con el servidor. Revisa tu internet. Si sí tienes internet, el servidor puede estar en pausa: avísale a Nacho.';
  return m;
}
function vistaSinServidor(err){
  console.warn('servidor', err);
  $('#app').innerHTML = `<div class="login"><img class="logo" src="img/logo.png" alt="">
    <div class="card" style="text-align:center"><h2>😴 El servidor no responde</h2>
    <p>Tu información está guardada y segura, pero ahorita la app no se puede conectar.</p>
    <p class="muted">Revisa que tengas internet. Si sí tienes, es probable que el servidor se haya pausado por no usarse varios días: avísale a Nacho para que lo active (tarda unos minutos).</p>
    <button class="btn" onclick="location.reload()">Reintentar</button></div></div>`;
}
function vistaRevisaCorreo(email){
  $('#app').innerHTML = `<div class="login"><img class="logo" src="img/logo.png" alt="">
    <div class="card" style="text-align:center"><h2>📧 Revisa tu correo</h2>
    <p>Te enviamos un mensaje a <b>${esc(email)}</b>. Ábrelo y toca <b>"Confirm your mail"</b>. Eso te regresa a la app ya con tu cuenta lista.</p>
    <p class="muted mini">¿No llega? Busca en "Spam" o "Promociones". Puede tardar un par de minutos.</p>
    <button class="btn" onclick="location.reload()">Ya lo confirmé, entrar</button></div></div>`;
}
function vistaNuevaPass(){
  $('#app').innerHTML = `<div class="login"><img class="logo" src="img/logo.png" alt="">
    <div class="card"><h2>Pon tu contraseña nueva</h2>
    <form id="fnp"><label class="f">Contraseña nueva</label><input class="i" name="pass" type="password" minlength="6" required autocomplete="new-password">
    <label class="f">Repítela</label><input class="i" name="pass2" type="password" minlength="6" required autocomplete="new-password">
    <button class="btn full" style="margin-top:14px">Guardar contraseña</button></form></div></div>`;
  $('#fnp').onsubmit = async e => {
    e.preventDefault(); const f = formData(e.target);
    if (f.pass !== f.pass2) return toast('Las dos contraseñas no coinciden');
    const { error } = await S.sb.auth.updateUser({ password:f.pass });
    if (error) return toast('⚠️ ' + traducirError(error.message), 5000);
    S._recovery = false; toast('Contraseña cambiada ✔'); history.replaceState(null, '', urlApp() + '#/hoy'); location.reload();
  };
}
function vistaEspera(){
  $('#app').innerHTML = `<div class="login"><img class="logo" src="img/logo.png" alt="">
    <div class="card" style="text-align:center"><h2>¡Ya casi!</h2><p>Tu cuenta está creada. Pídele a la administradora que la apruebe en <b>Más → Ajustes → Usuarios</b>.</p>
    <button class="btn" onclick="location.reload()">Ya me aprobaron</button> <button class="btn sec" id="salir">Salir</button></div></div>`;
  $('#salir').onclick = salir;
}
async function salir(){ if (!LOCAL) await S.sb.auth.signOut(); location.hash = ''; location.reload(); }
function aplicarTema(t){ document.documentElement.dataset.tema = t === 'oscuro' ? 'oscuro' : 'claro'; }

/* =====================================================================
   RUTAS Y ESQUELETO
   ===================================================================== */
const RUTAS = {};
function ruta(nombre, fn){ RUTAS[nombre] = fn; }
function ir(h){ location.hash = h; }
function arrancarRutas(){
  window.onhashchange = render;
  if (!(typeof revisarCompartido === 'function' && revisarCompartido()) && (!location.hash || /access_token|error=|type=/.test(location.hash)))
    history.replaceState(null, '', urlApp() + '#/hoy');
  render();
}
function render(){
  closeModal();
  const partes = location.hash.replace(/^#\//,'').split('/');
  const nombre = partes[0] || 'hoy';
  const fn = RUTAS[nombre] || RUTAS.hoy;
  window.scrollTo(0,0);
  try { fn(...partes.slice(1).map(decodeURIComponent)); }
  catch(e){ console.error(e); pagina('Ups', `<div class="card">Algo falló: ${esc(e.message)}</div>`); }
}
const NAV = [['hoy','🏠','Hoy'],['pedidos','📋','Pedidos'],['catalogo','🧸','Catálogo'],['estambre','🧶','Estambre'],['mas','☰','Más']];
function pagina(titulo, html, { atras=false, nav } = {}){
  const actual = nav || (location.hash.replace(/^#\//,'').split('/')[0] || 'hoy');
  $('#app').innerHTML = `
    ${LOCAL ? '<div class="demo-band">MODO DEMO · los datos solo se guardan en este aparato</div>' : ''}
    ${S._sinBase && isAdmin() ? '<div class="demo-band" style="background:var(--error)">⚠️ Falta correr 01_crear_base.sql en Supabase</div>' : ''}
    <header class="top">
      ${atras ? '<button class="back" onclick="history.back()" aria-label="Atrás">‹</button>' : '<img src="img/logo.png" alt="">'}
      <div class="t"><b>${esc(titulo)}</b><small>${esc(nombreNegocio())} · ${esc(lemaNegocio())}</small></div>
    </header>
    <main>${html}</main>
    <nav class="bottom"><div class="in">${NAV.map(n => `<a href="#/${n[0]}" class="${actual===n[0]?'on':''}"><span class="ic">${n[1]}</span>${n[2]}</a>`).join('')}</div></nav>`;
}
function vacio(emoji, texto, boton=''){ return `<div class="vacio"><div class="e">${emoji}</div><p>${texto}</p>${boton}</div>`; }
function swatch(m){
  const [e] = CAT_MAT[m.categoria] || ['•'];
  if (m.foto_url) return `<span class="swatch" style="background-image:url('${esc(m.foto_url)}')"></span>`;
  if (m.categoria === 'estambre' && m.color_hex) return `<span class="swatch" style="background:${esc(m.color_hex)}"></span>`;
  return `<span class="swatch">${e}</span>`;
}
function nombreMat(m){ return m ? (m.nombre + (m.categoria === 'estambre' && m.marca && m.marca !== '—' ? ' · ' + m.marca : '')) : '(material borrado)'; }

window.addEventListener('DOMContentLoaded', () => iniciar().catch(e => {
  console.error(e); $('#app').innerHTML = `<div class="login"><div class="card"><h2>No se pudo abrir la app</h2><p>${esc(e.message)}</p><button class="btn" onclick="location.reload()">Reintentar</button></div></div>`;
}));
