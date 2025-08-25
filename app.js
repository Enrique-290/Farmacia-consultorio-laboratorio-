// ====== Helpers & store ======
const STORE_KEY = 'suite_salud_v7';
const DEF = {
  inventario:[
    {sku:'PARA-500', nombre:'Paracetamol 500mg 10 tabs', precio:29, iva:16, stock:30, lote:'A123', cad:'2026-02-15'},
    {sku:'IBU-400', nombre:'Ibuprofeno 400mg 10 caps', precio:44.08, iva:16, stock:24, lote:'B455', cad:'2026-09-20'},
    {sku:'PARA-CAF', nombre:'Paracetamol + Cafeína 500/65mg', precio:42, iva:'', stock:20, lote:'C222', cad:'2027-03-05'},
  ],
  ventas:[],
  clientes:[{nombre:'Juan Pérez',tel:'5551234567',correo:'juan@ejemplo.com',compras:1}],
  recetas:[],
  proveedores:[{nombre:'Distribuidora SaludMax',contacto:'Laura Díaz',tel:'5580000000'}],
  pedidos:[],
  pacientes:[{nombre:'Carlos Reyes',telefono:'5511112222',correo:'carlos@ejemplo.com',edad:35,sexo:'M',notas:0}],
  citas:[{fecha:new Date().toISOString().slice(0,10),hora:'17:00',paciente:'Carlos Reyes',motivo:'Revisión',estatus:'Agendada'}],
  notas:[],
  medicos:[{nombre:'Dr. Horacio Olivo',cedula:'123456789',especialidad:'Médico General',firma:null}],
  config:{
    negocio:{nombre:'Negocio', direccion:'', telefono:'', pie:'Incluye IVA donde aplica.', logo:null},
    receta:{color:'#0f766e'}
  },
  lab:{
    catalogo:[{nombre:'Biometría hemática',precio:120},{nombre:'Química sanguínea 6',precio:280}],
    ordenes:[],
    resultados:[]
  },
  folio:1
};
let db = JSON.parse(localStorage.getItem(STORE_KEY)||'null') || DEF;
function save(){ localStorage.setItem(STORE_KEY, JSON.stringify(db)); }

function money(n){ n = +n || 0; return '$'+n.toFixed(2); }
function pad4(n){ return String(n).padStart(4,'0'); }
function el(q){ return document.querySelector(q); }
function els(q){ return document.querySelectorAll(q); }
function setScope(s){ document.getElementById('scope').textContent=s; }

// ====== Routing simple ======
function goto(id){
  els('section.view').forEach(x=>x.classList.remove('active'));
  const view = document.getElementById('view-'+id);
  if(view){ view.classList.add('active'); }
  setScope(id);
  window.scrollTo({top:0,behavior:'smooth'});
  if(id==='farmacia'){ pintarInv(); initAtajos(); cargarFolio(); renderCarrito(); pintarClientes(); pintarPedidos(); pintarHistorial(); }
  if(id==='resumen'){ pintarResumen(); }
  if(id==='consultorio'){ repintarConsultorio(); }
  if(id==='laboratorio'){ pintarLab(); }
  if(id==='config'){ cargarConfig(); pintarMedicos(); }
}

// ====== Bind subtabs genérico (aplica a Farmacia, Consultorio, Laboratorio, Config) ======
function bindAllSubtabs(){
  document.querySelectorAll('section.view').forEach(sec=>{
    const bar = sec.querySelector('.subtabs');
    if(!bar) return;
    // Evitar doble binding
    if(bar.dataset.bound==='1') return;
    bar.dataset.bound='1';
    bar.addEventListener('click', e=>{
      const btn = e.target.closest('button');
      if(!btn) return;
      const tab = btn.dataset.tab;
      bar.querySelectorAll('button').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      sec.querySelectorAll('.tab-body').forEach(x=>x.classList.remove('active'));
      const body = sec.querySelector(`.tab-body[data-body="${tab}"]`);
      if(body) body.classList.add('active');
    });
  });
}

// Navegación principal (tarjetas)
function toggleMenu(){ goto('resumen'); }
goto('resumen');
bindAllSubtabs();

// ===== Resumen =====
function pintarResumen(){
  const total = db.ventas.reduce((a,v)=> a + parseFloat(String(v.total).replace('$','')) , 0);
  el('#kpi-ventas').textContent = money(total);
  el('#kpi-tickets').textContent = db.ventas.length;
  el('#kpi-productos').textContent = db.inventario.length;
  const tb = el('#tabla-recientes tbody'); if(tb){ tb.innerHTML='';
    db.ventas.slice(-5).reverse().forEach(t=>{
      const tr=document.createElement('tr');
      tr.innerHTML=`<td>${t.folio}</td><td>${t.fecha}</td><td>${t.total}</td><td><button class="btn ghost" onclick='imprimirTicket(${JSON.stringify(t).replace(/'/g,"&#39;")})'>Reimprimir</button></td>`;
      tb.appendChild(tr);
    });
  }
  const cont = el('#atajos-resumen'); if(cont){ cont.innerHTML='';
    db.inventario.slice(0,8).forEach(p=>{
      const b=document.createElement('button'); b.className='btn ghost'; b.textContent=p.nombre.split(' ').slice(0,2).join(' ');
      b.title=p.nombre; b.onclick=()=>{ goto('farmacia'); agregarLinea(p); }; cont.appendChild(b);
    });
  }
}
pintarResumen();

