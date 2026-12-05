const TOTAL_SPACES = 48;
const RATE_PER_HOUR = 5000;
const STORAGE_KEY = 'smartParkDataV1';
let state = loadState();
let selectedSpace = null;
let activeFilter = 'all';


function updateTodayDate(){
  const el=document.getElementById('todayDate');
  if(!el)return;
  const d=new Date();
  const months=['YANVAR','FEVRAL','MART','APREL','MAY','IYUN','IYUL','AVGUST','SENTABR','OKTABR','NOYABR','DEKABR'];
  el.textContent=`${d.getDate()}-${months[d.getMonth()]} ${d.getFullYear()}`;
}

function loadState(){
  try{
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if(saved && Array.isArray(saved.vehicles) && Array.isArray(saved.payments)) return saved;
  }catch(e){}
  return {vehicles:[],payments:[],activities:[]};
}
function saveState(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
function fmt(n){return Number(n||0).toLocaleString('uz-UZ');}
function spaces(){
  const occupied = new Map(state.vehicles.map(v=>[v.space,v]));
  return Array.from({length:TOTAL_SPACES},(_,i)=>{
    const id=`A${String(i+1).padStart(2,'0')}`;
    return {id,status:occupied.has(id)?'occupied':'free',vehicle:occupied.get(id)||null};
  });
}
function notify(message){const el=document.getElementById('toast');el.textContent=message;el.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>el.classList.remove('show'),2800);}
function showModal(title,message,icon='✓'){document.getElementById('modalTitle').textContent=title;document.getElementById('modalText').textContent=message;document.getElementById('modalIcon').textContent=icon;document.getElementById('modalBackdrop').classList.add('show');}
function closeModal(){document.getElementById('modalBackdrop').classList.remove('show');}
function addActivity(type,title,description){state.activities.unshift({type,title,description,time:new Date().toLocaleTimeString('uz-UZ',{hour:'2-digit',minute:'2-digit'})});state.activities=state.activities.slice(0,8);saveState();}
function go(page){
  document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id===`page-${page}`));
  document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
  const labels={dashboard:'Boshqaruv paneli',parking:'Avtoturargoh joylari',vehicles:'Avtomobillar',booking:'Joy band qilish',payments:'To‘lovlar',reports:'Hisobotlar'};
  document.getElementById('pageCrumb').textContent=labels[page]||'';
  document.getElementById('sidebar').classList.remove('open');
  render();
  window.scrollTo({top:0,behavior:'smooth'});
}
function renderMap(targetId,mode='normal'){
  const root=document.getElementById(targetId);if(!root)return;
  root.innerHTML='';
  spaces().forEach(s=>{
    const b=document.createElement('button');b.className=`parking-slot ${s.status}`;b.textContent=s.id;
    b.title=s.status==='free'?`${s.id} — bo‘sh`:`${s.id} — ${s.vehicle.model} (${s.vehicle.plate})`;
    if(s.status==='occupied')b.disabled=true;
    if(mode==='booking' && s.status==='free'){
      if(selectedSpace===s.id)b.classList.add('selected');
      b.addEventListener('click',()=>{selectedSpace=s.id;renderMap('bookingMap','booking');document.querySelector('#selectedSpace strong').textContent=s.id;});
    }else if(mode==='full' && activeFilter!=='all' && s.status!==activeFilter){b.style.display='none';}
    else if(mode==='full' && s.status==='free'){
      b.addEventListener('click',()=>{selectedSpace=s.id;go('booking');selectedSpace=s.id;renderMap('bookingMap','booking');document.querySelector('#selectedSpace strong').textContent=s.id;});
    }
    root.appendChild(b);
  });
}
function renderDashboard(){
  const list=spaces(),occupied=list.filter(s=>s.status==='occupied').length,free=TOTAL_SPACES-occupied;
  const revenue=state.payments.reduce((a,p)=>a+p.amount,0);
  setText('totalSpaces',TOTAL_SPACES);setText('occupiedSpaces',occupied);setText('freeSpaces',free);setText('todayRevenue',`${fmt(revenue)} `);
  setText('occupiedPercent',`${Math.round(occupied/TOTAL_SPACES*100)}%`);setText('mapFree',free);
  renderMap('dashboardMap');
  const activity=document.getElementById('activityList');
  activity.innerHTML=state.activities.length?state.activities.slice(0,5).map(a=>`<div class="activity-item"><div class="activity-icon ${a.type==='exit'?'exit':''}">${a.type==='exit'?'↗':'↙'}</div><div class="activity-copy"><strong>${esc(a.title)}</strong><p>${esc(a.description)}</p></div><span class="activity-time">${a.time}</span></div>`).join(''):'<div class="empty-state">Hozircha faoliyat mavjud emas.</div>';
  const rows=state.vehicles.slice(0,5);
  document.getElementById('recentVehicles').innerHTML=rows.length?rows.map(v=>vehicleRow(v,false)).join(''):'<tr><td colspan="5" class="empty-cell">Hozircha avtomobil yo‘q. Joy band qilib ko‘ring.</td></tr>';
}
function renderParking(){
  const list=spaces(),occupied=list.filter(s=>s.status==='occupied').length,free=TOTAL_SPACES-occupied;
  document.getElementById('parkingSummary').innerHTML=`<div class="summary-chip">Jami joylar <strong>${TOTAL_SPACES}</strong></div><div class="summary-chip">Band joylar <strong style="color:#ff8994">${occupied}</strong></div><div class="summary-chip">Bo‘sh joylar <strong style="color:#55dca6">${free}</strong></div>`;
  renderMap('fullParkingMap','full');document.querySelectorAll('#parkingFilters button').forEach(b=>b.classList.toggle('selected',b.dataset.filter===activeFilter));
}
function vehicleRow(v,actions=true){
  const date=new Date(v.entry).toLocaleString('uz-UZ',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  return `<tr><td><div class="car-cell"><span class="car-thumb">▰</span><div><strong>${esc(v.model)}</strong><small>${esc(v.type)}</small></div></div></td><td><span class="plate">${esc(v.plate)}</span></td><td>${v.space}</td><td>${date}</td>${actions?`<td>${fmt(v.duration*RATE_PER_HOUR)} so‘m</td><td><button class="outline-btn" style="padding:6px 9px" onclick="checkout('${v.id}')">Chiqish</button></td>`:`<td><span class="status-pill">Avtoturargohda</span></td>`}</tr>`;
}
function renderVehicles(){
  const q=(document.getElementById('vehicleSearch')?.value||'').toLowerCase();
  const rows=state.vehicles.filter(v=>v.plate.toLowerCase().includes(q)||v.model.toLowerCase().includes(q));
  setText('vehicleCount',`${state.vehicles.length} ta faol avtomobil`);
  document.getElementById('vehiclesTable').innerHTML=rows.length?rows.map(v=>vehicleRow(v,true)).join(''):'<tr><td colspan="6" class="empty-cell">Qidiruv bo‘yicha avtomobil topilmadi.</td></tr>';
}
function renderPayments(){
  const revenue=state.payments.reduce((a,p)=>a+p.amount,0),active=state.vehicles.reduce((a,v)=>a+v.duration*RATE_PER_HOUR,0);
  setText('allRevenue',`${fmt(revenue)} `);setText('activeValue',`${fmt(active)} `);
  document.getElementById('paymentsTable').innerHTML=state.payments.length?state.payments.slice().reverse().map(p=>`<tr><td class="plate">${esc(p.plate)}</td><td>${esc(p.model)}</td><td>${p.space}</td><td>${p.duration} soat</td><td><strong>${fmt(p.amount)} so‘m</strong></td><td><span class="status-pill done">To‘langan</span></td></tr>`).join(''):'<tr><td colspan="6" class="empty-cell">Hozircha amalga oshirilgan to‘lovlar mavjud emas.</td></tr>';
}
function renderReports(){
  const occupied=state.vehicles.length,free=TOTAL_SPACES-occupied,pct=Math.round(occupied/TOTAL_SPACES*100),revenue=state.payments.reduce((a,p)=>a+p.amount,0);
  setText('reportTotal',TOTAL_SPACES);setText('reportOccupancy',`${pct}%`);setText('reportVisits',state.vehicles.length+state.payments.length);setText('reportRevenue',`${fmt(revenue)} `);
  setText('donutPercent',`${pct}%`);setText('chartOccupied',occupied);setText('chartFree',free);setText('chartReserved',0);
  document.getElementById('donutChart').style.background=`conic-gradient(#e16d7a 0 ${pct}%,#36c88d ${pct}% 100%)`;
}
function render(){
  renderDashboard();renderParking();renderVehicles();renderPayments();renderReports();
  if(document.getElementById('bookingMap'))renderMap('bookingMap','booking');
}
function setText(id,value){const el=document.getElementById(id);if(el)el.textContent=value;}
function esc(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function updatePrice(){const hours=Number(document.getElementById('duration').value);setText('priceTotal',`${fmt(hours*RATE_PER_HOUR)} so‘m`);}
function checkout(id){
  const v=state.vehicles.find(x=>x.id===id);if(!v)return;
  const amount=v.duration*RATE_PER_HOUR;
  state.vehicles=state.vehicles.filter(x=>x.id!==id);
  state.payments.push({plate:v.plate,model:v.model,space:v.space,duration:v.duration,amount,date:new Date().toISOString()});
  addActivity('exit',`${v.plate} avtoturargohdan chiqdi`,`${v.space} joy bo‘shatildi · ${fmt(amount)} so‘m`);
  render();showModal('Chiqish qayd etildi',`${v.plate} avtomobili uchun ${fmt(amount)} so‘m hisoblandi. ${v.space} joy bo‘shatildi.`);
}
document.querySelectorAll('.nav-link').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
document.getElementById('mobileMenu').addEventListener('click',()=>document.getElementById('sidebar').classList.toggle('open'));
document.getElementById('duration').addEventListener('change',updatePrice);
document.getElementById('vehicleSearch').addEventListener('input',renderVehicles);
document.getElementById('bookingForm').addEventListener('submit',e=>{
  e.preventDefault();
  const model=document.getElementById('carModel').value.trim(),plate=document.getElementById('carPlate').value.trim().toUpperCase().replace(/\s+/g,' '),type=document.getElementById('carType').value,duration=Number(document.getElementById('duration').value);
  if(!model||!plate){notify('Iltimos, barcha majburiy maydonlarni to‘ldiring.');return;}
  if(state.vehicles.some(v=>v.plate===plate)){notify('Bu davlat raqamli avtomobil avtoturargohda allaqachon mavjud.');return;}
  if(!selectedSpace||spaces().find(s=>s.id===selectedSpace)?.status!=='free'){notify('Avval bo‘sh avtoturargoh joyini tanlang.');return;}
  const vehicle={id:`v${Date.now()}`,model,plate,type,duration,space:selectedSpace,entry:new Date().toISOString()};
  state.vehicles.push(vehicle);addActivity('entry',`${plate} avtoturargohga kirdi`,`${model} · ${selectedSpace} joy band qilindi`);
  saveState();const booked=selectedSpace;selectedSpace=null;e.target.reset();updatePrice();document.querySelector('#selectedSpace strong').textContent='Joy tanlanmagan';render();go('dashboard');
  showModal('Joy muvaffaqiyatli band qilindi',`${plate} avtomobili uchun ${booked} joy band qilindi. Rejalashtirilgan to‘lov: ${fmt(duration*RATE_PER_HOUR)} so‘m.`);
});
document.getElementById('parkingFilters').addEventListener('click',e=>{const b=e.target.closest('button[data-filter]');if(!b)return;activeFilter=b.dataset.filter;renderParking();});
document.getElementById('modalClose').addEventListener('click',closeModal);document.getElementById('modalOk').addEventListener('click',closeModal);
document.getElementById('modalBackdrop').addEventListener('click',e=>{if(e.target.id==='modalBackdrop')closeModal();});
document.getElementById('notifyBtn').addEventListener('click',()=>notify('Yangi xabarlar mavjud emas.'));
document.getElementById('helpBtn').addEventListener('click',()=>showModal('SMART PARK qo‘llanmasi','Bo‘sh joyni tanlang, avtomobil ma’lumotlarini kiriting va joyni band qiling. Avtomobil chiqqanda “Chiqish” tugmasini bosing. Ma’lumotlar ushbu brauzerda saqlanadi.','?'));
document.getElementById('exportBtn').addEventListener('click',()=>{
  const rows=[['Davlat raqami','Model','Joy','Muddat','Summa'],...state.payments.map(p=>[p.plate,p.model,p.space,p.duration,p.amount])];
  const csv='\uFEFF'+rows.map(r=>r.map(x=>`"${String(x).replace(/"/g,'""')}"`).join(';')).join('\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download='smart-park-hisobot.csv';a.click();URL.revokeObjectURL(url);
});
updatePrice();updateTodayDate();render();