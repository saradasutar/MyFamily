'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function take(a,b){const start=app.indexOf(a),end=app.indexOf(b,start+1);assert(start>=0&&end>start);return app.slice(start,end);}
const context={console,Date,expenseMemberId:e=>e.memberId||'ALL'};
vm.createContext(context);
vm.runInContext(take('function expenseAnalysisDate(','function expenseAnalysisRanges(')+take('function familyFinanceCents(','function buildFamilyFinanceOverview(')+take('function normalizeExpense(','function projectRegisterTotals(')+take('function recurringIsActive(','function recurringIntervalMonthsClient(')+take('function buildHomeActionQueue(','function homeActionModel('),context);
const today='2026-12-29',phase=(title,dueDate,status='PLANNED',tasks=[])=>({title,dueDate,status,tasks,progress:status==='IN_PROGRESS'?30:0});
const data={
 expenses:[
  {id:'p1',status:'PLANNED',date:'2026-12-28',amount:125.25,reason:'Paint'},
  {id:'p2',entryType:'PREPLANNED',date:today,amount:75,reason:'Water'},
  {id:'p3',status:'PAID',date:today,amount:200,reason:'Paid'},
  {id:'p4',status:'PLANNED',date:'2027-01-05',amount:5},
  {id:'p5',status:'PLANNED',date:'2027-01-06',amount:100},
  {id:'bad',status:'PLANNED',date:'2026-02-30',amount:50}],
 recurringExpenses:[
  {id:'r1',active:true,nextDueDate:'2026-12-20',estimatedAmount:30},
  {id:'r2',active:'false',nextDueDate:today,estimatedAmount:99},
  {id:'r3',active:true,nextDueDate:'2027-01-01',estimatedAmount:0}],
 targets:[
  {id:'savings',title:'Savings',category:'Savings',dueDate:today,plan:{status:'PLANNED',phases:[]}},
  {id:'done',title:'Done',dueDate:today,plan:{status:'COMPLETED',phases:[]}},
  {id:'a',title:'Roofing',dueDate:today,plan:{status:'IN_PROGRESS',phases:[phase('Roof','2027-01-04','IN_PROGRESS',[{title:'Old task',dueDate:'2026-12-15',status:'COMPLETED'},{title:'Buy tiles',dueDate:'2026-12-28',status:'PLANNED'}]),phase('Windows','2027-01-05'),phase('Done','2026-12-01','COMPLETED')]}},
  {id:'b',title:'No phases',dueDate:today,plan:{status:'PLANNED',phases:[]}},
  {id:'c',title:'No close phase deadline',dueDate:'2026-12-31',plan:{status:'IN_PROGRESS',phases:[phase('Later','2027-02-01')]}}
 ]
};
const result=context.buildHomeActionQueue(data,{expenses:true,targets:true},today,t=>t.plan);
assert.equal(result.through,'2027-01-05');
assert.deepEqual(Array.from(result.payments,r=>r.id),['r1','p1','p2','r3','p4']);
assert.equal(result.payments[1].amount,12525);assert.equal(result.payments[3].amount,null);
assert.deepEqual(Array.from(result.payments,r=>r.bucket),['overdue','overdue','today','soon','soon']);
assert.deepEqual(Array.from(result.work,r=>r.key),['phase:a:0','target:b','target:c','phase:a:1']);
assert.equal(result.work[0].task,'Buy tiles');assert.equal(result.work[0].progress,30);assert.equal(result.work[0].date,'2026-12-28');
assert(!result.work.some(r=>r.id==='savings'||r.id==='done'));assert(!result.work.some(r=>r.key==='target:a'));
const denied={get expenses(){throw Error('expense leak')},get recurringExpenses(){throw Error('bill leak')},get targets(){throw Error('target leak')}};
const none=context.buildHomeActionQueue(denied,{expenses:false,targets:false},today,()=>{throw Error('plan read')});
assert.equal(none.payments.length,0);assert.equal(none.work.length,0);
const expenseOnly=context.buildHomeActionQueue({expenses:data.expenses,recurringExpenses:[],get targets(){throw Error('target leak')}},{expenses:true,targets:false},today,()=>{throw Error('plan read')});
assert.equal(expenseOnly.work.length,0);
assert.equal(context.buildHomeActionQueue(data,{expenses:true,targets:true},'2026-02-30',t=>t.plan),null);
assert(html.includes('id="homeActionCentre"'));assert(app.includes('clearHomeActionCentre(true);'));assert(app.includes('openPlannedPayment(row.id)'));assert(app.includes('openRecurringPayment(row.id)'));
console.log('PASS: due-date boundary, year rollover, overdue/today/upcoming, no paid/inactive/invalid records, estimates distinguished, earliest unfinished work deadline, no duplicate project counts, savings/completed excluded, permission isolation and payment confirmation routing');
