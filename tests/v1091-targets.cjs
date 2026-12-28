'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const ctx=vm.createContext({});vm.runInContext(app.slice(app.indexOf('function targetFunding('),app.indexOf('function renderTargets()')),ctx);
const plain=x=>JSON.parse(JSON.stringify(x));
assert.deepEqual(plain(ctx.targetFunding({targetAmount:50000,currentAmount:250000})),{target:50000,saved:250000,remaining:0,surplus:200000,percent:500,bar:100,funded:true});
assert.deepEqual(plain(ctx.targetSummaryTotals([{targetAmount:50000,currentAmount:250000},{targetAmount:700000,currentAmount:0}])),{target:750000,saved:250000,remaining:700000,surplus:200000});
assert.equal(ctx.targetFunding({targetAmount:100,currentAmount:99.99}).funded,false);
assert.equal(ctx.targetFunding({targetAmount:100,currentAmount:100}).funded,true);
assert.equal(ctx.normalizeTargetPlan({status:'COMPLETED',phases:[{title:'Work',status:'PLANNED'}]}).status,'IN_PROGRESS');
assert.equal(ctx.normalizeTargetPlan({status:'PLANNED',phases:[]}).status,'PLANNED');
assert.equal(ctx.targetDueInfo('2026-12-20','2026-12-21',false).label,'1d overdue');
assert.equal(ctx.targetDueInfo('2026-12-20','2026-12-21',true).label,'Completed');
const patch=fs.readFileSync(path.join(root,'backend-patches/MyFamily-Target-Planning.gs'),'utf8');
let row={id:'T1',status:'ACTIVE',createdBy:'U1',ownerId:'ALL',updatedAt:'old',currentAmount:250000},changes,access=true;
const be=vm.createContext({
  requireModuleAccess_:()=>{if(!access)throw Error('No module');},requireOwnerOrAdmin_:(user,item)=>{if(user.role!=='ADMIN'&&item.createdBy!==user.id)throw Error('Denied');},
  requireRecord_:()=>({...row}),sheet_:()=>({getLastColumn:()=>11,getRange:()=>({getDisplayValues:()=>[['id','title','category','targetAmount','dueDate','ownerId','notes','updatedAt','status','createdBy','planJson']]})}),
  withLock_:fn=>fn(),updateObjectById_:(_sheet,_id,update)=>{changes=update;Object.assign(row,update);},audit_:()=>{},nowIso_:()=>'new',
  validText_:(v,l,max)=>{v=String(v||'').trim();if(!v||v.length>max)throw Error(l);return v;},optionalText_:(v,max)=>String(v||'').slice(0,max),validOptionalDate_:v=>v||'',validOptionalAmount_:v=>Number(v)||0,validDate_:v=>v,validAmount_:v=>{if(!(Number(v)>0))throw Error('Amount');return +v;},validMember_:v=>v,console
});
vm.runInContext(patch,be);
const user={id:'U1',role:'MEMBER'},payload={id:'T1',title:'House completion',category:'Home',targetAmount:300000,dueDate:'2027-03-15',ownerId:'ALL',notes:'Test',expectedUpdatedAt:'old',plan:{status:'IN_PROGRESS',phases:[{title:'Roof',status:'COMPLETED',dueDate:''}]}};
assert.throws(()=>be.mfUpdateTargetPlan_({id:'U2',role:'MEMBER'},payload),/Denied/);
access=false;assert.throws(()=>be.mfUpdateTargetPlan_(user,payload),/No module/);access=true;
assert.throws(()=>be.mfUpdateTargetPlan_(user,{...payload,plan:{status:'COMPLETED',phases:[{title:'Roof',status:'PLANNED'}]}}),/Complete all/);
assert.throws(()=>be.mfUpdateTargetPlan_(user,{...payload,title:'=IMPORTXML()'}),/cannot begin/);
assert.equal(be.mfUpdateTargetPlan_(user,payload).success,true);
assert.equal(row.currentAmount,250000);
assert.equal(row.targetAmount,300000);
assert.equal(JSON.parse(changes.planJson).phases[0].title,'Roof');
assert.throws(()=>be.mfUpdateTargetPlan_(user,payload),/changed/);
console.log('PASS funding, surplus, outstanding balance, independent completion, due status, backend permissions, formula rejection, validation, conflict detection, contribution preservation');