// ===== Farmacia: (el listener específico se reemplazó por bindAllSubtabs) =====

// ===== Ventas =====
let carrito=[];
function cargarFolio(){ const eln = el('#folio-num'); if(eln) eln.textContent = pad4(db.folio || 1); }
function buscarSugerencias(q){
  const s = (q||'').trim().toLowerCase();
  const sug = el('#sugerencias');
  if(!s){ if(sug) sug.style.display='none'; return; }
  const list = db.inventario.filter(p => (p.sku||'').toLowerCase().includes(s) || (p.nombre||'').toLowerCase().includes(s));
  if(!sug) return;
  if(list.length===0){ sug.style.display='none'; return; }
  sug.innerHTML = list.slice(0,30).map(p=>`<div onclick='agregarProductoPorSKU("${p.sku}")'><b>${p.nombre}</b><br><small>${p.sku} · ${money(p.precio)} · Stock ${p.stock}</small></div>`).join('');
  sug.style.display='block';
}
function agregarProductoPorSKU(sku){
  const p = db.inventario.find(x=>x.sku===sku);
  if(p) { const sug=el('#sugerencias'); if(sug) sug.style.display='none'; agregarLinea(p); const b=el('#buscar'); if(b) b.value=''; }
}
function agregarLinea(p){
  const i = carrito.find(x=>x.sku===p.sku);
  const ivaPct = (p.iva===''||p.iva===null||typeof p.iva==='undefined')?null:+p.iva;
  if(i){ if(i.cant+1>+p.stock){ alert('Sin stock'); return;} i.cant++; renderCarrito(); return; }
  carrito.push({sku:p.sku, nombre:p.nombre, precio:+p.precio, ivaPct, cant:1, stock:+p.stock});
  renderCarrito();
}
function cambiarCant(i,delta){
  const it = carrito[i]; if(!it) return;
  const n = it.cant+delta;
  if(n<=0){ carrito.splice(i,1); } else if(n>it.stock){ alert('Stock insuficiente'); } else { it.cant=n; }
  renderCarrito();
}
function quitarItem(i){ carrito.splice(i,1); renderCarrito(); }
function vaciarCarrito(){ carrito=[]; renderCarrito(); }
function renderCarrito(){
  const tb = el('#tabla-carrito tbody'); if(!tb) return; tb.innerHTML='';
  let subtotal=0, impuestos=0, anyIVA=false;
  carrito.forEach((it,i)=>{
    const base = it.cant*it.precio;
    const iva = (it.ivaPct==null?0: base*(it.ivaPct/100));
    subtotal+=base; impuestos+=iva; anyIVA = anyIVA || (it.ivaPct!=null);
    const ivaTxt = it.ivaPct==null?'—':(it.ivaPct+'%');
    const tr=document.createElement('tr');
    tr.innerHTML=`<td>${it.sku}</td><td>${it.nombre}</td><td>
      <button class="btn ghost" onclick="cambiarCant(${i},-1)">-</button> ${it.cant}
      <button class="btn ghost" onclick="cambiarCant(${i},1)">+</button></td>
      <td>${money(it.precio)}</td><td>${ivaTxt}</td><td>${money(base+iva)}</td>
      <td><button class="btn ghost" onclick="quitarItem(${i})">Quitar</button></td>`;
    tb.appendChild(tr);
  });
  const pctEl = el('#descuento'); const pct = pctEl && pctEl.value!=='' ? Math.max(0,Math.min(100, +pctEl.value)) : null;
  const preTotal = subtotal+impuestos; const descAmt = pct==null ? 0 : (preTotal*(pct/100)); const total = preTotal-descAmt;
  const sub=el('#subtotal'), imp=el('#impuestos'), tot=el('#total'), dbadge=el('#descuentoBadge'), ley=el('#iva-leyenda');
  if(sub) sub.textContent = 'Subtotal: '+money(subtotal);
  if(imp) imp.textContent = 'Impuestos: '+money(impuestos);
  if(dbadge){ if(pct==null||descAmt<=0){ dbadge.style.display='none'; } else { dbadge.style.display='inline-grid'; dbadge.textContent=`Descuento (${pct.toFixed(1)}%): -${money(descAmt)}`; } }
  if(tot) tot.textContent = 'Total: '+money(total);
  if(ley) ley.style.display = anyIVA ? 'block' : 'none';
}
function cobrar(){
  if(carrito.length===0){ alert('Carrito vacío'); return;}
  for(const it of carrito){
    const prod=db.inventario.find(p=>p.sku===it.sku);
    if(!prod || prod.stock<it.cant){ alert('Stock insuficiente de '+it.sku); return; }
  }
  let subtotal=0, impuestos=0, anyIVA=false;
  carrito.forEach(it=>{ const base=it.cant*it.precio; const iva=(it.ivaPct==null?0:base*(it.ivaPct/100)); subtotal+=base; impuestos+=iva; anyIVA=anyIVA||(it.ivaPct!=null); });
  const pctEl = el('#descuento'); const pct = pctEl && pctEl.value!=='' ? Math.max(0,Math.min(100, +pctEl.value)) : null;
  const preTotal=subtotal+impuestos; const descAmt=pct==null?0:(preTotal*(pct/100)); const totalNum=preTotal-descAmt;
  carrito.forEach(it=>{ const prod=db.inventario.find(p=>p.sku===it.sku); prod.stock-=it.cant; });
  const folio = pad4(db.folio++);
  const t = { folio, fecha:new Date().toLocaleString(), pago:el('#pago')?.value||'Efectivo', descuentoPct:pct, descuentoAmt:descAmt, subtotal, impuestos, total:money(totalNum), items:carrito.map(i=>({sku:i.sku,nombre:i.nombre,cant:i.cant,precio:i.precio,iva:i.ivaPct})) };
  db.ventas.push(t); save(); cargarFolio(); pintarInv(); pintarHistorial(); pintarResumen();
  imprimirTicket(t);
  carrito=[]; renderCarrito(); alert('Cobro registrado');
}
function imprimirTicket(t){
  const cfg=db.config.negocio||{};
  const win=window.open('','ticket','width=380,height=600');
  const logo = cfg.logo ? `<img src="${cfg.logo}" style="max-width:64px;display:block;margin:0 auto 6px">` : '';
  win.document.write(`<html><head><title>Ticket ${t.folio}</title><style>
    body{font-family:system-ui; padding:10px}
    h3{margin:4px 0 6px; text-align:center}
    table{width:100%;font-size:12px;border-collapse:collapse}
    td{padding:4px 0;border-bottom:1px dashed #ccc}
    .right{text-align:right}
  </style></head><body>`);
  win.document.write(`${logo}<h3>${cfg.nombre||'Negocio'}</h3><div style="text-align:center">${cfg.direccion||''} ${cfg.telefono?('<br>'+cfg.telefono):''}</div>`);
  win.document.write(`<div>Folio: ${t.folio} | ${t.fecha}</div><hr><table>`);
  t.items.forEach(i=>{ const base=i.cant*i.precio; const ivaLine=(i.iva==null?0:base*(i.iva/100)); const imp=base+ivaLine; const ivaBadge=(i.iva==null?'':` <span style='color:#0a4e49'>(IVA ${i.iva}%)</span>`); win.document.write(`<tr><td>${i.nombre} x${i.cant}${ivaBadge}</td><td class="right">${money(imp)}</td></tr>`); });
  win.document.write(`</table><hr><div class="right">Subtotal: ${money(t.subtotal)}</div><div class="right">Impuestos: ${money(t.impuestos)}</div>`);
  if(t.descuentoPct!=null && t.descuentoAmt>0){ win.document.write(`<div class="right">Descuento (${t.descuentoPct.toFixed(1)}%): -${money(t.descuentoAmt)}</div>`); }
  win.document.write(`<div class="right" style="font-weight:700">Total: ${t.total}</div>`);
  if((db.ventas||[]).some(x=>x.items.some(y=>y.iva!=null))){ win.document.write(`<p>Incluye IVA donde aplica.</p>`); }
  if(cfg.pie){ win.document.write(`<p style="text-align:center">${cfg.pie}</p>`); }
  win.document.close(); win.print();
}

