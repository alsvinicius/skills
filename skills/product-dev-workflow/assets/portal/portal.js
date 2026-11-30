"use strict";
// Product workflow portal client. Read-only: renders /api/state, polls for changes.

const I18N = {
  en: {
    skip: "Skip to tasks", progress: "Progress", tasks: "Tasks", search: "Search", position: "Where we are",
    attention: "Needs attention", records: "Records", artifacts: "Artifacts", close: "Close", evidence: "Evidence",
    all: "All", of: "of", tasksWord: "tasks", noTasks: "No tasks found in docs/planning. Create the implementation plan first.",
    noMatch: "No task matches the filter.", live: "live", stale: "disconnected, retrying",
    noState: "No workflow state file found. The portal only shows the plan until the workflow records its state.",
    step: "Step", activity: "Activity", next: "Next action", recommended: "Recommended next step", lastAction: "Last action",
    scope: "Scope", autopilot: "Autopilot", updated: "Updated", baseline: "Reconciled baseline", testing: "Testing approach", review: "Code review",
    status: { done: "done", "in-progress": "in progress", partial: "partial", blocked: "blocked", deferred: "deferred", skipped: "skipped", retired: "retired", todo: "to do", unknown: "no status" },
    pulse: { adr: "ADRs", reviews: "Reviews", autodecisions: "Autodecisions", revisionRounds: "Revision rounds" },
    fields: { description: "Description", sources: "Sources", dependencies: "Dependencies", ready: "Definition of Ready", bdd: "BDD scenarios", validation: "Validation", stop: "Stop condition", done: "Definition of Done", expected: "Expected results", docs: "Affected documentation" },
    file: "Defined in", statusFrom: "Status read from",
    srcNames: { "workflow-state": "workflow state", plan: "the plan", none: "nowhere" },
    w: {
      noTable: "No task has a recorded status. Add the task status table to the workflow state (run /upgrade, capability C22).",
      titleDrift: (w) => `${w.task}: title differs between the plan ("${w.plan}") and the workflow state ("${w.state}").`,
      stateOnly: (w) => `${w.task} appears in the workflow state but not in the plan.`,
      noStatus: (n) => `${n} task(s) have no recorded status.`,
    },
    unitDone: "completed", unitOpen: "open",
  },
  pt: {
    skip: "Ir para as tarefas", progress: "Progresso", tasks: "Tarefas", search: "Buscar", position: "Onde estamos",
    attention: "Pede atenção", records: "Registros", artifacts: "Artefatos", close: "Fechar", evidence: "Evidência",
    all: "Todas", of: "de", tasksWord: "tarefas", noTasks: "Nenhuma tarefa encontrada em docs/planning. Crie o plano de implementação primeiro.",
    noMatch: "Nenhuma tarefa corresponde ao filtro.", live: "ao vivo", stale: "desconectado, tentando de novo",
    noState: "Arquivo de estado do workflow não encontrado. O portal mostra só o plano até o workflow registrar o estado.",
    step: "Etapa", activity: "Atividade", next: "Próxima ação", recommended: "Próximo passo recomendado", lastAction: "Última ação",
    scope: "Escopo", autopilot: "Autopilot", updated: "Atualizado", baseline: "Baseline reconciliado", testing: "Abordagem de testes", review: "Code review",
    status: { done: "concluída", "in-progress": "em andamento", partial: "parcial", blocked: "bloqueada", deferred: "adiada", skipped: "pulada", retired: "retirada", todo: "a fazer", unknown: "sem estado" },
    pulse: { adr: "ADRs", reviews: "Revisões", autodecisions: "Autodecisões", revisionRounds: "Rodadas de revisão" },
    fields: { description: "Descrição", sources: "Fontes", dependencies: "Dependências", ready: "Definition of Ready", bdd: "Cenários BDD", validation: "Validação", stop: "Parar e reportar se", done: "Definition of Done", expected: "Resultados esperados", docs: "Documentação afetada" },
    file: "Definida em", statusFrom: "Estado lido de",
    srcNames: { "workflow-state": "estado do workflow", plan: "plano", none: "lugar nenhum" },
    w: {
      noTable: "Nenhuma tarefa tem estado registrado. Adicione a tabela de estado das tarefas ao estado do workflow (rode /upgrade, capacidade C22).",
      titleDrift: (w) => `${w.task}: o título difere entre o plano ("${w.plan}") e o estado do workflow ("${w.state}").`,
      stateOnly: (w) => `${w.task} aparece no estado do workflow mas não no plano.`,
      noStatus: (n) => `${n} tarefa(s) sem estado registrado.`,
    },
    unitDone: "concluídas", unitOpen: "em aberto",
  },
};

const GLYPH = { done: "✓", "in-progress": "▶", partial: "◐", blocked: "✕", deferred: "»", skipped: "↷", retired: "–", todo: "○", unknown: "?" };
const ORDER = ["done", "in-progress", "partial", "blocked", "deferred", "skipped", "retired", "todo", "unknown"];
const THEMES = ["chalk", "graphite", "workshop"];

