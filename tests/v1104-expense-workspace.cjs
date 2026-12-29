'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
function section(a,b){return app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)+1));}
const base={date:'2026-12-28',status:'PAID',paidByMemberId:'M1',memberId:'ALL',amount:100,splitMethod:'PERSONAL',category:'Home'};
const expenses=[
 {...base,id:'regular',reason:'Groceries'},
 {...base,id:'project',majorPlanId:'P1',majorPlanPhaseId:'PH1',amount:250,reason:'Paint',splitMethod:'CUSTOM',sharedWithIds:['M1','M2'],shareAmounts:{M1:100,M2:150}},
 {...base,id:'unassigned',majorPlanId:'P1',amount:90,reason:'Transport'},
 {...base,id:'plan',majorPlanId:'P2',majorPlanPhaseId:'PH2',status:'PLANNED',amount:700,splitMethod:'EQUAL',sharedWithIds:['M1','M2']},
 {...base,id:'unknown',majorPlanId:'P1',amount:42,externalPayerName:'Guest'}
];
const elements=new Map(),$=id=>{if(!elements.has(id))elements.set(id,{value:'',innerHTML:'',classList:{toggle(){}}});return elements.get(id);};
const context={state:{data:{expenses}},Date,$,h:String,normalize:x=>String(x||'').toLowerCase(),normalizeExpense:x=>x,memberName:x=>x,money:x=>'₹'+x,expenseMemberId:x=>x.memberId,expensePayerName:x=>x.externalPayerName||x.paidByMemberId,majorPlanName:x=>x||'',majorPlanPhaseName:x=>x||'',currentMonth:()=> '2026-12',renderExpenses:()=>{}};
vm.createContext(context);
vm.runInContext(app.match(/const EXPENSE_DETAIL_FILTER_IDS = \[[^\n]+\];/)[0]+section('function allocateCostCents(', 'function projectCostPayload(')+section('function parseExpenseShares(', 'function selectedExpenseShareMembers(')+section('function expenseRecordedAllocation(', 'function projectResponsibilityModel(')+section('function sortExpenseRecords(', 'function startInlineExpenseEdit('),context);
const ids=()=>Array.from(context.filteredExpenses(),x=>x.id);
$('expenseScopeFilter').value='REGULAR';assert.deepEqual(ids(),['regular']);
$('expenseScopeFilter').value='PROJECT';$('expenseMajorPlanFilter').value='P1';assert.deepEqual(ids(),['project','unassigned','unknown']);
$('expensePhaseFilter').value='PH1';assert.deepEqual(ids(),['project']);
$('expenseCostFilter').value='M2';assert.deepEqual(ids(),['project']);
assert.equal(context.expenseRecordedAllocation(expenses[1]).M2,15000);
$('expensePhaseFilter').value='__NONE__';assert.deepEqual(ids(),[]);
$('expenseCostFilter').value='__REVIEW__';assert.deepEqual(ids(),['unknown']);
context.resetExpenseFilters();assert.equal($('expenseMonth').value,'2026-12');assert.equal($('expensePhaseFilter').value,'');assert.equal($('expenseScopeFilter').value,'');assert.equal($('expenseCostFilter').value,'');assert.equal(ids().length,5);
$('expenseSort').value='AMOUNT_DESC';assert.deepEqual(ids(),['plan','project','regular','unassigned','unknown']);
$('expenseSort').value='AMOUNT_ASC';assert.deepEqual(ids(),['unknown','unassigned','regular','project','plan']);
$('expenseSearch').value='250';assert.deepEqual(ids(),['project']);
for(const id of ['expenseScopeFilter','expensePhaseFilter','expenseCostFilter','expensePrintScope','expensePrintPhase','expensePrintCost','expenseCostSnapshot','expenseActiveFilters','expenseAdvancedToggle'])assert.equal([...html.matchAll(new RegExp('id="'+id+'"','g'))].length,1);
assert(app.includes('expenseScopeMatches(item,scope,phase,cost) && expenseSearchMatches(item,query)'),'Print and register must use same scope and search');
assert(app.includes('Use Full form to change the amount or project of a shared expense'));
console.log('PASS: regular/project, phase/unassigned, recorded cost bearer, review, reset, amount sorting/search, print parity, safe shared inline edits');