// ===== Inventario =====
function pintarInv(list){
  list = list || db.inventario;
  const tb=el('#tabla-inv tbody'); if(!tb) return;
  tb.innerHTML='';
  list.forEach((p,i)=>{
    const tr=document.createElement('tr');
    tr.innerHTML=`<td>${p.sku}</td><td>${p.nombre}</td><td>${p.stock}</td><td>${money(p.precio)}</td><td>${p.lote||''}</td><td>${p.cad||''}</td><td><button class="btn ghost" onclick='editarProducto(${i})'>Editar</button> <button class="btn" onclick='eliminarProducto(${i})'>Eliminar</button></td>`;
    tb.appendChild(tr);
  });
}
function filtrarInventario(q){
  const v=(q||'').toLowerCase();
  const f=db.inventario.filter(p=>Object.values(p).join(' ').toLowerCase().includes(v));
  pintarInv(f);
}
function limpiarProducto(){ ['inv-sku','inv-nombre','inv-precio','inv-iva','inv-stock','inv-lote','inv-cad'].forEach(id=>{ const x=el('#'+id); if(x){ if(x.tagName==='SELECT') x.value=''; else x.value=''; } }); }
function guardarProducto(){
  const p={sku:el('#inv-sku')?.value.trim(), nombre:el('#inv-nombre')?.value.trim(), precio:parseFloat(el('#inv-precio')?.value)||0, iva: (el('#inv-iva')?.value===''? '': parseFloat(el('#inv-iva')?.value)), stock:parseFloat(el('#inv-stock')?.value)||0, lote:el('#inv-lote')?.value.trim(), cad:el('#inv-cad')?.value};
  if(!p.sku||!p.nombre||!p.precio){ alert('SKU, Nombre y Precio son obligatorios'); return; }
  const idx = db.inventario.findIndex(x=>x.sku===p.sku);
  if(idx>=0) db.inventario[idx]=p; else db.inventario.push(p);
  save(); limpiarProducto(); pintarInv(); initAtajos(); pintarResumen();
}
function editarProducto(i){
  const p=db.inventario[i];
  if(!p) return;
  if(el('#inv-sku')) el('#inv-sku').value=p.sku;
  if(el('#inv-nombre')) el('#inv-nombre').value=p.nombre;
  if(el('#inv-precio')) el('#inv-precio').value=p.precio;
  if(el('#inv-iva')) el('#inv-iva').value=(p.iva===''?'':p.iva);
  if(el('#inv-stock')) el('#inv-stock').value=p.stock;
  if(el('#inv-lote')) el('#inv-lote').value=p.lote||'';
  if(el('#inv-cad')) el('#inv-cad').value=p.cad||'';
}
function eliminarProducto(i){ if(confirm('¿Eliminar?')){ db.inventario.splice(i,1); save(); pintarInv(); initAtajos(); pintarResumen(); } }
function exportarInventarioCSV(){
  const rows=[['SKU','Nombre','Precio','IVA','Stock','Lote','Caducidad'],...db.inventario.map(p=>[p.sku,p.nombre,p.precio,p.iva,p.stock,p.lote||'',p.cad||''])];
  downloadCSV('inventario.csv', rows);
}
function importarInventarioCSV(){
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.csv'; inp.onchange=()=>{
    const f=inp.files[0]; if(!f) return; const r=new FileReader();
    r.onload=e=>{ const lines=(e.target.result||'').split(/\r?\n/).filter(Boolean); lines.slice(1).forEach(l=>{ const [sku,nombre,precio,iva,stock,lote,cad]=l.split(','); db.inventario.push({sku,nombre,precio:+precio||0,iva:(iva===''?'':+iva),stock:+stock||0,lote,cad});}); save(); pintarInv(); initAtajos(); };
    r.readAsText(f);
  }; inp.click();
}

