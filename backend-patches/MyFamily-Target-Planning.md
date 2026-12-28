# MyFamily target planning extension (web v1.0.91)

This is an additive extension for the existing Google Apps Script backend. **Do not replace the current live Code.gs with an old backup.** The extension was written against the available November backend snapshot, which has the same Targets and Contributions schema. Review the names against the current live source before merging.

1. Back up the current Apps Script project and spreadsheet.
2. In the current Apps Script project add a new script file, `MyFamily-Target-Planning.gs`, with the accompanying code.
3. In the existing authenticated action dispatcher, inside the switch (after authorization), add:
   ```js
   case "updateTargetPlan": return mfUpdateTargetPlan_(user, payload);
   ```
   The new function itself enforces TARGETS access and creator/admin ownership.
4. In the existing `bootstrap_(user)` function, add this property to the returned result object:
   ```js
   targetPlanningVersion: canAccessModule_(user, "TARGETS") && mfTargetPlanningReady_() ? 1 : 0,
   ```
   Ensure that the target mapper returns each complete target object, including its `planJson` and `updatedAt` fields, only for authorized TARGETS users. The verified snapshot already does this. Do not expose those fields to users without the TARGETS module permission.
5. Run `setupMyFamilyTargetPlanning` once as the project owner. It appends one header named `planJson` to Targets only if missing. It does not alter existing rows or contributions. Verify it succeeded; if your code has a schema registry, optionally append `"planJson"` to its Targets column list so future setup recognizes it.
6. Deploy a new version to the existing Apps Script web-app deployment; retain the current deployment URL. Verify with synthetic data in a copied test spreadsheet before using the live family records.
7. Refresh MyFamily. The target screen should say funding and completion plans are shared. Edit a goal, check the contribution total remains unchanged, and verify another authorized account can see the saved plan. Device-only plans are not automatically uploaded; reopen Edit plan and explicitly save to share.

If the backend has not been updated, the frontend still supports existing target creation and contributions plus device-only milestone planning. Financial target fields remain read-only in the editor. This is intentional to avoid misleading edits or overwriting financial data.
