# Product workflow portal

A read-only, local view of this project's workflow: tasks by phase and status, the current step and next action, records, and artifacts. It reads the Markdown in `docs/` on every request, so the documents stay the single source of truth. Installed and refreshed by the `product-dev-workflow` skill.

## Run

```sh
python3 docs/portal/server.py            # http://127.0.0.1:4780/
python3 docs/portal/server.py --port 4801
PRODUCT_PORTAL_PORT=4801 python3 docs/portal/server.py
python3 docs/portal/server.py --json     # print the snapshot and exit
```

Requires Python 3 and no packages (tested with Python 3.12). It listens on `127.0.0.1` only and never writes files. Pick a theme with the keys in the page or `?theme=chalk|graphite|workshop`.

## Where the data comes from

- Tasks: `TASK-NNN — Title` headings under `docs/planning/`.
- Status: the *Task status* table in `docs/product/workflow-state.md`. Tasks missing from it show `no status`.
- Header, artifacts and counts: workflow state, `docs/adr/`, `docs/reviews/`, `docs/autodecisions/`, `docs/revisions/`.

Do not edit these files by hand to change what the portal shows; edit the workflow artifacts.
