# MyFamily v1.1.08 — Project participant tracking

## Purpose
Add an administrator-controlled project-participant feature flag to the existing Settings sheet. The frontend stores participant IDs in the existing `MajorPlans.notes` `[MF-COST1]` JSON metadata as an optional `m` array. No new Sheet, column, expense row, project cost split, or transaction is introduced.

## Critical source-reconciliation rule
The saved Library backend snapshot is not proof of the currently deployed Apps Script source. Before editing, open the MyFamily production Apps Script project and download its current complete source as a backup. Search the live source for the exact functions / anchors below. Merge these small changes into the current live source only. **Do not replace the live Code.gs with an older Library snapshot.** Preserve the spreadsheet ID, Script Properties, deployment URL, session settings, Drive folders, and existing functions.

## Additive backend changes

### 1. Default the new setting
In the existing one-time Settings default initialization block, add alongside the other safe defaults:

```javascript
if (existingSettings.projectParticipantsEnabled === undefined ||
    existingSettings.projectParticipantsEnabled === "") {
  settingChanges.projectParticipantsEnabled = true;
}
```

### 2. Read it in saveSettings_
In the existing `saveSettings_(admin, payload)`, after the existing
`expenseSettlementEnabled` validation, add:

```javascript
var projectParticipantsEnabled = payload.projectParticipantsEnabled === undefined
  ? (currentSettings.projectParticipantsEnabled === undefined ||
     currentSettings.projectParticipantsEnabled === ""
       ? true
       : truthy_(currentSettings.projectParticipantsEnabled))
  : truthy_(payload.projectParticipantsEnabled);
```

### 3. Persist it
Add this property to the existing object passed to `setSettings_(...)`:

```javascript
projectParticipantsEnabled: projectParticipantsEnabled,
```

The existing bootstrap already returns the public Settings object. Confirm the new setting is present there. Do not add a duplicate settings reader or duplicate setting keys.

## No backend financial changes
- Do not change `saveMajorPlan_`, expense creation, expense aggregation, or settlement calculations.
- `MajorPlans.notes` already stores text and is already returned to the frontend. The v1.1.08 frontend extends the existing JSON metadata with `m: ["memberId", ...]`; older frontend versions ignore this additional JSON key.
- Project participants record who is involved, not who bears a cost. All project-linked paid / preplanned expenditure continues to be counted exactly once in the common Family Expenditure register.
- Member-wise project cost allocation remains separate and is controlled by the existing `expenseSettlementEnabled` setting.

## Release and verification
1. Back up the current live Apps Script source.
2. Apply only the three settings changes above to that source.
3. Increment the backend `APP_VERSION` based on the actual deployed version. Do not assume the Library snapshot is the live source.
4. Deploy a **new version of the existing Web App deployment**, preserving its URL, execute-as identity, and access setting.
5. As administrator, enable / disable “individual / joint project participant tracking”, save Family settings, refresh, and confirm the selection persists.
6. Create a test individual project with one participant and a joint project with two participants. Confirm labels and participant names appear on project cards and printed project reports.
7. Add a test expense linked to each project. Confirm each item appears once in Family Expenditure and is not divided merely because participants were selected.
8. With “Enable shared expenses and ‘Who owes whom’ settlement” disabled, confirm member-wise cost allocation controls and balances remain hidden.
9. Test the optional cost-allocation feature separately only after explicitly enabling the existing shared-expense setting.

Do not run dashboard setup/reset functions, clear Sheets, or alter existing records for this patch.
