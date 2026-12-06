// Immy. Italian UI, no network calls except the static files of this site.
import {
  CARDS, EXPR_LABEL, METHOD, METRICS,
  analyze, dirLabel, formatValue, longDate, metricById, samplesOf, series, sleepEfficiency,
} from "./summary.js";
import { zipStore } from "./zip.js";

const ORDER_KEY = "immy.cardOrder";
const DIARY_KEY = "immy.diary";
const MODE_KEY = "immy.mode";
const KEY_KEY = "immy.key";
const RANGE_KEY = "immy.range";

const state = {
  mode: "demo",
  dataset: null,
  demo: null,
  enc: null,
  reorder: false,
  range: 30,
  order: CARDS.slice(),
  search: "",
  error: "",
  banner: "",
};

const app = document.getElementById("app");

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
  }[ch]));
}

function loadOrder() {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem(ORDER_KEY) || "[]"); } catch { saved = []; }
  const known = new Set(CARDS);
  const order = (Array.isArray(saved) ? saved : []).filter((id) => known.has(id));
  for (const id of CARDS) if (!order.includes(id)) order.push(id);
  return order;
}

function diaryMap() {
  try {
    const parsed = JSON.parse(localStorage.getItem(DIARY_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function b64ToBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function bytesToB64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function parseRoute() {
  const hash = location.hash || "#/";
  if (hash.startsWith("#/m/")) return { name: "metric", id: decodeURIComponent(hash.slice(4)) };
  if (hash === "#/cerca") return { name: "search" };
  if (hash === "#/fonti") return { name: "fonti" };
  if (hash === "#/diario") return { name: "home", focus: "diary" };
  return { name: "home" };
}

function report() {
  return state.dataset ? analyze(state.dataset) : null;
}

function icon(name) {
  if (name === "share") {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v11"/><path d="M8 7l4-4 4 4"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>`;
  }
  if (name === "search") {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/></svg>`;
}

function face(expr) {
  const label = EXPR_LABEL[expr] || "";
  return `<div class="avatar" data-expr="${esc(expr)}">${faceSVG(expr, label)}</div>`;
}

function faceSVG(expr, label) {
  return `<svg class="face" viewBox="0 0 200 200" role="img" aria-label="Espressione: ${esc(label)}">
    <defs><clipPath id="immyHead"><circle cx="100" cy="104" r="96"/></clipPath></defs>
    <g clip-path="url(#immyHead)">
      <circle cx="100" cy="104" r="96" class="skin"/>
      <ellipse class="hair" cx="100" cy="28" rx="112" ry="54"/>
      <path class="fringe" d="M24 86 Q52 70 78 84 Q100 94 122 82 Q150 68 176 88 Q148 78 100 90 Q52 78 24 86Z"/>
    </g>
    ${eyes(expr)}${brows(expr)}${blush(expr)}${mouth(expr)}${sparkles(expr)}
  </svg>`;
}

function eyes(expr) {
  if (expr === "insufficiente") {
    return `<circle class="pupil" cx="74" cy="112" r="5"/><circle class="pupil" cx="126" cy="112" r="5"/>`;
  }
  const squint = expr === "stanco";
  const ry = squint ? 7 : 16;
  const cy = squint ? 116 : 110;
  const eye = (cx) => `<ellipse class="sclera" cx="${cx}" cy="${cy}" rx="14" ry="${ry}"/>
    <circle class="pupil" cx="${cx}" cy="${cy + 2}" r="${squint ? 4.2 : 6}"/>
    <circle class="glint" cx="${cx - 3.5}" cy="${cy - 4}" r="2.2"/>`;
  return eye(74) + eye(126);
}

function brows(expr) {
  const common = `class="brow" fill="none" stroke-width="2.6" stroke-linecap="round"`;
  if (expr === "insufficiente") return "";
  if (expr === "giu") return `<path ${common} d="M58 98 Q72 90 88 100"/><path ${common} d="M112 100 Q128 90 142 98"/>`;
  if (expr === "stanco") return `<path ${common} d="M58 106 Q74 104 88 110"/><path ${common} d="M112 110 Q126 104 142 106"/>`;
  if (expr === "raggiante") return `<path ${common} d="M56 90 Q74 80 90 88"/><path ${common} d="M110 88 Q126 80 144 90"/>`;
  const y = expr === "bene" ? 92 : 96;
  return `<path ${common} d="M58 ${y + 4} Q74 ${y - 2} 88 ${y + 4}"/><path ${common} d="M112 ${y + 4} Q126 ${y - 2} 142 ${y + 4}"/>`;
}

function mouth(expr) {
  const line = `class="mouth" fill="none" stroke-width="4" stroke-linecap="round"`;
  if (expr === "raggiante") return `<path class="mouth open" stroke-width="3" d="M62 132 Q100 172 138 132 Q100 154 62 132"/>`;
  if (expr === "bene") return `<path ${line} d="M68 134 Q100 158 132 134"/>`;
  if (expr === "normale") return `<path ${line} d="M78 138 Q100 150 122 138"/>`;
  if (expr === "stanco") return `<path ${line} d="M82 144 H118"/>`;
  if (expr === "giu") return `<path ${line} d="M70 150 Q100 134 130 150"/>`;
  return `<path ${line} d="M80 144 H120"/>`;
}

function blush(expr) {
  if (expr !== "raggiante" && expr !== "bene") return "";
  return `<ellipse class="blush" cx="52" cy="128" rx="12" ry="7"/><ellipse class="blush" cx="148" cy="128" rx="12" ry="7"/>`;
}

function sparkles(expr) {
  if (expr !== "raggiante") return "";
  return `<path class="spark" d="M164 36 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z"/>
    <path class="spark" d="M32 42 l1.6 4.2 4.2 1.6 -4.2 1.6 -1.6 4.2 -1.6 -4.2 -4.2 -1.6 4.2 -1.6z"/>`;
}

function header(titleAction) {
  const done = state.reorder
    ? `<button type="button" class="textbtn" data-go="reorder-done">Fatto</button>`
    : "";
  return `<header class="top">
    <h1>Immy <i class="dot" aria-hidden="true"></i></h1>
    <span class="spacer"></span>
    ${done}
    <button type="button" class="iconbtn" data-go="share" aria-label="Condividi">${icon("share")}</button>
    <button type="button" class="iconbtn" data-go="search" aria-label="Cerca">${icon("search")}</button>
    <button type="button" class="iconbtn" data-go="menu" aria-label="Menu">${icon("menu")}</button>
  </header>`;
}

function yesterdayOf(today) {
  const [year, month, day] = today.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function kicker(view) {
  if (!view || !view.judged) return "Nessun giorno completo";
  if (view.judged.date === yesterdayOf(view.today)) return "Ieri · ultimo giorno completo";
  return "Ultimo giorno completo";
}

function phraseClass(row) {
  if (!row || row.status !== "ok") return "quiet";
  if (Math.abs(row.z) >= METHOD.zMild || row.persistent) return "notable";
  return "quiet";
}

function spark(points) {
  const known = points.filter((p) => p.value != null);
  if (known.length < 2) return "";
  const min = Math.min(...known.map((p) => p.value));
  const max = Math.max(...known.map((p) => p.value));
  const span = max - min || 1;
  const w = 140;
  const h = 28;
  let d = "";
  let pen = false;
  points.forEach((p, i) => {
    if (p.value == null) { pen = false; return; }
    const x = points.length === 1 ? w / 2 : (i * w) / (points.length - 1);
    const y = h - 3 - ((p.value - min) / span) * (h - 6);
    d += `${pen ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)} `;
    pen = true;
  });
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

function cardSubtitle(id, day) {
  if (!day) return "";
  if (id === "sleep_duration" && day.sleep && day.sleep.stages) {
    const bits = [];
    const stages = day.sleep.stages;
    if (stages.deep_min != null) bits.push(`profondo ${formatValue(metricById("sleep_deep"), stages.deep_min)}`);
    if (stages.rem_min != null) bits.push(`REM ${formatValue(metricById("sleep_rem"), stages.rem_min)}`);
    const efficiency = sleepEfficiency(day.sleep);
    if (efficiency != null) bits.push(`efficienza ${formatValue(metricById("sleep_efficiency"), efficiency)}`);
    return bits.join(" · ");
  }
  if (id === "exercise_min") {
    if (!Array.isArray(day.exercises)) return "";
    if (!day.exercises.length) return "nessun allenamento";
    return day.exercises.map((item) => item.name).filter(Boolean).slice(0, 2).join(", ");
  }
  return "";
}

function card(id, view) {
  const metric = metricById(id);
  const row = view.metrics[id];
  const sub = cardSubtitle(id, view.judged);
  const points = view.judged
    ? series(state.dataset, id, view.today).filter((p) => p.date <= view.judged.date).slice(-14)
    : [];
  const nudge = state.reorder ? `<div class="nudge">
      <button type="button" data-go="move:-1:${id}">Su</button>
      <button type="button" data-go="move:1:${id}">Giù</button>
    </div>` : "";
  return `<article class="card" data-id="${esc(id)}">
    <button type="button" class="grip" aria-label="Trascina per spostare ${esc(metric.name)}">
      <svg width="16" height="22" viewBox="0 0 16 22" aria-hidden="true" fill="currentColor"><circle cx="5" cy="4" r="1.4"/><circle cx="11" cy="4" r="1.4"/><circle cx="5" cy="11" r="1.4"/><circle cx="11" cy="11" r="1.4"/><circle cx="5" cy="18" r="1.4"/><circle cx="11" cy="18" r="1.4"/></svg>
    </button>
    <button type="button" class="open" data-go="metric:${id}">
      <span class="topline"><span class="name">${esc(metric.name)}</span><span class="val">${esc(formatValue(metric, row.value))}</span></span>
      ${sub ? `<span class="sub">${esc(sub)}</span>` : ""}
      <span class="phrase ${phraseClass(row)}">${esc(row.phrase)}</span>
      ${spark(points)}
    </button>
    ${nudge}
  </article>`;
}

function viewHome(focus) {
  const view = report();
  if (state.mode === "locked" || !view) return viewLocked();
  const demo = state.mode === "demo" || state.dataset.kind === "demo";
  const diaryDate = view.judged ? view.judged.date : view.today;
  return `<div class="wrap">
    ${header()}
    ${state.banner ? `<p class="banner">${esc(state.banner)}</p>` : ""}
    <p class="kicker">${esc(kicker(view))}</p>
    <p class="date">${view.judged ? esc(longDate(view.judged.date, view.timezone)) : ""}</p>
    ${demo ? `<div class="pills"><span class="pill">Demo</span></div>` : ""}
    ${face(view.expression)}
    <p class="label">${esc(view.label)}</p>
    <p class="summary">${esc(view.text)}</p>
    <p class="legal">Lettura descrittiva del tuo andamento. Non è un dispositivo medico e non è una diagnosi. <button type="button" class="linkish" data-go="fonti">Fonti e riferimenti</button></p>
    ${state.reorder ? `<div class="reorderbar"><span>Trascina la maniglia, o usa Su e Giù.</span></div>` : ""}
    <div class="cards">${state.order.map((id) => card(id, view)).join("")}</div>
    <p class="hint">L'ordine delle card resta su questo telefono.</p>
    <section class="diary" id="diario">
      <h2>Diario</h2>
      <p class="hint">Una nota per questo giorno. Resta qui finché non la esporti con Condividi.</p>
      <label class="hint" for="diary">Nota del ${esc(longDate(diaryDate, view.timezone))}</label>
      <textarea id="diary" data-date="${esc(diaryDate)}" maxlength="2000" placeholder="Com'è andata, in una riga.">${esc(diaryMap()[diaryDate] || "")}</textarea>
    </section>
  </div>`;
}

function viewLocked() {
  return `<div class="wrap">
    ${header()}
    ${face("insufficiente")}
    <p class="label">Dati cifrati</p>
    <p class="summary">I tuoi giorni sono cifrati su questo sito. Sbloccali con la frase segreta, oppure apri la Demo: sono numeri inventati, per guardare l'app senza i tuoi dati.</p>
    <div class="actions">
      <button type="button" data-go="unlock">Sblocca i miei dati</button>
      <button type="button" class="ghost" data-go="demo">Apri la Demo</button>
    </div>
    ${state.error ? `<p class="banner">${esc(state.error)}</p>` : ""}
  </div>`;
}

function lastIndex(points) {
  for (let i = points.length - 1; i >= 0; i--) if (points[i].value != null) return i;
  return -1;
}

function chartSVG(points, metric, baseline, scale) {
  const known = points.filter((p) => p.value != null);
  if (known.length < 2) return `<p class="empty">Servono almeno due valori per un grafico.</p>`;
  const w = 320;
  const h = 180;
  const padX = 10;
  const padY = 16;
  let min = Math.min(...known.map((p) => p.value));
  let max = Math.max(...known.map((p) => p.value));
  if (baseline != null && scale != null) {
    min = Math.min(min, baseline - scale);
    max = Math.max(max, baseline + scale);
  }
  if (min === max) { min -= 1; max += 1; }
  const xOf = (i) => padX + (points.length === 1 ? 0 : (i * (w - padX * 2)) / (points.length - 1));
  const yOf = (v) => padY + ((max - v) * (h - padY * 2)) / (max - min);
  let band = "";
  if (baseline != null && scale > 0) {
    const top = yOf(baseline + scale);
    const bottom = yOf(baseline - scale);
    band = `<rect class="band" x="${padX}" y="${top.toFixed(1)}" width="${(w - padX * 2).toFixed(1)}" height="${Math.max(0, bottom - top).toFixed(1)}"/>`;
  }
  const medianLine = baseline != null
    ? `<line class="median" x1="${padX}" x2="${w - padX}" y1="${yOf(baseline).toFixed(1)}" y2="${yOf(baseline).toFixed(1)}"/>`
    : "";
  let d = "";
  let pen = false;
  points.forEach((p, i) => {
    if (p.value == null) { pen = false; return; }
    d += `${pen ? "L" : "M"}${xOf(i).toFixed(1)} ${yOf(p.value).toFixed(1)} `;
    pen = true;
  });
  const end = lastIndex(points);
  const dot = end >= 0 ? `<circle class="dot" cx="${xOf(end).toFixed(1)}" cy="${yOf(points[end].value).toFixed(1)}" r="4"/>` : "";
  const hits = points.map((p, i) => {
    if (p.value == null) return "";
    const title = `${p.label || p.date} · ${formatValue(metric, p.value)}`;
    return `<circle class="hitdot" cx="${xOf(i).toFixed(1)}" cy="${yOf(p.value).toFixed(1)}" r="8"><title>${esc(title)}</title></circle>`;
  }).join("");
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Grafico di ${esc(metric.name)}">${band}${medianLine}<path class="line" d="${d}"/>${dot}${hits}</svg>`;
}

function ranges(intraday) {
  if (intraday) return "";
  const choices = [[7, "7g"], [30, "30g"], [90, "90g"], [0, "Tutto"]];
  return `<div class="ranges">${choices.map(([n, label]) =>
    `<button type="button" data-go="range:${n}" aria-pressed="${state.range === n ? "true" : "false"}">${label}</button>`).join("")}</div>`;
}

function stageBar(day) {
  const stages = day && day.sleep && day.sleep.stages;
  if (!stages) return "";
  const parts = [
    ["deep", stages.deep_min, "Profondo"],
    ["rem", stages.rem_min, "REM"],
    ["light", stages.light_min, "Leggero"],
    ["awake", stages.awake_min, "Sveglio"],
  ].filter((part) => part[1] > 0);
  if (!parts.length) return "";
  return `<div class="stages" aria-hidden="true">${parts.map((part) => `<span class="seg ${part[0]}" style="flex:${part[1]}"></span>`).join("")}</div>
    <p class="legend">${parts.map((part) => `<span>${esc(part[2])} ${esc(formatValue(metricById("sleep_duration"), part[1]))}</span>`).join("")}</p>`;
}

function exerciseList(day) {
  if (!day || !Array.isArray(day.exercises)) return "";
  if (!day.exercises.length) return `<p class="empty">Nessun allenamento in questo giorno.</p>`;
  return `<ul class="sessions">${day.exercises.map((item) => `<li><span>${esc(item.name || "Allenamento")}${item.start ? ` · ${esc(String(item.start).slice(11, 16))}` : ""}</span><span>${item.duration_min != null ? esc(item.duration_min + " min") : ""}</span></li>`).join("")}</ul>`;
}

function viewMetric(id) {
  const metric = metricById(id);
  const view = report();
  if (!metric || !view) return viewHome();
  const row = view.metrics[id];
  const intraday = metric.chart === "intraday" && view.judged && samplesOf(view.judged).length > 1;
  let points;
  let baseline = null;
  let scale = null;
  if (intraday) {
    points = samplesOf(view.judged).map((sample) => ({ label: String(sample.t).slice(11, 16), value: Number(sample.bpm) }));
  } else {
    points = series(state.dataset, id, view.today).filter((p) => !view.judged || p.date <= view.judged.date);
    if (state.range) points = points.slice(-state.range);
    if (row.status === "ok") { baseline = row.baseline; scale = row.scale; }
  }
  const stats = row.status === "ok"
    ? `Mediana ${formatValue(metric, row.baseline)} · dispersione ±${formatValue(metric, row.scale)} · ${row.samples} giorni nel confronto`
    : row.phrase;
  return `<div class="wrap">
    ${header()}
    <button type="button" class="back" data-go="home">‹ Home</button>
    <div class="metric-head">
      <h2>${esc(metric.name)}</h2>
      <span class="val">${esc(formatValue(metric, row.value))}</span>
      <p class="phrase ${phraseClass(row)}">${esc(row.phrase)}</p>
      <p class="stats">${esc(stats)}</p>
    </div>
    ${intraday ? `<p class="stats">Campioni del giorno, non il confronto con la mediana.</p>` : ""}
    ${chartSVG(points, metric, baseline, scale)}
    ${ranges(intraday)}
    ${id === "sleep_duration" ? stageBar(view.judged) : ""}
    ${id === "exercise_min" ? exerciseList(view.judged) : ""}
    <p class="legal">La fascia, quando c'è, è la dispersione intorno alla tua mediana. Non è un intervallo clinico.</p>
  </div>`;
}

function searchResults(query) {
  const needle = query.trim().toLowerCase();
  const view = report();
  const rows = METRICS.filter((metric) => {
    if (!needle) return true;
    const hay = [metric.name, metric.group, metric.id, ...(metric.aliases || [])].join(" ").toLowerCase();
    return hay.includes(needle);
  });
  if (!rows.length) return `<p class="empty">Nessuna misura con «${esc(query.trim())}».</p>`;
  const groups = [];
  for (const metric of rows) {
    let group = groups.find((item) => item.name === metric.group);
    if (!group) groups.push(group = { name: metric.group, items: [] });
    group.items.push(metric);
  }
  return groups.map((group) => `<section class="group"><h2>${esc(group.name)}</h2>${group.items.map((metric) => {
    const value = view ? formatValue(metric, view.metrics[metric.id].value) : "—";
    return `<button type="button" class="hit" data-go="metric:${metric.id}"><span>${esc(metric.name)}</span><span class="v">${esc(value)}</span></button>`;
  }).join("")}</section>`).join("");
}

function viewSearch() {
  return `<div class="wrap">
    ${header()}
    <button type="button" class="back" data-go="home">‹ Home</button>
    <div class="search">
      <label class="hint" for="q">Cerca una misura</label>
      <input id="q" type="search" enterkeyhint="search" placeholder="Sonno, HRV, passi, peso…" value="${esc(state.search)}">
    </div>
    <div id="results">${searchResults(state.search)}</div>
  </div>`;
}

function floorText(metric) {
  if (metric.kind === "temp") return `${String(metric.floor).replace(".", ",")} °C`;
  return formatValue(metric, metric.floor).replace(/^\+/, "");
}

function viewFonti() {
  const scale = String(METHOD.madScale).replace(".", ",");
  const mild = String(METHOD.zMild).replace(".", ",");
  const clear = String(METHOD.zClear).replace(".", ",");
  const persist = String(METHOD.persistZ).replace(".", ",");
  const face = String(METHOD.minFaceWeight).replace(".", ",");
  const list = METRICS.map((metric) => `<li><strong>${esc(metric.name)}</strong><span>${esc(dirLabel(metric))}. Pavimento ${esc(floorText(metric))}. Peso sul volto ${String(metric.face).replace(".", ",")}.</span></li>`).join("");
  return `<div class="wrap prose">
    ${header()}
    <button type="button" class="back" data-go="home">‹ Home</button>
    <h2>Fonti e riferimenti</h2>
    <div class="box"><p>Immy non è un dispositivo medico. Non diagnostica, non cura, non avvisa e non sostituisce un medico. Se hai sintomi, parlane con un medico: questa schermata non legge le urgenze.</p></div>
    <p>L'app confronta l'ultimo giorno completo con il tuo storico, in modo descrittivo. Un numero è una misura. Il volto è una sintesi di quelle misure, non un giudizio clinico.</p>
    <h2>Quale giorno</h2>
    <p>Il giorno giudicato è l'ultimo con <em>complete</em> diverso da false, e non successivo a oggi nel fuso del file (se manca, Europe/Rome). Se <em>complete</em> manca, un giorno precedente a oggi conta e oggi no: la mattina il giorno in corso è ancora aperto.</p>
    <h2>Il confronto</h2>
    <p>Per ogni misura si prendono fino a ${METHOD.windowDays} giorni completi precedenti. Il giorno giudicato non entra nella sua baseline. Servono almeno ${METHOD.minSamples} valori, altrimenti il giudizio su quella misura è sospeso.</p>
    <p>Il centro è la mediana. La dispersione è la MAD (mediana degli scarti assoluti) moltiplicata per ${scale}, così è confrontabile con una deviazione standard quando i valori seguono una curva normale. È il fattore di consistenza della MAD; Rousseeuw e Croux, 1993, ne discutono i limiti e propongono scale più efficienti. Qui resta la MAD, perché un giorno strano non deve spostare il centro.</p>
    <p>Se quella dispersione è più piccola del pavimento della misura, si usa il pavimento. Una serie molto ferma non deve far sembrare grande un soffio.</p>
    <p>Lo scarto è (valore − mediana) / dispersione. Sotto ${mild} in valore assoluto: in linea. Fra ${mild} e ${clear}: un po' sopra o un po' sotto la tua mediana. Oltre ${clear}: sopra o sotto il tuo solito. Le parole dicono la direzione rispetto a te, non «meglio» o «peggio».</p>
    <h2>Variazioni che restano</h2>
    <p>Se gli ultimi ${METHOD.persistDays} giorni completi, compreso quello giudicato, stanno tutti dallo stesso lato e oltre ${persist}, la frase dice «da ${METHOD.persistDays} giorni». Sul volto, se la misura ha un verso favorevole, quello scarto pesa un gradino in più e non oltre. Un giorno solo, anche netto, resta uno scostamento.</p>
    <h2>Il volto</h2>
    <p>Raggiante, bene, nella norma, stanco, giù. Il volto usa solo le misure con un verso favorevole e un peso sopra zero. Se la somma dei pesi giudicati è sotto ${face}, il volto resta neutro: dati insufficienti. Temperatura, respiro, peso, calorie e le altre misure piatte sono descritte e non cambiano la faccia. Uno scostamento lì non è letto come malattia.</p>
    <p>I pesi, i pavimenti e le soglie sono scelte di questa app per una lettura personale. Non sono linee guida di una società medica e non sono tagli di popolazione. Il sonno è confrontato con i tuoi giorni, non con una norma di otto ore.</p>
    <h2>Da dove arrivano i numeri</h2>
    <p>L'app non parla con Google e non ha un account. Una routine, fuori di qui, legge Google Health in sola lettura (Fitbit Air, RingConn, o un altro dispositivo già collegato) e unisce il giorno all'archivio. Sul sito pubblico l'archivio è cifrato: AES-256-GCM, chiave ricavata dalla frase segreta con PBKDF2-SHA-256 e 310.000 giri. La frase non esce dal telefono. Senza la frase, il file pubblicato è rumore.</p>
    <p>La Demo è un archivio inventato, per guardare l'app senza i tuoi dati. Diario, ordine delle card e, se lo chiedi, la chiave di decifrazione restano in questo browser. Condividi crea uno ZIP sul telefono: parte solo se lo spedisci tu.</p>
    <h2>Misure e parametri</h2>
    <ul class="refs">${list}</ul>
  </div>`;
}

function viewFor(route) {
  if (state.error && !state.dataset && state.mode !== "locked") {
    return `<div class="wrap">${header()}<p class="summary">${esc(state.error)}</p></div>`;
  }
  if (route.name === "metric") return viewMetric(route.id);
  if (route.name === "search") return viewSearch();
  if (route.name === "fonti") return viewFonti();
  return viewHome(route.focus);
}

let lastHash = null;
function render() {
  const route = parseRoute();
  const keep = location.hash === lastHash;
  const y = keep ? window.scrollY : 0;
  lastHash = location.hash;
  app.innerHTML = viewFor(route);
  if (route.name === "search") {
    const input = document.getElementById("q");
    if (input) {
      input.focus();
      const end = input.value.length;
      input.setSelectionRange(end, end);
    }
  }
  if (keep) window.scrollTo(0, y);
  else window.scrollTo(0, 0);
  if (route.focus === "diary") document.getElementById("diario")?.scrollIntoView({ block: "start" });
}

function moveCard(id, dir) {
  const index = state.order.indexOf(id);
  const next = index + dir;
  if (index < 0 || next < 0 || next >= state.order.length) return;
  const [item] = state.order.splice(index, 1);
  state.order.splice(next, 0, item);
  localStorage.setItem(ORDER_KEY, JSON.stringify(state.order));
  render();
}

function chooseDemo() {
  if (!state.demo) {
    state.error = "Non riesco a caricare i dati di esempio.";
    state.mode = "demo";
    render();
    return;
  }
  state.dataset = state.demo;
  state.mode = "demo";
  state.error = "";
  localStorage.setItem(MODE_KEY, "demo");
  if (location.hash && location.hash !== "#/") location.hash = "#/";
  else render();
}

async function decryptPayload(key, payload) {
  const clear = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: b64ToBytes(payload.v) },
    key,
    b64ToBytes(payload.c),
  );
  return new TextDecoder().decode(clear);
}

async function openMine(password, remember) {
  if (!state.enc) throw new Error("Nessun archivio cifrato su questo sito.");
  if (!crypto.subtle) throw new Error("Questo browser non decifra. Serve HTTPS.");
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: b64ToBytes(state.enc.s), iterations: state.enc.i, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    true,
    ["decrypt"],
  );
  const text = await decryptPayload(key, state.enc);
  state.dataset = JSON.parse(text);
  state.mode = "mine";
  state.error = "";
  localStorage.setItem(MODE_KEY, "mine");
  if (remember) {
    const raw = await crypto.subtle.exportKey("raw", key);
    localStorage.setItem(KEY_KEY, bytesToB64(new Uint8Array(raw)));
  } else localStorage.removeItem(KEY_KEY);
}

function forgetKey() {
  localStorage.removeItem(KEY_KEY);
  chooseDemo();
  state.banner = "Chiave dimenticata su questo dispositivo. Sei nei dati di esempio.";
  render();
}

function openMenu() {
  const dialog = document.getElementById("menu");
  const items = [
    ["demo", "Dati di esempio", state.mode === "demo"],
    ["mine", "I miei dati", state.mode === "mine"],
    ["reorder", state.reorder ? "Fine riordino" : "Riordina le card", false],
    ["fonti", "Fonti e riferimenti", false],
    ["diary", "Diario", false],
  ];
  if (localStorage.getItem(KEY_KEY)) items.push(["forget", "Esci e dimentica la chiave", false]);
  dialog.innerHTML = items.map(([id, label, current]) =>
    `<button type="button" class="item" data-act="${id}" ${current ? `aria-current="true"` : ""}>${esc(label)}</button>`).join("")
    + `<button type="button" class="item" data-act="close">Chiudi</button>`;
  dialog.showModal();
}

function openUnlock() {
  const dialog = document.getElementById("unlock");
  document.getElementById("unlock-err").textContent = state.enc ? "" : "Non c'è ancora un archivio cifrato su questo sito.";
  document.getElementById("unlock-go").disabled = !state.enc;
  dialog.showModal();
  document.getElementById("pw").focus();
}

async function share() {
  const encoder = new TextEncoder();
  const mode = state.mode === "mine" ? "miei" : (state.mode === "locked" ? "non sbloccati" : "demo");
  const readme = [
    "Immy — esportazione locale",
    "Questo archivio è stato creato sul dispositivo dal pulsante Condividi.",
    "Non è un documento medico e non è una diagnosi.",
    "",
    "mode.txt dice se i giorni sono la Demo (numeri inventati), i tuoi dati, o assenti perché non sbloccati.",
    "dataset.json — i giorni, quando ci sono",
    "diario.json — note scritte su questo telefono",
    "preferenze.json — ordine delle card",
    "",
    "La frase segreta non è in questo file.",
    "",
  ].join("\n");
  const files = [
    { name: "LEGGIMI.txt", data: encoder.encode(readme) },
    { name: "mode.txt", data: encoder.encode(mode + "\n") },
    { name: "diario.json", data: encoder.encode(JSON.stringify(diaryMap(), null, 2) + "\n") },
    { name: "preferenze.json", data: encoder.encode(JSON.stringify({ cardOrder: state.order }, null, 2) + "\n") },
  ];
  if (state.dataset) {
    files.splice(2, 0, { name: "dataset.json", data: encoder.encode(JSON.stringify(state.dataset, null, 2) + "\n") });
  }
  const zip = zipStore(files);
  const stamp = (report() && report().judged && report().judged.date) || "export";
  const file = new File([zip], `immy-${stamp}.zip`, { type: "application/zip" });
  try {
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "Immy" });
      return;
    }
  } catch (err) {
    if (err && err.name === "AbortError") return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 4000);
}

