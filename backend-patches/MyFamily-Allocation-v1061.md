# MyFamily 1.0.61 backend – deployed 28 December 2026
- Shared targets capability 7; accepts plan schema 6, with a confirmed historicalSpent value and up to 12 allocation history records. Stored in the existing Targets.planJson field. No sheet migration or expense/contribution entry is made by the allocator.
- Validates recorded contributions >= historicalSpent >= sum of phase spending (cent tolerance); changes to the historical total require confirmEarlierSpending=true. Older plan-schema writes cannot overwrite a newer plan. Target amount correction cannot reduce contributions below confirmed earlier expenditure.
- Older plans derive historical amount only from existing allocations on upgrade; no unassigned contribution is automatically classified as spent.
- Progress history and existing project links are retained. Linked register payments are displayed separately from earlier historical expenditure.
- The session policy uses 1440 minutes for desktop and mobile; older session settings are normalized to 1440 minutes. Existing seven-day absolute session cap and optional strict-close rule are retained.
- The active Apps Script deployment was updated in place to deployment version 59. Source stored in Apps Script project history, not in the public repository.
