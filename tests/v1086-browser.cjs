'use strict';
// Browser release gate: no production credentials, data or requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),out=path.resolve('browser-test-results');
fs.mkdirSync(out,{recursive:true});
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1'),rel=decodeURIComponent(url.pathname).replace(/^\/MyFamily\/?/,'')||'index.html';
  const file=path.resolve(root,rel);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(file).pipe(res);
});
const permissions=['EXPENSES','INCOME','TARGETS','CALENDAR','DATES','PHOTOS','EXPERIENCES','DIARY','STICKY_WRITE'];
const today='2026-12-21',version='1.0.82';
function expense(id,date,amount,reason,status='PAID'){
 return {id,date,amount,reason,status,entryType:status==='PAID'?'REGULAR':'PREPLANNED',category:'Food',subcategory:'Groceries',sentTo:'Demo shop',fromAccount:'Demo cash',createdBy:'M1',memberId:'M1',paidByMemberId:'M1',createdAt:date+'T08:00:00Z'};
}
function fixture(perms){
 const notice=(id,title,body,color,noteType='REMINDER',status='ACTIVE',dueDate='')=>({id,title:'[MFNOTICE1] '+title,body,color,noteType,status,dueDate,createdAt:today+'T08:00:00Z',createdBy:'M1'});
 return {stickyNotes:[notice('N1','Family gathering','First line\nSecond line','pink'),notice('N2','Important reminder','Bring documents','blue'),notice('N3','Family news','Good news','green'),notice('N4','Private target update','Target-only message','purple','TARGET'),notice('N5','Hidden announcement','Not published','yellow','REMINDER','COMPLETED'),notice('N6','Expired announcement','Do not show','orange','REMINDER','ACTIVE','2026-12-20'),{id:'LEGACY',title:'Old private sticky note',body:'Legacy note body',noteType:'REMINDER',status:'ACTIVE',color:'pink',pinned:true}],backendVersion:version,user:{id:'M1',name:'Demo Member',role:'MEMBER',emailVerified:true,permissions:perms},settings:{familyName:'Demo Family',currency:'INR',monthlyExpenseBudget:5000},members:[{id:'M1',name:'Demo Member'},{id:'M2',name:'Demo Relative'}],expenses:[expense('E1','2026-12-01',100,'Older groceries'),expense('E2',today,200,'Newest groceries'),expense('E3','2026-12-15',800,'Planned purchase','PLANNED'),expense('E4','2026-11-01',50,'Previous month')],income:[{id:'I1',date:today,amount:1000,source:'Private income demo',category:'Salary',receivedBy:'M1',createdBy:'M1',createdAt:today+'T08:00:00Z'}],targets:[{id:'T1',title:'Demo savings',targetAmount:1000,currentAmount:500,ownerId:'ALL'}],recurringExpenses:[{id:'R1',title:'Demo bills',estimatedAmount:90,nextDueDate:'2026-12-25',daysUntil:4,active:true,frequency:'MONTHLY',createdBy:'M1',memberId:'M1',category:'Utilities',subcategory:'Electricity'},{id:'R2',title:'Overdue bills',estimatedAmount:30,nextDueDate:'2026-12-20',daysUntil:-1,active:true,frequency:'MONTHLY',createdBy:'M1',memberId:'M1'}]};
}
function assertMoney(value,expected){assert.equal(Number(value.replace(/[^0-9.-]/g,'')),expected,value);}
async function checkWidth(page,label){
 const sizes=await page.evaluate(()=>{
   const viewport=innerWidth,documentWidth=document.documentElement.scrollWidth;
   const offenders=[...document.querySelectorAll('body *')].flatMap(el=>{
     const r=el.getBoundingClientRect(),css=getComputedStyle(el);
     if(!r.width||!r.height||r.right<=viewport+0.5||css.visibility==='hidden')return [];
     return [{tag:el.tagName,id:el.id,class:typeof el.className==='string'?el.className:'svg',left:Math.round(r.left*10)/10,right:Math.round(r.right*10)/10,width:Math.round(r.width*10)/10,overflow:css.overflowX,position:css.position}];
   }).sort((a,b)=>b.right-a.right).slice(0,25);
   return {viewport,document:documentWidth,body:document.body.scrollWidth,finance:document.querySelector('#familyFinanceOverview').getBoundingClientRect().right,offenders};
 });
 if(sizes.document>sizes.viewport+2)await page.screenshot({path:path.join(out,label.toLowerCase().replace(/[^a-z]+/g,'-')+'-overflow.png'),fullPage:true});
 assert(sizes.document<=sizes.viewport+2,label+': document overflows viewport '+JSON.stringify(sizes));
}
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 async function setup(viewport,perms,filename,role="MEMBER"){
   const data=fixture(perms),requests=[],errors=[];
   data.user.role=role;
   const context=await browser.newContext({viewport,reducedMotion:'reduce',timezoneId:'Asia/Kolkata',serviceWorkers:'block'});
   const page=await context.newPage();
   page.on('pageerror',err=>errors.push(err.message));
   await page.clock.setFixedTime(new Date('2026-12-21T06:30:00Z'));
   await context.addInitScript(o=>{if(location.origin===o)sessionStorage.setItem('familyDashboardToken','DEMO_FIXTURE_TOKEN');},origin);
   // Deny all external network except the simulated Apps Script form response.
   await context.route('**/*',async route=>{
     const req=route.request(),u=new URL(req.url());
     if(u.origin===origin)return route.continue();
     if(u.origin!=='https://script.google.com'||req.method()!=='POST')return route.abort();
     const params=new URLSearchParams(req.postData()||''),action=params.get('action'),id=params.get('requestId');
     const payload=JSON.parse(params.get('payload')||'{}');
     requests.push(action);
     let ok=true,result={};
     if(action==='bootstrap')result=data;
     else if(action==='version')result={version};
     else if(action==='createExpense') {data.expenses.push(expense('SAVED',payload.date,Number(payload.amount),payload.reason));result={message:'Saved'};}
     else if(action==='createStickyNote'){data.stickyNotes.push({...payload,id:'NOTICE_SAVED',status:'ACTIVE',createdAt:today+'T09:00:00Z',createdBy:'M1'});result={message:'Saved'};}
     else if(action==='updateStickyNote'){const n=data.stickyNotes.find(n=>n.id===payload.id);if(!n)ok=false;else Object.assign(n,payload);}
     else if(action==='completeStickyNote'||action==='restoreStickyNote'){const n=data.stickyNotes.find(n=>n.id===payload.id);if(!n)ok=false;else n.status=action==='completeStickyNote'?'COMPLETED':'ACTIVE';}
     else if(['keepAlive','logout','getActivitiesJournalLinks','getActivitiesJournal'].includes(action))result={};
     else {ok=false;result={};}
     const message=JSON.stringify({familyDashboardResponse:true,requestId:id,ok,data:result,error:'Mock action not supported: '+action}).replace(/</g,'\\u003c');
     return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><script>parent.postMessage('+message+',"'+origin+'");</script>'});
   });
   try {
     await page.goto(origin+'/MyFamily/',{waitUntil:'domcontentloaded'});
     await page.locator('#appShell:not(.hidden)').waitFor({timeout:20000});
     await page.locator('#familyFinanceOverview:not(.hidden)').waitFor();
     return {context,page,data,requests,errors};
   }catch(e){await page.screenshot({path:path.join(out,filename+'-failed.png'),fullPage:true}).catch(()=>{});await context.close();throw e;}
 }
 try {
  let run=await setup({width:1440,height:900},permissions,'desktop'),{page,context,requests,errors}=run;
  await page.locator('#familyNoticeboard:not(.hidden)').waitFor();
  assert.equal(await page.locator('#stickyLauncher,#stickyBoard,#stickyNoteDialog,#stickyPinnedLayer').count(),0);
  assert.equal(await page.locator('#noticeList .notice-line').count(),4);
  assert((await page.locator('#noticeList .notice-pink').innerText()).includes('First line\nSecond line'));
  assert(!await page.locator('#noticeList').getByText('Old private sticky note').count());
  assert.equal(await page.locator('#noticeHistoryList .notice-line').count(),2);
  await checkWidth(page,'Desktop notification board');
  await page.locator('#familyNoticeboard').screenshot({path:path.join(out,'desktop-notifications.png')});
  await page.locator('#noticeAdd').click();
  await page.locator('#noticeTitle').fill('Browser test notice');
  await page.locator('#noticeBody').fill('Line one\nLine two');
  await page.locator('input[name="noticeColor"][value="green"]').check();
  assert((await page.locator('#noticePreview').innerText()).includes('Line two'));
  await page.locator('#noticeForm button[type="submit"]').click();
  const added=page.locator('#noticeList [data-notice-id="NOTICE_SAVED"]');
  await added.waitFor({timeout:15000});
  assert(await added.evaluate(el=>el.classList.contains('notice-green')));
  await added.getByRole('button',{name:'Edit Browser test notice'}).click();
  await page.locator('#noticeTitle').fill('Edited notice');
  await page.locator('#noticeForm button[type="submit"]').click();
  await added.getByText('Edited notice',{exact:true}).waitFor();
  await added.getByRole('button',{name:'Hide Edited notice'}).click();
  await added.waitFor({state:'detached'});
  await page.locator('#noticeHistory summary').click();
  const archived=page.locator('#noticeHistoryList [data-notice-id="NOTICE_SAVED"]');
  await archived.getByRole('button',{name:'Restore'}).click();
  await added.waitFor();
  assert.equal(requests.filter(x=>x==='createStickyNote').length,1);
  assert.equal(requests.filter(x=>x==='updateStickyNote').length,1);
  assert.equal(requests.filter(x=>x==='completeStickyNote').length,1);
  assert.equal(requests.filter(x=>x==='restoreStickyNote').length,1);
  await page.locator('#noticeHistory summary').click();
  assertMoney(await page.locator('#monthIncome').innerText(),1000);
  assertMoney(await page.locator('#monthSpend').innerText(),300);
  assertMoney(await page.locator('#financeNet').innerText(),700);
  assertMoney(await page.locator('#financeUpcomingDue').innerText(),90);
  assert((await page.locator('#financeOverdue').innerText()).includes('30'));
  assert.equal(await page.locator('#targetProgress').innerText(),'50%');
  assert((await page.locator('#yearSpend').innerText()).includes('350'));
  await checkWidth(page,'Desktop home');
  const sidebar=await page.locator('#sidebar').boundingBox();
  assert(sidebar&&sidebar.width>=240&&sidebar.x>=0,'Desktop sidebar width: '+JSON.stringify(sidebar));
  assert(await page.locator('#sidebar [data-view="home"]').isVisible(),'Desktop Home navigation visible');
  const desktopNav=page.locator('#sidebar [data-view="expenses"]');
  await desktopNav.scrollIntoViewIfNeeded();
  const desktopNavHit=await desktopNav.evaluate(el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
  assert(desktopNavHit,'Desktop expenditure navigation is not covered or clipped');
  await page.screenshot({path:path.join(out,'desktop-viewport.png')});
  await page.screenshot({path:path.join(out,'desktop-home.png'),fullPage:true});
  await page.locator('#familyFinancialReport summary').click();
  await page.locator('#familyReportContent .fr-kpis').waitFor();
  assertMoney(await page.locator('#familyReportContent .fr-kpi strong').nth(2).innerText(),700);
  assert((await page.locator('.fr-budget').innerText()).includes('1,100'));
  const comparisonText=await page.locator('.fr-comparisons').textContent();
  assert(comparisonText.includes('Demo Member'),'Member comparison text: '+comparisonText+'; state: '+JSON.stringify(await page.evaluate(()=>({members:state.data.members,report:getFamilyReport().members}))));
  assert.equal(await page.locator('.fr-trend-row').count(),12);
  await page.locator('#familyReportMode').selectOption('year');
  assertMoney(await page.locator('#familyReportContent .fr-kpi strong').nth(2).innerText(),650);
  await page.locator('#familyReportMode').selectOption('month');
  await checkWidth(page,'Desktop financial report');
  assert(await page.locator('.fr-table-wrap').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1)),'Desktop comparison amounts must fit without horizontal scrolling');
  await page.locator('#familyFinancialReport').screenshot({path:path.join(out,'desktop-financial-report.png')});
  const popupPromise=context.waitForEvent('page');
  await page.locator('#familyReportPrint').click();
  const print=await popupPromise;
  await print.locator('h1').waitFor();
  assert((await print.locator('body').innerText()).includes('Demo Family · Financial report'));
  assert.equal(await print.locator('[data-finance-payment-filter]').count(),0);
  await print.close();
  await page.locator('[data-finance-payment-filter="OVERDUE"]').click();
  await page.locator('#view-expenses.active').waitFor();
  assert.equal(await page.locator('#recurringStatusFilter').inputValue(),'OVERDUE');
  assert(await page.locator('.recurring-panel:not(.section-collapsed)').isVisible());
  assert.equal(await page.locator('.recurring-view-row').count(),1);
  const dueRow=page.locator('.recurring-view-row');
  const dueText=await dueRow.textContent();
  assert(dueText.includes('Overdue bills'),'Expected exact overdue record; got '+dueText+'; browser state: '+JSON.stringify(await page.evaluate(()=>({recurring:state.data.recurringExpenses.map(x=>({title:x.title,nextDueDate:x.nextDueDate})),filter:document.getElementById('recurringStatusFilter').value}))));
  await dueRow.getByText('Overdue bills',{exact:true}).waitFor({state:'visible',timeout:5000});
  await page.locator('#sidebar [data-view="home"]').click();
  await page.locator('#familyFinancialReport summary').click();
  await desktopNav.click();
  await page.locator('#view-expenses.active').waitFor();
  assert.equal(await page.locator('#expenseRows tr').count(),3);
  await page.locator('#expensePeriodAnalysis summary').click();
  await page.locator('#expensePeriodContent .expense-comparison-periods').waitFor();
  await page.locator('#expenseAnalysisMode').selectOption('year');
  assert(await page.locator('#expenseAnalysisYear').isVisible());
  await page.locator('#expenseSort').selectOption('DATE_ASC');
  assert((await page.locator('#expenseRows tr').first().innerText()).includes('Older groceries'));
  await page.locator('#expenseStatusFilter').selectOption('PAID');
  assert.equal(await page.locator('#expenseRows tr').count(),2);
  await checkWidth(page,'Desktop expenditure');
  await page.screenshot({path:path.join(out,'desktop-expenses.png'),fullPage:true});
  await page.locator('#view-expenses [data-open="expenseDialog"]').first().click();
  await page.locator('#expenseDialog[open]').waitFor();
  await page.locator('#expenseAmount').fill('25');
  await page.locator('#expenseSendTo').fill('Demo shop');
  await page.locator('#expenseFromAccount').fill('Demo cash');
  await page.locator('#expenseReason').fill('Browser smoke save');
  await page.locator('#expenseForm .expense-save-primary').click();
  await page.locator('#expenseDialog[open]').waitFor({state:'hidden',timeout:15000});
  await page.locator('#expenseRows tr').filter({hasText:'Browser smoke save'}).waitFor({timeout:15000});
  assert.equal(requests.filter(x=>x==='createExpense').length,1);
  assert.deepEqual(errors,[]);
  console.log('PASS desktop home, paid calculations, comparison, sorting, filters and simulated save/refresh');
  await context.close();
  run=await setup({width:390,height:844},permissions,'mobile');({page,context,errors}=run);
  await checkWidth(page,'Mobile home');
  // Default + bypasses the menu and opens a compact paid expense form.
  assert.equal(await page.locator('#mobileQuickAddButton').getAttribute('aria-label'),'Add expense');
  await page.locator('#mobileQuickAddButton').click();
  await page.locator('#expenseDialog[open] .quick-expense-mode').waitFor();
  assert(!await page.locator('#quickAddDialog').isVisible());
  assert(!await page.locator('#expenseMoreDetails').evaluate(el=>el.open));
  assert.equal(await page.locator('#expenseDate').inputValue(),today);
  await page.locator('[data-expense-date-offset="-1"]').click();
  assert.equal(await page.locator('#expenseDate').inputValue(),'2026-12-20');
  await page.locator('[data-expense-date-offset="0"]').click();
  assert.equal(await page.locator('#expenseDate').inputValue(),today);
  await page.locator('#expenseAmount').fill('75.50');
  await page.locator('#expenseSendTo').fill('Demo shop');
  await page.locator('#expenseFromAccount').fill('Cash');
  await page.locator('#expenseReason').fill('Quick expense fixture');
  await page.screenshot({path:path.join(out,'mobile-quick-expense.png')});
  const quickDialog=await page.locator('#expenseDialog').boundingBox();
  assert(quickDialog.width<=390&&quickDialog.height<840,'Quick expense must fit mobile viewport');
  assert(await page.locator('#expenseSaveAnother').isVisible());
  await page.locator('#expenseSaveAnother').click();
  await page.waitForFunction(()=>document.getElementById('expenseDialog').open&&!document.getElementById('expenseAmount').value&&!document.getElementById('expenseForm').dataset.saving);
  assert.equal(run.requests.filter(action=>action==='createExpense').length,1);
  assert.equal(await page.locator('#expenseFromAccount').inputValue(),'Cash');
  await page.locator('#expenseDialog .modal-close').click();
  // Remove the synthetic extra record so previous report fixture assertions remain exact.
  run.data.expenses=run.data.expenses.filter(item=>item.id!=='SAVED');
  await page.evaluate(()=>refreshData());
  await checkWidth(page,'Mobile notification board');
  await page.locator('#familyNoticeboard').screenshot({path:path.join(out,'mobile-notifications.png')});
  await page.locator('#menuButton').click();
  await page.locator('#sidebar.open').waitFor();
  await page.waitForFunction(()=>{const r=document.querySelector('#sidebar').getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1;},{},{timeout:5000});
  const drawer=await page.locator('#sidebar').boundingBox();
  assert(drawer&&drawer.width>=240&&drawer.x>=-1&&drawer.x+drawer.width<=391,'Mobile navigation drawer: '+JSON.stringify(drawer));
  await page.locator('#sidebar [data-view="home"]').click();
  assert(!await page.locator('#sidebar.open').count());
  await page.screenshot({path:path.join(out,'mobile-home.png'),fullPage:true});
  await page.locator('#familyFinancialReport summary').click();
  await page.locator('#familyReportContent .fr-kpis').waitFor();
  await checkWidth(page,'Mobile financial report');
  assert(await page.locator('.fr-table-wrap').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1)),'Mobile comparison amounts must fit without horizontal scrolling');
  await page.locator('#familyFinancialReport').screenshot({path:path.join(out,'mobile-financial-report.png')});
  await page.locator('#familyFinancialReport summary').click();
  await page.locator('.finance-spend button').click();
  await page.locator('#expenseMobileCards .expense-compact-record').first().waitFor();
  assert((await page.locator('#expenseMobileCards .expense-compact-record').first().innerText()).includes('Newest groceries'));
  await page.locator('#expenseMobileCards .expense-compact-record summary').first().click();
  assert(await page.locator('#expenseMobileCards .expense-compact-record[open]').count()===1);
  await checkWidth(page,'Mobile expense');
  await page.screenshot({path:path.join(out,'mobile-expenses.png'),fullPage:true});
  await page.locator('#expenseCardMode').click();
  assert(await page.locator('#expenseMobileCards .expense-mobile-card').count()===3);
  assert.deepEqual(errors,[]);
  console.log('PASS mobile responsive layout, compact expansion and card mode');
  await context.close();
  run=await setup({width:390,height:844},['EXPENSES'],'limited');({page,context,errors}=run);
  assert(!await page.locator('#familyNoticeboard').isVisible());
  assert.equal(await page.locator('#noticeList').textContent(),'');
  assert(!await page.locator('#financeNetCard').isVisible());
  assert(!await page.locator('.finance-income').isVisible());
  assert(!await page.locator('.finance-target').isVisible());
  assert.equal(await page.locator('#monthIncome').textContent(),'—');
  assert(!(await page.locator('#activityList').innerText()).includes('Private income demo'));
  await page.locator('#familyFinancialReport summary').click();
  await page.locator('#familyReportContent .fr-kpis').waitFor();
  assert.equal(await page.locator('#familyReportContent .fr-kpi').count(),1);
  assert(!(await page.locator('#familyReportContent').innerText()).includes('Net cash flow'));
  assert(!(await page.locator('#familyReportContent').innerText()).includes('Recorded income'));

  await page.evaluate(()=>{document.getElementById('globalSearch').value='Private income';renderGlobalSearch();});
  assert(!(await page.locator('#globalSearchResults').textContent()).includes('Private income demo'));
  assert.deepEqual(errors,[]);
  await page.evaluate(()=>{clearLocalSession();});
  assert.equal(await page.locator('#familyReportContent').textContent(),'');
  assert.equal(await page.locator('#noticeList').textContent(),'');
  console.log('PASS limited member home, report, search and logout retain privacy');
  await context.close();
  run=await setup({width:390,height:844},['EXPENSES','DATES'],'notification-reader');({page,context,errors}=run);
  assert(await page.locator('#familyNoticeboard').isVisible());
  assert.equal(await page.locator('#noticeList .notice-line').count(),3);
  assert(!await page.locator('#noticeAdd').isVisible());
  assert.equal(await page.locator('#noticeList .notice-actions').count(),0);
  assert.equal(await page.locator('#noticeHistoryList').textContent(),'');
  assert(!(await page.locator('#noticeList').textContent()).includes('Target-only message'));
  assert.deepEqual(errors,[]);
  await context.close();
  console.log('PASS notification publish, edit, hide, restore, colour, multiline, legacy-data isolation and user permissions');
  run=await setup({width:390,height:844},permissions,'quick-add-admin','ADMIN');({page,context,errors}=run);
  await page.locator('#menuButton').click();
  await page.locator('#sidebar [data-view="admin"]').click();
  await page.locator('#quickAddAdminPanel').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('[data-quick-add-setting]:checked').count(),1);
  assert.equal(await page.locator('[data-quick-add-setting]:checked').inputValue(),'expense');
  await page.locator('[data-quick-add-setting][value="reminder"]').check();
  await page.locator('[data-quick-add-setting][value="notice"]').check();
  await page.locator('#quickAddAdminPanel').screenshot({path:path.join(out,'admin-quick-add-settings.png')});
  await page.locator('#quickAddSettingsForm button[type="submit"]').click();
  assert.deepEqual(await page.evaluate(()=>getQuickAddChoices()),['expense','reminder','notice']);
  await page.locator('#mobileQuickAddButton').click();
  await page.locator('#quickAddDialog[open]').waitFor();
  assert.deepEqual(await page.locator('[data-quick-add]:visible').evaluateAll(els=>els.map(el=>el.dataset.quickAdd)),['expense','reminder','notice']);
  await page.screenshot({path:path.join(out,'mobile-quick-add-menu.png')});
  await page.locator('[data-quick-add="reminder"]').click();
  await page.locator('#dateDialog[open]').waitFor();
  await page.locator('#dateDialog .modal-close').click();
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#appShell:not(.hidden)').waitFor();
  assert.deepEqual(await page.evaluate(()=>getQuickAddChoices()),['expense','reminder','notice']);
  // The saved device choices never grant access to a restricted member.
  await page.evaluate(()=>{state.data.user.role='MEMBER';state.data.user.permissions=['EXPENSES'];renderAll();});
  await page.locator('#mobileQuickAddButton').click();
  await page.locator('#expenseDialog[open]').waitFor();
  assert(!await page.locator('#quickAddDialog').isVisible());
  await page.locator('#expenseDialog .modal-close').click();
  await page.evaluate(()=>{state.data.user.permissions=['INCOME'];renderAll();});
  const noShortcut=await page.evaluate(()=>({actions:availableQuickAddActions().map(x=>x.id),disabled:document.getElementById('mobileQuickAddButton').disabled,role:state.data.user.role,permissions:state.data.user.permissions}));
  assert.deepEqual(noShortcut.actions,[],JSON.stringify(noShortcut));
  assert(noShortcut.disabled,JSON.stringify(noShortcut));
  await page.locator('#mobileQuickAddButton').waitFor({state:'hidden',timeout:5000});
  // Re-enter authorized admin settings, restore default.
  await page.evaluate(()=>{state.data.user.role='ADMIN';renderAll();goTo('admin');});
  await page.locator('#quickAddReset').click();
  await page.locator('#quickAddSettingsForm button[type="submit"]').click();
  assert.deepEqual(await page.evaluate(()=>getQuickAddChoices()),['expense']);
  assert.deepEqual(errors,[]);
  await context.close();
  console.log('PASS quick add default, administrator selections, persistence, permission gating, one-tap date and repeat-save flow');
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
