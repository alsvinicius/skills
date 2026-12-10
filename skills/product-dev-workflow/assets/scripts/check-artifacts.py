#!/usr/bin/env python3
"""Structural check of a product-workflow project's artifacts (standard library only).

Checks, without judging content:
  * every folder under docs/ that holds Markdown has a README.md index;
  * the index lists every sibling file and every subfolder, and links nothing that is missing;
  * every non-index Markdown file carries `Summary:` and `Read when:` in its first 25 lines;
  * docs/planning/task-status.json is valid and matches the TASK-NNN headings in docs/planning;
  * optionally, no file is longer than --max-lines (no default: the limit is the project's choice).

Usage: python3 check-artifacts.py [--root PROJECT_ROOT] [--docs docs] [--max-lines N]
Exit code 0 when clean, 1 when there are findings, 2 on usage errors.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

STATUSES = {"todo", "in-progress", "partial", "blocked", "deferred", "skipped", "retired", "done"}
SKIP_DIRS = {"portal", "node_modules", ".git"}
LINK = re.compile(r"\]\(([^)#\s]+)(?:#[^)]*)?\)")
TASK_HEADING = re.compile(r"^#{2,6}\s+\**(TASK-\d+)\b", re.M)


def md_dirs(docs: Path):
    for d in [docs, *sorted(p for p in docs.rglob("*") if p.is_dir())]:
        if any(part in SKIP_DIRS or part.startswith(".") for part in d.relative_to(docs).parts):
            continue
        yield d


def check_indexes(docs: Path, root: Path, max_lines: int | None) -> list[str]:
    out: list[str] = []
    rel = lambda p: p.relative_to(root)
    for d in md_dirs(docs):
        files = sorted(p for p in d.glob("*.md") if p.name != "README.md")
        subdirs = sorted(p for p in d.iterdir() if p.is_dir() and p.name not in SKIP_DIRS and not p.name.startswith("."))
        subdirs = [s for s in subdirs if any(s.rglob("*.md"))]
        index = d / "README.md"
        if not files and not subdirs and not index.exists():
            continue
        if not index.is_file():
            out.append(f"missing index: {rel(d)}/README.md")
            continue
        text = index.read_text(encoding="utf-8", errors="replace")
        linked = {(d / m.group(1)).resolve() for m in LINK.finditer(text) if "://" not in m.group(1)}
        for f in files:
            if f.resolve() not in linked:
                out.append(f"not listed in {rel(index)}: {f.name}")
        for s in subdirs:
            if not any(t == s.resolve() or s.resolve() in t.parents for t in linked):
                out.append(f"subfolder not listed in {rel(index)}: {s.name}/")
        for m in LINK.finditer(text):
            target = m.group(1)
            if "://" in target or target.startswith("mailto:"):
                continue
            if not (d / target).resolve().exists():
                out.append(f"broken link in {rel(index)}: {target}")
        for f in files:
            lines = f.read_text(encoding="utf-8", errors="replace").splitlines()
            head = "\n".join(lines[:25]).lower()
            for field in ("summary:", "read when:"):
                if field not in head:
                    out.append(f"missing `{field[:-1].title()}` header in first 25 lines: {rel(f)}")
            if max_lines and len(lines) > max_lines:
                out.append(f"over {max_lines} lines ({len(lines)}): {rel(f)}")
    return out


def check_tasks(docs: Path, root: Path) -> list[str]:
    out: list[str] = []
    path = docs / "planning" / "task-status.json"
    plan_ids: set[str] = set()
    planning = docs / "planning"
    if planning.is_dir():
        for f in planning.rglob("*.md"):
            plan_ids |= set(TASK_HEADING.findall(f.read_text(encoding="utf-8", errors="replace")))
    if not path.is_file():
        if plan_ids:
            out.append(f"missing {path.relative_to(root)} ({len(plan_ids)} tasks in the plan)")
        return out
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return [f"invalid JSON in {path.relative_to(root)}: {exc}"]
    if data.get("schema") != 1:
        out.append("task-status.json: schema must be 1")
    tasks = data.get("tasks")
    if not isinstance(tasks, list):
        return out + ["task-status.json: `tasks` must be a list"]
    ids: list[str] = []
    for i, t in enumerate(tasks):
        tid = t.get("id", f"#{i}") if isinstance(t, dict) else f"#{i}"
        if not isinstance(t, dict) or not re.fullmatch(r"TASK-\d+", str(t.get("id", ""))):
            out.append(f"task-status.json: entry {i} has no valid id")
            continue
        ids.append(tid)
        if t.get("status") not in STATUSES:
            out.append(f"{tid}: status must be one of {sorted(STATUSES)}, got {t.get('status')!r}")
        if not str(t.get("title", "")).strip():
            out.append(f"{tid}: empty title")
        if t.get("status") == "done" and not str(t.get("evidence", "")).strip():
            out.append(f"{tid}: status done without evidence")
    for dup in {i for i in ids if ids.count(i) > 1}:
        out.append(f"{dup}: duplicated in task-status.json")
    known = set(ids)
    for t in tasks:
        if isinstance(t, dict):
            for dep in t.get("dependsOn", []) or []:
                if dep not in known:
                    out.append(f"{t.get('id')}: dependsOn {dep} is not in task-status.json")
    for missing in sorted(plan_ids - known):
        out.append(f"{missing}: in the plan but not in task-status.json")
    for extra in sorted(known - plan_ids) if plan_ids else []:
        out.append(f"{extra}: in task-status.json but not in the plan")
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=".", help="project root (default: current directory)")
    ap.add_argument("--docs", default="docs", help="documentation root relative to the project root")
    ap.add_argument("--max-lines", type=int, help="fail on files longer than this; unset means no limit")
    args = ap.parse_args()
    root = Path(args.root).resolve()
    docs = root / args.docs
    if not docs.is_dir():
        print(f"error: {docs} not found", file=sys.stderr)
        return 2
    findings = check_indexes(docs, root, args.max_lines) + check_tasks(docs, root)
    for f in findings:
        print(f)
    print(f"{len(findings)} finding(s)")
    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main())