const $ = (id) => document.getElementById(id);
const ui = { data: null, signature: null, filter: "all", query: "", lang: "en", openTask: null };

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v == null) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const t = () => I18N[ui.lang];

function pickLanguage(data) {
  const declared = (data && data.facts && data.facts.language) || "";
  if (/portugu|pt-?br/i.test(declared)) return "pt";
  if (declared) return /english|inglês|ingles|^en/i.test(declared) ? "en" : (navigator.language || "en").startsWith("pt") ? "pt" : "en";
  return (navigator.language || "en").startsWith("pt") ? "pt" : "en";
}

function applyStaticText() {
  document.documentElement.lang = ui.lang === "pt" ? "pt-BR" : "en";
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t()[el.dataset.i18n]; });
}

// ---- theme (optional persistence: storage may be unavailable)
function loadTheme() {
  const asked = new URLSearchParams(location.search).get("theme");
  if (THEMES.includes(asked)) return asked;
  try { const v = localStorage.getItem("portal-theme"); if (THEMES.includes(v)) return v; } catch (_) { /* ignore */ }
  return "chalk";
}
function setTheme(name) {
  document.body.dataset.theme = name;
  try { localStorage.setItem("portal-theme", name); } catch (_) { /* ignore */ }
  renderThemes();
}
function renderThemes() {
  const box = $("themes");
  box.replaceChildren(...THEMES.map((n) => h("button", { class: "id-key", type: "button", "aria-pressed": String(document.body.dataset.theme === n), onclick: () => setTheme(n) }, n)));
}

// ---- rendering
const statusLabel = (s) => t().status[s] || s;
const badge = (s) => h("span", { class: `badge badge--${s}` }, GLYPH[s], " ", statusLabel(s));

function renderGauge(d) {
  const total = d.tasks.length, done = d.counts.done || 0;
  $("done").textContent = done;
  $("total").textContent = total;
  const open = ["todo", "in-progress", "partial", "blocked"].reduce((n, s) => n + (d.counts[s] || 0), 0);
  const unknown = d.counts.unknown || 0;
  $("gauge-note").textContent = total ? [`${done} ${t().unitDone}`, `${open} ${t().unitOpen}`, unknown ? `${unknown} ${t().status.unknown}` : ""].filter(Boolean).join(" · ") : "—";

  const groups = new Map();
  d.tasks.forEach((k) => { const key = k.phase || "—"; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(k); });
  $("scale").replaceChildren(...[...groups].map(([phase, list]) =>
    h("div", { class: "scale__group" },
      h("span", { class: "scale__label" }, phase.split(/\s[—–-]\s/)[0]),
      h("div", { class: "scale__ticks" }, list.map((k) =>
        h("button", { class: `tick tick--${k.status}`, type: "button", title: `${k.id} · ${k.title} · ${statusLabel(k.status)}`, "aria-label": `${k.id}, ${k.title}, ${statusLabel(k.status)}`, onclick: () => openDetail(k.id) }))))));

  $("legend").replaceChildren(...ORDER.filter((s) => d.counts[s]).map((s) =>
    h("li", {}, h("span", { "aria-hidden": "true" }, GLYPH[s]), `${statusLabel(s)} `, h("strong", {}, d.counts[s]))));
}

function renderFilters(d) {
  const make = (key, label, n) => h("button", { class: "id-key", type: "button", "aria-pressed": String(ui.filter === key), onclick: () => { ui.filter = key; renderFilters(d); renderPhases(d); } }, label, h("span", { class: "n" }, n));
  $("filters").replaceChildren(make("all", t().all, d.tasks.length), ...ORDER.filter((s) => d.counts[s]).map((s) => make(s, statusLabel(s), d.counts[s])));
}

function visible(k) {
  if (ui.filter !== "all" && k.status !== ui.filter) return false;
  const q = ui.query.trim().toLowerCase();
  return !q || `${k.id} ${k.title} ${k.phase}`.toLowerCase().includes(q);
}

function renderPhases(d) {
  const box = $("phases");
  if (!d.tasks.length) { box.replaceChildren(h("p", { class: "empty id-well" }, t().noTasks)); return; }
  const groups = new Map();
  d.tasks.forEach((k) => { const key = k.phase || "—"; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(k); });
  const sections = [];
  for (const [phase, list] of groups) {
    const shown = list.filter(visible);
    if (!shown.length) continue;
    const done = list.filter((k) => k.status === "done").length;
    const bar = h("div", { class: "phase__bar", "aria-hidden": "true" }, h("i", {}));
    bar.firstChild.style.width = `${(done / list.length) * 100}%`;
    sections.push(h("section", { class: "phase", "aria-label": phase },
      h("div", { class: "phase__head" }, h("h3", {}, phase), h("span", { class: "id-metadata" }, `${done} ${t().of} ${list.length}`)),
      bar,
      h("div", { class: "rows id-module" }, shown.map((k) =>
        h("button", { class: "row", type: "button", onclick: () => openDetail(k.id) },
          h("span", { class: "row__id" }, k.id),
          h("span", { class: "row__title" }, k.title || "—", k.evidence ? h("span", { class: "row__sub" }, k.evidence.slice(0, 140) + (k.evidence.length > 140 ? "…" : "")) : null),
          badge(k.status))))));
  }
  box.replaceChildren(...(sections.length ? sections : [h("p", { class: "empty id-well" }, t().noMatch)]));
}

