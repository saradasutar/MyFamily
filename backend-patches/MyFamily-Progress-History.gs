/** MyFamily backend 1.0.60 progress-history extension (plan schema 5).
 * Called after validating a new or updated plan, using the prior stored plan.
 * Server assigns the identity and completion date; client-provided history is ignored.
 */
function mfTrackProjectProgress_(plan,prior) {
  if(plan.version<5)return;
  var old=prior&&Array.isArray(prior.phases)?prior.phases:[], used={}, legacy=!(prior&&Number(prior.version)>=5), history=prior&&Array.isArray(prior.history)?prior.history.slice(-24):[], now=nowIso_(), day=todayInZone_("Asia/Kolkata");
  plan.phases.forEach(function(p,i){
    var prev=null;
    if(!legacy&&p.phaseKey){prev=old.filter(function(q){return q.phaseKey===p.phaseKey;})[0];if(!prev||used[p.phaseKey])throw new Error("Work plan changed. Refresh and reopen it.");}
    if(legacy){var candidates=old.filter(function(q,j){return !used["old"+j]&&((p.projectPhaseId&&q.projectPhaseId===p.projectPhaseId)||q.title===p.title);}); if(candidates.length===1)prev=candidates[0];else if(old[i]&&old[i].title===p.title&&!used["old"+i])prev=old[i];}
    if(prev)used["old"+old.indexOf(prev)]=true;
    p.phaseKey=prev&&prev.phaseKey?prev.phaseKey:id_("TPH");used[p.phaseKey]=true;
    p.completedAt=p.status==="COMPLETED"?(prev&&prev.status==="COMPLETED"?String(prev.completedAt||""):day):"";
    var changed=!prev||prev.status!==p.status||Number(prev.progress||0)!==p.progress||JSON.stringify((prev.tasks||[]).map(function(t){return t.status;}))!==JSON.stringify((p.tasks||[]).map(function(t){return t.status;}));
    if(changed)history.push({at:now,title:p.title,status:p.status,progress:p.progress,phaseKey:p.phaseKey});
  });
  plan.history=history.slice(-24);
  while(plan.history.length&&JSON.stringify(plan).length>44000)plan.history.shift();
}
