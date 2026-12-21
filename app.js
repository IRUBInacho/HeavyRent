/* HeavyRent — gestión de maquinaria y reservas, versión 1.4.1 beta. */
(() => {
'use strict';
const V = window.HeavyRentValidation;
const STORAGE_KEY = 'heavyrent_semana6_demo_v1'; // conserva los datos de la versión previa
const INITIAL_MACHINES = [
  {code:'HR-001',type:'Retroexcavadora',brand:'JCB',model:'3CX',year:2022,rate:185000,status:'disponible',image:'retroexcavadora.webp',description:'Excavación, nivelación y movimiento de material en obras urbanas.'},
  {code:'HR-002',type:'Excavadora',brand:'Komatsu',model:'PC210',year:2023,rate:325000,status:'disponible',image:'excavadora.webp',description:'Alto rendimiento para excavaciones profundas y obras de gran escala.'},
  {code:'HR-003',type:'Cargador frontal',brand:'CAT',model:'950 GC',year:2021,rate:295000,status:'disponible',image:'cargador.webp',description:'Carga y transporte de áridos en movimiento de tierras.'},
  {code:'HR-004',type:'Bulldozer',brand:'Komatsu',model:'D65EX',year:2020,rate:375000,status:'mantenimiento',image:'bulldozer.webp',description:'Empuje y nivelación en terrenos de alta exigencia.'},
  {code:'HR-005',type:'Rodillo compactador',brand:'Dynapac',model:'CA250',year:2022,rate:210000,status:'disponible',image:'rodillo.webp',description:'Compactación de suelos y preparación de caminos.'},
  {code:'HR-006',type:'Motoniveladora',brand:'CAT',model:'140K',year:2023,rate:340000,status:'disponible',image:'motoniveladora.webp',description:'Nivelación de superficies y construcción de caminos.',sector:'Construcción'},
  {code:'HR-101',type:'Tractor agrícola',brand:'John Deere',model:'6150M',year:2024,rate:265000,status:'disponible',image:'tractor-john-deere.webp',description:'Tractor de 150 hp para labores agrícolas, labranza y preparación de terrenos.',sector:'Agricultura',imageReference:true},
  {code:'HR-102',type:'Tractor agrícola',brand:'New Holland',model:'T7.260',year:2023,rate:310000,status:'disponible',image:'tractor-new-holland.webp',description:'Tractor de gran potencia para labores intensivas y transporte agrícola.',sector:'Agricultura',imageReference:true},
  {code:'HR-103',type:'Cosechadora',brand:'John Deere',model:'S770',year:2023,rate:850000,status:'disponible',image:'cosechadora-john-deere.webp',description:'Cosechadora de granos de alta capacidad para faenas de cosecha mecanizada.',sector:'Agricultura',imageReference:true},
  {code:'HR-104',type:'Cosechadora',brand:'New Holland',model:'CR7.90',year:2022,rate:790000,status:'disponible',image:'cosechadora-new-holland.webp',description:'Cosechadora de doble rotor para cosecha de cereales y otros cultivos.',sector:'Agricultura',imageReference:true},
  {code:'HR-105',type:'Tractor agrícola',brand:'Case IH',model:'Puma 185',year:2024,rate:295000,status:'disponible',image:'tractor-case-ih.webp',description:'Tractor versátil para labores de campo, implementos y transporte.',sector:'Agricultura',imageReference:true},
  {code:'HR-106',type:'Cosechadora',brand:'Case IH',model:'Axial-Flow 7250',year:2022,rate:890000,status:'disponible',image:'cosechadora-case-ih.webp',description:'Cosechadora de flujo axial para cosecha extensiva de granos.',sector:'Agricultura',imageReference:true}
];
let store = loadStore();
let cart = [];
let cartDays = {}; // cantidad de días independiente por código de maquinaria
let currentOrderId = '';
let detailPreviousFocus = null;
let termsPreviousFocus = null;
const TERMS_VERSION='1.0';
const A11Y_KEY = 'heavyrent_accessibilidad_v13';
const TEXT_SCALES = [1, 1.15, 1.3, 1.5];
let accessSettings = {contrast:false,scale:1};
function loadAccessibility() {
  try {
    const v = JSON.parse(localStorage.getItem(A11Y_KEY) || 'null');
    if(v && typeof v.contrast==='boolean' && TEXT_SCALES.includes(v.scale)) accessSettings=v;
  } catch(e) { /* Preferencias opcionales, nunca impiden usar la web. */ }
}
function applyAccessibility(announce=false) {
  document.body.classList.toggle('high-contrast', accessSettings.contrast);
  document.body.style.setProperty('--hr-ui-scale', String(accessSettings.scale));
  $('#contrast-toggle').setAttribute('aria-pressed', String(accessSettings.contrast));
  $('#text-size-label').value = `${Math.round(accessSettings.scale * 100)}%`;
  $('#text-size-label').textContent = `${Math.round(accessSettings.scale * 100)}%`;
  const index = TEXT_SCALES.indexOf(accessSettings.scale);
  $('#text-decrease').disabled = index===0;
  $('#text-increase').disabled = index===TEXT_SCALES.length-1;
  try {localStorage.setItem(A11Y_KEY,JSON.stringify(accessSettings))} catch(e) {}
  if(announce) notify(`Accesibilidad actualizada: contraste ${accessSettings.contrast?'alto':'normal'} y tamaño ${Math.round(accessSettings.scale*100)}%.`);
}
function adjustText(direction) {
  const index=TEXT_SCALES.indexOf(accessSettings.scale);
  accessSettings.scale=TEXT_SCALES[Math.max(0,Math.min(TEXT_SCALES.length-1,index+direction))];
  applyAccessibility(true);
}
function enhanceFormAccessibility() {
  $$('.field').forEach(wrapper=>{
    const control=wrapper.querySelector('input,select,textarea');
    const err=wrapper.querySelector('.error[id]');
    if(!control||!err)return;
    const ids=(control.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
    if(!ids.includes(err.id)) ids.push(err.id);
    control.setAttribute('aria-describedby',ids.join(' '));
    err.setAttribute('aria-live','polite');
  });
  $('#modal-accept-terms').setAttribute('aria-describedby','modal-error-terms');
  $('#modal-error-terms').setAttribute('aria-live','polite');
}

const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
const money = n => new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(n||0);
const safe = x => String(x ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const normalize = x => String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es-CL').trim();
const formatDate = s => V.validDate(s) ? new Intl.DateTimeFormat('es-CL',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T12:00:00Z')) : String(s||'—');
const machineSector=m=>m.sector || (['Tractor agrícola','Cosechadora'].includes(m.type)?'Agricultura':'Construcción');
const magnifier = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"></circle><path d="m16 16 5 5"></path></svg>';

function loadStore() {
  try {
    const data=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');
    if (data && Array.isArray(data.machines) && Array.isArray(data.orders)) {
      const known=new Set(data.machines.map(m=>m.code));
      let added=0;
      INITIAL_MACHINES.forEach(m=>{ if(!known.has(m.code)){data.machines.push({...m});added++} });
      if(added){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(data))}catch(e){console.warn('No se pudo guardar el catálogo ampliado.',e)}}
      return data;
    }
  } catch(e) {console.warn('No se pudieron cargar datos locales',e)}
  const data={machines:INITIAL_MACHINES.map(m=>({...m})),orders:[]};
  try {localStorage.setItem(STORAGE_KEY,JSON.stringify(data))}catch(e){}
  return data;
}
function saveStore() {
  try { localStorage.setItem(STORAGE_KEY,JSON.stringify(store)); return true }
  catch(e) {notify('No se pudieron guardar los datos en este navegador.'); return false}
}
function notify(message) {
  const el=$('#toast');el.textContent=message;el.classList.add('show');
  clearTimeout(notify.timer);notify.timer=setTimeout(()=>el.classList.remove('show'),3800);
}
function getMachine(code) {return store.machines.find(m=>m.code===code)}
function machinePhoto(m) {return 'assets/'+encodeURIComponent(m.image||'excavadora.webp')}
function selectedMachines() {return cart.map(getMachine).filter(Boolean)}
function machineState(m) {return V.equipmentStatus(m,store.orders)}
function statusLabel(s) {return ({disponible:'Disponible',mantenimiento:'En mantención',ocupado:'Ocupado'})[s]||s}
function pill(status) {return `<span class="status-pill ${status==='disponible'?'available':status==='ocupado'?'occupied':'maintenance'}">${safe(statusLabel(status))}</span>`}
function associatedOrders(code) {return store.orders.filter(o=>(o.machineCodes||[o.machineCode]).includes(code))}
function isActiveOrder(o,code) {return V.isConfirmedReservation(o.status) && (code?V.orderItemRange(o,code).end:o.end)>=V.localToday()}
function customerType(o) {return o.customerType==='empresa' || (!o.customerType && o.company) ? 'empresa':'persona'}
function customerName(o) {return customerType(o)==='empresa' ? (o.company||'Empresa sin razón social') : (o.name||'Persona sin nombre')}
function labelOrder(status) {return ({pendiente:'Cotización pendiente',pago_aprobado:'Pago simulado aprobado · pendiente de confirmar',pago_rechazado:'Pago simulado rechazado',confirmada:'Reserva confirmada',cancelada:'Reserva cancelada'})[status]||status}

function showView(name, recordHistory=true, moveFocus=true) {
  const permitted=['inicio','catalogo','cotizar','comprobante','solicitudes','administracion'];
  if(!permitted.includes(name))return;
  if(name==='cotizar'&&!cart.length){notify('Agrega una máquina al carrito antes de continuar.');name='catalogo'}
  $$('.view').forEach(v=>v.classList.toggle('hidden',v.id!==`view-${name}`));
  $$('.nav-link').forEach(b=>{
    const active=b.dataset.go===name;
    b.classList.toggle('active',active);
    if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  });
  if(name==='catalogo')renderCatalog();
  if(name==='cotizar')renderQuote();
  if(name==='administracion')renderAdmin();
  if(name==='solicitudes')$('#lookup-results').innerHTML='<div class="empty-state">Ingresa el RUT o RUN asociado a tu solicitud para consultar su estado.</div>';
  if(recordHistory && location.hash!==`#${name}`) history.pushState({view:name},'',`#${name}`);
  window.scrollTo(0,0);
  if(moveFocus){
    const title=$(`#view-${name} h1`);
    if(title){title.setAttribute('tabindex','-1');title.focus({preventScroll:true})}
  }
}
function upcomingReservations(code) {
  return associatedOrders(code).filter(o=>V.isConfirmedReservation(o.status)&&V.orderItemRange(o,code).start>V.localToday()).sort((a,b)=>V.orderItemRange(a,code).start.localeCompare(V.orderItemRange(b,code).start));
}
function renderCatalog() {
  const q=normalize($('#catalog-search').value), type=$('#catalog-type').value, status=$('#catalog-status').value, sector=$('#catalog-sector').value;
  const machines=store.machines.filter(m=>normalize([m.code,m.type,m.brand,m.model].join(' ')).includes(q)
    && (!type||m.type===type) && (!sector||machineSector(m)===sector) && (!status||machineState(m)===status));
  $('#catalog-count').textContent=`${machines.length} equipos`;
  $('#catalog-grid').innerHTML=machines.length?machines.map(m=>{
    const state=machineState(m), added=cart.includes(m.code), upcoming=upcomingReservations(m.code)[0];
    return `<article class="equipment-card">
      <img class="equipment-image" src="${safe(machinePhoto(m))}" alt="${safe(m.type)} ${safe(m.brand)} ${safe(m.model)}" loading="lazy" />
      <div class="equipment-content"><div class="equipment-overline">${safe(machineSector(m))} · ${safe(m.code)} · ${safe(m.year)}</div><h3>${safe(m.type)}</h3>
      <p><strong>${safe(m.brand)} ${safe(m.model)}</strong><br/>${safe(m.description||'Equipo de maquinaria pesada para arriendo.')}</p>
      <div class="equipment-meta">${pill(state)}<div class="price-block"><strong>${money(m.rate)}</strong>por día</div></div>
      ${state==='ocupado'?'<p class="card-availability">Ocupado hoy · puedes consultar otras fechas.</p>':''}
      ${state==='disponible'&&upcoming?`<p class="card-availability">Próxima reserva: ${safe(formatDate(V.orderItemRange(upcoming,m.code).start))}</p>`:''}
      <button type="button" data-cart="${safe(m.code)}" class="btn ${added?'btn-outline-dark':'btn-primary'}" ${m.status==='mantenimiento'?'disabled':''}>${m.status==='mantenimiento'?'En mantenimiento':added?'Quitar del carrito':'Agregar al carrito →'}</button>
      <div class="card-footer">Tarifa referencial · disponibilidad sujeta a fechas elegidas${m.imageReference?' · Imagen referencial':''}</div></div></article>`;
  }).join(''):'<div class="empty-state">No se encontraron equipos con esos filtros.</div>';
  $('#cart-banner').classList.toggle('hidden',cart.length===0);
  $('#cart-count').textContent=`${cart.length} ${cart.length===1?'equipo':'equipos'} en el carrito`;
}
function toggleCart(code) {
  const m=getMachine(code);if(!m||m.status==='mantenimiento')return notify('Equipo en mantención: no se puede cotizar.');
  if(cart.includes(code)){cart=cart.filter(c=>c!==code);delete cartDays[code]}
  else if(cart.length>=3)return notify('Máximo 3 equipos por solicitud.');
  else {cart.push(code);cartDays[code]=1}
  renderCatalog();notify(cart.includes(code)?`${m.type} agregado al carrito.`:'Equipo quitado del carrito.');
}
function setCustomerFields() {
  const company=$('input[name="client-type"]:checked').value==='empresa';
  $('#company-field').classList.toggle('hidden',!company);
  $('#client-company').required=company;
  $('#client-name-label').textContent=company?'Persona de contacto *':'Nombre completo *';
  $('#client-rut-label').textContent=company?'RUT de la empresa *':'RUN de la persona *';
  $('#client-name').placeholder=company?'Ej.: Andrés Fuentes':'Ej.: Camila Torres';
}
function quoteFormData() {
  const type=$('input[name="client-type"]:checked').value;
  return {customerType:type,name:$('#client-name').value,rut:$('#client-rut').value,email:$('#client-email').value,phone:$('#client-phone').value,
    company:type==='empresa'?$('#client-company').value:'',location:$('#rental-location').value,start:$('#rental-start').value,
    end:$('#rental-end').value,itemDays:Object.fromEntries(cart.map(code=>[code,cartDays[code]])),notes:$('#rental-notes').value,terms:false};
}
function renderQuote() {
  $('#selected-equipment').innerHTML=selectedMachines().map(m=>`<div class="mini-machine rental-item">
    <img src="${safe(machinePhoto(m))}" alt="" />
    <div class="rental-item-detail"><h3>${safe(m.type)}</h3><p>${safe(m.brand)} ${safe(m.model)} · ${safe(m.code)}</p>
      <strong>${money(m.rate)}/día</strong>
      <label class="rental-days-label" for="days-${safe(m.code)}">Días para esta máquina</label>
      <input class="rental-days-input" id="days-${safe(m.code)}" data-rental-days="${safe(m.code)}" type="number" inputmode="numeric" min="1" max="30" step="1" value="${safe(cartDays[m.code]??1)}" aria-describedby="duration-${safe(m.code)}" required />
      <small class="rental-item-return" id="duration-${safe(m.code)}" data-rental-return="${safe(m.code)}">Devolución: —</small>
      <div class="rental-item-subtotal">Subtotal: <strong data-rental-subtotal="${safe(m.code)}">—</strong></div>
    </div></div>`).join('');
  $('#rental-start').min=V.localToday();
  if(!$('#rental-start').value)$('#rental-start').value=V.localToday();
  setCustomerFields();updateQuote();clearErrors('#booking-form');
  $('#error-duration').textContent='';
}
function updateAvailabilityNotice(lines,invalid) {
  const el=$('#availability-feedback');
  if(invalid){el.textContent='Elige una fecha de inicio válida y entre 1 y 30 días para cada maquinaria.';el.className='field wide availability-feedback';return}
  const conflict=lines.find(l=>V.bookingConflicts(l.start,l.end,[l.code],store.orders).length);
  if(conflict){el.innerHTML=`<strong>Fechas no disponibles:</strong> ${safe(conflict.code)} tiene otra reserva confirmada entre el ${safe(formatDate(conflict.start))} y el ${safe(formatDate(conflict.end))}. Ajusta sus días o la fecha de inicio.`;el.className='field wide availability-feedback conflict'}
  else {el.textContent='Todas las máquinas seleccionadas están disponibles en sus respectivos períodos.';el.className='field wide availability-feedback ok'}
}
function updateQuote() {
  const start=$('#rental-start').value;
  const lines=selectedMachines().map(m=>{
    const days=Number(cartDays[m.code]);
    const valid=Number.isInteger(days)&&days>=1&&days<=30;
    return {code:m.code,days,valid,rate:m.rate,start,end:valid?V.addRentalDays(start,days):'',subtotal:valid?m.rate*days:0};
  });
  const invalid=!V.validDate(start)||lines.some(l=>!l.valid);
  $('#rental-end').value=!invalid&&lines.length?lines.map(l=>l.end).sort().at(-1):'';
  $('#summary-rate').textContent=money(lines.reduce((s,l)=>s+l.rate,0));
  $('#summary-days').textContent=lines.map(l=>l.valid?`${l.code}: ${l.days} d`:`${l.code}: corregir`).join(' · ');
  $('#summary-total').textContent=invalid?'—':money(lines.reduce((s,l)=>s+l.subtotal,0));
  lines.forEach(l=>{
    const subtotal=$(`[data-rental-subtotal="${l.code}"]`);
    const text=$(`[data-rental-return="${l.code}"]`);
    if(subtotal)subtotal.textContent=l.valid?money(l.subtotal):'Revisa los días';
    if(text)text.textContent=l.end?`Devolución: ${formatDate(l.end)}`:'Devolución: revisa las fechas';
  });
  $('#error-duration').textContent=lines.some(l=>!l.valid)?'Cada equipo debe tener entre 1 y 30 días.':'';
  updateAvailabilityNotice(lines,invalid);
}
function clearErrors(form) {
  $$(form+' .error').forEach(el=>el.textContent='');
  $$(form+' [aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));
  $('#form-summary-error').classList.add('hidden');
}
function applyErrors(errors,fieldMap,formName) {
  clearErrors(formName);
  for(const [key,msg] of Object.entries(errors)){
    const el=$(`#error-${key}`);if(el)el.textContent=msg;
    const field=fieldMap[key]&&$(fieldMap[key]);if(field)field.setAttribute('aria-invalid','true');
  }
}
function validateCurrentBooking(){
  const input=quoteFormData();
  // Formulario de datos: las condiciones se aceptan en la ventana posterior.
  const result=V.validateBooking({...input,terms:true},selectedMachines(),store.orders);
  return {input,result};
}
function submitBooking(ev) {
  ev.preventDefault();
  const {input,result}=validateCurrentBooking();
  const map={name:'#client-name',rut:'#client-rut',company:'#client-company',email:'#client-email',phone:'#client-phone',start:'#rental-start',end:'#rental-end',location:'#rental-location'};
  if(!result.ok){
    applyErrors(result.errors,map,'#booking-form');
    $('#form-summary-error').textContent='Revisa los campos marcados antes de continuar.';
    $('#form-summary-error').classList.remove('hidden');
    if(result.errors.duration)$('#selected-equipment [data-rental-days]')?.focus();
    else $('#booking-form [aria-invalid="true"]')?.focus();
    notify('Hay datos que debes corregir.');return;
  }
  clearErrors('#booking-form');
  openTermsDialog(result,input);
}
function openTermsDialog(result,input){
  const modal=$('#rental-terms-dialog');
  $('#modal-accept-terms').checked=false;
  $('#modal-confirm-request').disabled=true;
  $('#modal-error-terms').textContent='';
  $('#modal-accept-terms').removeAttribute('aria-invalid');
  $('#terms-summary').textContent=`${selectedMachines().length} equipo(s): ${result.lines.map(l=>`${l.code} ${l.days} día(s) (${formatDate(l.start)} al ${formatDate(l.end)})`).join(' · ')} · Total estimado ${money(result.total)}`;
  termsPreviousFocus=document.activeElement;
  if(typeof modal.showModal==='function')modal.showModal();else modal.setAttribute('open','');
  $('#modal-accept-terms').focus();
}
function closeTermsDialog(){
  const modal=$('#rental-terms-dialog');
  if(typeof modal.close==='function'&&modal.open)modal.close();else modal.removeAttribute('open');
  if(termsPreviousFocus?.isConnected)termsPreviousFocus.focus();
  termsPreviousFocus=null;
}
function confirmTermsAndSubmit(){
  if(!$('#modal-accept-terms').checked){
    $('#modal-error-terms').textContent='Para continuar, marca la casilla de aceptación.';
    $('#modal-accept-terms').setAttribute('aria-invalid','true');
    $('#modal-accept-terms').focus();return;
  }
  const {input,result}=validateCurrentBooking();
  if(!result.ok){closeTermsDialog();notify('Los datos cambiaron. Revisa la cotización antes de continuar.');return}
  const id='HR-SOL-'+Date.now().toString(36).toUpperCase();
  const machines=selectedMachines();
  const order={id,createdAt:new Date().toISOString(),customerType:input.customerType,name:input.name.trim(),rut:V.normalizeRut(input.rut),
    email:input.email.trim(),phone:input.phone.replace(/[\s+()-]/g,''),company:input.company.trim(),location:input.location.trim(),notes:input.notes.trim(),
    start:input.start,end:result.lines.map(l=>l.end).sort().at(-1),days:result.days,machineCodes:machines.map(m=>m.code),
    items:machines.map(m=>{const l=result.lines.find(x=>x.code===m.code);return {code:m.code,type:m.type,brand:m.brand,model:m.model,rate:m.rate,start:l.start,end:l.end,days:l.days,subtotal:l.subtotal}}),total:result.total,status:'pendiente',
    termsAcceptedAt:new Date().toISOString(),termsVersion:TERMS_VERSION};
  store.orders.unshift(order);
  if(!saveStore()){store.orders.shift();return}
  closeTermsDialog();
  currentOrderId=id;cart=[];cartDays={};$('#booking-form').reset();setCustomerFields();renderReceipt(order);showView('comprobante');
  notify('Solicitud registrada con condiciones aceptadas. Administración debe confirmarla.');
}
function renderReceipt(o) {
  const rows=[['Folio',o.id],[customerType(o)==='empresa'?'Razón social':'Solicitante',customerName(o)],
    [customerType(o)==='empresa'?'RUT empresa':'RUN persona',o.rut],['Contacto',o.name],
    ...((o.items||[]).map(i=>{const r=V.orderItemRange(o,i.code);return [i.type+' · '+i.code,`${r.days||V.rentalDays(r.start,r.end)} día(s) · ${formatDate(r.start)} al ${formatDate(r.end)} · ${money(r.subtotal??i.rate*V.rentalDays(r.start,r.end))}`]})),
    ['Total',money(o.total)],['Estado',labelOrder(o.status)],['Condiciones',o.termsAcceptedAt?'Aceptadas · v'+safe(o.termsVersion||TERMS_VERSION):'Sin registro']];
  $('#receipt-details').innerHTML=rows.map(([k,v])=>`<div class="receipt-row"><span>${safe(k)}</span><strong>${safe(v)}</strong></div>`).join('');
  $('#payment-result').textContent=o.status==='pendiente'?'':labelOrder(o.status);
  $('#payment-result').className='payment-result '+(o.status==='pago_aprobado'?'success':o.status==='pago_rechazado'?'fail':'');
  $('#demo-approve').disabled=o.status!=='pendiente';$('#demo-reject').disabled=o.status!=='pendiente';
}
function simulatePayment(status) {
  const o=store.orders.find(x=>x.id===currentOrderId);if(!o||o.status!=='pendiente')return;
  o.status=status;if(!saveStore()){o.status='pendiente';return}renderReceipt(o);
  notify(status==='pago_aprobado'?'Pago simulado aprobado. Administración aún debe confirmar la reserva.':'Pago simulado rechazado. No se efectuó ningún cobro.');
}
function lookupRequests() {
  const input=$('#lookup-rut').value;
  if(!V.validRut(input)){notify('Ingresa un RUT o RUN válido.');$('#lookup-results').innerHTML='<div class="empty-state">RUT o RUN no válido.</div>';return}
  const orders=store.orders.filter(o=>o.rut===V.normalizeRut(input));
  $('#lookup-results').innerHTML=orders.length?orders.map(o=>`<article class="order-card"><div><h3>${safe(o.id)} · ${safe((o.items||[]).map(i=>i.type).join(', '))}</h3><p>${safe((o.items||[]).map(i=>{const r=V.orderItemRange(o,i.code);return `${i.code}: ${r.days||V.rentalDays(r.start,r.end)} día(s), ${formatDate(r.start)} al ${formatDate(r.end)}`}).join(' · '))} · ${money(o.total)}</p></div><strong>${safe(labelOrder(o.status))}</strong></article>`).join(''):'<div class="empty-state">No se encontraron solicitudes para ese RUT o RUN.</div>';
}
function fillAdminBrandOptions() {
  const select=$('#admin-brand'),value=select.value;
  const brands=[...new Set(store.machines.map(m=>m.brand))].sort((a,b)=>a.localeCompare(b,'es'));
  select.innerHTML='<option value="">Todas las marcas</option>'+brands.map(b=>`<option value="${safe(b)}">${safe(b)}</option>`).join('');
  select.value=brands.includes(value)?value:'';
}
function renderAdmin() {
  fillAdminBrandOptions();
  const q=normalize($('#admin-search').value),type=$('#admin-type').value,brand=$('#admin-brand').value,status=$('#admin-status').value,sector=$('#admin-sector').value;
  const filtered=store.machines.filter(m=>normalize([m.code,m.type,m.brand,m.model].join(' ')).includes(q)
    &&(!type||m.type===type)&&(!sector||machineSector(m)===sector)&&(!brand||m.brand===brand)&&(!status||machineState(m)===status));
  $('#admin-count').textContent=`${filtered.length} de ${store.machines.length} equipos`;
  $('#inventory-table').innerHTML=filtered.length?filtered.map(m=>{
    const state=machineState(m),booked=associatedOrders(m.code).some(o=>isActiveOrder(o,m.code));
    const next=upcomingReservations(m.code)[0];
    return `<tr><td><strong>${safe(m.code)}</strong></td><td>${safe(m.type)}<br/><small>${safe(m.brand)} ${safe(m.model)} · ${safe(machineSector(m))}</small>
      ${next&&state==='disponible'?`<small class="next-booking">Próxima: ${safe(formatDate(next.start))}</small>`:''}</td><td>${money(m.rate)}</td><td>${pill(state)}</td>
      <td><div class="admin-actions"><button type="button" data-machine-detail="${safe(m.code)}" class="btn-detail" title="Ver detalle de ${safe(m.code)}" aria-label="Ver detalle de ${safe(m.code)}">${magnifier}</button>
      <button type="button" data-toggle-status="${safe(m.code)}" class="btn btn-ghost" ${booked?'disabled title="No se puede cambiar a mantención mientras existan reservas confirmadas actuales o futuras"':''}>${m.status==='mantenimiento'?'Liberar':'Marcar mantención'}</button></div></td></tr>`;
  }).join(''):'<tr><td colspan="5" class="no-matches">No se encontraron máquinas con esos criterios.</td></tr>';
  $('#admin-orders').innerHTML=store.orders.length?store.orders.map(o=>{
    const confirmable=['pendiente','pago_aprobado'].includes(o.status);
    const cancellable=['pendiente','pago_aprobado','confirmada','pago_rechazado'].includes(o.status);
    return `<article class="order-card admin-request"><div><h3>${safe(o.id)} · ${safe(customerName(o))}</h3>
      <p>${safe((o.items||[]).map(i=>{const r=V.orderItemRange(o,i.code);return `${i.type} ${i.code}: ${r.days||V.rentalDays(r.start,r.end)} d`}).join(' · '))} · ${money(o.total)}</p>
      <small>${safe((o.items||[]).map(i=>{const r=V.orderItemRange(o,i.code);return `${i.code}: ${formatDate(r.start)} al ${formatDate(r.end)}`}).join(' · '))} · ${safe(customerType(o)==='empresa'?'RUT empresa':'RUN persona')} ${safe(o.rut)}</small></div>
      <div class="admin-request-actions"><strong>${safe(labelOrder(o.status))}</strong>
        ${confirmable?`<button type="button" class="btn btn-outline-dark" data-confirm-reservation="${safe(o.id)}">Confirmar reserva</button>`:''}
        ${cancellable?`<button type="button" class="text-button danger" data-cancel-reservation="${safe(o.id)}">Cancelar</button>`:''}</div></article>`;
  }).join(''):'<div class="empty-state">No hay solicitudes registradas todavía.</div>';
}
function openMachineDetail(code) {
  const m=getMachine(code);if(!m)return;
  const state=machineState(m);
  $('#machine-detail-title').textContent=`${m.type} · ${m.code}`;
  const active=V.currentReservation(code,store.orders);
  const all=associatedOrders(code).sort((a,b)=>V.orderItemRange(b,code).start.localeCompare(V.orderItemRange(a,code).start));
  const makeOrderDetail=o=>{
    const t=customerType(o),r=V.orderItemRange(o,code);
    const fields=[['Solicitud',o.id],['Estado',labelOrder(o.status)],[t==='empresa'?'Empresa':'Persona',customerName(o)],
      [t==='empresa'?'RUT de empresa':'RUN de persona',o.rut],['Contacto responsable',o.name],['Correo',o.email],['Teléfono',o.phone],
      ['Inicio de esta máquina',formatDate(r.start)],['Devolución de esta máquina',formatDate(r.end)],['Días de esta máquina',String(r.days||V.rentalDays(r.start,r.end))],['Subtotal de esta máquina',money(r.subtotal??(o.items||[]).find(i=>i.code===code)?.rate*V.rentalDays(r.start,r.end))],['Obra / destino',o.location],['Total cotizado',money(o.total)],['Condiciones',o.termsAcceptedAt?'Aceptadas · '+formatDate(o.termsAcceptedAt.slice(0,10)):'Sin registro']];
    return `<article class="reservation-record"><h4>${safe(formatDate(r.start))} — ${safe(formatDate(r.end))}</h4>
      <dl class="detail-grid">${fields.map(([k,v])=>`<div><dt>${safe(k)}</dt><dd>${safe(v||'—')}</dd></div>`).join('')}</dl></article>`;
  };
  $('#machine-detail-content').innerHTML=`<div class="detail-overview">${pill(state)}<strong>${safe(m.brand)} ${safe(m.model)} · Año ${safe(m.year)}</strong>
    <span>${money(m.rate)} / día · ${safe(m.code)}</span></div>
    ${active?`<div class="detail-callout"><strong>Equipo ocupado actualmente</strong><p>${safe(customerName(active))} · ${safe(formatDate(V.orderItemRange(active,code).start))} al ${safe(formatDate(V.orderItemRange(active,code).end))}</p></div>`:''}
    <h3>Reservas y cotizaciones asociadas</h3>
    <p class="detail-note">Consulta cotizaciones y reservas asociadas a este equipo. Solo las confirmadas bloquean fechas.</p>
    ${all.length?all.map(makeOrderDetail).join(''):'<div class="empty-state">Sin solicitudes ni reservas registradas para este equipo.</div>'}`;
  const modal=$('#machine-detail-modal');
  detailPreviousFocus=document.activeElement;
  if(typeof modal.showModal==='function')modal.showModal();else modal.setAttribute('open','');
  $('#close-machine-detail').focus();
}
function closeMachineDetail() {
  const modal=$('#machine-detail-modal');
  if(typeof modal.close==='function' && modal.open) modal.close(); else modal.removeAttribute('open');
  if(detailPreviousFocus?.isConnected) detailPreviousFocus.focus();
  detailPreviousFocus=null;
}
function submitInventory(ev) {
  ev.preventDefault();const input={code:$('#machine-code').value,type:$('#machine-type').value,brand:$('#machine-brand').value,model:$('#machine-model').value,year:$('#machine-year').value,rate:$('#machine-rate').value,status:$('#machine-status').value};
  const checked=V.validateMachine(input,store.machines);
  if(!checked.ok){applyErrors(checked.errors,{code:'#machine-code',type:'#machine-type',brand:'#machine-brand',model:'#machine-model',year:'#machine-year',rate:'#machine-rate'},'#inventory-form');$('#inventory-form [aria-invalid="true"]')?.focus();notify('Revisa los campos marcados del inventario.');return}
  const match=INITIAL_MACHINES.find(m=>m.type===input.type);
  const machine={code:checked.code,type:input.type,brand:input.brand.trim(),model:input.model.trim(),year:checked.year,rate:checked.rate,status:input.status,image:match?match.image:'excavadora.webp',sector:['Tractor agrícola','Cosechadora'].includes(input.type)?'Agricultura':'Construcción',imageReference:!!match?.imageReference,description:'Equipo registrado mediante el formulario de administración.'};
  store.machines.push(machine);if(!saveStore()){store.machines.pop();return}
  $('#inventory-form').reset();clearErrors('#inventory-form');renderAdmin();notify(`Equipo ${machine.code} registrado correctamente.`);
}
function toggleStatus(code) {
  const m=getMachine(code);if(!m)return;
  if(m.status==='disponible'&&associatedOrders(code).some(o=>isActiveOrder(o,code)))return notify('La máquina tiene una reserva confirmada vigente o futura. Cancélala primero si corresponde.');
  const previous=m.status;m.status=m.status==='mantenimiento'?'disponible':'mantenimiento';
  if(!saveStore()){m.status=previous;return}renderAdmin();renderCatalog();notify(`Estado actualizado: ${statusLabel(machineState(m))}.`);
}
function confirmReservation(id) {
  const o=store.orders.find(x=>x.id===id);if(!o||!['pendiente','pago_aprobado'].includes(o.status))return;
  if(!V.validDate(o.end)||o.end<V.localToday())return notify('No puedes confirmar una reserva cuyo período ya terminó.');
  const codes=o.machineCodes||[o.machineCode];
  if(codes.some(code=>!getMachine(code)||getMachine(code).status==='mantenimiento'))return notify('Alguna máquina no está operativa. Revisa el inventario.');
  if(codes.some(code=>{const r=V.orderItemRange(o,code);return V.bookingConflicts(r.start,r.end,[code],store.orders,o.id).length}))return notify('No se pudo confirmar: alguno de los equipos tiene otra reserva confirmada en sus fechas.');
  const previous=o.status;o.status='confirmada';if(!saveStore()){o.status=previous;return}renderAdmin();renderCatalog();notify('Reserva confirmada. Las fechas quedaron ocupadas.');
}
function cancelReservation(id) {
  const o=store.orders.find(x=>x.id===id);if(!o||o.status==='cancelada')return;
  if(!window.confirm('¿Cancelar la reserva o cotización '+id+'? Esta acción libera sus fechas si estaba confirmada.'))return;
  const previous=o.status;o.status='cancelada';if(!saveStore()){o.status=previous;return}renderAdmin();renderCatalog();notify('Solicitud cancelada. Se liberaron las fechas asociadas.');
}
function start() {
  loadAccessibility();applyAccessibility();enhanceFormAccessibility();
  $('#contrast-toggle').addEventListener('click',()=>{accessSettings.contrast=!accessSettings.contrast;applyAccessibility(true)});
  $('#text-increase').addEventListener('click',()=>adjustText(1));
  $('#text-decrease').addEventListener('click',()=>adjustText(-1));
  $('#access-reset').addEventListener('click',()=>{accessSettings={contrast:false,scale:1};applyAccessibility(true)});
  $('#clear-catalog-filters').addEventListener('click',()=>{
    $('#catalog-search').value='';$('#catalog-type').value='';$('#catalog-sector').value='';$('#catalog-status').value='';renderCatalog();notify('Filtros del catálogo restablecidos.');
  });
  $('#clear-admin-filters').addEventListener('click',()=>{
    $('#admin-search').value='';$('#admin-type').value='';$('#admin-brand').value='';$('#admin-sector').value='';$('#admin-status').value='';renderAdmin();notify('Filtros de administración restablecidos.');
  });
  window.addEventListener('popstate',()=>showView(location.hash.slice(1)||'inicio',false,true));
  document.body.addEventListener('click',ev=>{
    const nav=ev.target.closest('[data-go]');if(nav){ev.preventDefault();showView(nav.dataset.go);return}
    const item=ev.target.closest('[data-cart]');if(item){toggleCart(item.dataset.cart);return}
    const detail=ev.target.closest('[data-machine-detail]');if(detail){openMachineDetail(detail.dataset.machineDetail);return}
    const toggle=ev.target.closest('[data-toggle-status]');if(toggle){toggleStatus(toggle.dataset.toggleStatus);return}
    const confirm=ev.target.closest('[data-confirm-reservation]');if(confirm){confirmReservation(confirm.dataset.confirmReservation);return}
    const cancel=ev.target.closest('[data-cancel-reservation]');if(cancel){cancelReservation(cancel.dataset.cancelReservation);return}
  });
  ['#catalog-search','#catalog-sector','#catalog-type','#catalog-status'].forEach(sel=>$(sel).addEventListener(sel==='#catalog-search'?'input':'change',renderCatalog));
  ['#admin-search','#admin-sector','#admin-type','#admin-brand','#admin-status'].forEach(sel=>$(sel).addEventListener(sel==='#admin-search'?'input':'change',renderAdmin));
  $$('input[name="client-type"]').forEach(el=>el.addEventListener('change',setCustomerFields));
  $('#cart-checkout').addEventListener('click',()=>showView('cotizar'));
  $('#rental-start').addEventListener('change',updateQuote);
  document.body.addEventListener('input',ev=>{
    const field=ev.target.closest?.('[data-rental-days]');
    if(!field)return;
    const value=Number(field.value);
    cartDays[field.dataset.rentalDays]=field.value!==''&&Number.isInteger(value)?value:NaN;
    updateQuote();
  });
  $('#booking-form').addEventListener('submit',submitBooking);
  $('#modal-accept-terms').addEventListener('change',ev=>{
    $('#modal-confirm-request').disabled=!ev.target.checked;
    if(ev.target.checked){$('#modal-error-terms').textContent='';ev.target.removeAttribute('aria-invalid')}
  });
  $('#modal-confirm-request').addEventListener('click',confirmTermsAndSubmit);
  $('#modal-cancel-request').addEventListener('click',closeTermsDialog);
  $('#modal-close-terms').addEventListener('click',closeTermsDialog);
  $('#rental-terms-dialog').addEventListener('click',ev=>{if(ev.target.id==='rental-terms-dialog')closeTermsDialog()});
  $('#rental-terms-dialog').addEventListener('close',()=>{
    if(termsPreviousFocus?.isConnected)termsPreviousFocus.focus();termsPreviousFocus=null;
  });
  $('#inventory-form').addEventListener('submit',submitInventory);
  $('#lookup-btn').addEventListener('click',lookupRequests);
  $('#lookup-rut').addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();lookupRequests()}});
  $('#demo-approve').addEventListener('click',()=>simulatePayment('pago_aprobado'));
  $('#demo-reject').addEventListener('click',()=>simulatePayment('pago_rechazado'));
  $('#close-machine-detail').addEventListener('click',closeMachineDetail);
  $('#close-machine-detail-bottom').addEventListener('click',closeMachineDetail);
  $('#machine-detail-modal').addEventListener('click',ev=>{if(ev.target.id==='machine-detail-modal')closeMachineDetail()});
  $('#machine-detail-modal').addEventListener('close',()=>{
    if(detailPreviousFocus?.isConnected)detailPreviousFocus.focus();detailPreviousFocus=null;
  });
  setCustomerFields();showView(location.hash.slice(1)||'inicio',false,false);
}
start();
})();
