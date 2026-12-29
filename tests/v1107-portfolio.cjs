'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({});
vm.runInContext(app.slice(app.indexOf('function targetFunding('),app.indexOf('function renderTargets()')),ctx);
const today='2026-12-29';
const item={targetAmount:400000,currentAmount:250000,category:'Home',dueDate:'2027-01-31'};
const plan=ctx.normalizeTargetPlan({version:6,status:'IN_PROGRESS',projectId:'P1',historicalSpent:220000,phases:[
 {title:'Roof',status:'COMPLETED',budget:190000,details:'Spent from contributions: 190000.00'},
 {title:'Paint',status:'IN_PROGRESS',progress:50,budget:60000,dueDate:'2026-12-28',details:'Spent from contributions: 20000.00'}
]});
const m=ctx.targetPortfolioMetrics(item,plan,today,{paid:12345,planned:30000});
assert.equal(m.funding.percent,62.5);assert.equal(m.work.progress,75);assert.equal(m.work.done,1);assert.equal(m.earlier.earlier,220000);assert.equal(m.earlier.assigned,210000);assert.equal(m.ledger.paid,12345);assert.equal(m.ledger.planned,30000);assert.equal(m.late,true);assert.equal(m.linkedUnavailable,false);
const hidden=ctx.targetPortfolioMetrics(item,plan,today,null);
assert.equal(hidden.ledger,null);assert.equal(hidden.linkedUnavailable,true);assert.equal(hidden.funding.saved,250000);
const savings=ctx.targetPortfolioMetrics({...item,category:' savings '},plan,today,{paid:12345,planned:30000});
assert.equal(savings.saving,true);assert.equal(savings.earlier,null);assert.equal(savings.ledger,null);assert.equal(savings.linkedUnavailable,false);
const done=ctx.targetPortfolioMetrics({...item,dueDate:'2026-12-01'},ctx.normalizeTargetPlan({version:6,status:'COMPLETED',phases:[{title:'Roof',status:'COMPLETED',dueDate:'2026-12-01'}]}),today,null);
assert.equal(done.work.progress,100);assert.equal(done.due.label,'Completed');assert.equal(done.late,false);
assert(app.includes('clearTargetPortfolio(true);'));assert(app.includes('if(!state.data||!hasModuleAccess("TARGETS")){clearTargetPortfolio(true);return;}'));
assert(app.includes('project=linkedProjectFor(p),ledger=project?projectRegisterTotals(project.id):null'));
console.log('PASS compact portfolio: work independent of funding, separate earlier and register payments, hidden register, savings, overdue and completed status, module and session clearing');
