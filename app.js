
const DATA_URL = 'data/sample_dataset_ne_1000.json';
const ADMINS_URL = 'data/admins.json';

let DATA = [], ADMINS = [], currentAdmin = null;
let map, heatLayer = null, markersLayer = null, scatterChart = null, histChart = null, autoRefreshId = null;

function showSpinner(show){ document.getElementById('loadingSpinner').style.display = show ? 'block' : 'none'; }

async function loadData(){ 
  showSpinner(true);
  try{
    const dresp = await fetch(DATA_URL);
    DATA = await dresp.json();
    const aresp = await fetch(ADMINS_URL);
    ADMINS = await aresp.json();
  }catch(e){ console.error(e); alert('Failed to load data.'); }
  showSpinner(false);
}

function initMap(){
  map = L.map('map').setView([25.5,92.5],6);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);
  markersLayer = L.layerGroup().addTo(map);
  renderHeatAndMarkers();
}

function renderHeatAndMarkers(){
  if(heatLayer){ map.removeLayer(heatLayer); heatLayer = null; }
  markersLayer.clearLayers();
  const points = DATA.map(d=>[d.lat, d.lon, Math.max(0.1, d.cases/80)]);
  heatLayer = L.heatLayer(points, {radius:25, blur:15}).addTo(map);

  const grouped = {};
  DATA.forEach(r => { grouped[r.location_name] = grouped[r.location_name] || []; grouped[r.location_name].push(r); });
  Object.keys(grouped).forEach(loc => {
    const arr = grouped[loc];
    const latest = arr[arr.length-1];
    const circle = L.circleMarker([latest.lat, latest.lon], {radius: 8, color: latest.cases>20 ? 'red' : '#0077b6', fillOpacity:0.8}).addTo(markersLayer);
    circle.bindPopup(`<b>${latest.location_name}</b><br/>Cases: ${latest.cases}<br/>Disease: ${latest.disease}`);
  });
}

function populateLocationSelect(){
  const sel = document.getElementById('locationSelect');
  sel.innerHTML = '<option value="">-- All Locations --</option>';
  const unique = [...new Set(DATA.map(d=>d.location_name))].sort();
  unique.forEach(u => sel.insertAdjacentHTML('beforeend', `<option value="${u}">${u}</option>`));
}

function initCharts(){
  const ctxS = document.getElementById('scatterChart').getContext('2d');
  const pts = DATA.map(d => {
    const p = window.predictRisk ? predictRisk(d) : {score:0};
    return {x: d.ecoli_mpn_100ml, y: d.turbidity_NTU, r: Math.max(3, Math.log10(d.population+10)), risk: p.score, loc: d.location_name};
  });
  const colors = pts.map(pt => pt.risk >= 70 ? 'rgba(239,68,68,0.85)' : 'rgba(34,197,94,0.7)');
  scatterChart = new Chart(ctxS, {
    type: 'bubble',
    data: { datasets: [{ label: 'Samples', data: pts, backgroundColor: colors }] },
    options: { plugins: { legend: { display: false } } }
  });

  const ctxH = document.getElementById('histChart').getContext('2d');
  const counts = DATA.reduce((acc,r) => { acc[r.disease] = (acc[r.disease]||0) + r.cases; return acc; }, {});
  histChart = new Chart(ctxH, {
    type: 'bar',
    data: { labels: Object.keys(counts), datasets: [{ label: 'Cases', data: Object.values(counts), backgroundColor: 'rgba(14,165,233,0.7)' }] },
    options: { plugins: { legend: { display: false } } }
  });
}

function updateCharts(filtered){
  const pts = filtered.map(d => { const p = window.predictRisk ? predictRisk(d) : {score:0}; return {x: d.ecoli_mpn_100ml, y: d.turbidity_NTU, r: Math.max(3, Math.log10(d.population+10)), risk: p.score, loc: d.location_name}; });
  scatterChart.data.datasets[0].data = pts;
  scatterChart.data.datasets[0].backgroundColor = pts.map(pt => pt.risk>=70? 'rgba(239,68,68,0.85)':'rgba(34,197,94,0.7)');
  scatterChart.update();

  const counts = filtered.reduce((acc,r)=>{ acc[r.disease] = (acc[r.disease]||0) + r.cases; return acc; }, {});
  histChart.data.labels = Object.keys(counts);
  histChart.data.datasets[0].data = Object.values(counts);
  histChart.update();
}

