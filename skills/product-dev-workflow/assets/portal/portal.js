"use strict";
// Product workflow portal. Static and read-only: renders task-status.json in the browser.
// No server of its own: it fetches the JSON next to the plan, or reads a file the user chooses.

const I18N = {
  en: {
    skip: "Skip to tasks", progress: "Progress", tasks: "Tasks", search: "Search", position: "Where we are",
    attention: "Needs attention", docs: "Documentation", close: "Close", evidence: "Evidence",
    all: "All", of: "of", noTasks: "task-status.json has no tasks yet. Create the implementation plan first.",
    noMatch: "No task matches the filter.", live: "live", stale: "file unreadable, retrying",
    step: "Step", next: "Next action", autopilot: "Autopilot", updated: "Updated",
    status: { done: "done", "in-progress": "in progress", partial: "partial", blocked: "blocked", deferred: "deferred", skipped: "skipped", retired: "retired", todo: "to do", unknown: "no status" },
    plan: "Defined in", dependsOn: "Depends on", docIndex: "Documentation map", planIndex: "Planning index",
    loadTitle: "Open the task status file", loadDrop: "Choose or drop task-status.json here",
    loadServe: "Or serve the docs folder with any static server (for example python3 -m http.server --directory docs) and open /portal/.",
    loadWhy: "The browser blocked reading the file automatically. This happens when the page is opened straight from disk, or when the file is missing. It looked for:",
    fromFile: "loaded from a chosen file (no auto-refresh)",
    w: {
      badStatus: (w) => `${w.id}: unknown status "${w.value}".`,
      badDep: (w) => `${w.id}: depends on ${w.dep}, which is not in the file.`,
      noEvidence: (w) => `${w.id}: marked done without evidence.`,
      badFile: "The file is not a valid task-status.json (schema 1).",
    },
    unitDone: "completed", unitOpen: "open",
  },
  pt: {
    skip: "Ir para as tarefas", progress: "Progresso", tasks: "Tarefas", search: "Buscar", position: "Onde estamos",
    attention: "Pede atenção", docs: "Documentação", close: "Fechar", evidence: "Evidência",
    all: "Todas", of: "de", noTasks: "task-status.json ainda não tem tarefas. Crie o plano de implementação primeiro.",
    noMatch: "Nenhuma tarefa corresponde ao filtro.", live: "ao vivo", stale: "arquivo ilegível, tentando de novo",
    step: "Etapa", next: "Próxima ação", autopilot: "Autopilot", updated: "Atualizado",
    status: { done: "concluída", "in-progress": "em andamento", partial: "parcial", blocked: "bloqueada", deferred: "adiada", skipped: "pulada", retired: "retirada", todo: "a fazer", unknown: "sem estado" },
    plan: "Definida em", dependsOn: "Depende de", docIndex: "Mapa da documentação", planIndex: "Índice do planejamento",
    loadTitle: "Abra o arquivo de estado das tarefas", loadDrop: "Escolha ou solte o task-status.json aqui",
    loadServe: "Ou sirva a pasta docs com qualquer servidor estático (por exemplo python3 -m http.server --directory docs) e abra /portal/.",
    loadWhy: "O navegador bloqueou a leitura automática do arquivo. Isso acontece ao abrir a página direto do disco, ou quando o arquivo não existe. Procurei por:",
    fromFile: "carregado de um arquivo escolhido (sem atualização automática)",
    w: {
      badStatus: (w) => `${w.id}: estado desconhecido "${w.value}".`,
      badDep: (w) => `${w.id}: depende de ${w.dep}, que não está no arquivo.`,
      noEvidence: (w) => `${w.id}: marcada como concluída sem evidência.`,
      badFile: "O arquivo não é um task-status.json válido (schema 1).",
    },
    unitDone: "concluídas", unitOpen: "em aberto",
  },
};

const GLYPH = { done: "✓", "in-progress": "▶", partial: "◐", blocked: "✕", deferred: "»", skipped: "↷", retired: "–", todo: "○", unknown: "?" };
const ORDER = ["done", "in-progress", "partial", "blocked", "deferred", "skipped", "retired", "todo", "unknown"];
const THEMES = ["chalk", "graphite", "workshop"];

const $ = (id) => document.getElementById(id);
const ui = { data: null, signature: null, filter: "all", query: "", lang: "en", openTask: null, base: null, auto: true };
const DEFAULT_DATA = "../planning/task-status.json";
const KNOWN = new Set(Object.keys(I18N.en.status));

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
  const declared = (data && data.project && data.project.language) || "";
  if (/portugu|pt/i.test(declared)) return "pt";
  if (declared) return "en";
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


// Validate and enrich the raw JSON; never invents data.
function normalise(raw) {
  if (!raw || raw.schema !== 1 || !Array.isArray(raw.tasks)) return null;
  const ids = new Set(raw.tasks.map((k) => k.id));
  const warnings = [];
  const tasks = raw.tasks.filter((k) => k && k.id).map((k) => {
    let status = k.status;
    if (!KNOWN.has(status) || status === "unknown") { warnings.push({ kind: "badStatus", id: k.id, value: status }); status = "unknown"; }
    if (status === "done" && !String(k.evidence || "").trim()) warnings.push({ kind: "noEvidence", id: k.id });
    (k.dependsOn || []).forEach((dep) => { if (!ids.has(dep)) warnings.push({ kind: "badDep", id: k.id, dep }); });
    return { ...k, status, evidence: k.evidence || "", dependsOn: k.dependsOn || [], phase: k.phase || "" };
  });
  const counts = {};
  tasks.forEach((k) => { counts[k.status] = (counts[k.status] || 0) + 1; });
  return { project: raw.project || {}, updated: raw.updated, tasks, counts, warnings };
}

