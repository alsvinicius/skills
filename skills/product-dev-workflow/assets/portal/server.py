#!/usr/bin/env python3
"""Product workflow portal: a read-only, local progress view for one project.

It reads the project's Markdown artifacts on every request (the artifacts stay
the single source of truth) and serves a static page. No dependencies beyond the
Python 3 standard library. It binds to 127.0.0.1 only and never writes files.

Usage (from anywhere):
    python3 docs/portal/server.py [--root PROJECT_ROOT] [--port PORT]

The port comes from --port, then PRODUCT_PORTAL_PORT, then 4780.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import unicodedata
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PORTAL_VERSION = 1
HERE = Path(__file__).resolve().parent
STATIC = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/portal.css": ("portal.css", "text/css; charset=utf-8"),
    "/portal.js": ("portal.js", "text/javascript; charset=utf-8"),
    "/instrument-tokens.css": ("instrument-tokens.css", "text/css; charset=utf-8"),
    "/instrument-components.css": ("instrument-components.css", "text/css; charset=utf-8"),
}

# --------------------------------------------------------------------------- helpers


def fold(text: str) -> str:
    """Lower-case and strip accents so Portuguese and English compare equal."""
    text = unicodedata.normalize("NFKD", text)
    return "".join(c for c in text if not unicodedata.combining(c)).lower()


def clean(text: str) -> str:
    """Drop Markdown emphasis, code ticks and link syntax from a short value."""
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"[*_`]", "", text)
    return re.sub(r"\s+", " ", text).strip()


def read(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""


# Order matters: more specific phrases first. Values are matched on folded text.
STATUS_WORDS = [
    ("deferred", ["deferred", "adiada", "adiado", "postponed"]),
    ("skipped", ["pulada", "pulado", "skipped"]),
    ("retired", ["retirada", "retirado", "retired", "cancelada", "cancelado", "cancelled", "canceled", "descartada", "dropped"]),
    ("blocked", ["bloqueada", "bloqueado", "blocked"]),
    ("partial", ["parcial", "partial"]),
    ("in-progress", ["em andamento", "em progresso", "in progress", "in-progress", "doing", "ativa", "active", "wip"]),
    ("done", ["concluida", "concluido", "completa", "completo", "complete", "completed", "done", "implementada", "implementado", "finalizada", "feita", "pronta"]),
    ("todo", ["pendente", "nao iniciada", "nao iniciado", "not started", "not-started", "todo", "to do", "planejada", "planned", "aberta", "open", "backlog"]),
]


def normalise_status(value: str) -> str | None:
    folded = fold(clean(value))
    for status, words in STATUS_WORDS:
        for word in words:
            if re.search(r"(^|[^a-z])" + re.escape(word) + r"([^a-z]|$)", folded):
                return status
    return None


def split_row(line: str) -> list[str]:
    line = line.strip()
    if line.startswith("|"):
        line = line[1:]
    if line.endswith("|"):
        line = line[:-1]
    return [c.strip() for c in re.split(r"(?<!\\)\|", line)]


def tables(text: str) -> list[dict]:
    """Return Markdown tables as {header: [...], rows: [[...]]}."""
    result, lines, i = [], text.splitlines(), 0
    while i < len(lines):
        if lines[i].lstrip().startswith("|") and i + 1 < len(lines) and re.match(r"^\s*\|?\s*:?-{2,}", lines[i + 1]):
            header = split_row(lines[i])
            rows, i = [], i + 2
            while i < len(lines) and lines[i].lstrip().startswith("|"):
                rows.append(split_row(lines[i]))
                i += 1
            result.append({"header": header, "rows": rows})
        else:
            i += 1
    return result


# --------------------------------------------------------------------------- workflow state

FACT_KEYS = {
    "step": ["current step", "etapa atual", "passo atual", "step atual"],
    "activity": ["current activity", "atividade atual"],
    "scope": ["requested scope", "escopo solicitado"],
    "last_action": ["last completed action", "ultima acao concluida"],
    "next_action": ["next action", "proxima acao", "proxima acao recomendada", "proxima acao registrada", "proxima acao do usuario"],
    "recommended": ["recommended next workflow step", "recommended next step", "proximo passo recomendado"],
    "autopilot": ["autopilot", "modo autonomo"],
    "updated": ["updated", "atualizado"],
    "language": ["language used", "idioma"],
    "baseline": ["last reconciled revision", "ultima revisao reconciliada", "baseline reconciliado"],
    "mvp_progress": ["mvp implementation progress", "progresso do mvp", "progresso da implementacao"],
    "full_progress": ["full execution progress", "progresso da execucao completa"],
    "testing": ["testing approach", "abordagem de testes"],
    "code_review": ["code review policy", "politica de code review", "politica de revisao de codigo"],
}


def parse_state(text: str) -> dict:
    title = ""
    m = re.search(r"^#\s+(.+)$", text, re.M)
    if m:
        title = clean(m.group(1))
        title = re.sub(r"^(?:estado do workflow(?: de produto)?|(?:product )?workflow state)\s*[—–:-]\s*", "", title, flags=re.I)
    facts: dict[str, str] = {}
    for m in re.finditer(r"^[-*]\s+\**([^:*\n]{2,80}?)\**\s*:\s*\**\s*(.+)$", text, re.M):
        key, value = fold(clean(m.group(1))), clean(m.group(2))
        for name, aliases in FACT_KEYS.items():
            if name in facts:
                continue
            if any(key == a or key.startswith(a) for a in aliases):
                facts[name] = value
                break
    return {"title": title, "facts": facts}


def parse_state_status(text: str) -> dict[str, dict]:
    """TASK-ID -> {status, title, evidence} from any table whose rows start with a TASK id."""
    out: dict[str, dict] = {}
    for table in tables(text):
        header = [fold(clean(h)) for h in table["header"]]
        status_col = next((i for i, h in enumerate(header) if h in ("status", "estado", "situacao")), None)
        evidence_col = next((i for i, h in enumerate(header) if h.startswith(("evidence", "evidencia", "evidenc"))), None)
        title_col = next((i for i, h in enumerate(header) if h in ("title", "titulo", "tarefa title")), None)
        for row in table["rows"]:
            if not row:
                continue
            m = re.match(r"^\W*(TASK-\d+)\W*(.*)$", clean(row[0]))
            if not m:
                continue
            task_id, rest = m.group(1), m.group(2).strip(" —–-:")
            status, col = None, None
            if status_col is not None and status_col < len(row):
                status, col = normalise_status(row[status_col]), status_col
            if status is None:
                for i, cell in enumerate(row[1:], 1):
                    status = normalise_status(cell)
                    if status:
                        col = i
                        break
            title = rest
            if not title and title_col is not None and title_col < len(row):
                title = clean(row[title_col])
            evidence = ""
            if evidence_col is not None and evidence_col < len(row):
                evidence = clean(row[evidence_col])
            elif col is not None and col + 1 < len(row):
                evidence = clean(row[col + 1])
            if task_id not in out or (out[task_id]["status"] is None and status):
                out[task_id] = {"status": status, "title": title, "evidence": evidence, "raw": clean(row[col]) if col is not None else ""}
    return out


# --------------------------------------------------------------------------- plan

TASK_HEADING = re.compile(r"^(#{2,6})\s+\**(TASK-\d+)\**\s*(?:[—–:-]\s*)?(.*)$")
PHASE_HEADING = re.compile(r"^(#{2,6})\s+(?:\d+\.\s*)?((?:fase|phase)\s*\d+.*)$", re.I)
FIELDS = {
    "description": ["description", "descricao"],
    "sources": ["sources", "fontes"],
    "dependencies": ["dependencies", "dependencias"],
    "ready": ["definition of ready", "dor"],
    "bdd": ["bdd scenarios", "bdd"],
    "validation": ["validation", "validacao"],
    "stop": ["stop condition", "parar e reportar se", "stop"],
    "done": ["definition of done", "dod"],
    "expected": ["expected results", "resultados esperados"],
    "docs": ["affected documentation", "documentacao afetada"],
    "status": ["status", "estado"],
}


def field_name(label: str) -> str | None:
    label = fold(clean(label))
    for name, aliases in FIELDS.items():
        if label in aliases or any(label.startswith(a + " ") or label.startswith(a + "(") for a in aliases):
            return name
    return None


def parse_plan_file(path: Path, root: Path) -> list[dict]:
    lines = read(path).splitlines()
    tasks: list[dict] = []
    phase = ""
    current: dict | None = None
    last_field: str | None = None
    in_code = False
    for line in lines:
        if line.lstrip().startswith("```"):
            in_code = not in_code
        if in_code:
            continue
        pm = PHASE_HEADING.match(line)
        if pm:
            phase = clean(pm.group(2))
            current = None
            continue
        tm = TASK_HEADING.match(line)
        if tm:
            title = clean(tm.group(3))
            current = {"id": tm.group(2), "title": title, "phase": phase, "fields": {}, "file": str(path.relative_to(root))}
            tasks.append(current)
            last_field = None
            continue
        if re.match(r"^#{1,6}\s", line):
            current = None if re.match(r"^#{1,3}\s", line) else current
            if current is None:
                continue
        if current is None:
            continue
        fm = re.match(r"^\s*[-*]\s+\**([^:*]{2,60}?)\**\s*:\s*\**\s*(.*)$", line)
        if fm:
            name = field_name(fm.group(1))
            last_field = name
            if name and name not in current["fields"]:
                current["fields"][name] = fm.group(2).strip()
            elif name:
                last_field = None
        elif last_field and line.strip() and line.startswith(("  ", "\t")):
            current["fields"][last_field] += "\n" + line.strip()
        else:
            last_field = None
    return tasks


def parse_plan(root: Path) -> list[dict]:
    planning = root / "docs" / "planning"
    files = sorted(planning.rglob("*.md")) if planning.is_dir() else []
    # The main plan first so its phases win over split task files.
    files.sort(key=lambda p: (p.name != "implementation-plan.md", str(p)))
    seen: dict[str, dict] = {}
    for f in files:
        for task in parse_plan_file(f, root):
            if task["id"] not in seen:
                seen[task["id"]] = task
            else:  # keep the richer definition, but fill a missing phase
                old = seen[task["id"]]
                if not old["phase"] and task["phase"]:
                    old["phase"] = task["phase"]
                if len(task["fields"]) > len(old["fields"]):
                    task["phase"] = old["phase"] or task["phase"]
                    seen[task["id"]] = task
    # Phase from "Fase N: TASK-..." lines in the main plan, for split task files.
    plan = read(planning / "implementation-plan.md")
    for m in re.finditer(r"((?:Fase|Phase)\s*\d+)[^\n:]*:\s*([^\n]+)", plan):
        for rng in re.finditer(r"TASK-(\d+)(?:\s*(?:[–—-]|a|to)\s*(?:TASK-)?(\d+))?", m.group(2)):
            lo, hi = int(rng.group(1)), int(rng.group(2) or rng.group(1))
            for n in range(lo, min(hi, lo + 200) + 1):
                t = seen.get(f"TASK-{n:03d}")
                if t and not t["phase"]:
                    t["phase"] = m.group(1)
    return sorted(seen.values(), key=lambda t: int(t["id"].split("-")[1]))


# --------------------------------------------------------------------------- project snapshot


def count_files(folder: Path, skip=("README.md",)) -> int:
    if not folder.is_dir():
        return 0
    return sum(1 for p in folder.rglob("*.md") if p.name not in skip)


def find_state(root: Path) -> Path | None:
    for rel in ("docs/product/workflow-state.md", "docs/workflow-state.md", "workflow-state.md"):
        if (root / rel).is_file():
            return root / rel
    hits = sorted(root.glob("docs/**/workflow-state.md"), key=lambda p: len(p.parts))
    return hits[0] if hits else None


def artifacts_table(text: str) -> dict | None:
    for table in tables(text):
        header = [fold(clean(h)) for h in table["header"]]
        if header and header[0] in ("artifact", "artefato") and len(header) >= 3:
            return {"header": [clean(h) for h in table["header"]], "rows": [[clean(c) for c in r] for r in table["rows"]]}
    return None


def capabilities(text: str) -> list[dict]:
    out = []
    for table in tables(text):
        header = [fold(clean(h)) for h in table["header"]]
        if header and header[0] == "id" and any(h.startswith(("status", "estado")) for h in header):
            for row in table["rows"]:
                if row and re.match(r"^C\d+$", clean(row[0])):
                    out.append({"id": clean(row[0]), "status": clean(row[1]) if len(row) > 1 else ""})
    return out


def stems(text: str) -> set[str]:
    return {w[:4] for w in re.findall(r"[a-z0-9]{4,}", fold(text))}


def titles_differ(a: str, b: str) -> bool:
    """True when two task titles share too few word stems to be the same task."""
    sa, sb = stems(a), stems(b)
    if not sa or not sb:
        return False
    return len(sa & sb) / min(len(sa), len(sb)) < 0.6


def snapshot(root: Path) -> dict:
    state_path = find_state(root)
    state_text = read(state_path) if state_path else ""
    state = parse_state(state_text)
    status_map = parse_state_status(state_text)
    plan = parse_plan(root)
    warnings: list[dict] = []
    tasks = []
    plan_ids = {t["id"] for t in plan}
    for t in plan:
        fields = t["fields"]
        st = status_map.get(t["id"])
        status, source, evidence = "unknown", "none", ""
        if st and st["status"]:
            status, source, evidence = st["status"], "workflow-state", st["evidence"]
        elif fields.get("status") and normalise_status(fields["status"]):
            status, source = normalise_status(fields["status"]), "plan"
        if st and st["title"] and t["title"] and titles_differ(st["title"], t["title"]):
            warnings.append({"kind": "title-drift", "task": t["id"], "state": st["title"], "plan": t["title"]})
        tasks.append({
            "id": t["id"], "title": t["title"], "phase": t["phase"], "status": status,
            "statusSource": source, "evidence": evidence, "file": t["file"],
            "fields": {k: v for k, v in fields.items() if k != "status"},
        })
    for task_id in status_map:
        if task_id not in plan_ids:
            warnings.append({"kind": "state-only", "task": task_id, "state": status_map[task_id]["title"]})
    unknown = [t["id"] for t in tasks if t["status"] == "unknown"]
    if tasks and len(unknown) == len(tasks):
        warnings.append({"kind": "no-status-table"})
    counts: dict[str, int] = {}
    for t in tasks:
        counts[t["status"]] = counts.get(t["status"], 0) + 1
    sources = [p for p in [state_path] if p]
    sources += sorted((root / "docs" / "planning").rglob("*.md")) if (root / "docs" / "planning").is_dir() else []
    adr, reviews = root / "docs" / "adr", root / "docs" / "reviews"
    decisions = root / "docs" / "autodecisions"
    if not decisions.is_dir():
        decisions = root / "docs" / "autonomous-decisions"
    versions = sorted(p.name for p in (root / "docs" / "revisions").glob("v*") if p.is_dir()) if (root / "docs" / "revisions").is_dir() else []
    pulse = {"adr": count_files(adr), "reviews": count_files(reviews),
             "autodecisions": count_files(decisions), "revisionRounds": len(versions),
             "latestRevision": versions[-1] if versions else None}
    signature = hashlib.sha1(("|".join(f"{p}:{p.stat().st_mtime_ns}" for p in sources) + json.dumps(pulse)).encode()).hexdigest()[:12]
    return {
        "portalVersion": PORTAL_VERSION,
        "signature": signature,
        "project": {"name": state["title"] or root.name, "folder": root.name, "hasState": bool(state_path),
                    "state": str(state_path.relative_to(root)) if state_path else None},
        "facts": state["facts"],
        "tasks": tasks,
        "counts": counts,
        "warnings": warnings,
        "artifacts": artifacts_table(state_text),
        "capabilities": capabilities(state_text),
        "pulse": pulse,
    }


# --------------------------------------------------------------------------- server


def make_handler(root: Path):
    class Handler(BaseHTTPRequestHandler):
        server_version = "ProductPortal/1"

        def log_message(self, fmt, *args):  # quiet
            pass

        def send(self, code: int, body: bytes, ctype: str):
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self'; script-src 'self'")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):  # noqa: N802
            path = self.path.split("?", 1)[0]
            if path == "/api/state":
                try:
                    body = json.dumps(snapshot(root), ensure_ascii=False).encode()
                    return self.send(200, body, "application/json; charset=utf-8")
                except Exception as exc:  # never crash the portal on odd Markdown
                    body = json.dumps({"error": f"{type(exc).__name__}: {exc}"}).encode()
                    return self.send(500, body, "application/json; charset=utf-8")
            if path == "/favicon.ico":
                self.send_response(204)
                self.end_headers()
                return
            if path in STATIC:
                name, ctype = STATIC[path]
                f = HERE / name
                if f.is_file():
                    return self.send(200, f.read_bytes(), ctype)
            self.send(404, b"not found", "text/plain; charset=utf-8")

        def do_POST(self):  # noqa: N802 - read-only
            self.send(405, b"read-only", "text/plain; charset=utf-8")

    return Handler


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", help="project root (default: two levels above this file)")
    ap.add_argument("--port", type=int, help="port (default: PRODUCT_PORTAL_PORT or 4780)")
    ap.add_argument("--json", action="store_true", help="print the snapshot as JSON and exit")
    args = ap.parse_args()
    root = Path(args.root).resolve() if args.root else HERE.parent.parent
    if not root.is_dir():
        print(f"error: project root not found: {root}", file=sys.stderr)
        return 2
    if args.json:
        print(json.dumps(snapshot(root), ensure_ascii=False, indent=2))
        return 0
    port = args.port or int(os.environ.get("PRODUCT_PORTAL_PORT", "4780"))
    try:
        httpd = ThreadingHTTPServer(("127.0.0.1", port), make_handler(root))
    except OSError as exc:
        print(f"error: cannot bind 127.0.0.1:{port}: {exc}. Pass --port or set PRODUCT_PORTAL_PORT.", file=sys.stderr)
        return 1
    print(f"Product portal for {root.name}: http://127.0.0.1:{port}/  (Ctrl+C to stop)")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