// ===== Clientes =====
function pintarClientes(list){ list=list||db.clientes; const tb=el('#tabla-cli tbody'); if(!tb) return; tb.innerHTML=''; list.forEach((c,i)=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${c.nombre}</td><td>${c.tel||''}</td><td>${c.correo||''}</td><td>${c.compras||0}</td><td><button class='btn ghost' onclick='editarCliente(${i})'>Editar</button> <button class='btn' onclick='eliminarCliente(${i})'>Eliminar</button></td>`; tb.appendChild(tr); }); }
function filtrarClientes(q){ const v=(q||'').toLowerCase(); pintarClientes(db.clientes.filter(c=>Object.values(c).join(' ').toLowerCase().includes(v))); }
function guardarCliente(){ const c={nombre:el('#cli-nombre')?.value.trim(),tel:el('#cli-tel')?.value.trim(),correo:el('#cli-correo')?.value.trim(),compras:0}; if(!c.nombre){ alert('Nombre obligatorio'); return;} const i=db.clientes.findIndex(x=>x.nombre===c.nombre); if(i>=0) db.clientes[i]=c; else db.clientes.push(c); save(); limpiarCliente(); pintarClientes(); }
function editarCliente(i){ const c=db.clientes[i]; if(!c) return; if(el('#cli-nombre')) el('#cli-nombre').value=c.nombre; if(el('#cli-tel')) el('#cli-tel').value=c.tel||''; if(el('#cli-correo')) el('#cli-correo').value=c.correo||''; }
function eliminarCliente(i){ if(confirm('¿Eliminar?')){ db.clientes.splice(i,1); save(); pintarClientes(); } }
function limpiarCliente(){ ['cli-nombre','cli-tel','cli-correo'].forEach(id=>{ if(el('#'+id)) el('#'+id).value=''; }); }
pintarClientes();

// ===== Recetas (archivos) =====
let recetaFileData=null; function cargarReceta(){ const f=el('#rec-file')?.files?.[0]; if(!f) {recetaFileData=null; return;} const r=new FileReader(); r.onload=e=>{ recetaFileData=e.target.result; }; r.readAsDataURL(f); }
function guardarReceta(){ if(!recetaFileData){ alert('Selecciona un archivo.'); return; } const cliente=el('#rec-cliente')?.value||'—'; db.recetas.push({data:recetaFileData, nombre:(el('#rec-file').files[0]?.name||'archivo'), cliente, fecha:new Date().toISOString().slice(0,10)}); recetaFileData=null; if(el('#rec-file')) el('#rec-file').value=''; if(el('#rec-cliente')) el('#rec-cliente').value=''; pintarRecetas(); save(); }
function pintarRecetas(){ const tb=el('#tabla-rec tbody'); if(!tb) return; tb.innerHTML=''; db.recetas.forEach(r=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td><img src="${r.data}" style="width:48px;height:48px;object-fit:cover;border-radius:6px"></td><td>${r.nombre}</td><td>${r.cliente}</td><td>${r.fecha}</td>`; tb.appendChild(tr); }); }
function exportarRecetasCSV(){ const rows=[['Nombre','Cliente','Fecha'],...db.recetas.map(r=>[r.nombre,r.cliente,r.fecha])]; downloadCSV('recetas.csv',rows); }
pintarRecetas();

