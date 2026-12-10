# Project portal and task status (`/portal`)

Task status lives in one machine-readable file, `docs/planning/task-status.json`. The portal is a static HTML page that renders that file in the browser: tasks by phase and status, the current step and next action, and links to the documentation. It has no server of its own and stores nothing.

## What the skill does

| When | Action |
|---|---|
| Workflow state is first created in a project (see [Checkpoint and resume](../SKILL.md#checkpoint-and-resume-across-sessions)) | Create `task-status.json` from the template, copy the static portal into the project and record both in workflow state. Mention it in one line; do not ask for approval, since it only adds files under `docs/`. If the user declines the portal, record `declined` and never offer it again; the JSON stays, because agents depend on it. |
| `/portal` requested, or "open the portal" | Copy the portal if absent, refresh it if outdated (below), validate the JSON, then give the user the two ways to open it. |
| Any step that changes a task's status | Update that task's entry in `task-status.json` in the same step (below). |
| `/upgrade` | Capabilities C22 and C23. |

## The JSON (the contract)

Start from [the template](../assets/templates/task-status.json). Fields:

| Field | Meaning |
|---|---|
| `schema` | Always `1`. |
| `updated` | Date of the last change to any task. |
| `project` | `name`, `language` (`en` or `pt-BR`; it selects the portal language), `currentStep`, `nextAction`, `autopilot`. Copies of the workflow state header, refreshed whenever the workflow state changes. |
| `tasks[]` | One entry per `TASK-NNN` in the plan, in plan order. |
| `tasks[].id`, `title`, `phase` | Identity as written in the plan. The plan stays the home of the description, acceptance criteria and DoD; do not copy them here. |
| `tasks[].status` | `todo`, `in-progress`, `partial`, `blocked`, `deferred` (for example deferred from the MVP), `skipped`, `retired`, `done`. |
| `tasks[].evidence` | One line: the validation record for `done`, the reason for `blocked`, `partial`, `deferred` or `skipped`. Required for `done`. |
| `tasks[].dependsOn` | Task IDs, copied from the plan. |
| `tasks[].plan` | Path of the file that defines the task, relative to the JSON file, with an anchor. This is what lets an agent open one section instead of the plan. |
| `tasks[].updated` | Date of the task's last status change. |

Rules:

- Update the entry in the step that changes the task ([MVP implementation](mvp-implementation.md), [full execution](full-execution.md)): `in-progress` when started, `done` only when the Definition of Done evidence exists, `blocked` or `partial` with the reason in `evidence`. Edit the file with a JSON-aware tool or rewrite it whole, and keep it valid.
- Never guess. A task whose status the evidence does not state stays `todo`; during `/upgrade` ask about uncertain ones.
- Workflow state keeps the narrative (current step, progress, blockers) and links to this file. It does not carry a status table; there is one home for status.
- Agents read status from this file, not from prose: `grep` or a JSON query for one `id` is enough.
- Validate with [the check script](../assets/scripts/check-artifacts.py): it confirms the JSON is valid and that its task IDs match the `TASK-NNN` headings in `docs/planning/`.

## Initialise the portal

1. Copy `assets/portal/` to `docs/portal/` in the project, or to the project's documentation root if `docs/` is not used (record the actual path; the page expects `../planning/task-status.json` and `../README.md`, and accepts `?data=<url>` for another location). Copy these files only: `index.html`, `portal.css`, `portal.js`, `instrument-tokens.css`, `instrument-components.css`, `README.md`.
2. Never overwrite local edits. If `docs/portal/` exists, compare the files by diff against the skill's copies; offer the refresh and apply it only for files the user has not changed.
3. Add the portal and `task-status.json` rows to workflow state's *Project indexes and optional parts* table.
4. List `docs/portal/README.md` in `docs/README.md` as a project record (tooling, not Diátaxis), and `task-status.json` in the `docs/planning/` index. Do not add the portal to `project-gallery.json`, a `Makefile`, or CI unless the user asks.
5. Check it: run the check script; open the page over HTTP once if a browser is at hand.

## Opening it

- **Any static server, no code of ours:** `python3 -m http.server --directory docs` (or any equivalent), then open `http://localhost:8000/portal/`. The page re-reads the JSON every few seconds, so it follows the agents' updates.
- **Straight from disk (`file://`):** browsers block a page from reading sibling files, so the page shows a file chooser (or drop zone) for `task-status.json`. It then renders that file once, without auto-refresh.

The skill never leaves a server running unasked; start one only when the user asks to see the portal, in the background, and report the URL and how to stop it.

## Needs-attention list

The page reports, without changing anything: an unknown status value, a task marked `done` without evidence, and a `dependsOn` that points to a missing task. The check script additionally reports tasks missing from the JSON or from the plan. Treat each as a reconciliation item.

## Visual design

The interface follows the *instrument design* direction (matte frame, raised keys, recessed wells, a dark readout with a segmented task scale; Chalk, Graphite and Workshop themes through `?theme=` or the theme keys). `instrument-tokens.css` and `instrument-components.css` are copies of that direction's shared tokens and constructions; `portal.css` adds the layout. Keep informative text at 12 px or larger, and pair every status colour with a glyph and a word.

## Completion

`task-status.json` exists, is valid and lists every plan task; the portal files exist in the project (unless declined) and match this skill's copies; workflow state records both; the user knows how to open the page. Report what was added.