function onClick(event) {
  const button = event.target.closest("[data-go]");
  if (!button || !app.contains(button)) return;
  const card = button.closest(".card");
  if (card && card.dataset.suppress === "1") {
    card.dataset.suppress = "";
    event.preventDefault();
    return;
  }
  const go = button.dataset.go;
  if (go === "menu") return openMenu();
  if (go === "share") return share();
  if (go === "unlock") return openUnlock();
  if (go === "demo") return chooseDemo();
  if (go === "search") { location.hash = "#/cerca"; return; }
  if (go === "fonti") { location.hash = "#/fonti"; return; }
  if (go === "home") { location.hash = "#/"; return; }
  if (go === "reorder-done") { state.reorder = false; render(); return; }
  if (go.startsWith("metric:")) { location.hash = "#/m/" + go.slice(7); return; }
  if (go.startsWith("range:")) {
    state.range = Number(go.slice(6));
    localStorage.setItem(RANGE_KEY, String(state.range));
    render();
    return;
  }
  if (go.startsWith("move:")) {
    const rest = go.slice(5);
    const dir = rest.startsWith("-1:") ? -1 : 1;
    moveCard(rest.slice(dir < 0 ? 3 : 2), dir);
  }
}

let drag = null;
function onPointerDown(event) {
  const grip = event.target.closest(".grip");
  if (!grip || !app.contains(grip) || event.button > 0) return;
  const card = grip.closest(".card");
  drag = { id: card.dataset.id, y: event.clientY, moved: false, pointer: event.pointerId };
  grip.setPointerCapture(event.pointerId);
  card.classList.add("dragging");
}
function onPointerMove(event) {
  if (!drag || event.pointerId !== drag.pointer) return;
  if (Math.abs(event.clientY - drag.y) < 8) return;
  drag.moved = true;
  const under = document.elementFromPoint(event.clientX, event.clientY);
  const over = under && under.closest(".card");
  if (!over || over.dataset.id === drag.id) return;
  const from = state.order.indexOf(drag.id);
  const to = state.order.indexOf(over.dataset.id);
  if (from < 0 || to < 0) return;
  const [item] = state.order.splice(from, 1);
  state.order.splice(to, 0, item);
  localStorage.setItem(ORDER_KEY, JSON.stringify(state.order));
  const list = over.parentElement;
  const card = list.querySelector(`.card[data-id="${drag.id}"]`);
  if (!card) return;
  if (from < to) list.insertBefore(card, over.nextSibling);
  else list.insertBefore(card, over);
  drag.y = event.clientY;
}
function onPointerUp(event) {
  if (!drag || event.pointerId !== drag.pointer) return;
  const card = app.querySelector(`.card[data-id="${drag.id}"]`);
  if (card) {
    card.classList.remove("dragging");
    if (drag.moved) card.dataset.suppress = "1";
  }
  drag = null;
}