// ===== Reportes (ventas) =====
function generarInforme(){
  const cont = el('#informe'); if(!cont) return; cont.innerHTML='';
  const total = db.ventas.reduce((a,v)=>a+parseFloat(String(v.total).replace('$','')),0);
  const card=(t,v)=>{const c=document.createElement('div'); c.className='kpi'; c.innerHTML=`<div>${t}</div><b>${v}</b>`; return c; }
  cont.append(card('Ventas', money(total)));
  cont.append(card('Tickets', db.ventas.length));
  cont.append(card('Producto más vendido', (db.ventas.flatMap(v=>v.items).sort((a,b)=>b.cant-a.cant)[0]||{}).nombre || '—'));
}
function exportarVentasCSV(){
  const rows=[['Folio','Fecha','Pago','Subtotal','Impuestos','Descuento','Total'],...db.ventas.map(v=>[v.folio,v.fecha,v.pago,v.subtotal,v.impuestos,v.descuentoAmt||0,v.total])];
  downloadCSV('ventas.csv',rows);
}

// ===== Proveedores y Pedidos =====
function pintarPedidos(){ const tb=el('#tabla-ped tbody'); if(!tb) return; const filtro=el('#ped-estatus-filtro')?.value||''; tb.innerHTML=''; db.pedidos.filter(p=>!filtro||p.estatus===filtro).forEach((p,i)=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${p.folio}</td><td>${p.proveedor}</td><td>${p.fecha}</td><td>${p.estatus}</td><td><button class='btn ghost' onclick='cambiarEstatusPedido(${i})'>Estatus</button></td>`; tb.appendChild(tr); }); }
function nuevoPedido(){ const folio='P-'+pad4((db.pedidos.length+1)); const proveedor=(db.proveedores[0]||{}).nombre||'—'; db.pedidos.push({folio,proveedor,fecha:new Date().toISOString().slice(0,10),estatus:'Pendiente'}); save(); pintarPedidos(); }
function cambiarEstatusPedido(i){ const ests=['Pendiente','En proceso','Recibido','Cancelado']; const next=prompt('Nuevo estatus (Pendiente/En proceso/Recibido/Cancelado):', db.pedidos[i].estatus); if(next && ests.includes(next)){ db.pedidos[i].estatus=next; save(); pintarPedidos(); } }
function guardarProveedor(){ const p={nombre:el('#prov-nombre')?.value.trim(),contacto:el('#prov-contacto')?.value.trim(),tel:el('#prov-tel')?.value.trim()}; if(!p.nombre){ alert('Nombre obligatorio'); return;} db.proveedores.push(p); save(); limpiarProveedor(); pintarPedidos(); }
function limpiarProveedor(){ ['prov-nombre','prov-contacto','prov-tel'].forEach(id=>{ if(el('#'+id)) el('#'+id).value=''; }); }

// ===== Historial =====
function pintarHistorial(){ const tb=el('#tabla-hist tbody'); if(!tb) return; tb.innerHTML=''; db.ventas.slice().reverse().forEach(t=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${t.folio}</td><td>${t.fecha}</td><td>${t.pago}</td><td>${t.total}</td><td><button class='btn ghost' onclick='imprimirTicket(${JSON.stringify(t).replace(/'/g,"&#39;")})'>Reimprimir</button></td>`; tb.appendChild(tr); }); }

