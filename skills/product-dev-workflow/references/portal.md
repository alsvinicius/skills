# Project portal (`/portal`)

A small, read-only web page that shows where a project stands: tasks by phase and status, the current step and next action, records (ADRs, reviews, autodecisions, revision rounds), and the artifacts table. It is started per project and reads that project's Markdown on every request, so the artifacts stay the single source of truth. It stores nothing of its own.

## What the skill does

| When | Action |
|---|---|
| Workflow state is first created in a project (see [Checkpoint and resume](../SKILL.md#checkpoint-and-resume-across-sessions)) | Copy the bundled portal into the project and record it in workflow state. Mention it in one line; do not ask for approval, since it only adds files under `docs/portal/`. If the user declines, record `declined` and never offer it again. |
| `/portal` requested, or "open the portal" | Copy it if absent, refresh it if outdated (below), then give the user the run command. |
| `/upgrade` | Capability C22. |
| Any step that changes a task's status | Update the task status table in workflow state (below). The portal shows nothing newer than that table. |

The skill never leaves a server running unasked. Start it only when the user asks to see it; run it in the background and report the URL and how to stop it.

## Initialise

1. Copy `assets/portal/` from this skill to `docs/portal/` in the project, or to the project's existing documentation root if `docs/` is not used (record the actual path). Copy these files only: `server.py`, `index.html`, `portal.css`, `portal.js`, `instrument-tokens.css`, `instrument-components.css`, `README.md`.
2. Never overwrite local edits. If `docs/portal/` exists, compare `PORTAL_VERSION` in `server.py` and the files by diff; offer the refresh and apply it only for files the user has not changed.
3. Add the portal row to workflow state's *Project indexes and optional parts* table, and create or repair the task status table.
4. Link `docs/portal/README.md` from the project's `docs/README.md` as a project record (it is tooling, not a Diátaxis document). Do not add the portal to `project-gallery.json`, a `Makefile`, or CI unless the user asks; those files are project-owned.
5. Check it: `python3 docs/portal/server.py --json` must print a snapshot without errors. Starting the server is optional.

Run: `python3 docs/portal/server.py` (add `--port N` or set `PRODUCT_PORTAL_PORT`; default 4780). It binds to `127.0.0.1` only, serves GET requests only, and needs Python 3 with no packages (tested with Python 3.12). Never put machine-specific paths in the copied files; the project root defaults to two levels above `server.py`, or pass `--root`.

## Task status table (the contract)

Task status needs one machine-readable home, and prose such as "TASK-001 to TASK-009 done" cannot be read reliably, so the portal shows `no status` rather than guessing. Keep this table in workflow state (the template has it):

```markdown
## Task status
| Task | Title | Status | Evidence |
|---|---|---|---|
| TASK-001 | Title as written in the plan | done | validation command or record, in one line |
```

- `Status` is one of `todo`, `in-progress`, `partial`, `blocked`, `deferred` (for example `deferred-from-mvp`), `skipped`, `retired`, `done`. The portal also understands the Portuguese equivalents (`a fazer`, `em andamento`, `parcial`, `bloqueada`, `adiada`, `pulada`, `retirada`, `concluída`) and a project's existing table is read as it is.
- The task title comes from the plan; the table title is only used to flag drift. Do not duplicate descriptions or acceptance criteria here.
- Update the row in the same step that changes the task ([MVP implementation](mvp-implementation.md), [full execution](full-execution.md)): `in-progress` when started, `done` only when the Definition of Done evidence exists, `blocked` or `partial` with the reason in `Evidence`.
- A plan may also carry a `Status:` field inside a task; the table wins when both exist.

## What the portal reads

| Source | Used for |
|---|---|
| `docs/planning/**/*.md`, headings `TASK-NNN — Title` at any level from `##` to `######` | Tasks, their phase (nearest `Fase`/`Phase` heading, or a `Fase N: TASK-… ` line in the main plan for split task files), and detail fields (description, sources, dependencies, DoR, DoD, BDD, validation, stop condition) |
| `docs/product/workflow-state.md` (or the first `workflow-state.md` under `docs/`) | Header facts (current step, activity, next action, autopilot, last action), the task status table, the artifacts table |
| `docs/adr/`, `docs/reviews/`, `docs/autodecisions/` (or the legacy `docs/autonomous-decisions/`), `docs/revisions/vN/` | Record counts |

Field labels are matched in English and Portuguese, with accents ignored. Anything the portal cannot find is omitted, never invented.

## Needs-attention list

The portal reports, without changing anything: no task has a recorded status (recommend `/upgrade`); a task whose title differs between the plan and workflow state; a task in workflow state that is missing from the plan; some tasks without status. Treat each as a reconciliation item, not a portal defect.

## Visual design

The interface follows the *instrument design* direction (matte frame, raised keys, recessed wells, a dark readout with a segmented task scale; Chalk, Graphite and Workshop themes through `?theme=` or the theme keys). `instrument-tokens.css` and `instrument-components.css` are copies of that direction's shared tokens and constructions; `portal.css` adds the layout. Keep informative text at 12 px or larger, and pair every status colour with a glyph and a word.

## Completion

The portal files exist in the project and match this skill's `PORTAL_VERSION`; workflow state records the portal and has the task status table; `server.py --json` runs; the user knows the run command. Report what was added and which tasks still have no status.
