'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2]||path.join(__dirname,'..'),app=fs.readFileSync(path.join(root,'app.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const start=app.indexOf('function expenseAnalysisDate('),end=app.indexOf('function expenseBalanceTransfers(',start);
assert(start>=0&&end>start);
const data=[
 {date:'2026-12-01',status:'PAID',category:'Food',amount:100.1},
 {date:'2026-12-21',status:'PAID',category:'Food',amount:0.2},
 {date:'2026-12-21',status:'PAID',category:'<script>unsafe</script>',amount:200},
 {date:'2026-12-22',status:'PAID',category:'Food',amount:900},
 {date:'2026-12-15',status:'PLANNED',category:'Food',amount:700},
 {date:'2026-11-20',status:'PAID',category:'Food',amount:50},
 {date:'2026-11-21',status:'PAID',category:'Travel',amount:10},
 {date:'2026-11-22',status:'PAID',category:'Travel',amount:777},
 {date:'2026-01-03',status:'PAID',category:'Food',amount:10},
 {date:'2025-12-20',status:'PAID',category:'Food',amount:80},
 {date:'2025-12-22',status:'PAID',category:'Food',amount:1000},
 {date:'2025-01-10',status:'PAID',category:'Travel',amount:45},
 {date:'2026-02-30',status:'PAID',category:'Food',amount:20},
 {date:'2026-12-05',status:'PAID',category:'Food',amount:'unknown'},
 {date:'2026-12-05',status:'PAID',category:'Food',amount:''}
];
const escapeHtml=x=>String(x??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const elements=new Map(),element=id=>{if(!elements.has(id))elements.set(id,{value:'',open:true,innerHTML:'',disabled:false,classList:{toggle(){}}});return elements.get(id);};
let written='',toastMessage='';
const context={Date,Map,Number,Math,Array,String,console,h:escapeHtml,money:x=>'₹'+x.toFixed(2),formatEnglishDate:x=>x,plural:(n,s,p)=>n+' '+(n===1?s:p||s+'s'),state:{data:{expenses:data,settings:{familyName:'Family <private>'}}},todayIso:()=>'2026-12-21',currentMonth:()=>'2026-12',normalizeExpense:x=>({...x}),$:element,toast:m=>toastMessage=m,window:{open:()=>({document:{open(){},write(text){written=text;},close(){}}})}};
vm.createContext(context);vm.runInContext(app.slice(start,end),context);
let checks=0;function ok(label){checks++;console.log('PASS: '+label);}
let r=context.expenseAnalysisRanges('month','2026-12','2026-12-21');
assert.equal(r.current.from,'2026-12-01');assert.equal(r.current.to,'2026-12-21');assert.equal(r.previous.from,'2026-11-01');assert.equal(r.previous.to,'2026-11-21');assert(r.partial);ok('month-to-date uses matching previous cutoff');
r=context.expenseAnalysisRanges('month','2026-01','2026-12-21');assert.equal(r.previous.from,'2025-12-01');assert.equal(r.previous.to,'2025-12-31');assert.equal(r.current.to,'2026-01-31');assert(!r.partial);ok('historical full month crosses calendar year correctly');
r=context.expenseAnalysisRanges('month','2024-03','2024-03-31');assert.equal(r.previous.to,'2024-02-29');assert.equal(r.current.to,'2024-03-31');ok('shorter and leap months are clamped');
r=context.expenseAnalysisRanges('year','2024','2024-02-29');assert.equal(r.current.to,'2024-02-29');assert.equal(r.previous.to,'2023-02-28');assert.equal(r.months,2);ok('year-to-date leap-day comparison');
r=context.expenseAnalysisRanges('year','2025','2026-12-21');assert.equal(r.previous.from,'2024-01-01');assert.equal(r.previous.to,'2024-12-31');assert.equal(r.months,12);ok('historical calendar year uses 12 months');
assert.equal(context.expenseAnalysisRanges('month','2027-01','2026-12-21'),null);assert.equal(context.expenseAnalysisRanges('year','2027','2026-12-21'),null);assert.equal(context.expenseAnalysisRanges('month','2026-13','2026-12-21'),null);assert.equal(context.expenseAnalysisDate('2026-02-29'),'');assert.equal(context.expenseAnalysisDate('2024-02-29T00:00:00Z'),'2024-02-29');ok('invalid and future selections are rejected');
r=context.buildExpensePeriodAnalysis(data,context.expenseAnalysisRanges('month','2026-12','2026-12-21'));
assert.equal(r.totals.current,30030);assert.equal(r.totals.previous,6000);assert.equal(r.totals.currentCount,3);assert.equal(r.totals.previousCount,2);assert.equal(r.invalid,3);ok('paid-only totals in integer minor units exclude future, planned and invalid records');
assert.equal(r.categories.find(x=>x.name==='Travel').current,0);assert.equal(r.categories.find(x=>x.name==='Travel').previous,1000);assert.equal(r.categories.reduce((n,x)=>n+x.current,0),r.totals.current);assert.equal(r.categories.reduce((n,x)=>n+x.previous,0),r.totals.previous);ok('category union includes disappearing categories and reconciles both periods');
r=context.buildExpensePeriodAnalysis(data,context.expenseAnalysisRanges('year','2026','2026-12-21'));assert.equal(r.months.length,12);assert.equal(r.months.reduce((n,x)=>n+x.current,0),r.totals.current);assert.equal(r.months.reduce((n,x)=>n+x.previous,0),r.totals.previous);assert.equal(r.months[1].current,0);assert.equal(r.months[1].previous,0);ok('year-to-date monthly rows reconcile and retain zero months');
assert.equal(context.expenseAnalysisDelta(100,0).percent,null);assert.equal(context.expenseAnalysisDelta(0,200).percent,-100);assert.equal(context.expenseAnalysisDelta(250,200).percent,25);assert(!context.expenseAnalysisChange(100,0).includes('%'));ok('comparison percentage unavailable when baseline is zero');
element('expenseAnalysisMode').value='month';element('expenseAnalysisMonth').value='2026-12';context.renderExpensePeriodAnalysis();assert(!element('expensePeriodContent').innerHTML.includes('<script>unsafe</script>'));assert(element('expensePeriodContent').innerHTML.includes('&lt;script&gt;unsafe&lt;/script&gt;'));assert(element('expensePeriodContent').innerHTML.includes('300.30'));assert(!element('printExpenseAnalysis').disabled);ok('analysis rendering escapes record labels and matches calculated totals');
context.printExpensePeriodAnalysis();assert(written.includes('Family &lt;private&gt;'));assert(written.includes('300.30'));assert(!written.includes('<script>unsafe</script>'));assert(written.includes('Print / Save PDF'));ok('print output uses the same calculated totals with escaped names');
element('expenseAnalysisMonth').value='2027-01';context.renderExpensePeriodAnalysis();assert(element('printExpenseAnalysis').disabled);assert(element('expensePeriodContent').innerHTML.includes('valid current or past'));context.printExpensePeriodAnalysis();assert(toastMessage.includes('valid month or year'));ok('invalid period disables print and gives clear feedback');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);['expensePeriodAnalysis','expenseAnalysisMode','expenseAnalysisMonth','expenseAnalysisYear','expensePeriodContent','printExpenseAnalysis'].forEach(id=>assert.equal(ids.filter(x=>x===id).length,1));ok('unique accessible controls in actual page');
console.log(checks+' period-analysis checks passed using mock records.');
