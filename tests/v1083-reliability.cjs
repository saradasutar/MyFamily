'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = process.argv[2] || path.join(__dirname,'..');
const app = fs.readFileSync(path.join(root,'app.js'),'utf8');
const sw = fs.readFileSync(path.join(root,'sw.js'),'utf8');
const version=app.match(/const FRONTEND_VERSION = "([^"]+)";/)[1];
const cacheName=sw.match(/const CACHE_NAME = "([^"]+)";/)[1];
function section(first,last){return app.slice(app.indexOf(first),app.indexOf(last,app.indexOf(first)+1));}
(async()=>{
  const logs=[], elements=new Map();
  function el(id){if(!elements.has(id))elements.set(id,{classList:{toggle(){}},textContent:'',title:'',disabled:false,open:false});return elements.get(id);}
  const state={token:'A',data:{},dataStale:false,lastDataSync:null};
  let calls=0, refreshed=false;
  const scope='https://example.com/MyFamily/';
  const c={state,Date,URL,Promise,navigator:{onLine:true,serviceWorker:{getRegistrations:async()=>[
    {scope,unregister:async()=>logs.push('own-worker')},
    {scope:'https://example.com/MyTrip/',unregister:async()=>logs.push('wrong-worker')},
    {scope:'https://example.com/',unregister:async()=>logs.push('wrong-root')}
  ]}},window:{location:{href:scope},caches:true},caches:{
    keys:async()=>['myfamily-shell-old','mytrip-shell','malipatana-shell'],delete:async key=>logs.push(key)
  },$:el,showLoading(){},hideLoading(){},toast:(m,t)=>logs.push([m,t]),handleSessionError:()=>false,friendlyApiError:e=>e.message,normalizeBootstrapData:x=>x,renderVersionLabels(){},renderAll(){refreshed=true;},refreshPromise:null,
  api:async action=>{if(action==='bootstrap')throw Error('network failed');calls++;return {id:'123'};}};
  vm.createContext(c);
  vm.runInContext(section('async function repairMyFamilyShell()', 'function loadSavedUsername()')+section('function noteDataSync()', 'async function confirmDelete('),c);
  await c.repairMyFamilyShell();assert(logs.includes('own-worker')&&logs.includes('myfamily-shell-old'));assert(!logs.some(x=>['wrong-worker','wrong-root','mytrip-shell','malipatana-shell'].includes(x)));console.log('PASS: repair filters cache names and exact registration scope');
  const result=await c.mutate('createExpense',{},'Saved');
  assert.equal(result.id,'123');assert.equal(calls,1);assert.equal(state.dataStale,true);assert(logs.some(x=>Array.isArray(x)&&x[0].includes('Saved on the server')));console.log('PASS: confirmed write is distinguished from refresh failure');
  await c.mutate('createExpense',{},'Saved');assert.equal(calls,1);console.log('PASS: stale register blocks further central mutations');
  c.api=async()=>({user:{id:'A'}});await c.retryDashboardRefresh();assert.equal(state.dataStale,false);assert(refreshed);assert.equal(el('dashboardSyncStatus').textContent,'Data loaded');console.log('PASS: explicit refresh clears stale warning');
  c.navigator.onLine=false;c.renderDataStatus();assert.equal(el('dashboardSyncStatus').textContent,'Offline');assert.equal(el('refreshDashboardButton').disabled,true);c.navigator.onLine=true;console.log('PASS: offline state and retry disabling');
  let resolve;c.api=()=>new Promise(r=>resolve=r);const refresh=c.refreshData();state.token='B';state.data={current:'B'};resolve({from:'A'});await assert.rejects(refresh,/Session changed/);assert.equal(state.data.current,'B');console.log('PASS: late response does not overwrite new session');
  state.dataStale=false;c.api=async()=>{throw Error('The server took too long to respond.');};await c.mutate('createExpense',{},'Saved');assert(state.dataStale);assert(logs.some(x=>Array.isArray(x)&&x[0].includes('may already have saved')));console.log('PASS: uncertain timeout warns and requires refresh');

  const listeners={}, cacheDeletes=[], cachedRequests=[];
  const cache={addAll:async requests=>{cachedRequests.push(...requests.map(x=>x.url));},match:async req=>{const u=typeof req==='string'?req:req.url;return u.endsWith('quick-expense.html')?'QUICK SHELL':u===scope?'MAIN SHELL':undefined;}};
  const worker={URL,Request,Response,Promise,Set,self:{registration:{scope},location:{origin:'https://example.com'},addEventListener:(k,v)=>listeners[k]=v,skipWaiting:async()=>{},clients:{claim:async()=>{}}},caches:{open:async()=>cache,keys:async()=>['myfamily-shell-old',cacheName,'mytrip-shell'],delete:async x=>cacheDeletes.push(x)},fetch:async()=>{throw Error('offline');}};
  vm.runInNewContext(sw,worker);
  let pending;listeners.install({waitUntil:p=>pending=p});await pending;assert(cachedRequests.includes(scope+'app.js?v='+version));assert(cachedRequests.includes(scope+'quick-expense.html'));console.log('PASS: worker precache includes versioned assets and quick entry');
  listeners.activate({waitUntil:p=>pending=p});await pending;assert.deepEqual(cacheDeletes,['myfamily-shell-old']);console.log('PASS: worker activation preserves other apps’ caches');
  function request(url,mode='navigate',destination='',method='GET'){let ret;listeners.fetch({request:{url,mode,destination,method},respondWith:p=>ret=p});return ret;}
  assert.equal(await request(scope+'quick-expense.html?t=example'),'QUICK SHELL');assert.equal(await request(scope+'?fresh=1'),'MAIN SHELL');console.log('PASS: distinct offline route fallbacks; token URL not cached');
  assert.equal(request('https://example.com/MyTrip/index.html'),undefined);assert.equal(request(scope+'unknown.html'),undefined);assert.equal(request('https://script.google.com/macros/s/example/exec'),undefined);assert.equal(request(scope+'api','cors','','POST'),undefined);console.log('PASS: worker bypasses sibling, unknown, external and POST requests');
  console.log('11 functional checks passed using controlled mocks. No live backend or browser accessed.');
})().catch(e=>{console.error(e);process.exit(1);});
