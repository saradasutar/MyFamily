'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const app=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({money:x=>'₹'+x,formatEnglishDate:x=>x,majorPlanPhaseName:()=>'',targetAllocationSupported:()=>true,targetSubprojectsSupported:()=>true,hasModuleAccess:()=>false,isAdmin:()=>false,mayDelete:()=>false,activeQuickExpenseProject:()=>false,h:value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))});
vm.runInContext(app.slice(app.indexOf('function targetFunding('),app.indexOf('function renderTargets()')),ctx);
const item={id:'T1',title:'House <test>',currentAmount:250000,targetAmount:400000,category:'Home',dueDate:'2027-03-31'};
const plan=ctx.normalizeTargetPlan({version:6,historicalSpent:250000,status:'IN_PROGRESS',projectId:'P1',phases:[
  {title:'Masonry <script>',budget:150000,details:'Spent from contributions: 100000.00\nWork & bill',status:'COMPLETED',dueDate:'2026-12-18',projectPhaseId:'PH1',tasks:[{title:'Wall done',status:'COMPLETED'}]},
  {title:'Roof',budget:120000,details:'Spent from contributions: 80000.00\nRoof work',status:'IN_PROGRESS',progress:40,dueDate:'2026-12-20',projectPhaseId:'PH2'},
  {title:'Finish',budget:100000,status:'PLANNED',dueDate:'2027-02-01'}
]});
const ledger={paid:40000,planned:15000,budget:400000,count:6,entries:[
  {id:'A',status:'PAID',amount:10000,date:'2026-12-15',reason:'Paid earlier in register'},
  {id:'B',status:'PLANNED',amount:3000,date:'2026-12-19',reason:'Old payment'},
  {id:'C',status:'PLANNED',amount:2000,date:'2027-01-01',reason:'Upcoming payment'},
  {id:'D',status:'PLANNED',amount:1000,date:'2027-04-01',reason:'Later payment'},
]};
let r=ctx.projectReviewModel(item,plan,ledger,'2026-12-21',{PH1:{paid:10000,planned:5000},PH2:{paid:20000,planned:6000}});
assert.equal(r.work.progress,47);
assert.equal(r.counts.completed,1);assert.equal(r.counts.overdue,1);assert.equal(r.earlier.unassigned,70000);
assert.equal(r.ledger.paid,40000);assert.equal(r.ledger.planned,15000);assert.equal(r.ledger.remaining,345000);
assert.equal(r.ledger.unmappedPaid,10000);assert.equal(r.ledger.unmappedPlanned,4000);
assert.equal(r.overdueTotal,3000);assert.equal(r.dueThirty,2000);assert(r.detailPartial);
assert.equal(r.next[0].title,'Roof');assert.equal(r.phases[0].linked.paid,10000);
const report=ctx.projectReviewSections(r,true);
assert(report.overview.includes('The register balance excludes earlier spending'));
assert(report.overview.includes('₹345000'));assert(!report.overview.includes('₹290000'),'Potentially overlapping sources must never be combined');
assert(report.work.includes('&lt;script&gt;'));assert(!report.work.includes('<script>'));assert(report.work.includes('Work &amp; bill'));
assert(report.payments.includes('loaded entries only'));assert(report.payments.indexOf('Old payment')<report.payments.indexOf('Upcoming payment'));assert(!report.payments.includes('data-review-action'));
r=ctx.projectReviewModel(item,plan,null,'2026-12-21',{});assert.equal(r.ledger,null);assert(r.linkedUnavailable);assert.equal(r.paid.length,0);
assert(ctx.projectReviewSections(r,true).payments.includes('unavailable'));
r=ctx.projectReviewModel(item,{...plan,projectId:''},null,'2026-12-21',{});assert(!r.linkedUnavailable);
assert(ctx.projectReviewSections(r,true).overview.includes('₹150000'));
const total=ctx.projectReviewModel(item,plan,{...ledger,count:4,paid:99999},'2026-12-21',{});assert(total.detailPartial,'Amount mismatch flags partial detail even if row count matches');
assert(app.includes('if(!state.data||!hasModuleAccess("TARGETS"))return null'));
assert(app.includes('const plan=targetPlanFor(item),project=linkedProjectFor(plan)'));
console.log('PASS project review: complete vs loaded ledger totals, partial record warnings, separate historical money, deadline status, unmapped payments, escaping, no unauthorized register inference.');
