# Product workflow portal

Summary: a static, read-only page that renders `docs/planning/task-status.json`: tasks by phase and status, the current step and next action. Installed and refreshed by the `product-dev-workflow` skill.
Read when: you want to see task progress in a browser.

## Open it

```sh
python3 -m http.server --directory docs     # then open http://localhost:8000/portal/
```

Any static server works. The page re-reads the JSON every few seconds. Opened straight from disk (`file://`), the browser blocks reading the JSON, so the page asks you to choose `task-status.json` and renders it once, without auto-refresh. Use `?data=<url>` for a JSON in another place and `?theme=chalk|graphite|workshop` for a theme.

## Where the data comes from

Only `docs/planning/task-status.json`. The agents update it whenever a task changes status; do not edit it to change the portal, edit the workflow artifacts. Descriptions, acceptance criteria and evidence detail stay in the plan, which each task links to.