// ===== Consultorio =====
function repintarConsultorio(){ pintarPacientes(); pintarCitas(); pintarNotas(); cargarSelectPacientes(); cargarSelectMedicos(); }
function guardarPaciente(){ const p={nombre:el('#pac-nombre')?.value.trim(), telefono:el('#pac-telefono')?.value.trim(), correo:el('#pac-correo')?.value.trim(), edad:+(el('#pac-edad')?.value||0), sexo:el('#pac-sexo')?.value, notas:0}; if(!p.nombre){alert('Nombre obligatorio');return;} const i=db.pacientes.findIndex(x=>x.nombre===p.nombre); if(i>=0) db.pacientes[i]=p; else db.pacientes.push(p); save(); limpiarPaciente(); pintarPacientes(); cargarSelectPacientes(); }
function limpiarPaciente(){ ['pac-nombre','pac-telefono','pac-correo','pac-edad'].forEach(id=>{ if(el('#'+id)) el('#'+id).value=''; }); if(el('#pac-sexo')) el('#pac-sexo').value=''; }
function pintarPacientes(list){ list=list||db.pacientes; const tb=el('#tabla-pac tbody'); if(!tb) return; tb.innerHTML=''; list.forEach(p=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${p.nombre}</td><td>${p.edad||''}</td><td>${p.telefono||''}</td><td>${p.notas||0}</td>`; tb.appendChild(tr); }); }
function filtrarPacientes(q){ const v=(q||'').toLowerCase(); pintarPacientes(db.pacientes.filter(p=>Object.values(p).join(' ').toLowerCase().includes(v))); }
function exportarPacientesCSV(){ const rows=[['Nombre','Teléfono','Correo','Edad','Sexo','Notas'],...db.pacientes.map(p=>[p.nombre,p.telefono||'',p.correo||'',p.edad||'',p.sexo||'',p.notas||0])]; downloadCSV('pacientes.csv',rows); }
function cargarSelectPacientes(){ const sel=el('#nc-paciente'); if(!sel) return; sel.innerHTML=''; db.pacientes.forEach(p=>{ const o=document.createElement('option'); o.value=p.nombre; o.textContent=p.nombre; sel.appendChild(o); }); }
function buscarPacienteNota(q){ const v=q.toLowerCase(); const m=db.pacientes.find(p=>p.nombre.toLowerCase().includes(v)); if(m && el('#nc-paciente')){ el('#nc-paciente').value=m.nombre; } }

function guardarCita(){ const c={fecha:el('#cita-fecha')?.value||new Date().toISOString().slice(0,10), hora:el('#cita-hora')?.value||'09:00', paciente:el('#cita-paciente')?.value||'—', motivo:el('#cita-motivo')?.value||'—', estatus:el('#cita-estatus')?.value||'Agendada'}; db.citas.push(c); save(); pintarCitas(); limpiarCita(); }
function limpiarCita(){ ['cita-fecha','cita-hora','cita-paciente','cita-motivo'].forEach(id=>{ if(el('#'+id)) el('#'+id).value=''; }); if(el('#cita-estatus')) el('#cita-estatus').value='Agendada'; }
function pintarCitas(list){ list=list||db.citas; const tb=el('#tabla-citas tbody'); if(!tb) return; tb.innerHTML=''; list.forEach(c=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${c.fecha}</td><td>${c.hora}</td><td>${c.paciente}</td><td>${c.motivo}</td><td>${c.estatus}</td>`; tb.appendChild(tr); }); }

