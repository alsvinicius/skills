# [Product] — Technical definition

- Summary: architecture, stack, constraints and DEC-IDs, each decision linked to its ADR
- Read when: choosing or changing a technical approach
- Status: draft
- Revision: 1
- Revision history: [link to the entry in docs/revisions/vN/tech.md]
- Updated: [date]
- Sources and revisions: [actual links, source revisions, or conversation evidence]
- Related artifacts: [workflow state and relevant artifacts]
- Language: [language used by the user for this workflow]

## Constraints and preferences
[Confirmed constraints, preferences, capacity, budget ceiling, unknowns. Cost detail lives in the cost model when material.]

## Architecture and project boundaries
[Components, responsibilities, actual/proposed subprojects, MVP/future scope.]

## Data, interfaces, and integrations
[Ownership, lifecycle, contracts, failure behavior, dependencies.]

## Security and quality requirements
[Access, privacy, compliance, reliability, accessibility; performance and observability only when material; confirmed targets only.]

## Development and verification
Testing approach: [test-first (TDD) / tests-with-code / explicitly deferred; DEC and ADR link, user answer and date]
[Toolchain, workflow, testing strategy, known commands or pending decisions.]

Code style baseline: [link to docs/engineering/code-style.md, or the user's explicit deferral]

## Delivery and operations
[CI/CD, hosting, deployment, recovery, mandatory files; observability when material.]
Cost model: [link to docs/engineering/cost-model.md, or "not material" with reason]

## Decisions and rationale
One summary per decision; the authoritative record is its own ADR file in `docs/adr/`.

### DEC-001 — [Decision]
- ADR: [link to docs/adr/ADR-0001-slug.md]
- Status: [proposed / confirmed, as in the ADR]
- Sources: [REQ/JRN IDs]
- One-line summary: [decision]
- MVP implementation and future extension: [scope]

## Scope coverage
| Requirement / journey | Approach / decisions | MVP or future | Gaps |
|---|---|---|---|

## Confirmed decisions, assumptions, and open questions
[Separate facts from assumptions. Resolve or retire each thread; use TBD only when the user explicitly deferred it, with source/owner, affected IDs, impact, and revisit point.]
