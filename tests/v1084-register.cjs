'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = process.argv[2] || path.join(__dirname,'..');
const app = fs.readFileSync(path.join(root,'app.js'),'utf8');
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
function section(first,last){const start=app.indexOf(first);const end=app.indexOf(last,start+1);assert(start>=0&&end>start);return app.slice(start,end);}
const fixture = [
 {id:'old',date:'2026-12-01',createdAt:'2026-12-21T09:00:00Z',status:'PAID',reason:'Backdated',memberId:'M1',category:'Food',amount:100},
 {id:'earlier',date:'2026-12-21',createdAt:'2026-12-21T01:00:00Z',status:'PAID',reason:'Groceries',memberId:'M1',category:'Food',amount:200},
 {id:'recent',date:'2026-12-21',createdAt:'2026-12-21T05:00:00Z',status:'PLANNED',reason:'<script>alert(1)</script>',memberId:'M2',category:'Home',amount:300},
 {id:'legacy1',date:'2026-12-21',status:'PAID',category:'Food',amount:50,memberId:'M1'},
 {id:'legacy2',date:'2026-12-21',status:'PAID',category:'Food',amount:60,memberId:'M1'},
 {id:'undated',date:'',createdAt:'bad date',status:'PAID',amount:15,memberId:'M1'},
 {id:'other-month',date:'2026-11-22',createdAt:'2026-11-22T08:00:00Z',status:'PAID',amount:75,memberId:'M1',category:'Food'}
];
const elements=new Map();function el(id){if(!elements.has(id))elements.set(id,{value:'',innerHTML:'',attrs:{},classList:{toggle(name,value){this[name]=value;}},setAttribute(key,value){this.attrs[key]=value;},scrollIntoView(){}});return elements.get(id);}
function h(value){return String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));}
const state={data:{expenses:fixture},expenseMobileMode:'compact'};
let renders=0;
const c={Date,state,$:el,h,formatDate:x=>x,formatEnglishDate:x=>x,money:x=>'₹'+x,
  normalizeExpense:x=>({...x}),expenseMemberId:x=>x.memberId,
  normalize:x=>String(x||'').toLowerCase(),memberName:x=>x||'',majorPlanName:()=>'',majorPlanPhaseName:()=>'',mayDelete:x=>x.memberId==='M1',memberIdentityMarkup:x=>h(x),
  currentMonth:()=>'2026-12',renderExpenses:()=>renders++};
vm.createContext(c);
vm.runInContext(section('function allocateCostCents(', 'function projectCostPayload(')+section('function parseExpenseShares(', 'function selectedExpenseShareMembers(')+section('function expenseRecordedAllocation(', 'function projectResponsibilityModel('),c);
vm.runInContext(app.match(/const EXPENSE_DETAIL_FILTER_IDS = \[[^\n]+\];/)[0]+section('function sortExpenseRecords(', 'function startInlineExpenseEdit(')+section('function expensePayerName(', 'async function saveInlineExpenseRow(')+section('function renderExpenseCompactRow(', 'function renderExpenses(')+section('function expenseBudgetSummary(', 'function renderExpenseOverview('),c);
const ids=items=>Array.from(items,x=>x.id);
const before=ids(fixture);
assert.deepEqual(ids(c.sortExpenseRecords(fixture,'DATE_DESC')),['recent','earlier','legacy1','legacy2','old','other-month','undated']);console.log('PASS: latest expense date; same-day creation timestamp; stable legacy ties');
assert.deepEqual(ids(c.sortExpenseRecords(fixture,'DATE_ASC')),['other-month','old','recent','earlier','legacy1','legacy2','undated']);console.log('PASS: oldest date ordering; missing dates last');
assert.deepEqual(ids(c.sortExpenseRecords(fixture,'CREATED_DESC')),['old','recent','earlier','other-month','legacy1','legacy2','undated']);console.log('PASS: recently added includes backdated entries');
assert.deepEqual(ids(fixture),before);console.log('PASS: sorting does not mutate source data');
el('expenseMonth').value='2026-12';el('expenseSort').value='DATE_DESC';el('expenseMemberFilter').value='M1';el('expenseCategoryFilter').value='Food';
assert.deepEqual(ids(c.filteredExpenses()),['earlier','legacy1','legacy2','old']);console.log('PASS: existing filters combine with sorting');
fixture[1].paidByMemberId='M2';el('expensePayerFilter').value='M2';assert.deepEqual(ids(c.filteredExpenses()),['earlier']);el('expensePayerFilter').value='';
assert(c.hasExpenseDetailFilters());c.resetExpenseFilters();assert.equal(el('expenseMonth').value,'2026-12');assert.equal(el('expenseMemberFilter').value,'');assert.equal(el('expenseCategoryFilter').value,'');assert(!c.hasExpenseDetailFilters());assert.equal(renders,1);c.setExpensePeriod('');assert.equal(c.filteredExpenses().length,7);assert.equal(renders,2);console.log('PASS: reset restores current month; all dates includes all records');
let markup=c.renderExpenseCompactRow(fixture[2]);assert(markup.includes('<details'));assert(markup.includes('2026-12-21'));assert(markup.includes('₹300'));assert(markup.includes('Preplanned'));assert(!markup.includes('<script>'));assert(markup.includes('&lt;script&gt;'));assert(!markup.includes('data-action="delete-expense"'));console.log('PASS: compact summary escapes text and preserves read-only state');
markup=c.renderExpenseCompactRow({...fixture[1],status:'PLANNED'});assert(markup.includes('data-action="mark-planned-paid"'));assert(markup.includes('data-action="edit-expense"'));assert(markup.includes('data-action="delete-expense"'));console.log('PASS: expanded compact record preserves permitted actions');
c.setExpenseMobileMode('cards');assert.equal(el('expenseCardMode').attrs['aria-pressed'],'true');assert(!el('expenseMobileCards').innerHTML.includes('<details'));c.setExpenseMobileMode('compact');assert.equal(el('expenseCompactMode').attrs['aria-pressed'],'true');assert(el('expenseMobileCards').innerHTML.includes('<details'));c.renderExpenseMobileRecords([]);assert(el('expenseMobileCards').innerHTML.includes('No expenditure'));console.log('PASS: cards/compact switch and mobile empty state');
let b=c.expenseBudgetSummary(1000,'2026-12',false,400,200);assert.equal(b.remaining,400);assert.equal(b.used,60);assert(b.applicable);
b=c.expenseBudgetSummary(1000,'2026-12',false,900,300);assert.equal(b.remaining,-200);assert.equal(b.used,120);
assert(!c.expenseBudgetSummary(1000,'',false,1800,0).applicable);assert(!c.expenseBudgetSummary(1000,'2026-12',true,10,0).applicable);assert(!c.expenseBudgetSummary(0,'2026-12',false,10,0).applicable);console.log('PASS: budget balance valid for unfiltered month only, including over-budget case');
const htmlIds=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);['expenseResultBar','expenseSort','expenseCompactMode','expenseCardMode','expenseResetFilters','expenseThisMonth','expenseAllDates','expenseResultCount'].forEach(id=>assert.equal(htmlIds.filter(x=>x===id).length,1));console.log('PASS: unique markup elements for all new controls');
console.log('11 register checks passed with controlled fixture data.');
