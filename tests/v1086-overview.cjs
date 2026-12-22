'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2]||path.join(__dirname,'..'),app=fs.readFileSync(path.join(root,'app.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const take=(a,b)=>{const start=app.indexOf(a),end=app.indexOf(b,start);assert(start>=0&&end>start);return app.slice(start,end);};
const today='2026-12-21';
const data={
 income:[{date:'2026-12-01',amount:1000.1},{date:today,amount:0.2},{date:'2026-11-01',amount:500},{date:'2025-12-01',amount:999},{date:'2026-12-22',amount:999},{date:today,amount:''}],
 expenses:[{date:'2026-12-01',amount:150.2,status:'PAID'},{date:today,amount:100.1,status:'PAID'},{date:'2026-02-01',amount:400,status:'PAID'},{date:today,amount:500,status:'PLANNED'},{date:'2026-12-22',amount:888,status:'PAID'},{date:'2026-02-30',amount:200,status:'PAID'}],
 targets:[{targetAmount:1000,currentAmount:1200},{targetAmount:3000,currentAmount:800},{targetAmount:0,currentAmount:50}],
 recurringExpenses:[{nextDueDate:today,estimatedAmount:10},{nextDueDate:'2027-01-20',estimatedAmount:20},{nextDueDate:'2027-01-21',estimatedAmount:80},{nextDueDate:'2026-12-20',estimatedAmount:50},{nextDueDate:today,estimatedAmount:100,active:false},{nextDueDate:today,estimatedAmount:200,active:'false'},{nextDueDate:'bad',estimatedAmount:300}]
};
const access={income:true,expenses:true,targets:true};
const elements=new Map(),element=id=>{if(!elements.has(id)){const classes=new Set();elements.set(id,{textContent:'',style:{},attributes:{},classList:{toggle(k,v){v?classes.add(k):classes.delete(k);},contains:k=>classes.has(k)},setAttribute(k,v){this.attributes[k]=v;}});}return elements.get(id);};
const context={Date,Number,Math,Array,String,console,state:{data},todayIso:()=>today,formatEnglishDate:x=>x,money:x=>'₹'+x.toFixed(2),plural:(n,s,p)=>n+' '+(n===1?s:p||s+'s'),hasModuleAccess:k=>({INCOME:access.income,EXPENSES:access.expenses,TARGETS:access.targets})[k],$:element};
vm.createContext(context);
vm.runInContext(take('function expenseAnalysisDate(','function expenseAnalysisRanges(')+take('function expenseMemberId(','function memberAvatarMarkup(')+take('function normalizeExpense(','function majorPlanTotals(')+take('function recurringIsActive(','function recurringIntervalMonthsClient(')+take('function familyFinanceCents(','function renderHome('),context);
let count=0;function ok(label){count++;console.log('PASS: '+label);}
let r=context.buildFamilyFinanceOverview(data,access,today);
assert.equal(r.income.month,100030);assert.equal(r.income.year,150030);assert.equal(r.income.count,2);assert.equal(r.spend.month,25030);assert.equal(r.spend.year,65030);assert.equal(r.spend.count,2);assert.equal(r.monthExpenses.length,2);ok('month to date and calendar year totals exclude future, planned and invalid records');
assert.equal(r.net.month,75000);assert.equal(r.net.year,85000);ok('net is income less paid spending, not goals or future payments');
assert.equal(r.targets.goal,400000);assert.equal(r.targets.saved,200000);assert.equal(r.targets.count,2);ok('recorded goal progress includes completed savings and rejects invalid goals');
assert.equal(r.dueEnd,'2027-01-20');assert.equal(r.due.upcoming,3000);assert.equal(r.due.upcomingCount,2);assert.equal(r.due.overdue,5000);assert.equal(r.due.overdueCount,1);ok('due today, inclusive 30-day boundary, overdue and inactive schedules handled separately');
assert.equal(r.invalid,4);assert.equal(context.familyFinanceCents(' '),null);assert.equal(context.familyFinanceCents(true),null);assert.equal(context.familyFinanceCents(Infinity),null);ok('invalid records tracked without poisoning totals');
r=context.buildFamilyFinanceOverview({income:[],expenses:[{date:today,amount:15,status:'PAID'}]},access,today);assert.equal(r.net.month,-1500);assert.equal(r.targets.count,0);assert.equal(r.due.upcomingCount,0);ok('negative cash flow and empty targets/schedules');
assert.equal(context.buildFamilyFinanceOverview(data,access,'2026-02-30'),null);ok('invalid as-of date rejected');
const noAccess={income:false,expenses:false,targets:false},privateData=new Proxy({}, {get(){throw Error('Unauthorized data accessed');}});
r=context.buildFamilyFinanceOverview(privateData,noAccess,today);assert.equal(r.net,null);assert.equal(r.income,null);assert.equal(r.spend,null);assert.equal(r.due,null);assert.equal(r.targets,null);ok('no unauthorized module reads or inferred zeros');
r=context.buildFamilyFinanceOverview(data,{income:true,expenses:false,targets:false},today);assert.equal(r.net,null);assert.equal(r.spend,null);assert.equal(r.due,null);assert.equal(r.income.month,100030);ok('net withheld when only one cash-flow module is allowed');
context.renderFamilyFinanceOverview();assert.equal(element('financeNet').textContent,'₹750.00');assert.equal(element('targetProgress').textContent,'50%');assert.equal(element('financeGoalProgress').attributes['aria-valuenow'],'50');assert.equal(element('financeUpcomingDue').textContent,'₹30.00');assert(element('financeOverdue').classList.contains('negative'));ok('rendered amounts reconcile with computation and overdue warning');
access.income=false;access.expenses=false;access.targets=false;context.renderFamilyFinanceOverview();assert(element('familyFinanceOverview').classList.contains('hidden'));assert(element('financeNetCard').classList.contains('hidden'));assert.equal(element('financeNet').textContent,'—');assert.equal(element('monthIncome').textContent,'—');assert.equal(element('targetCaption').textContent,'');assert.equal(element('financeOverdue').textContent,'');ok('permission changes clear previously rendered hidden totals');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);['familyFinanceOverview','familyFinancePeriod','financeNet','financeNetCard','monthSpend','monthIncome','targetProgress','yearIncome','yearSpend','yearNet','financeUpcomingDue','financeOverdue','familyFinanceNote','financeGoalProgress'].forEach(id=>assert.equal(ids.filter(x=>x===id).length,1));assert(html.includes('data-module="INCOME"><small>Income received'));assert(html.includes('data-module="EXPENSES"><small>Next 30 days'));assert(html.includes('data-module="TARGETS"><small>Savings targets'));ok('unique IDs and module filters in real markup');
console.log(count+' finance overview checks passed using controlled fixtures.');
