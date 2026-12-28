/**
 * MyFamily target planning extension, v2 (backend v1.0.55).
 * Integrate authenticated dispatcher + bootstrap capability as documented.
 * One additive Targets column; no change to existing contributions.
 */
function mfTargetPlanningSupported_() {
  var sheet = sheet_("Targets");
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  return ["id","title","category","targetAmount","dueDate","ownerId","notes","updatedAt","status","createdBy"].every(function(name){return headers.indexOf(name)>=0;});
}
function mfTargetEnsurePlanColumn_() {
  var sheet=sheet_("Targets"), last=sheet.getLastColumn();
  var headers=sheet.getRange(1,1,1,last).getDisplayValues()[0];
  if(!mfTargetPlanningSupported_())throw new Error("Unexpected Targets schema.");
  if(headers.indexOf("planJson")===-1){
    if(last>=sheet.getMaxColumns())sheet.insertColumnAfter(last);
    sheet.getRange(1,last+1).setValue("planJson");
    invalidateRows_(sheet);
  }
}
function setupMyFamilyTargetPlanning() { withLock_(mfTargetEnsurePlanColumn_); }
function mfTargetSafeText_(value,label,max,optional) {
  var text=optional?optionalText_(value,max):validText_(value,label,max);
  if(/^[=]/.test(text))throw new Error(label+" cannot begin with =.");
  return text;
}
function mfTargetValidatePlan_(value) {
  var statuses=["PLANNED","IN_PROGRESS","COMPLETED"];
  if(!value||typeof value!=="object"||statuses.indexOf(value.status)<0||!Array.isArray(value.phases)||value.phases.length>24)throw new Error("Invalid completion plan.");
  var version=Number(value.version)>=2?2:1;
  var phases=value.phases.map(function(p){
    if(!p||statuses.indexOf(p.status)<0)throw new Error("Invalid phase status.");
    var title=validText_(p.title,"Phase name",80),startDate=validOptionalDate_(p.startDate),dueDate=validOptionalDate_(p.dueDate);
    if(startDate&&dueDate&&startDate>dueDate)throw new Error("Phase start date must not be after its due date.");
    var budget=validOptionalAmount_(p.budget),progress=p.progress===null||p.progress===undefined||p.progress===""?(p.status==="COMPLETED"?100:0):Number(p.progress);
    if(!isFinite(progress)||Math.floor(progress)!==progress||progress<0||progress>100)throw new Error("Phase progress must be a whole number from 0 to 100.");
    if(p.status==="COMPLETED")progress=100;
    else if(p.status==="PLANNED")progress=0;
    else if(progress===100)throw new Error("Mark a 100% phase completed.");
    return {title:title,startDate:startDate,dueDate:dueDate,budget:budget,progress:progress,status:p.status,details:optionalText_(p.details,300)};
  });
  if(value.status==="COMPLETED"&&phases.some(function(p){return p.status!=="COMPLETED";}))throw new Error("Complete all phases before completing the target.");
  var status=value.status;
  if(status==="PLANNED"&&phases.some(function(p){return p.status!=="PLANNED";}))status="IN_PROGRESS";
  return {version:version,status:status,phases:phases};
}
function mfUpdateTargetPlan_(user,payload) {
  requireModuleAccess_(user,"TARGETS");
  var plan=mfTargetValidatePlan_(payload.plan),result;
  withLock_(function(){
    var target=requireRecord_("Targets",payload.id);
    requireOwnerOrAdmin_(user,target);
    if(target.status!=="ACTIVE")throw new Error("This target is no longer active.");
    if(String(payload.expectedUpdatedAt||"")!==String(target.updatedAt||""))throw new Error("This target was changed. Refresh and reopen it before saving.");
    var prior=null;try{prior=JSON.parse(String(target.planJson||"null"));}catch(error){}
    if(prior&&Number(prior.version)>=2&&plan.version<2)throw new Error("Refresh MyFamily before editing this detailed plan.");
    var owner=String(payload.ownerId||"");
    if(owner!=="ALL"&&owner!==String(target.ownerId||""))owner=validMember_(owner);
    if(!owner)throw new Error("Choose an owner.");
    var changes={
      title:mfTargetSafeText_(payload.title,"Target title",80,false),
      category:mfTargetSafeText_(payload.category,"Category",40,false),
      targetAmount:validAmount_(payload.targetAmount),dueDate:validDate_(payload.dueDate),ownerId:owner,
      notes:mfTargetSafeText_(payload.notes,"Notes",300,true),planJson:JSON.stringify(plan),updatedAt:nowIso_()
    };
    mfTargetEnsurePlanColumn_();
    updateObjectById_(sheet_("Targets"),target.id,changes);
    result={id:target.id,title:changes.title};
  });
  try{audit_(user.id,"update target plan",result.id,result.title);}catch(error){console.error("Target plan audit failed: "+error.message);}
  return {id:result.id,success:true};
}
