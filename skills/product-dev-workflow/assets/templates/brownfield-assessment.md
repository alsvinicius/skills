# [Product] — Brownfield assessment

- Summary: observed facts, inferences and open questions about the existing product
- Read when: starting from an existing repository
- Status: draft
- Revision: 1
- Revision history: [link to the entry in docs/revisions/vN/product.md]
- Updated: [date]
- Repository and source revision: [actual repository and commit/revision, or unavailable]
- Scope mode: [as-is / change / rebuild, and the user decision or request that set it]
- Sources and revisions: [versioned docs, existing artifacts, and inspected code paths]
- Related artifacts: [workflow state and generated product artifacts]
- Language: [language used by the user for this workflow]

## Product and repository boundaries
[Product purpose as documented or inferred; actual project roots and evidence for boundaries.]

## Evidence inventory
### EVD-001 — [Concise finding]
- Classification: [observed / inferred / confirmed / open]
- Finding: [concise description; separate observed behavior from intended behavior]
- Source: [repository path and line/section, revision, or conversation decision]
- Confidence and limitations: [what the evidence supports and does not establish]
- Related IDs: [other EVD, REQ, JRN, DEC, or TASK IDs]

## Existing capabilities and user flows
| Capability or flow | Status | Evidence | Actors, triggers, outcomes, rules, exceptions |
|---|---|---|---|
| [capability] | [as-built (confirmed) / gap (change requested) / pending (confirmed unfinished work) / open] | [EVD IDs] | [supported by sources; label inferences; desired behaviour stays unconfirmed until decided] |

Only `gap` and `pending` rows admit implementation tasks (see [planning](../../references/planning.md#task-admission-for-existing-products)).

## Systems, data, integrations, and constraints
[Only facts supported by repository evidence; link each material finding to EVD IDs. Do not include secret values or personal data.]

## Conflicts, gaps, and product questions
| ID | Conflict, gap, or question | Evidence | Affected IDs/artifacts | Decision or next action |
|---|---|---|---|---|

## Confirmed product intent
[User-confirmed goals, scope, change/retirement decisions, and sources. Keep separate from observed legacy behavior.]

## Generated artifact traceability
| Artifact | Actual path | Revision/status | Assessment evidence and source revisions | Open blockers |
|---|---|---|---|---|
| PRD | [path] | [revision/status] | [EVD IDs and repository revision] | [blockers or none] |
| Journeys | [path] | [revision/status] | [EVD/REQ IDs and source revisions] | [blockers or none] |
| Technical definition | [path] | [revision/status] | [EVD/REQ/JRN IDs and source revisions] | [blockers or none] |
| Implementation plan | [path] | [revision/status] | [REQ/JRN/DEC IDs and source revisions] | [blockers or none] |

## Assumptions and thread dispositions
[For each thread: resolved with source, retired with reason, or explicitly deferred by the user as TBD with owner/source, affected IDs, impact, and revisit point. Keep unconfirmed inference visibly provisional.]