function renderFacts(d) {
  const f = d.facts, rows = [["step", "step"], ["activity", "activity"], ["next_action", "next"], ["recommended", "recommended"], ["last_action", "lastAction"], ["scope", "scope"], ["autopilot", "autopilot"], ["testing", "testing"], ["code_review", "review"], ["baseline", "baseline"], ["updated", "updated"]];
  const nodes = rows.filter(([k]) => f[k]).map(([k, label]) => h("div", {}, h("dt", {}, t()[label]), h("dd", {}, f[k])));
  $("facts").replaceChildren(...(nodes.length ? nodes : [h("p", { class: "id-metadata" }, t().noState)]));
}

function renderWarnings(d) {
  const msgs = [];
  const drift = d.warnings.filter((w) => w.kind === "title-drift");
  d.warnings.forEach((w) => {
    if (w.kind === "no-status-table") msgs.push(t().w.noTable);
    else if (w.kind === "state-only") msgs.push(t().w.stateOnly(w));
  });
  drift.forEach((w) => msgs.push(t().w.titleDrift(w)));
  const noStatus = d.tasks.filter((k) => k.status === "unknown").length;
  if (noStatus && noStatus < d.tasks.length) msgs.push(t().w.noStatus(noStatus));
  $("warn-box").hidden = !msgs.length;
  $("warns").replaceChildren(...msgs.map((m) => h("li", {}, m)));
}

function renderPulse(d) {
  const p = d.pulse;
  $("pulse").replaceChildren(...["adr", "reviews", "autodecisions", "revisionRounds"].map((k) => h("div", {}, h("dt", {}, t().pulse[k]), h("dd", {}, p[k] ?? 0))));
}

function renderArtifacts(d) {
  const a = d.artifacts;
  $("art-box").hidden = !a;
  if (!a) return;
  const col = (re) => a.header.findIndex((x) => re.test(x));
  const iStatus = col(/status|estado/i), iRev = col(/revision|revisão|revisao/i);
  $("arts").replaceChildren(...a.rows.map((r) => h("li", {}, h("span", {}, r[0]), h("span", { class: "id-metadata" }, [iRev > 0 ? `r${r[iRev]}` : "", iStatus > 0 ? r[iStatus].split(/[\s;,(]/)[0] : ""].filter(Boolean).join(" · ")))));
}

function openDetail(id) {
  const k = ui.data && ui.data.tasks.find((x) => x.id === id);
  if (!k) return;
  ui.openTask = id;
  $("d-meta").textContent = `${k.id} · ${k.phase || "—"}`;
  $("d-title").textContent = k.title || k.id;
  $("d-status").className = `badge badge--${k.status}`;
  $("d-status").replaceChildren(`${GLYPH[k.status]} ${statusLabel(k.status)}`, ` · ${t().statusFrom} ${t().srcNames[k.statusSource]}`);
  $("d-evidence-box").hidden = !k.evidence;
  $("d-evidence").textContent = k.evidence;
  const rows = Object.entries(t().fields).filter(([key]) => k.fields[key]).map(([key, label]) => h("div", {}, h("dt", {}, label), h("dd", {}, k.fields[key])));
  rows.push(h("div", {}, h("dt", {}, t().file), h("dd", {}, h("code", {}, k.file))));
  $("d-fields").replaceChildren(...rows);
  if (!$("detail").open) $("detail").showModal();
}

function render(d) {
  ui.data = d;
  ui.lang = pickLanguage(d);
  applyStaticText();
  $("project").textContent = d.project.name;
  $("folder").textContent = d.project.state || d.project.folder;
  document.title = `${d.project.name} · portal`;
  renderGauge(d); renderFilters(d); renderPhases(d); renderFacts(d); renderWarnings(d); renderPulse(d); renderArtifacts(d);
  if ($("detail").open && ui.openTask) openDetail(ui.openTask);
}

function setLive(ok) {
  const el = $("live");
  el.dataset.state = ok ? "live" : "stale";
  el.textContent = ok ? t().live : t().stale;
}

async function poll() {
  try {
    const res = await fetch("/api/state", { cache: "no-store" });
    const d = await res.json();
    if (!res.ok || d.error) throw new Error(d.error || res.status);
    setLive(true);
    if (d.signature !== ui.signature) { ui.signature = d.signature; render(d); }
  } catch (_) {
    setLive(false);
  }
}

document.body.dataset.theme = loadTheme();
renderThemes();
$("q").addEventListener("input", (e) => { ui.query = e.target.value; if (ui.data) renderPhases(ui.data); });
$("d-close").addEventListener("click", () => $("detail").close());
$("detail").addEventListener("close", () => { ui.openTask = null; });
$("detail").addEventListener("click", (e) => { if (e.target === $("detail")) $("detail").close(); });
poll();
setInterval(poll, 4000);
