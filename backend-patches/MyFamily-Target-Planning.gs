/**
 * MyFamily target planning extension for Apps Script, v1.
 * Add as a NEW script file, not as a replacement for live Code.gs.
 * Integration steps in MyFamily-Target-Planning.md.
 * Uses one extra Targets column. Existing IDs, status and contributions are untouched.
 */
function mfTargetPlanningReady_() {
  var sheet = sheet_("Targets");
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0].indexOf("planJson") >= 0;
}

// Run once from Apps Script editor before deploying the updated web app.
function setupMyFamilyTargetPlanning() {
  withLock_(function () {
    var sheet = sheet_("Targets");
    var last = sheet.getLastColumn();
    var headers = sheet.getRange(1, 1, 1, last).getDisplayValues()[0];
    ["id", "title", "category", "targetAmount", "dueDate", "ownerId", "notes", "updatedAt", "status", "createdBy"].forEach(function(name) {
      if (headers.indexOf(name) < 0) throw new Error("Unexpected Targets schema: missing " + name);
    });
    if (headers.indexOf("planJson") === -1) {
      if (last >= sheet.getMaxColumns()) sheet.insertColumnAfter(last);
      sheet.getRange(1, last + 1).setValue("planJson");
    }
  });
}

function mfTargetSafeText_(value, label, max, optional) {
  var text = optional ? optionalText_(value, max) : validText_(value, label, max);
  if (/^[=]/.test(text)) throw new Error(label + " cannot begin with =.");
  return text;
}

function mfTargetValidatePlan_(value) {
  var statuses = ["PLANNED", "IN_PROGRESS", "COMPLETED"];
  if (!value || typeof value !== "object" || statuses.indexOf(value.status) < 0 || !Array.isArray(value.phases) || value.phases.length > 24) throw new Error("Invalid completion plan.");
  var phases = value.phases.map(function (p) {
    if (!p || statuses.indexOf(p.status) < 0) throw new Error("Invalid phase status.");
    return {title: validText_(p.title, "Phase name", 80), dueDate: validOptionalDate_(p.dueDate), status:p.status};
  });
  if (value.status === "COMPLETED" && phases.some(function(p){return p.status !== "COMPLETED";})) throw new Error("Complete all phases before completing the target.");
  return {status:value.status,phases:phases};
}

function mfUpdateTargetPlan_(user, payload) {
  requireModuleAccess_(user, "TARGETS");
  if (!mfTargetPlanningReady_()) throw new Error("Target planning setup is not installed.");
  var plan = mfTargetValidatePlan_(payload.plan);
  var result;
  withLock_(function () {
    var target = requireRecord_("Targets", payload.id);
    requireOwnerOrAdmin_(user, target);
    if (target.status !== "ACTIVE") throw new Error("This target is no longer active.");
    if (String(payload.expectedUpdatedAt || "") !== String(target.updatedAt || "")) throw new Error("This target was changed. Refresh and reopen it before saving.");
    var owner = String(payload.ownerId || "");
    if (owner !== "ALL" && owner !== String(target.ownerId || "")) owner = validMember_(owner);
    if (!owner) throw new Error("Choose an owner.");
    var changes = {
      title:mfTargetSafeText_(payload.title,"Target title",80,false),
      category:mfTargetSafeText_(payload.category,"Category",40,false),
      targetAmount:validAmount_(payload.targetAmount),
      dueDate:validDate_(payload.dueDate),
      ownerId:owner,
      notes:mfTargetSafeText_(payload.notes,"Notes",300,true),
      planJson:JSON.stringify(plan),
      updatedAt:nowIso_()
    };
    updateObjectById_(sheet_("Targets"), target.id, changes);
    result = {id:target.id,title:changes.title};
  });
  // Do not misreport an already saved update if the audit write fails.
  try { audit_(user.id,"update target plan",result.id,result.title); } catch (error) { console.error("Target plan audit failed: " + error.message); }
  return {id:result.id,success:true};
}
