'use strict';
// Browser release gate: no production credentials, data or requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),out=path.resolve('browser-test-results');
const vm=require('node:vm');let trackingSerial=0;const tracker=vm.createContext({nowIso_:()=>today+'T08:00:00Z',todayInZone_:()=>today,id_:()=> 'TPH-'+(++trackingSerial)});vm.runInContext(fs.readFileSync(path.join(root,'backend-patches/MyFamily-Progress-History.gs'),'utf8'),tracker);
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
 async function setup(viewport,perms,filename,role="MEMBER",withProjects=false,withTargetSync=false,capability=4){
   const data=fixture(perms),requests=[],errors=[],expenseWrites=[];
   if(withProjects){data.majorPlans=[{id:"P1",name:"House construction",status:"ACTIVE",proposedAmount:10000},{id:"P2",name:"Renovation",status:"ACTIVE",proposedAmount:3000},{id:"P3",name:"Archived project",status:"ARCHIVED",proposedAmount:1000}];data.majorPlanPhases=[{id:"PH1",majorPlanId:"P1",name:"Materials",active:true,sortOrder:1},{id:"PH2",majorPlanId:"P1",name:"Archived phase",active:false,sortOrder:2},{id:"PH3",majorPlanId:"P2",name:"Painting",active:true,sortOrder:1}];}
   data.user.role=role;
   data.targets=[{id:"T1",title:"Bhubaneswar home completion",category:"Home",targetAmount:700000,currentAmount:0,ownerId:"M1",dueDate:"2027-12-31",createdBy:"M1",updatedAt:"2026-12-20T08:00:00Z"},{id:"T2",title:"Village home completion",category:"Home",targetAmount:50000,currentAmount:250000,ownerId:"M2",dueDate:"2027-03-31",createdBy:"M2",updatedAt:"2026-12-20T08:00:00Z"}];
   if(withTargetSync)data.targetPlanningVersion=capability;
   if(capability>=5)data.targets[1].contributionHistory=[{id:"C1",date:today,amount:250000,note:"Earlier work"}];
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
     else if(action==='updateTargetPlan'){const item=data.targets.find(t=>t.id===payload.id);if(!withTargetSync||!item||payload.expectedUpdatedAt!==item.updatedAt||!(role==="ADMIN"||item.createdBy===data.user.id))ok=false;else{if(payload.createMissingExpensePhases&&payload.plan.projectId){payload.plan.phases.forEach((p,i)=>{if(!p.projectPhaseId){p.projectPhaseId="AUTO_PHASE"+i;data.majorPlanPhases.push({id:p.projectPhaseId,majorPlanId:payload.plan.projectId,name:p.title,active:true,proposedAmount:p.budget});}});}if(payload.plan.version>=5)tracker.mfTrackProjectProgress_(payload.plan,JSON.parse(item.planJson||"null"));Object.assign(item,{title:payload.title,targetAmount:Number(payload.targetAmount),dueDate:payload.dueDate,category:payload.category,ownerId:payload.ownerId,notes:payload.notes,planJson:JSON.stringify(payload.plan),updatedAt:"2026-12-21T08:00:00Z"});}}
     else if(action==='createTarget') {data.targets.push({...payload,planJson:JSON.stringify(payload.plan||{}),id:"NEW_TARGET",currentAmount:0,targetAmount:Number(payload.targetAmount),createdBy:data.user.id,updatedAt:"2026-12-21T08:00:00Z"});result={id:"NEW_TARGET"};}
     else if(action==='createTargetProject'){const item=data.targets.find(t=>t.id===payload.id);if(!item||role!=="ADMIN")ok=false;else{const plan=JSON.parse(item.planJson||'{"status":"PLANNED","phases":[]}');const projectId="CREATED_PROJECT";data.majorPlans.push({id:projectId,name:item.title,status:"ACTIVE",proposedAmount:item.targetAmount,ownerId:item.ownerId});plan.version=Math.max(3,plan.version||0);plan.projectId=projectId;plan.phases.forEach((p,i)=>{const id="CREATED_PHASE"+i;p.projectPhaseId=id;data.majorPlanPhases.push({id,majorPlanId:projectId,name:p.title,active:true,proposedAmount:p.budget});});item.planJson=JSON.stringify(plan);result={id:projectId};}}
     else if(action==='adjustTargetAmount'){const item=data.targets.find(t=>t.id===payload.id);if(!item||payload.expectedAmount!==item.currentAmount||payload.amount<0||!(role==="ADMIN"||item.createdBy===data.user.id))ok=false;else {const delta=payload.amount-item.currentAmount;item.contributionHistory=(item.contributionHistory||[]).concat({id:"ADJUST",date:today,amount:delta,note:"Correction: "+payload.reason});item.currentAmount=payload.amount;result={id:item.id};}}
     else if(action==='addContribution') {const item=data.targets.find(t=>t.id===payload.targetId);if(!item)ok=false;else item.currentAmount+=Number(payload.amount);}
     else if(action==='createExpense') {expenseWrites.push(payload);const savedId=expenseWrites.length===1?'SAVED':'SAVED'+expenseWrites.length;data.expenses.push({...expense(savedId,payload.date,Number(payload.amount),payload.reason,payload.entryType==='PREPLANNED'?'PLANNED':'PAID'),...payload,id:savedId,amount:Number(payload.amount)});result={message:'Saved'};}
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
     return {context,page,data,requests,errors,expenseWrites};
   }catch(e){await page.screenshot({path:path.join(out,filename+'-failed.png'),fullPage:true}).catch(()=>{});await context.close();throw e;}
 }

 try{
  let run=await setup({width:390,height:844},permissions,'target-local','ADMIN'),{page,context,errors}=run;
  await page.evaluate(()=>goTo("targets"));
  await page.locator('#targetGrid .target-card').first().waitFor();
  const card=page.locator('[data-target-id="T2"]');
  assert((await card.innerText()).includes("500%"));
  assert((await card.innerText()).includes("₹2,00,000.00 surplus"));
  assert((await card.innerText()).includes("Planning"));
  assert((await page.locator('.target-stat-amber').innerText()).includes("₹7,00,000.00"));
  assert((await page.locator('#targetSyncNote').innerText()).includes("this device"));
  await checkWidth(page,"Mobile targets");
  await page.screenshot({path:path.join(out,"mobile-targets.png"),fullPage:true});
  await card.locator('[data-action="edit-target"]').click();
  assert(await page.locator('#targetTitle').isDisabled());
  await page.locator('#targetTemplate').click();
  assert.equal(await page.locator('.target-phase-editor-row').count(),5);
  await page.locator('.target-phase-name').first().fill('Budget approval');
  await page.locator('.target-phase-budget').first().fill("20000");
  await page.locator('.target-phase-start').first().fill("2027-01-01");
  await page.locator('.target-phase-description').first().fill("Get two quotes");
  assert((await page.locator('#targetPhaseBudgetSummary').innerText()).includes("₹20,000.00"));
  await page.locator('.target-phase-state').first().selectOption('COMPLETED');
  await page.locator('#targetPlanStatus').selectOption('COMPLETED');
  await page.locator('#targetSaveButton').click();
  assert(await page.locator('#targetDialog').isVisible(),"Cannot mark incomplete phases completed");
  await page.locator('#targetPlanStatus').selectOption('IN_PROGRESS');
  await page.locator('.target-phase-date').first().fill('2027-01-05');
  await page.locator('[data-phase-move="1"][data-phase-index="0"]').click();
  assert.equal(await page.locator('.target-phase-name').nth(1).inputValue(),'Budget approval');
  assert.equal(await page.locator('.target-phase-budget').nth(1).inputValue(),'20000');
  await page.screenshot({path:path.join(out,"mobile-target-edit.png"),fullPage:true});
  await page.locator('#targetSaveButton').click();
  await page.locator('#targetDialog[open]').waitFor({state:"hidden"});
  assert((await card.innerText()).includes("1 of 5 phases complete"));
  assert((await card.innerText()).includes("Device-only plan"));
  assert(!run.requests.includes("updateTargetPlan"));
  await page.reload();
  await page.locator('#appShell:not(.hidden)').waitFor();
  await page.evaluate(()=>goTo("targets"));
  assert((await card.innerText()).includes("1 of 5 phases complete"));
  await page.locator('#targetStatusFilter').selectOption("funded");
  assert.equal(await page.locator('#targetGrid .target-card').count(),1);
  await page.locator('#targetStatusFilter').selectOption("completed");
  assert.equal(await page.locator('#targetGrid .target-card').count(),0);
  await page.locator('#targetStatusFilter').selectOption("");
  await page.locator('#targetSearch').fill("Bhubaneswar");
  assert.equal(await page.locator('#targetGrid .target-card').count(),1);
  await page.locator('#targetSearch').fill("");
  await page.locator('[data-target-id="T1"] [data-action="contribute"]').click();
  await page.locator('#contributionAmount').fill("1000");
  await page.locator('#contributionForm button[type="submit"]').click();
  await page.locator('#contributionDialog[open]').waitFor({state:"hidden"});
  await page.waitForFunction(()=>document.querySelector('[data-target-id="T1"]').innerText.includes("₹1,000.00"));
  assert.equal(run.data.targets[0].currentAmount,1000);
  assert.deepEqual(errors,[]);
  await context.close();
  run=await setup({width:1280,height:900},permissions,'target-synced','ADMIN',false,true);({page,context,errors}=run);
  await page.evaluate(()=>goTo("targets"));
  await page.locator('[data-target-id="T2"] [data-action="edit-target"]').click();
  assert(await page.locator('#targetTitle').isEnabled());
  await page.locator('#targetTitle').fill("Village renovation");
  await page.locator('#targetAmount').fill("300000");
  await page.locator('#targetJumpPhases').click();
  await page.locator('#targetTemplate').click();
  await page.locator('.target-phase-budget').first().fill("150000");
  await page.locator('.target-phase-progress').first().fill("50");
  assert.equal(await page.locator('.target-phase-state').first().inputValue(),"IN_PROGRESS");
  await page.locator('.target-phase-start').first().fill("2027-01-10");
  await page.locator('.target-phase-date').first().fill("2027-01-05");
  await page.locator('#targetSaveButton').click();
  assert(await page.locator('#targetDialog').isVisible(),"Start after due date must be rejected.");
  await page.locator('.target-phase-date').first().fill("2027-02-05");
  await page.locator('.target-phase-description').first().fill("Record bills, approvals and final inspection.");
  await page.screenshot({path:path.join(out,"desktop-target-detail-planning.png"),fullPage:true});
  for(const row of await page.locator('.target-phase-editor-row').all()){
    await row.locator('.target-phase-state').selectOption("COMPLETED");
  }
  await page.locator('#targetPlanStatus').selectOption("COMPLETED");
  await page.locator('#targetSaveButton').click();
  await page.locator('#targetDialog[open]').waitFor({state:"hidden"});
  await page.waitForFunction(()=>document.querySelector('[data-target-id="T2"]').innerText.includes("Village renovation"));
  assert.equal(run.data.targets[1].currentAmount,250000);
  assert.equal(run.data.targets[1].targetAmount,300000);
  let savedPlan=JSON.parse(run.data.targets[1].planJson);
  assert.equal(savedPlan.status,"COMPLETED");
  assert.equal(savedPlan.version,3);assert.equal(savedPlan.phases[0].budget,150000);assert.equal(savedPlan.phases[0].progress,100);assert.equal(savedPlan.phases[0].startDate,"2027-01-10");assert.equal(savedPlan.phases[0].details,"Record bills, approvals and final inspection.");
  await page.locator('[data-target-id="T2"] [data-action="plan-target"]').click();
  assert.equal(await page.locator('.target-phase-budget').first().inputValue(),"150000");
  await page.locator('#targetDialog [data-close]').first().click();
  assert((await page.locator('[data-target-id="T2"]').innerText()).includes("₹50,000.00 still needed"));
  await checkWidth(page,"Desktop targets");
  await page.screenshot({path:path.join(out,"desktop-targets.png"),fullPage:true});
  assert.deepEqual(errors,[]);
  await context.close();
  run=await setup({width:390,height:844},permissions,'target-member','MEMBER',false,true);({page,context,errors}=run);
  await page.evaluate(()=>goTo("targets"));
  assert.equal(await page.locator('[data-target-id="T2"] [data-action="edit-target"]').count(),0);
  assert.equal(await page.locator('[data-target-id="T1"] [data-action="edit-target"]').count(),1);
  assert.deepEqual(errors,[]);
  await context.close();
  run=await setup({width:390,height:844},permissions,'work','ADMIN',true,true);({page,context,errors}=run);
  await page.evaluate(()=>goTo("targets"));
  const work=page.locator('[data-target-id="T2"]');
  await work.locator('[data-action="record-work"]').click();
  assert.equal(await page.locator('.phase-spent').inputValue(),"250000");
  await page.locator('#targetJumpGoal').click();
  await page.locator('#targetAmount').fill("400000");
  await page.locator('#targetJumpPhases').click();
  await page.locator('.target-phase-name').fill("House works");
  await page.locator('.target-phase-description').fill("Roof done");
  await page.locator('.target-phase-progress').fill("45");
  await page.locator('#targetSaveButton').click();
  await work.getByText("Roof done").waitFor({timeout:8000});
  assert((await work.innerText()).includes("45% work"));
  assert((await work.innerText()).includes("62.5% of budget"));
  assert.equal(run.data.targets[1].currentAmount,250000);
  assert(!run.requests.includes("addContribution"));
  await work.locator('[data-action="record-work"]').click();
  assert.equal(await page.locator('.phase-spent').inputValue(),"250000");
  await page.locator('#targetDialog [data-close]').first().click();
  await page.locator('[data-open="targetDialog"]').first().click();
  await page.locator('#targetTitle').fill("New test project");
  await page.locator('#targetAmount').fill("10000");
  await page.locator('#targetCategory').selectOption("Home");
  await page.locator('#targetJumpPhases').click();
  await page.locator('#targetAddPhase').click();
  await page.locator('.target-phase-name').fill("Painting");
  await page.locator('.target-phase-budget').fill("5000");
  await page.locator('.target-phase-progress').fill("25");
  await page.locator('#targetAddPhase').click();
  await page.locator('.target-phase-name').nth(1).fill("Final review");
  await page.locator('[data-phase-filter="IN_PROGRESS"]').click();
  assert.equal(await page.locator('.target-phase-editor-row:visible').count(),1);
  await page.locator('#targetSaveButton').click();
  await page.locator('#targetDialog[open]').waitFor({state:"hidden"});
  const created=run.data.targets.find(t=>t.id==="NEW_TARGET");
  assert.equal(JSON.parse(created.planJson).phases.length,2);
  const newCard=page.locator('[data-target-id="NEW_TARGET"]');
  await newCard.locator('[data-action="edit-target-phase"]').first().click();
  assert.equal(await page.locator('.target-phase-name').first().inputValue(),"Painting");
  await page.locator('#targetDialog [data-close]').first().click();
  await newCard.locator('[data-action="create-target-project"]').click();
  await newCard.locator('.goal-project-card').waitFor({timeout:8000});
  assert.equal(JSON.parse(created.planJson).projectId,"CREATED_PROJECT");
  await newCard.locator('[data-action="goal-project-paid"][data-phase="CREATED_PHASE0"]').click();
  assert.equal(await page.locator('#expenseMajorPlan').inputValue(),"CREATED_PROJECT");
  assert.equal(await page.locator('#expenseMajorPlanPhase').inputValue(),"CREATED_PHASE0");
  assert.equal(await page.locator('#expenseForm').getAttribute("data-quick-expense-destination"),"project");
  await page.locator('#expenseAmount').fill("2500");
  await page.locator('#expenseSendTo').fill("Demo supplier");
  await page.locator('#expenseFromAccount').fill("Cash");
  await page.locator('#expenseReason').fill("Paint supplies");
  await page.locator('.expense-save-primary').click();
  await page.locator('#expenseDialog[open]').waitFor({state:"hidden"});
  await page.waitForFunction(()=>document.querySelector('[data-target-id="NEW_TARGET"] .goal-project-card').innerText.includes("₹2,500.00"));
  assert.equal(run.data.expenses.filter(e=>e.majorPlanId==="CREATED_PROJECT").length,1);
  assert.equal(created.currentAmount,0);
  assert((await newCard.locator('.phase-read-table').innerText()).includes("₹2,500.00 paid"));
  await page.screenshot({path:path.join(out,"mobile-linked-project.png"),fullPage:true});
  await checkWidth(page,"Mobile linked project");
  await newCard.locator('[data-action="goal-project-ledger"]').click();
  assert.equal(await page.locator('#expenseMajorPlanFilter').inputValue(),"CREATED_PROJECT");
  assert.equal(await page.locator('#expenseMonth').inputValue(),"");
  await page.evaluate(()=>goTo("targets"));
  await page.locator('[data-target-id="T1"] [data-action="edit-target"]').click();
  await page.locator('#targetProjectSelect').selectOption("P1");
  await page.locator('#targetJumpPhases').click();
  await page.locator('#targetAddPhase').click();
  await page.locator('.target-phase-name').fill("Materials");
  await page.locator('.target-project-phase').selectOption("PH1");
  await page.locator('#targetSaveButton').click();
  await page.locator('#targetDialog[open]').waitFor({state:"hidden"});
  const linked=JSON.parse(run.data.targets.find(t=>t.id==="T1").planJson);
  assert.equal(linked.projectId,"P1");
  assert.equal(linked.phases[0].projectPhaseId,"PH1");

  assert.deepEqual(errors,[]);
  await context.close();
  run=await setup({width:390,height:844},permissions,'subproject','ADMIN',true,true,6);({page,context,errors}=run);
  await page.evaluate(()=>goTo("targets"));
  const goal=page.locator('[data-target-id="T2"]');
  await goal.locator('[data-action="correct-target-amount"]').click();
  assert.equal(await page.locator('#targetCorrectionAmount').inputValue(),"250000");
  await page.locator('#targetCorrectionAmount').fill("240000");
  await page.locator('#targetCorrectionReason').fill("Correct earlier amount");
  assert((await page.locator('#targetCorrectionPreview').innerText()).includes("₹10,000.00"));
  await page.screenshot({path:path.join(out,"mobile-correct-amount.png"),fullPage:false});
  await page.locator('#targetCorrectionSave').click();
  await page.locator('#targetCorrectionDialog[open]').waitFor({state:"hidden"});
  await page.waitForFunction(()=>document.querySelector('[data-target-id="T2"]').innerText.includes("₹2,40,000.00"));
  assert.equal(run.data.targets[1].currentAmount,240000);
  assert.equal(run.data.targets[1].contributionHistory[1].amount,-10000);
  assert(!run.requests.includes("addContribution"));
  await goal.locator('[data-action="add-target-subproject"]').click();
  await page.locator('.target-phase-name').fill("Electrical");
  await page.locator('.target-phase-budget').fill("20000");
  await page.locator('.target-phase-progress').fill("40");
  await page.locator('.phase-spent').fill("12000");
  await page.locator('.subproject-task-editor summary').click();
  await page.locator('[data-task-add]').click();
  await page.locator('.subproject-task-title').fill("Install wiring");
  await page.locator('.subproject-task-status').selectOption("IN_PROGRESS");
  await page.locator('.subproject-task-date').fill("2027-01-20");
  await checkWidth(page,"Mobile subproject editor");
  await page.screenshot({path:path.join(out,"mobile-subproject-editor.png"),fullPage:false});
  await page.locator('#targetSaveButton').click();
  await page.locator('#targetDialog[open]').waitFor({state:"hidden"});
  await goal.locator(".phase-name-edit").filter({hasText:"Electrical"}).waitFor();
  let workPlan=JSON.parse(run.data.targets[1].planJson);
  assert.equal(workPlan.version,5);
  assert.equal(workPlan.phases[0].tasks[0].title,"Install wiring");
  assert.equal(workPlan.phases[0].tasks[0].status,"IN_PROGRESS");
  await goal.locator('[data-action="create-target-project"]').click();
  await goal.locator('.goal-project-card').waitFor();
  await goal.locator('[data-action="add-target-subproject"]').click();
  await page.locator('.target-phase-name').nth(1).fill("Painting");
  await page.locator('.target-phase-budget').nth(1).fill("5000");
  assert(await page.locator('#targetCreateMissingPhases').isChecked());
  await page.locator('#targetSaveButton').click();
  await page.locator('#targetDialog[open]').waitFor({state:"hidden"});
  await goal.locator(".phase-name-edit").filter({hasText:"Painting"}).waitFor();
  workPlan=JSON.parse(run.data.targets[1].planJson);
  assert.equal(workPlan.phases[1].projectPhaseId,"AUTO_PHASE1");
  assert.equal(workPlan.phases[0].tasks[0].title,"Install wiring");
  await goal.locator('[data-action="edit-target-phase"]').first().click();
  await page.locator('.subproject-task-editor summary').first().click();
  assert.equal(await page.locator('.subproject-task-title').first().inputValue(),"Install wiring");
  await page.locator('#targetDialog [data-close]').first().click();
  await checkWidth(page,"Mobile subproject dashboard");
  await page.screenshot({path:path.join(out,"mobile-subproject-dashboard.png"),fullPage:true});
  // Compact live monitoring workflow: status changes do not touch the funding or expense ledgers.
  await goal.locator('.phase-read-table [data-action="quick-phase-progress"]').nth(1).click();
  assert.equal(await page.locator('#phaseQuickState').inputValue(),"IN_PROGRESS");
  await page.locator('#phaseQuickSave').click();
  await page.locator('#phaseQuickDialog[open]').waitFor({state:"hidden"});
  await page.waitForFunction(()=>JSON.parse(state.data.targets.find(t=>t.id==="T2").planJson).phases[1].status==="IN_PROGRESS");
  await goal.locator('.phase-read-table [data-action="quick-phase-progress"]').nth(1).click();
  await page.locator('[data-quick-status="COMPLETED"]').click();
  assert.equal(await page.locator('#phaseQuickPercent').inputValue(),"100");
  await page.locator('#phaseQuickSave').click();
  await page.locator('#phaseQuickDialog[open]').waitFor({state:"hidden"});
  await page.waitForFunction(()=>JSON.parse(state.data.targets.find(t=>t.id==="T2").planJson).phases[1].status==="COMPLETED");
  await page.locator('#targetWorkFilter').selectOption("COMPLETED");
  assert.equal(await goal.locator('.phase-read-table tbody tr').count(),1);
  assert((await goal.locator('.phase-read-table tbody').innerText()).includes("Painting"));
  await page.locator('#targetWorkFilter').selectOption("");
  await goal.locator('.phase-read-table [data-action="quick-phase-progress"]').first().click();
  await page.locator('[data-quick-status="COMPLETED"]').click();
  assert(await page.locator('#phaseQuickSave').isDisabled(),"Work items must be complete first");
  await page.locator('#phaseQuickAuto').check();
  await page.locator('[data-quick-task-index="0"]').selectOption("COMPLETED");
  assert.equal(await page.locator('#phaseQuickPercent').inputValue(),"100");
  assert.equal(await page.locator('#phaseQuickState').inputValue(),"COMPLETED");
  await checkWidth(page,"Mobile quick project progress");
  await page.screenshot({path:path.join(out,"mobile-quick-project-progress.png"),fullPage:false});
  await page.locator('#phaseQuickSave').click();
  await page.locator('#phaseQuickDialog[open]').waitFor({state:"hidden"});
  await page.waitForFunction(()=>JSON.parse(state.data.targets.find(t=>t.id==="T2").planJson).status==="COMPLETED");
  workPlan=JSON.parse(run.data.targets[1].planJson);
  assert.equal(workPlan.phases[0].tasks[0].status,"COMPLETED");
  assert.equal(workPlan.phases[1].projectPhaseId,"AUTO_PHASE1");
  assert.equal(workPlan.phases[0].completedAt,today);
  assert.equal(workPlan.phases[1].completedAt,today);
  assert(workPlan.history.length>=4);
  assert.equal(await goal.locator(".phase-completed-date").count(),2);
  await goal.locator(".work-history summary").click();
  assert((await goal.locator(".work-history").innerText()).includes("Completed · 100%"));
  assert.equal(run.data.targets[1].currentAmount,240000);
  assert.equal(run.expenseWrites.length,0);
  assert(await goal.getByText("All work completed").isVisible());
  await page.screenshot({path:path.join(out,"mobile-completed-project.png"),fullPage:true});
  assert.deepEqual(errors,[]);await context.close();
  console.log("PASS mobile and desktop targets, actual overfunding, remaining balance, local plan persistence, phase validation and ordering, filters, contribution preservation, synchronized edit and creator permissions");
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
