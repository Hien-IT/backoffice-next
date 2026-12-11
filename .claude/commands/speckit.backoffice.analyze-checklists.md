---
description: Add the checklist quality pass to /speckit.analyze (Backoffice rule)
---


<!-- Extension: backoffice -->
<!-- Config: .specify/extensions/backoffice/ -->
# Checklist quality pass for /speckit.analyze

Runs as the `before_analyze` hook of the `backoffice` extension. Apply it in the `/speckit.analyze` run that follows: run this pass after the core detection passes, put its findings in the main findings table, and add the report lines at the end of this file.

## Analyze Checklists (Quality & Consistency)

If `FEATURE_DIR/checklists/` directory exists, perform quality analysis:

1. **Load all checklist files** from `FEATURE_DIR/checklists/`

2. **For each checklist item**, analyze:
   - **Requirement mapping**: Does it validate a requirement from spec.md?
   - **Ambiguity**: Contains vague criteria (fast, good, secure) without measurement?
   - **Testability**: Can this item be objectively verified?
   - **Duplication**: Same validation exists in other checklists?
   - **Orphan detection**: References components/features not in spec/plan?

3. **Cross-artifact alignment checks**:
   - Compare acceptance criteria from spec user stories with checklist validation items
   - Identify requirements marked MUST/CRITICAL lacking checklist validation
   - Flag non-functional requirements (security, performance) without quality gates

4. **Add findings** using same severity model as other detection passes:
   - **CRITICAL**: Security/data integrity validation missing for critical requirement
   - **HIGH**: Ambiguous or untestable validation item, duplicate validation across checklists
   - **MEDIUM**: Minor alignment issues, checklist validates undefined feature
   - **LOW**: Wording improvements, optional validation suggestions

5. **Integrate into findings table** (not separate checklist status table):
   - Category: "Checklist Quality"
   - Use standard ID/Severity/Location/Summary/Recommendation format
   - Example: `CQ1 | Checklist Quality | HIGH | checklists/security.md:L15 | Validation item "system is secure" is untestable | Add measurable criteria (e.g., "all endpoints require authentication")`


## Report additions

Under the findings table add:

**Checklist Analysis:** (if checklists exist)

(Checklist quality findings are integrated into the main findings table above with Category = "Checklist Quality". If no checklists directory exists, report: "No checklists found. Consider running `/speckit.checklist` to validate requirements quality.")

In the metrics add:

- Checklist Quality Issues Count (if checklists exist)