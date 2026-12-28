# MyFamily detailed target planning (FE v1.0.92 / BE v1.0.55)

The extension adds a single `planJson` column to Targets. It preserves the existing target ID, creation metadata, status and all Contributions; savings are still calculated from Contributions. The authenticated write validates module permission, creator/admin authority, revision conflicts, dates, budgets, progress and status. Plans from older clients cannot overwrite newer detailed plans.

For a future installation from a clean v1.0.54 backend:

1. Back up the live Apps Script and spreadsheet. Add the functions in MyFamily-Target-Planning.gs once; do not replace the complete live Code.gs with an older snapshot.
2. Add `case "updateTargetPlan": return mfUpdateTargetPlan_(user, payload);` inside the existing authenticated switch.
3. Add `targetPlanningVersion: canAccessModule_(user, "TARGETS") && mfTargetPlanningSupported_() ? 2 : 0,` to the authenticated bootstrap result. Return the target rows unchanged, with planJson and updatedAt, only to users with TARGETS access.
4. Append `"planJson"` to the Targets schema registry. The helper adds that column under lock on the first authorized update; alternatively run setupMyFamilyTargetPlanning once.
5. Deploy a new version to the existing web-app deployment without changing access settings or URL. Confirm the version and test in a copied spreadsheet first.

Never send existing family data to the public GitHub repository. The extension contains only generic source.
