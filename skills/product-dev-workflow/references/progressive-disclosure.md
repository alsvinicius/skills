# Progressive disclosure (`/disclosure-review`)

A project accumulates artifacts: requirements, journeys, decisions, tasks, reviews, revisions. An agent that has to open files to find out what they contain will read too much, or the wrong thing. Progressive disclosure means every artifact is reachable through a cheap summary first, and the full content is read only when the summary says it is needed.

## The reading ladder

Agents read top-down and stop at the first level that answers the question.

| Level | Resource | Cost | Answers |
|---|---|---|---|
| 0 | `AGENTS.md` product workflow section | a few lines | Where are the artifacts, and what is the rule? |
| 1 | `docs/README.md` (the documentation map) | one screen | Which folder holds what? |
| 2 | The folder index (`README.md` at the root of each artifact folder) | one screen per folder | Which file in this folder, and is it relevant? |
| 3 | The file's header: title, `Summary`, `Read when`, status, revision | first ~12 lines | Is this file the one, and is it current? |
| 4 | One section of the file, found by heading or stable ID | the section | The detail itself |
| 5 | The whole file | the file | Only when the task needs all of it |

Rules for the agent (also stated in the `AGENTS.md` section template):

- Start at level 0 or 1; never open a file you have not seen described in an index or a link.
- Use `grep` or a heading search for a stable ID (`REQ-012`, `TASK-007`, `DEC-004`) and read that section, not the file.
- Read the plan task, not the plan: for a task, read its row in `docs/planning/task-status.json`, then only its section in the plan and the sources it links.
- Never read a whole folder. Read its index, then the files the index points to.
- If an index entry is missing, stale or too vague to decide, fix the index in the same step (the summary costs one line; guessing costs a file).

## Resources the project must provide

1. **A folder index at the root of every artifact folder** (`docs/product/`, `docs/domain/`, `docs/engineering/`, `docs/planning/`, `docs/adr/`, `docs/reviews/`, `docs/autodecisions/`, `docs/revisions/`, `docs/harness/`, `docs/prototypes/`, each Diátaxis axis, and any other folder the workflow created). It is `README.md`, so it renders on forge sites, and it follows the [folder index template](../assets/templates/folder-index.md): one line per file, with a link, a summary of at most 140 characters, a `Read when` hint, the status and the ID range or subject it covers. The index must list every file in the folder, and nothing that is not there.
2. **A file header on every artifact**: `Summary` (one or two sentences) and `Read when` (the situations that need this file), next to the existing status and revision fields. The index line is a copy of these two fields; the file is the authority.
3. **Stable section anchors**: one heading per ID (`## REQ-012 — Title`), so an agent can read one item. Never merge several IDs under one heading.
4. **A documentation map** in `docs/README.md` that names each folder in one line.
5. **Machine-readable state where a program can answer for the agent**: `docs/planning/task-status.json` for task status ([portal](portal.md)), so no agent parses prose to learn what is done.
6. **A deterministic check** that the indexes are complete, headers carry the two fields, and no file exceeds the project's size limit ([check script](../assets/scripts/check-artifacts.py); wire it through the project's single entry point, see [deterministic enforcement](deterministic-enforcement.md)).

## Keeping it current

The index is part of the change, not a follow-up. Every step that creates, renames, splits, retires or substantially rewrites a file updates, in the same step: the file header, the folder index line, and `docs/README.md` if a folder appeared. A split leaves a short overview whose index lines point to the parts. A retired file stays listed as `retired` with a pointer to its replacement.

## The review (`/disclosure-review`)

Run it when asked, at the end of each phase in `/execute`, in `/reconcile`, and in `/upgrade` (capability C24). It is read-only until the user approves the fixes, except for mechanical index lines and header fields, which are always safe to add.

1. **Run the check script** and take its findings as the starting list: missing indexes, unlisted files, listed files that do not exist, missing `Summary` or `Read when`, oversized files, tasks missing from `task-status.json`.
2. **Walk the ladder as a new agent would.** For three real questions drawn from the plan (a task to implement, a requirement to change, a decision to revisit), start at level 0 and record which files you opened and whether an index line would have let you skip any. Every avoidable open is a finding.
3. **Judge the summaries** the script cannot: a summary that restates the title, a `Read when` that fits every situation, an index line that hides a changed status. Rewrite them.
4. **Find the heavy files.** List files over the size limit and files that mix subjects; propose splits per [shared documentation rules](documentation-and-repo-rules.md). Split only with approval, keeping IDs and updating inbound links.
5. **Check the guidance itself.** `AGENTS.md`, the agent definitions (validator, documenter, reviewer, executor) and the task template must carry the reading rules above; add the missing lines narrowly.
6. **Record the result**: fix what is safe, list the rest in workflow state under *Pending downstream updates*, and add a revision entry when an artifact's content changed. Report counts (files checked, index lines added, summaries rewritten, files proposed for splitting) and the next action.

Completion: the check script passes, the three walk-through questions each resolved by reading no more than the index line plus one section, and every finding is fixed, approved for later, or declined by the user.