function renderFacts(d) {
  const p = d.project, rows = [["currentStep", "step"], ["nextAction", "next"], ["autopilot", "autopilot"]];
  const nodes = rows.filter(([k]) => p[k]).map(([k, label]) => h("div", {}, h("dt", {}, t()[label]), h("dd", {}, p[k])));
  if (d.updated) nodes.push(h("div", {}, h("dt", {}, t().updated), h("dd", {}, d.updated)));
  if (!ui.auto) nodes.push(h("p", { class: "id-metadata" }, t().fromFile));
  $("facts").replaceChildren(...nodes);
}

function renderWarnings(d) {
  const msgs = d.warnings.map((w) => t().w[w.kind](w));
  $("warn-box").hidden = !msgs.length;
  $("warns").replaceChildren(...msgs.map((m) => h("li", {}, m)));
}

function renderDocs() {
  const link = (label, rel) => h("li", {}, ui.base ? h("a", { href: new URL(rel, ui.base).href }, label) : label);
  $("doclinks").replaceChildren(link(t().docIndex, "../README.md"), link(t().planIndex, "README.md"));
}

function openDetail(id) {
  const k = ui.data && ui.data.tasks.find((x) => x.id === id);
  if (!k) return;
  ui.openTask = id;
  $("d-meta").textContent = `${k.id} · ${k.phase || "—"}`;
  $("d-title").textContent = k.title || k.id;
  $("d-status").className = `badge badge--${k.status}`;
  $("d-status").replaceChildren(`${GLYPH[k.status]} ${statusLabel(k.status)}`, k.updated ? ` · ${k.updated}` : "");
  $("d-evidence-box").hidden = !k.evidence;
  $("d-evidence").textContent = k.evidence;
  const rows = [];
  if (k.dependsOn.length) rows.push(h("div", {}, h("dt", {}, t().dependsOn), h("dd", {}, k.dependsOn.join(", "))));
  if (k.plan) {
    const href = ui.base ? new URL(k.plan, ui.base).href : null;
    rows.push(h("div", {}, h("dt", {}, t().plan), h("dd", {}, href ? h("a", { href }, h("code", {}, k.plan)) : h("code", {}, k.plan))));
  }
  $("d-fields").replaceChildren(...rows);
  if (!$("detail").open) $("detail").showModal();
}

function render(d) {
  ui.data = d;
  ui.lang = pickLanguage(d);
  applyStaticText();
  $("loader").hidden = true;
  const name = d.project.name || "Product workflow";
  $("project").textContent = name;
  $("folder").textContent = "task-status.json";
  document.title = `${name} · portal`;
  renderGauge(d); renderFilters(d); renderPhases(d); renderFacts(d); renderWarnings(d); renderDocs();
  if ($("detail").open && ui.openTask) openDetail(ui.openTask);
}

function setLive(state) {
  const el = $("live");
  el.dataset.state = state ? "live" : "stale";
  el.textContent = state ? t().live : t().stale;
  el.hidden = !ui.auto && state;
}

function showLoader(url) {
  ui.lang = pickLanguage(null);
  applyStaticText();
  $("loader-why").textContent = t().loadWhy;
  $("loader-path").textContent = url;
  $("loader").hidden = false;
}

function accept(text, base) {
  let raw;
  try { raw = JSON.parse(text); } catch (_) { raw = null; }
  const d = normalise(raw);
  if (!d) { alert_(t().w.badFile); return false; }
  ui.base = base;
  render(d);
  return true;
}
function alert_(msg) { $("loader-why").textContent = msg; $("loader").hidden = false; }

async function poll() {
  if (!ui.auto) return;
  const url = new URLSearchParams(location.search).get("data") || DEFAULT_DATA;
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    const text = await res.text();
    setLive(true);
    if (text !== ui.signature) { ui.signature = text; if (!accept(text, new URL(url, location.href))) setLive(false); }
  } catch (_) {
    if (!ui.data) showLoader(url);
    setLive(false);
  }
}

function useFile(file) {
  if (!file) return;
  file.text().then((text) => { ui.auto = false; ui.signature = null; accept(text, null); setLive(true); });
}

document.body.dataset.theme = loadTheme();
renderThemes();
$("q").addEventListener("input", (e) => { ui.query = e.target.value; if (ui.data) renderPhases(ui.data); });
$("d-close").addEventListener("click", () => $("detail").close());
$("detail").addEventListener("close", () => { ui.openTask = null; });
$("detail").addEventListener("click", (e) => { if (e.target === $("detail")) $("detail").close(); });
$("file").addEventListener("change", (e) => useFile(e.target.files[0]));
const drop = $("drop");
["dragenter", "dragover"].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.dataset.over = "true"; }));
["dragleave", "drop"].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.dataset.over = "false"; }));
drop.addEventListener("drop", (e) => useFile(e.dataTransfer.files[0]));
poll();
setInterval(poll, 4000);