function onInput(event) {
  if (event.target.id === "diary") {
    const date = event.target.dataset.date;
    const map = diaryMap();
    const text = event.target.value.slice(0, 2000);
    if (text) map[date] = text;
    else delete map[date];
    localStorage.setItem(DIARY_KEY, JSON.stringify(map));
  }
  if (event.target.id === "q") {
    state.search = event.target.value;
    const box = document.getElementById("results");
    if (box) box.innerHTML = searchResults(state.search);
  }
}

function onMenuClick(event) {
  const button = event.target.closest("[data-act]");
  if (!button) return;
  document.getElementById("menu").close();
  const act = button.dataset.act;
  if (act === "demo") chooseDemo();
  else if (act === "mine") {
    if (state.mode === "mine") return;
    const raw = localStorage.getItem(KEY_KEY);
    if (raw && state.enc) {
      openMineFromRaw(raw).then(() => render()).catch(() => openUnlock());
    } else openUnlock();
  } else if (act === "reorder") {
    state.reorder = !state.reorder;
    if ((location.hash || "#/") !== "#/") location.hash = "#/";
    else render();
  } else if (act === "fonti") location.hash = "#/fonti";
  else if (act === "diary") {
    if ((location.hash || "#/") === "#/" || location.hash === "#/diario") {
      if (location.hash !== "#/diario") location.hash = "#/diario";
      else document.getElementById("diario")?.scrollIntoView({ block: "start" });
    } else location.hash = "#/diario";
  } else if (act === "forget") forgetKey();
}

