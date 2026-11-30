# Product workflow state

- Product / repository: [actual destination]
- Updated: [date]
- Revision history: [docs/revisions/README.md and current vN]
- Language used by the user for this workflow: [language]
- Last reconciled revision: [commit or equivalent the artifacts were last verified against, with date; or not yet recorded]
- Current step: [step]
- Requested scope: [selected step or authorized end-to-end workflow]
- Brownfield scope mode: [as-is / change / rebuild, with the source of the decision; or not applicable]
- Current activity: [interview / drafting / reconciliation / handoff]
- Last completed action: [action and saved artifact revision]
- Next action: [specific question batch or document operation]
- Recommended next workflow step: [next command/step, or the blocking work needed first]
- Testing approach: [test-first (TDD) / tests-with-code / deferred, with source and date; or not yet asked]; red commits: [yes / no / deferred / n/a]
- Autopilot: [off / on, the user's instruction and date; link to docs/autodecisions/README.md. This field is the switch: re-read it before every task]
- Code review policy: [docs/harness/code-review.md and the review level in force, or not adopted / deferred]; latest review: [CRV ID per active task, or none]
- MVP test boundary: [included tasks, deferred-from-mvp tasks, how it will be tested, or not defined]
- MVP implementation progress: [active task, completed task IDs/evidence, validation results, blockers, or not started]
- Full execution progress: [phase, completed tasks/evidence, blockers, or not started]

## Interview checkpoint

- Completed topics: [topics and links to authoritative answers/IDs]
- Pending questions: [exact unanswered questions and why they matter]
- Checkpoint saved: [timestamp with timezone]
- Interrupted or pending writes: [remaining work or none; do not list unsaved work as completed]

## Artifacts
| Artifact | Actual path | Revision | Status | Source revisions | Blockers |
|---|---|---|---|---|---|
| Brownfield assessment | [link or not applicable] | [revision] | [draft / ready / needs-review / not applicable] | [repository and documentation revisions] | [questions or none] |
| PRD | [link] | [revision] | draft | [sources] | [questions or none] |
| Domain model (DDD) | [docs/domain/README.md] | [revision] | draft | [sources] | [questions or none] |
| Journeys | [link] | [revision] | draft | [sources] | [questions or none] |
| Technical definition | [link] | [revision] | draft | [sources] | [questions or none] |
| Code style baseline | [docs/engineering/code-style.md or deferral] | [revision] | draft | [sources] | [questions or none] |
| Implementation plan | [link] | [revision] | draft | [sources] | [questions or none] |
| MVP implementation | [repository paths / task IDs] | [code revision or commit if known] | not-started | [plan revision] | [blockers or none] |

## Task status
Read by the project portal ([portal](../../references/portal.md)); keep it current in the step that changes a task. Status: `todo`, `in-progress`, `partial`, `blocked`, `deferred`, `skipped`, `retired`, `done`. Titles come from the plan.

| Task | Title | Status | Evidence |
|---|---|---|---|
| [TASK-NNN] | [title as in the plan] | [todo] | [one-line validation record, or the reason for blocked/partial/skipped] |

## Capabilities applied
Compared against [the registry](../../references/capabilities.md); maintained by `/upgrade`.

| ID | Status (present / partial / missing / not applicable / declined / pending) | Evidence or reason | Date |
|---|---|---|---|
| [Cnn] | [status] | [path or reason] | [date] |

## Project indexes and optional parts
| Item | Actual path | Status |
|---|---|---|
| Diátaxis index and four axis folders | [docs/diataxis/] | [created / reconciled] |
| ADR index | [docs/adr/README.md] | [created] |
| Prototypes | [docs/prototypes/README.md or n/a] | [not applicable (no frontend) / suggested / approved / declined / created] |
| Harness | [docs/harness/README.md or n/a] | [suggested / approved / declined / created] |
| Enforcement checks, entry point, and hooks | [docs/harness/enforcement.md or n/a] | [not planned / planned / created / activated / declined] |
| Agents (validator, documenter, reviewer, executor) | [paths] | [not created / created] |
| Code review policy and records | [docs/harness/code-review.md, docs/reviews/README.md, or n/a] | [not adopted / created] |
| Diagrams (single draw.io file) | [docs/diagrams/architecture.drawio and README.md, or n/a] | [tool available / install suggested / fallback chosen / created] |
| AGENTS.md / CLAUDE.md workflow rule | [paths] | [present / repaired / missing / user opted out, with source] |
| Project portal | [docs/portal/README.md and the portal version, or n/a] | [created / refreshed / declined] |
| Revisions index | [docs/revisions/README.md] | [current vN] |
| Autodecisions index | [docs/autodecisions/README.md or n/a] | [autopilot off / on] |

## Confirmed decisions and sources
[Links to authoritative artifact sections/IDs; keep facts without an artifact home here temporarily. Approval only if explicitly given.]

## Assumptions and thread dispositions
[For each thread: resolved with source, retired with reason, or explicitly deferred by the user as TBD with owner/source, affected IDs, impact, and revisit point. Do not list a merely nonblocking question as closed.]

## Deferred technical preferences
[Preference and source for technical interview.]

## Pending downstream updates
| Source change | Affected artifact / IDs | Reason | Required action or decision |
|---|---|---|---|

## Recommended next step
[Specific next action, handoff, or blocker.]
