# [Product / subproject] — Code style baseline

- Summary: per-language style rules (STY-IDs) and the tooling that enforces them
- Read when: writing or reviewing code
- Status: draft
- Revision: 1
- Revision history: [link to the entry in docs/revisions/vN/tech.md]
- Updated: [date]
- Sources and revisions: [existing configs, technical definition revision, user answers]
- Related artifacts: [technical definition, ADR, implementation plan, harness validation guide]
- Language: [language used by the user for this workflow]
- Scope: [language and subproject this baseline covers]
- Decision: [DEC-nnn and link to the ADR]

## Tooling
| Concern | Tool and config file | Command | Source |
|---|---|---|---|
| Formatting | [tool, path] | [known command or "to be discovered: how"] | [existing config / user / recommendation] |
| Linting and static checks | [tool, path] | [command] | [source] |
| Types | [tool, path or n/a] | [command] | [source] |
| Editor settings | [.editorconfig path] | n/a | [source] |

## Rules
Only rules that tools do not already enforce.

| ID | Rule | Rationale | Enforcement |
|---|---|---|---|
| STY-001 | [naming / structure / errors / logging / comments / tests / commits] | [why] | [tool, review, or none] |

## Exceptions and known drift
[Legacy code that does not conform, accepted exceptions, and the task or decision that handles them.]

## Open questions
[Pending toolchain choices with owner/source, affected IDs, impact, and revisit point.]