function showLocation(loc){
  const filtered = DATA.filter(d=>d.location_name===loc);
  if(!filtered.length){ alert('No data'); return; }
  updateCharts(filtered);
  const latest = filtered[filtered.length-1];
  const rc = document.getElementById('riskCard');
  const pr = window.predictRisk ? predictRisk(latest) : {score:0, category:'Low'};
  rc.classList.remove('d-none');
  rc.innerHTML = `<h5>${latest.location_name}</h5>
    <div>Risk: <strong>${pr.score}% (${pr.category})</strong></div>
    <div>Cases: ${latest.cases}</div>
    <div>Chlorine: ${latest.chlorine_ppm} ppm</div>`;
  map.setView([latest.lat, latest.lon], 11);
}

function showAll(){
  updateCharts(DATA);
  document.getElementById('riskCard').classList.add('d-none');
  map.setView([25.5,92.5], 6);
}

function exportCSV(filtered){
  const rows = filtered || DATA;
  if(!rows.length){ alert('No data'); return; }
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(',')];
  rows.forEach(r => { lines.push(headers.map(h => '"' + String(r[h]).replace(/"/g,'""') + '"').join(',')); });
  const blob = new Blob([lines.join('\\n')], {type:'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'sih_export.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

function renderAdminList(){
  const el = document.getElementById('adminList');
  const list = JSON.parse(localStorage.getItem('sih_admins')) || ADMINS;
  el.innerHTML = '';
  list.forEach(ad => el.insertAdjacentHTML('beforeend', `<div class="mb-1">${ad.user} — ${ad.role}</div>`));
}

function addAdminLocal(u,p,r){
  if(!u||!p) { alert('Enter username & password'); return; }
  const list = JSON.parse(localStorage.getItem('sih_admins')) || ADMINS;
  list.push({user:u,pass:p,role:r});
  localStorage.setItem('sih_admins', JSON.stringify(list));
  renderAdminList();
  alert('Admin added (in browser localStorage)');
}

function renderDiseaseCards(){
  const wrap = document.getElementById('diseaseCards');
  const agg = DATA.reduce((acc,r)=>{ acc[r.disease] = (acc[r.disease]||0) + r.cases; return acc; }, {});
  wrap.innerHTML = '';
  Object.keys(agg).forEach(d => {
    wrap.insertAdjacentHTML('beforeend', `<div class="card p-2 mb-2"><h6>${d}</h6><p>Cases: ${agg[d]}</p><img src="https://via.placeholder.com/300x120.png?text=${encodeURIComponent(d)}" class="img-fluid"/></div>`);
  });
}

function renderAdminDiseaseCards(){
  const wrap = document.getElementById('adminDiseaseCards');
  const agg = DATA.reduce((acc,r)=>{ acc[r.disease] = (acc[r.disease]||0) + r.cases; return acc; }, {});
  wrap.innerHTML = '';
  Object.keys(agg).forEach(d => {
    wrap.insertAdjacentHTML('beforeend', `<div class="card p-2 mb-2"><h6>${d}</h6><p>Cases: ${agg[d]}</p><img src="https://via.placeholder.com/200x100.png?text=${encodeURIComponent(d)}" class="img-fluid"/></div>`);
  });
}

function renderWaterStats(){
  const el = document.getElementById('waterStats');
  const latestByLoc = Object.values(DATA.reduce((acc,r)=>{ acc[r.location_name]=acc[r.location_name]||[]; acc[r.location_name].push(r); return acc; },{})).map(arr => arr[arr.length-1]);
  let html = '<div class="row">';
  latestByLoc.forEach(l => { html += `<div class="col-12 mb-2"><strong>${l.location_name}</strong> — Chlorine: ${l.chlorine_ppm} ppm, Turbidity: ${l.turbidity_NTU} NTU, E.coli: ${l.ecoli_mpn_100ml}</div>`; });
  html += '</div>';
  el.innerHTML = html;
}

function renderOverviewStats(){
  const el = document.getElementById('overviewStats');
  const totalCases = DATA.reduce((s,r)=>s+r.cases,0);
  const latestByLoc = Object.values(DATA.reduce((acc,r)=>{ acc[r.location_name]=acc[r.location_name]||[]; acc[r.location_name].push(r); return acc; },{})).map(arr => arr[arr.length-1]);
  const high = latestByLoc.filter(l => (window.predictRisk?predictRisk(l).score:0) >= 70);
  el.innerHTML = `<div>Total cases (dataset): <strong>${totalCases}</strong></div><div>Critical locations: <strong>${high.map(h=>h.location_name).join(', ') || 'None'}</strong></div>`;
}

function loginAdmin(u,p){
  const saved = JSON.parse(localStorage.getItem('sih_admins')) || ADMINS;
  const match = saved.find(a=>a.user===u && a.pass===p);
  if(match){ currentAdmin = match; document.getElementById('adminName').innerText = match.user; document.getElementById('navStatus').innerText = `Logged in as: ${match.user}`; document.getElementById('navLogout').classList.remove('d-none'); const off = new bootstrap.Offcanvas(document.getElementById('adminPanel')); off.show(); renderAdminList(); renderAdminDiseaseCards(); renderWaterStats(); renderOverviewStats(); } else { document.getElementById('loginError').innerText = 'Invalid credentials'; }
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadData();
  initMap();
  populateLocationSelect();
  initCharts();
  renderDiseaseCards();
  renderAdminList();
  renderAdminDiseaseCards();
  renderWaterStats();
  renderOverviewStats();

  document.getElementById('btn-search').addEventListener('click', ()=>{
    const sel = document.getElementById('locationSelect').value;
    if(sel) showLocation(sel); else showAll();
  });
  document.getElementById('searchBox').addEventListener('input', (e)=>{
    const q = e.target.value.toLowerCase();
    const filtered = DATA.filter(d=>d.location_name.toLowerCase().includes(q));
    updateCharts(filtered);
  });
  document.getElementById('loginSubmit').addEventListener('click', ()=>{
    const u = document.getElementById('adminUser').value.trim();
    const p = document.getElementById('adminPass').value.trim();
    loginAdmin(u,p);
  });
  document.getElementById('navLogout').addEventListener('click', ()=>{
    currentAdmin = null;
    document.getElementById('adminName').innerText = '';
    document.getElementById('navStatus').innerText = '';
    document.getElementById('navLogout').classList.add('d-none');
    alert('Logged out');
  });
  document.getElementById('addAdminBtn').addEventListener('click', ()=>{
    const u = document.getElementById('newAdminUser').value.trim();
    const p = document.getElementById('newAdminPass').value.trim();
    const r = document.getElementById('newAdminRole').value;
    addAdminLocal(u,p,r);
  });
  document.getElementById('sendAlertBtn').addEventListener('click', ()=>{
    const log = document.getElementById('alertLog');
    const msg = `ALERT: simulated by ${currentAdmin?currentAdmin.user:'unknown'} @ ${new Date().toLocaleString()}`;
    log.innerHTML = `<div>${msg}</div>` + log.innerHTML;
    alert('Simulated SMS sent (alert log updated)');
  });
  document.getElementById('exportCsvBtn').addEventListener('click', ()=> exportCSV());
  document.getElementById('autoRefreshToggle').addEventListener('change', (e)=>{
    if(e.target.checked){ autoRefreshId = setInterval(async ()=>{ await loadData(); renderHeatAndMarkers(); updateCharts(DATA); }, 5000); }
    else{ clearInterval(autoRefreshId); autoRefreshId = null; }
  });
});