function cargarSelectMedicos(){ const sel=el('#nc-medico'); if(!sel) return; sel.innerHTML=''; db.medicos.forEach((m,i)=>{ const o=document.createElement('option'); o.value=i; o.textContent=m.nombre; sel.appendChild(o);}); }
function guardarNota(){ const n={fecha:new Date().toISOString().slice(0,10), paciente:el('#nc-paciente')?.value, motivo:el('#nc-motivo')?.value, ta:el('#nc-ta')?.value, fc:el('#nc-fc')?.value, temp:el('#nc-temp')?.value, peso:el('#nc-peso')?.value, dx:el('#nc-dx')?.value, tx:el('#nc-tx')?.value, medico:+(el('#nc-medico')?.value||0)}; db.notas.push(n); const p=db.pacientes.find(x=>x.nombre===n.paciente); if(p){ p.notas=(p.notas||0)+1; } save(); pintarNotas(); alert('Nota guardada'); }
function pintarNotas(){ const tb=el('#tabla-notas tbody'); if(!tb) return; tb.innerHTML=''; db.notas.forEach(n=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${n.fecha}</td><td>${n.paciente}</td><td>${n.dx||''}</td><td>${n.tx||''}</td>`; tb.appendChild(tr); }); }

function imprimirReceta(){
  const n = db.notas.slice(-1)[0]; if(!n){ alert('Primero guarda una nota.'); return;}
  const cfg=db.config; const med=db.medicos[n.medico]||db.medicos[0]||{};
  const win=window.open('','receta','width=720,height=900');
  const color = (cfg.receta?.color)||'#0f766e';
  const logo = (cfg.negocio?.logo) ? `<img src="${cfg.negocio.logo}" style="height:48px">` : '';
  const firma = med.firma ? `<img src="${med.firma}" style="height:48px">` : '<span style="opacity:.5">—</span>';
  win.document.write(`<html><head><title>Receta</title><style>
  body{font-family:system-ui; padding:24px}
  .hdr{display:flex; justify-content:space-between; align-items:center; border-bottom:3px solid ${color}; padding-bottom:8px; margin-bottom:12px}
  .sec{margin:8px 0}
  .lbl{color:#555}
  .box{border:1px solid #ddd; border-radius:8px; padding:10px}
  .foot{margin-top:16px; display:flex; justify-content:space-between; align-items:center}
  </style></head><body>`);
  win.document.write(`<div class="hdr">${logo}<div><div style="font-size:20px;font-weight:800">${cfg.negocio?.nombre||'Negocio'}</div><div class="lbl">${cfg.negocio?.direccion||''} ${cfg.negocio?.telefono?(' · '+cfg.negocio.telefono):''}</div></div></div>`);
  win.document.write(`<div class="box"><b>Paciente:</b> ${n.paciente} &nbsp;&nbsp; <b>Fecha:</b> ${n.fecha}</div>`);
  win.document.write(`<div class="sec"><b>Motivo:</b> ${n.motivo||'—'}</div>`);
  win.document.write(`<div class="sec"><b>Diagnóstico:</b> ${n.dx||'—'}</div>`);
  win.document.write(`<div class="sec box"><b>Tratamiento:</b><br>${(n.tx||'—').replace(/\n/g,'<br>')}</div>`);
  win.document.write(`<div class="sec lbl">Signos: TA ${n.ta||'—'} · FC ${n.fc||'—'} · Temp ${n.temp||'—'} · Peso ${n.peso||'—'}</div>`);
  win.document.write(`<div class="foot"><div><b>Médico:</b> ${med.nombre||'—'}<br><span class="lbl">Céd. ${med.cedula||'—'} · ${med.especialidad||''}</span></div><div>${firma}<div class="lbl" style="text-align:center">Firma</div></div></div>`);
  win.document.close(); win.print();
}

// ===== Configuración =====
function cargarConfig(){
  const n=db.config.negocio||{};
  ['neg-nombre','neg-direccion','neg-telefono','neg-pie'].forEach(id=>{ const elx=el('#'+id); if(!elx) return; if(id==='neg-nombre') elx.value=n.nombre||''; if(id==='neg-direccion') elx.value=n.direccion||''; if(id==='neg-telefono') elx.value=n.telefono||''; if(id==='neg-pie') elx.value=n.pie||''; });
  const logoEl = document.getElementById('brandLogo');
  if(logoEl){ logoEl.style.backgroundImage = n.logo ? `url(${n.logo})` : 'none'; }
}
function cargarLogo(){ const f=el('#neg-logo')?.files?.[0]; if(!f) return; const r=new FileReader(); r.onload=e=>{ db.config.negocio.logo=e.target.result; save(); cargarConfig(); }; r.readAsDataURL(f); }
function guardarConfig(){
  if(el('#neg-nombre')) db.config.negocio.nombre=el('#neg-nombre').value.trim();
  if(el('#neg-direccion')) db.config.negocio.direccion=el('#neg-direccion').value.trim();
  if(el('#neg-telefono')) db.config.negocio.telefono=el('#neg-telefono').value.trim();
  if(el('#neg-pie')) db.config.negocio.pie=el('#neg-pie').value.trim();
  save(); alert('Configuración guardada');
}
function exportBackup(){ const blob=new Blob([JSON.stringify(db)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='backup_suite_salud.json'; a.click(); URL.revokeObjectURL(url); }
function importBackup(){ const inp=document.createElement('input'); inp.type='file'; inp.accept='.json'; inp.onchange=()=>{ const f=inp.files[0]; if(!f) return; const r=new FileReader(); r.onload=e=>{ try{ db=JSON.parse(e.target.result); save(); location.reload(); }catch(err){ alert('Archivo inválido'); } }; r.readAsText(f); }; inp.click(); }
function cargarDemo(){ db=JSON.parse(JSON.stringify(DEF)); save(); location.reload(); }
function resetDemo(){ if(confirm('¿Borrar datos y reiniciar?')){ localStorage.removeItem(STORE_KEY); location.reload(); } }

// Médicos
function pintarMedicos(){ const tb=el('#tabla-medicos tbody'); if(!tb) return; tb.innerHTML=''; db.medicos.forEach((m,i)=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${m.nombre}</td><td>${m.cedula||''}</td><td>${m.especialidad||''}</td><td>${m.firma?'<span>✔</span>':'—'}</td><td><button class="btn ghost" onclick="borrarMedico(${i})">Eliminar</button></td>`; tb.appendChild(tr); }); }
function agregarMedico(){ const m={nombre:el('#med-nombre')?.value.trim(), cedula:el('#med-cedula')?.value.trim(), especialidad:el('#med-especialidad')?.value.trim(), firma:null}; const f=el('#med-firma')?.files?.[0]; if(f){ const r=new FileReader(); r.onload=e=>{ m.firma=e.target.result; db.medicos.push(m); save(); limpiarMedico(); pintarMedicos(); cargarSelectMedicos(); }; r.readAsDataURL(f); } else { db.medicos.push(m); save(); limpiarMedico(); pintarMedicos(); cargarSelectMedicos(); } }
function limpiarMedico(){ ['med-nombre','med-cedula','med-especialidad','med-firma'].forEach(id=>{ const x=el('#'+id); if(x && x.type==='file') x.value=''; else if(x) x.value=''; }); }
function borrarMedico(i){ if(confirm('¿Eliminar?')){ db.medicos.splice(i,1); save(); pintarMedicos(); cargarSelectMedicos(); } }
function guardarPlantilla(){ const c=el('#rec-color')?.value; if(c){ db.config.receta.color=c; save(); alert('Plantilla guardada'); } }

// ===== Laboratorio =====
function pintarLab(){ pintarCatalogo(); pintarOrdenes(); pintarToma(); pintarResultados(); pintarReporteLab(); }
function crearOrden(){ const o={folio: 'L-'+pad4(db.lab.ordenes.length+1), paciente:el('#lab-paciente')?.value.trim(), medico:el('#lab-medico')?.value.trim(), prioridad:el('#lab-prioridad')?.value, pruebas:(el('#lab-pruebas')?.value||'').split(',').map(s=>s.trim()).filter(Boolean), observ:el('#lab-observ')?.value, estatus:'Creada'}; if(!o.paciente){ alert('Paciente requerido'); return;} db.lab.ordenes.push(o); save(); pintarOrdenes(); pintarToma(); limpiarOrden(); }
function limpiarOrden(){ ['lab-paciente','lab-medico','lab-pruebas','lab-observ'].forEach(id=>{ if(el('#'+id)) el('#'+id).value=''; }); if(el('#lab-prioridad')) el('#lab-prioridad').value='Normal'; }
function pintarOrdenes(){ const tb=el('#tabla-ordenes tbody'); if(!tb) return; tb.innerHTML=''; db.lab.ordenes.forEach((o,i)=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${o.folio}</td><td>${o.paciente}</td><td>${o.pruebas.join('; ')}</td><td>${o.estatus}</td><td><button class="btn ghost" onclick="cambiarEstatusOrden(${i})">Estatus</button></td>`; tb.appendChild(tr); }); }
function cambiarEstatusOrden(i){ const ests=['Creada','Muestra tomada','En proceso','Lista']; const next=prompt('Estatus (Creada/Muestra tomada/En proceso/Lista):', db.lab.ordenes[i].estatus); if(next && ests.includes(next)){ db.lab.ordenes[i].estatus=next; save(); pintarOrdenes(); pintarToma(); } }
function pintarToma(){ const tb=el('#tabla-toma tbody'); if(!tb) return; tb.innerHTML=''; db.lab.ordenes.filter(o=>['Creada','Muestra tomada'].includes(o.estatus)).forEach((o,i)=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${o.folio}</td><td>${o.paciente}</td><td>${o.pruebas.join('; ')}</td><td>${o.estatus}</td><td><button class="btn ghost" onclick="marcarTomada('${o.folio}')">Marcar tomada</button></td>`; tb.appendChild(tr); }); }
function marcarTomada(folio){ const o=db.lab.ordenes.find(x=>x.folio===folio); if(o){ o.estatus='Muestra tomada'; save(); pintarToma(); pintarOrdenes(); } }
function adjuntarResultado(){ const folio=el('#res-folio')?.value.trim(); const f=el('#res-archivo')?.files?.[0]; if(!folio||!f){ alert('Folio y archivo'); return;} const r=new FileReader(); r.onload=e=>{ db.lab.resultados.push({folio, archivo:f.name, data:e.target.result, fecha:new Date().toISOString().slice(0,10)}); const o=db.lab.ordenes.find(x=>x.folio===folio); if(o) o.estatus='Lista'; save(); pintarResultados(); pintarOrdenes(); }; r.readAsDataURL(f); }
function pintarResultados(){ const tb=el('#tabla-resultados tbody'); if(!tb) return; tb.innerHTML=''; db.lab.resultados.forEach(r=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${r.folio}</td><td><a href="${r.data}" target="_blank">${r.archivo}</a></td><td>${r.fecha}</td>`; tb.appendChild(tr); }); }
function agregarPrueba(){ const p={nombre:el('#cat-nombre')?.value.trim(), precio:+(el('#cat-precio')?.value||0)}; if(!p.nombre){alert('Nombre requerido');return;} db.lab.catalogo.push(p); save(); limpiarPrueba(); pintarCatalogo(); }
function limpiarPrueba(){ ['cat-nombre','cat-precio'].forEach(id=>{ if(el('#'+id)) el('#'+id).value=''; }); }
function pintarCatalogo(){ const tb=el('#tabla-catalogo tbody'); if(!tb) return; tb.innerHTML=''; db.lab.catalogo.forEach((p,i)=>{ const tr=document.createElement('tr'); tr.innerHTML=`<td>${p.nombre}</td><td>${money(p.precio)}</td><td><button class="btn" onclick="eliminarPrueba(${i})">Eliminar</button></td>`; tb.appendChild(tr); }); }
function eliminarPrueba(i){ if(confirm('¿Eliminar?')){ db.lab.catalogo.splice(i,1); save(); pintarCatalogo(); } }
function pintarReporteLab(){ const cont=el('#lab-informe'); if(!cont) return; cont.innerHTML=''; const card=(t,v)=>{const c=document.createElement('div'); c.className='kpi'; c.innerHTML=`<div>${t}</div><b>${v}</b>`; return c;}; cont.append(card('Órdenes', db.lab.ordenes.length)); cont.append(card('Resultados', db.lab.resultados.length)); cont.append(card('Pruebas en catálogo', db.lab.catalogo.length)); }

// ===== Util =====
function downloadCSV(name, rows){
  const csv = rows.map(r=>r.map(x=> (String(x).includes(',')?`"${String(x).replace(/"/g,'""')}"`:x)).join(',')).join('\n');
  const blob = new Blob([csv],{type:'text/csv'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=name; a.click(); URL.revokeObjectURL(url);
}

// init
pintarInv(); if(typeof initAtajos==='function') initAtajos(); cargarFolio(); if(typeof renderCarrito==='function') renderCarrito(); pintarHistorial(); repintarConsultorio(); pintarLab(); cargarConfig(); pintarMedicos();
bindAllSubtabs(); // ensure binding after any dynamic reloads