async function openMineFromRaw(b64) {
  const key = await crypto.subtle.importKey("raw", b64ToBytes(b64), { name: "AES-GCM" }, false, ["decrypt"]);
  const text = await decryptPayload(key, state.enc);
  state.dataset = JSON.parse(text);
  state.mode = "mine";
  localStorage.setItem(MODE_KEY, "mine");
}

let seenVersion = "";
async function checkVersion() {
  try {
    const response = await fetch("./version.txt?t=" + Date.now(), { cache: "no-store" });
    if (!response.ok) return;
    const version = (await response.text()).trim();
    if (!version) return;
    if (seenVersion && seenVersion !== version) location.reload();
    seenVersion = version;
  } catch { /* offline, keep the cached shell */ }
}

async function boot() {
  state.order = loadOrder();
  const savedRange = Number(localStorage.getItem(RANGE_KEY));
  if ([0, 7, 30, 90].includes(savedRange)) state.range = savedRange;
  const params = new URLSearchParams(location.search);
  try {
    const [demoRes, encRes] = await Promise.all([
      fetch("./demo/dataset.json"),
      fetch("./dataset.enc.json", { cache: "no-store" }),
    ]);
    state.demo = demoRes.ok ? await demoRes.json() : null;
    state.enc = encRes.ok ? await encRes.json() : null;
  } catch {
    state.error = "Non riesco a leggere i file dell'app.";
  }
  const savedMode = localStorage.getItem(MODE_KEY);
  const raw = localStorage.getItem(KEY_KEY);
  const wantDemo = params.get("demo") === "1" || savedMode === "demo" || !state.enc;
  if (wantDemo && state.demo) {
    state.dataset = state.demo;
    state.mode = "demo";
  } else if (state.enc && raw && crypto.subtle) {
    try { await openMineFromRaw(raw); }
    catch {
      localStorage.removeItem(KEY_KEY);
      state.mode = "locked";
      state.banner = "Non riesco a leggere i dati salvati. Servono di nuovo la frase segreta, oppure la Demo.";
    }
  } else if (state.enc) state.mode = "locked";
  else state.error = state.error || "Mancano i dati di esempio.";

  app.addEventListener("click", onClick);
  app.addEventListener("pointerdown", onPointerDown);
  app.addEventListener("pointermove", onPointerMove);
  app.addEventListener("pointerup", onPointerUp);
  app.addEventListener("pointercancel", onPointerUp);
  app.addEventListener("input", onInput);
  document.getElementById("menu").addEventListener("click", onMenuClick);
  document.getElementById("unlock-cancel").addEventListener("click", () => document.getElementById("unlock").close());
  document.getElementById("unlock-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = document.getElementById("unlock-go");
    const err = document.getElementById("unlock-err");
    button.disabled = true;
    err.textContent = "Sto aprendo…";
    try {
      await openMine(document.getElementById("pw").value, document.getElementById("remember").checked);
      document.getElementById("pw").value = "";
      document.getElementById("unlock").close();
      render();
    } catch {
      err.textContent = "Frase segreta non riconosciuta.";
    } finally {
      button.disabled = false;
    }
  });
  window.addEventListener("hashchange", render);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkVersion();
  });
  render();
  checkVersion();
  if ("serviceWorker" in navigator && params.get("nosw") !== "1" && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
  }
}

boot();
