// Immy v2. Italian UI, offline PWA, no network calls except this site's static files.
// Home with the face, card grid, bottom sheets with 7G/30G trends, Lista, search.
import { METHOD, METRICS, analyze, formatValue, longDate, metricById, valueOf } from "./summary.js";
import {
  RECOVERY, addDays, agendaFor, baselineOf, dayMap, dayRange, goalState, goals, hasWorkout, mealsFor, recovery, refDays,
  supplementStreak, supplementsFor, todosView, trainingFor, weightSeries, workoutCount,
} from "./life.js";
import { ICONS, art, avatar } from "./art.js";
import { zipStore } from "./zip.js";

const MODE_KEY = "immy.mode";
const KEY_KEY = "immy.key";
const RANGE_KEY = "immy.range";
const LOCAL = (kind) => `immy.${kind}.${state.mode === "mine" ? "mine" : "demo"}`;

const state = { mode: "demo", dataset: null, demo: null, enc: null, range: 7, sel: null, selFor: "", banner: "", error: "", q: "" };
const app = document.getElementById("app");
function groupIt(n, d = 0) {
  const neg = n < 0;
  const x = Math.abs(n);
  const [w, f] = (d ? x.toFixed(d) : String(Math.round(x))).split(".");
  const g = w.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${neg ? "−" : ""}${d ? `${g},${f}` : g}`;
}
const int = (v) => (v == null || !Number.isFinite(Number(v)) ? "—" : groupIt(Number(v), 0));
const dec = (v, d = 1) => (v == null || !Number.isFinite(Number(v)) ? "—" : groupIt(Number(v), d));

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch]));
}
function readLocal(kind) { try { const v = JSON.parse(localStorage.getItem(LOCAL(kind)) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } }
function writeLocal(kind, v) { localStorage.setItem(LOCAL(kind), JSON.stringify(v)); }
function b64ToBytes(b64) { const s = atob(b64); const o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; }
function bytesToB64(bytes) { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); }

function hm(iso) { return iso ? iso.slice(11, 16) : ""; }
function dur(min) {
  if (min == null) return "—";
  const m = Math.round(min); const h = Math.floor(m / 60); const r = m % 60;
  return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`;
}
function durParts(min) {
  if (min == null) return `<b>—</b>`;
  const m = Math.round(min); const h = Math.floor(m / 60); const r = m % 60;
  return h ? `<b>${h}</b><small>h</small>${r ? ` <b>${r}</b><small>min</small>` : ""}` : `<b>${r}</b><small>min</small>`;
}
function shortDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}
function fullDate(iso) {
  const s = longDate(iso);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function dayWord(iso, ctx) {
  if (iso === ctx.today) return "oggi";
  if (iso === addDays(ctx.today, -1)) return "ieri";
  if (iso === addDays(ctx.today, 1)) return "domani";
  return shortDate(iso);
}
function initial(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("it-IT", { weekday: "narrow", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d))).toUpperCase();
}

// ---------------------------------------------------------------- modules
const MODS = {
  recupero: { title: "Recupero", color: "teal", icon: "leaf", art: "leaf", wide: true },
  sonno: { title: "Sonno", color: "purple", icon: "moon", art: "bed", metric: "sleep_duration", chart: "sleep", when: "morning" },
  cuore: { title: "Cuore", color: "red", icon: "heart", art: "heart", metric: "resting_hr", chart: "hr", when: "morning" },
  passi: { title: "Passi", color: "orange", icon: "steps", art: "sneaker", metric: "steps", chart: "bars", when: "day" },
  allenamenti: { title: "Allenamenti", color: "orange2", icon: "bolt", art: "dumbbell" },
  alimentazione: { title: "Alimentazione", color: "green", icon: "fork", art: "plate" },
  integratori: { title: "Integratori", color: "violet", icon: "pill", art: "pills" },
  peso: { title: "Peso", color: "dark", icon: "scale", art: "scale" },
  agenda: { title: "Agenda", color: "blue", icon: "cal", art: "calendar", wide: true },
  todo: { title: "Cose da fare", color: "indigo", icon: "todo", art: "checklist", wide: true },
  respiro: { title: "Frequenza respiratoria", color: "teal2", icon: "lungs", art: "lungs", metric: "breathing_rate", chart: "line", when: "morning" },
  ossigeno: { title: "Ossigeno", color: "blue2", icon: "drop", art: "oximeter", metric: "spo2_pct", chart: "spo2", when: "morning" },
  hrv: { title: "Variabilità cardiaca", color: "pink", icon: "wave", art: "wave", metric: "hrv_ms", chart: "line", when: "morning" },
};
const HOME = ["recupero", "sonno", "cuore", "passi", "allenamenti", "alimentazione", "integratori", "peso", "agenda", "todo", "respiro", "ossigeno", "hrv"];
const MOD_BY_METRIC = Object.fromEntries(Object.entries(MODS).filter(([, m]) => m.metric).map(([k, m]) => [m.metric, k]));
const MORNING = new Set(["sleep_duration", "sleep_efficiency", "sleep_deep", "sleep_rem", "sleep_light", "sleep_awake", "resting_hr", "hrv_ms", "spo2_pct", "spo2_low_pct", "breathing_rate", "skin_temp_delta", "weight_kg"]);
const CATS = [
  { id: "sonno", title: "Sonno", color: "purple", art: "bed", mods: ["recupero"], metrics: ["sleep_duration", "sleep_efficiency", "sleep_deep", "sleep_rem", "sleep_awake"] },
  { id: "cuore", title: "Cuore", color: "red", art: "heart", metrics: ["resting_hr", "hrv_ms", "hr_avg", "hr_min", "hr_max"] },
  { id: "movimento", title: "Movimento", color: "orange", art: "sneaker", metrics: ["steps", "distance_m", "floors", "active_zone_minutes", "active_calories", "total_calories", "sedentary_min"] },
  { id: "allenamenti", title: "Allenamenti", color: "orange2", art: "dumbbell", mods: ["allenamenti"], metrics: ["exercise_min", "exercise_count"] },
  { id: "alimentazione", title: "Alimentazione", color: "green", art: "plate", mods: ["alimentazione"] },
  { id: "integratori", title: "Integratori", color: "violet", art: "pills", mods: ["integratori"] },
  { id: "corpo", title: "Corpo e peso", color: "dark", art: "scale", mods: ["peso"], metrics: ["skin_temp_delta", "body_fat_pct", "vo2max"] },
  { id: "agenda", title: "Agenda", color: "blue", art: "calendar", mods: ["agenda"] },
  { id: "todo", title: "Cose da fare", color: "indigo", art: "checklist", mods: ["todo"] },
  { id: "vitali", title: "Parametri vitali", color: "teal2", art: "lungs", metrics: ["breathing_rate", "spo2_pct", "spo2_low_pct"] },
];

const STATUS = {
  raggiante: "Ti senti alla grande!", bene: "Ti senti bene!", normale: "Nella tua media",
  stanco: "Un po' stanco", giu: "Giornata pesante", insufficiente: "Pochi dati, per ora",
};

// ---------------------------------------------------------------- context
function context() {
  const ds = state.dataset;
  const { today, lastComplete } = refDays(ds, todayFor());
  const rep = analyze(ds);
  return { ds, today, lastComplete: lastComplete || today, rep, map: dayMap(ds), g: goals(ds) };
}
function todayFor() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function refDate(metricId, ctx) {
  if (!MORNING.has(metricId)) return ctx.lastComplete;
  for (let i = 0; i < 3; i++) {
    const d = addDays(ctx.today, -i);
    if (valueOf(ctx.map.get(d), metricId) != null) return d;
  }
  return ctx.today;
}
function compare(ctx, metricId, date) {
  const metric = metricById(metricId);
  const value = valueOf(ctx.map.get(date), metricId);
  const base = baselineOf(ctx.ds, metricId, date, 30, metric ? metric.floor : 0);
  if (value == null || !base || base.n < 10) return { value, base, z: null, tone: "none" };
  const z = (value - base.median) / base.spread;
  let tone = "in";
  if (Math.abs(z) >= METHOD.zMild) {
    const fav = metric.dir === "up" ? z > 0 : metric.dir === "down" ? z < 0 : null;
    tone = fav == null ? (z > 0 ? "upn" : "downn") : (z > 0 ? (fav ? "upg" : "upb") : (fav ? "downg" : "downb"));
  }
  return { value, base, z, tone };
}
function avgLine(text, tone) {
  const icon = tone === "in" ? `<i class="ok">${ICONS.check}</i>`
    : tone.startsWith("up") ? `<i class="tr ${tone}">${ICONS.up}</i>`
      : tone.startsWith("down") ? `<i class="tr ${tone}">${ICONS.down}</i>` : "";
  return `<div class="avg"><i class="tg">${ICONS.target}</i><span>${text}</span>${icon}</div>`;
}
function statusPill(tone) {
  if (tone === "in") return `<span class="st in">Nella tua media</span>`;
  if (tone === "none") return `<span class="st none">Poca storia</span>`;
  return tone.startsWith("up") ? `<span class="st ${tone.endsWith("b") ? "warn" : "info"}">Sopra la tua media</span>` : `<span class="st ${tone.endsWith("b") ? "warn" : "info"}">Sotto la tua media</span>`;
}
function fmtMetric(id, v) {
  const m = metricById(id);
  if (v == null) return "—";
  if (m && m.kind === "duration") return dur(v);
  return formatValue(m, v);
}
function bigMetric(id, v) {
  const m = metricById(id);
  if (v == null) return `<b>—</b>`;
  if (m.kind === "duration") return durParts(v);
  if (m.kind === "km") return `<b>${dec(v / 1000, 1)}</b><small>km</small>`;
  if (m.kind === "temp") return `<b>${v > 0 ? "+" : ""}${dec(v, 2)}</b><small>°C</small>`;
  if (m.unit === "%") return `<b>${dec(v, 1)}</b><small>%</small>`;
  const unit = m.unit === "/min" ? "resp/min" : m.unit === "bpm" ? "BPM" : m.unit;
  return `<b>${m.kind === "num" ? dec(v, 1) : int(v)}</b>${unit ? `<small>${esc(unit)}</small>` : ""}`;
}

// ---------------------------------------------------------------- card bodies
function cardData(key, ctx) {
  const mod = MODS[key];
  if (mod.metric) {
    const date = refDate(mod.metric, ctx);
    const c = compare(ctx, mod.metric, date);
    const avg = c.base ? `media ${fmtMetric(mod.metric, c.base.median)}` : "media in arrivo";
    return { date, big: bigMetric(mod.metric, c.value), line: avgLine(avg, c.tone), when: dayWord(date, ctx), tone: c.tone };
  }
  if (key === "recupero") {
    const r = recovery(ctx.ds, refDate("sleep_duration", ctx));
    const sc = r && r.score;
    return { big: `<b>${sc == null ? "—" : sc}</b><small>/100</small>`, line: avgLine(r && sc != null ? r.label : "servono più notti", sc == null ? "none" : sc >= 65 ? "in" : "downb"), ring: sc, when: r ? dayWord(r.date, ctx) : "" };
  }
  if (key === "allenamenti") {
    const n = workoutCount(ctx.ds, ctx.today, 7);
    const prev = [1, 2, 3, 4].map((w) => workoutCount(ctx.ds, addDays(ctx.today, -7 * w), 7));
    const avg = prev.reduce((a, b) => a + b, 0) / prev.length;
    const tone = Math.abs(n - avg) < 1 ? "in" : n > avg ? "upg" : "downb";
    return { big: `<b>${n}</b><small>${n === 1 ? "giorno su 7" : "giorni su 7"}</small>`, line: avgLine(`media ${dec(avg, 1)} a settimana`, tone), when: "" };
  }
  if (key === "alimentazione") {
    const g = ctx.g;
    let date = ctx.today;
    let m = mealsFor(ctx.ds, date);
    if (!m || m.kcal == null) { date = addDays(ctx.today, -1); m = mealsFor(ctx.ds, date) || m; }
    if (!g) return { big: `<b>—</b>`, line: avgLine("nessun diario", "none"), when: "" };
    const st = goalState(m && m.kcal, g.kcal);
    return {
      big: `<b>${int(m && m.kcal)}</b><small>kcal</small>`,
      line: avgLine(`obiettivo ${int(g.kcal[0])}–${int(g.kcal[1])} · prot. ${int(m && m.protein_g)} g`, st === "in" ? "in" : st ? "downb" : "none"),
      when: m ? dayWord(date, ctx) + (m.partial ? " · parziale" : "") : "", date,
    };
  }
  if (key === "integratori") {
    const items = supplementsFor(ctx.ds, readLocal("supp"), ctx.today);
    const done = items.filter((i) => i.done).length;
    const streak = supplementStreak(ctx.ds, readLocal("supp"), ctx.today);
    return { big: `<b>${done}</b><small>di ${items.length}</small>`, line: avgLine(`${streak} ${streak === 1 ? "giorno" : "giorni"} di fila`, done === items.length && items.length ? "in" : "none"), when: "oggi" };
  }
  if (key === "peso") {
    const ws = weightSeries(ctx.ds);
    const last = ws.at(-1);
    const old = last && ws.length >= 2 ? ws[ws.length - 2] : null;
    const delta = last && old ? last.kg - old.kg : null;
    const tone = delta == null ? "none" : Math.abs(delta) < 0.3 ? "in" : delta > 0 ? "upn" : "downn";
    const deltaTxt = delta == null ? "una sola pesata recente" : Math.abs(delta) < 0.15 ? `invariato dal ${shortDate(old.date)}` : `${delta > 0 ? "+" : ""}${dec(delta, 1)} dal ${shortDate(old.date)}`;
    return { big: last ? `<b>${dec(last.kg, 1)}</b><small>kg</small>` : `<b>—</b>`, line: avgLine(deltaTxt, tone), when: last ? shortDate(last.date) : "" };
  }
  if (key === "agenda") {
    const t = agendaFor(ctx.ds, ctx.today);
    const tm = agendaFor(ctx.ds, addDays(ctx.today, 1));
    if (t == null) return { big: `<b>—</b>`, line: avgLine("calendario non letto", "none"), list: "" };
    const timed = (list) => list.filter((e) => !e.all_day);
    const next = [...timed(t).map((e) => ({ ...e, d: "Oggi" })), ...timed(tm || []).map((e) => ({ ...e, d: "Domani" }))].slice(0, 3);
    return {
      big: `<b>${timed(t).length}</b><small>oggi</small> <b>${timed(tm || []).length}</b><small>domani</small>`,
      line: "",
      list: next.length ? `<ul class="mini">${next.map((e) => `<li><span class="t">${esc(e.d)} ${esc(hm(e.start))}</span>${esc(e.title)}</li>`).join("")}</ul>` : `<p class="mini-empty">Nessun impegno con orario.</p>`,
    };
  }
  if (key === "todo") {
    const v = todosView(ctx.ds, readLocal("todo"), ctx.today);
    if (!v) return { big: `<b>—</b>`, line: avgLine("lista non letta", "none"), list: "" };
    const open = [...v.overdue, ...v.today, ...v.upcoming];
    return {
      big: `<b>${v.today.length}</b><small>oggi</small> <b>${v.overdue.length}</b><small>in sospeso</small>`,
      line: "",
      list: open.length ? `<ul class="mini">${open.slice(0, 3).map((i) => `<li><span class="t">${esc(dayWord(i.date, ctx))}</span>${esc(i.text)}</li>`).join("")}</ul>` : `<p class="mini-empty">Niente in lista.</p>`,
    };
  }
  return { big: "", line: "" };
}

function ring(score, size = 64, stroke = 9) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  const p = score == null ? 0 : Math.max(0, Math.min(100, score)) / 100;
  return `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".16" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-size="${size * 0.3}" font-weight="800" fill="currentColor">${score == null ? "—" : score}</text></svg>`;
}

function card(key, ctx) {
  const mod = MODS[key];
  const d = cardData(key, ctx);
  const artBlock = key === "recupero" ? `<div class="ringart">${ring(d.ring, 92, 12)}</div>` : art(mod.art);
  return `<button type="button" class="card c-${mod.color}${mod.wide ? " wide" : ""}${d.ring != null ? " has-ring" : ""}" data-go="x:${key}">
    <div class="ct"><i>${ICONS[mod.icon]}</i>${esc(mod.title)}${d.when ? `<span class="when">${esc(d.when)}</span>` : ""}</div>
    <div class="cv">${d.big}</div>
    ${d.line || ""}${d.list || ""}
    ${artBlock}
  </button>`;
}

// ---------------------------------------------------------------- home
function exprFromRecovery(r, fallback) {
  if (!r || r.score == null) return fallback;
  if (r.score >= 80) return "raggiante";
  if (r.score >= 65) return "bene";
  if (r.score >= 50) return "normale";
  if (r.score >= 35) return "stanco";
  return "giu";
}
function hero(ctx) {
  const r = ctx ? recovery(ctx.ds, refDate("sleep_duration", ctx)) : null;
  const expr = ctx ? exprFromRecovery(r, ctx.rep.expression) : "insufficiente";
  const trend = r && r.score != null ? r.label : "—";
  const title = ctx ? STATUS[expr] : "I tuoi dati sono cifrati";
  return `<section class="hero">
    <div class="rings"><span></span><span></span><span></span>${avatar(expr)}</div>
    <div class="hero-row">
      <button type="button" class="round" data-go="media" aria-label="Nella tua media">${ICONS.people}</button>
      <div class="hero-mid">
        <h1>${esc(title)}</h1>
        ${ctx ? `<button type="button" class="pill-trend" data-go="x:recupero">Andamento: <b>${esc(trend)}</b></button>` : ""}
      </div>
      <button type="button" class="round" data-go="menu" aria-label="Altro">${ICONS.more}</button>
    </div>
  </section>`;
}

function topbar() {
  const chip = state.mode === "demo" ? `<button type="button" class="chip demo" data-go="unlock">Demo · Sblocca i tuoi dati</button>` : `<span></span>`;
  return `<div class="topbar">${chip}<span class="sp"></span>
    <button type="button" class="pillbtn" data-go="migliora">Migliora l'app</button>
    <button type="button" class="pillbtn" data-go="novita">Novità</button></div>`;
}

function viewHome(ctx) {
  const banner = state.banner ? `<p class="banner">${esc(state.banner)}</p>` : "";
  if (!ctx) {
    return `${topbar()}${hero(null)}${banner}
      <section class="locked"><p>La frase segreta resta su questo telefono.</p>
      <button type="button" class="primary" data-go="unlock">Sblocca</button>
      <button type="button" class="ghost" data-go="demo">Guarda la demo</button></section>`;
  }
  return `${topbar()}${hero(ctx)}${banner}<section class="grid">${HOME.map((k) => card(k, ctx)).join("")}</section>
    <p class="foot">Aggiornato ${esc(updatedText(ctx))} · non è una diagnosi</p>`;
}
function updatedText(ctx) {
  const u = ctx.ds.updated_at || (ctx.ds.life && ctx.ds.life.generated_at);
  return u ? `${shortDate(u.slice(0, 10))} alle ${u.slice(11, 16)}` : "—";
}

function tabbar(route) {
  const lista = route.name.startsWith("lista") || route.name === "cat";
  return `<nav class="tabbar"><div class="tabs">
    <button type="button" class="tab ${lista ? "" : "on"}" data-go="home">${ICONS.home}<span>Home</span></button>
    <button type="button" class="tab ${lista ? "on" : ""}" data-go="lista">${ICONS.list}<span>Lista</span></button></div>
    <button type="button" class="searchbtn" data-go="cerca" aria-label="Cerca">${ICONS.search}</button></nav>`;
}

// ---------------------------------------------------------------- charts
const W = 340, H = 170, PL = 4, PR = 36, PT = 12, PB = 22;
function frame(dates, max, min, ticks, fmt) {
  const sw = (W - PL - PR) / dates.length;
  const y = (v) => PT + (1 - (v - min) / (max - min || 1)) * (H - PT - PB);
  const grid = ticks.map((t) => `<line x1="${PL}" x2="${W - PR}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" class="gl"/><text x="${W - PR + 6}" y="${(y(t) + 3.5).toFixed(1)}" class="yl">${esc(fmt(t))}</text>`).join("");
  const xl = dates.map((d, i) => {
    const show = dates.length <= 8 || i % 7 === (dates.length - 1) % 7;
    return show ? `<text x="${(PL + sw * i + sw / 2).toFixed(1)}" y="${H - 6}" class="xl" text-anchor="middle">${dates.length <= 8 ? initial(d) : Number(d.slice(8))}</text>` : "";
  }).join("");
  return { sw, y, grid, xl, cx: (i) => PL + sw * i + sw / 2 };
}
function niceTicks(min, max, n = 3) {
  const span = max - min || 1;
  const step0 = span / n; const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= step0) || mag * 10;
  const lo = Math.floor(min / step) * step; const hi = Math.ceil(max / step) * step;
  const out = []; for (let v = lo; v <= hi + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return { lo, hi, ticks: out };
}
function selMark(f, dates, sel) {
  const i = dates.indexOf(sel);
  if (i < 0) return "";
  return `<line x1="${f.cx(i).toFixed(1)}" x2="${f.cx(i).toFixed(1)}" y1="${PT - 6}" y2="${H - PB}" class="selln"/>`;
}
function svgWrap(inner, dates, cls = "") {
  return `<svg class="chart ${cls}" viewBox="0 0 ${W} ${H}" data-dates="${dates.join(",")}" role="img" aria-label="Grafico, tocca per leggere i valori">${inner}</svg>`;
}

function chartBars(dates, vals, opts) {
  const known = vals.filter((v) => v != null);
  const goal = opts.goal;
  const maxV = Math.max(1, ...known, goal ? goal[1] * 1.08 : 0);
  const t = niceTicks(0, maxV, 3);
  const f = frame(dates, t.hi, 0, t.ticks, opts.fmt || ((v) => int(v)));
  const bw = Math.max(3, Math.min(26, f.sw * 0.62));
  let body = "";
  if (goal) body += `<rect x="${PL}" width="${W - PL - PR}" y="${f.y(goal[1]).toFixed(1)}" height="${Math.max(2, f.y(goal[0]) - f.y(goal[1])).toFixed(1)}" class="band"/>`;
  vals.forEach((v, i) => {
    if (v == null) return;
    const y0 = f.y(v);
    body += `<rect x="${(f.cx(i) - bw / 2).toFixed(1)}" y="${y0.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1.5, H - PB - y0).toFixed(1)}" rx="${Math.min(5, bw / 2)}" class="bar${dates[i] === state.sel ? " on" : ""}${opts.partial && opts.partial(i) ? " partial" : ""}" style="fill:var(--k)"/>`;
  });
  if (opts.dots) opts.dots.forEach((on, i) => { if (on) body += `<circle cx="${f.cx(i).toFixed(1)}" cy="${H - PB - 5}" r="3.2" class="dot2"/>`; });
  if (opts.avg && known.length) {
    const a = known.reduce((x, y) => x + y, 0) / known.length;
    body += `<line x1="${PL}" x2="${W - PR}" y1="${f.y(a).toFixed(1)}" y2="${f.y(a).toFixed(1)}" class="avgln"/>`;
  }
  return svgWrap(f.grid + body + selMark(f, dates, state.sel) + f.xl, dates);
}
function chartSleep(dates, ctx) {
  const rows = dates.map((d) => { const s = (ctx.map.get(d) || {}).sleep; const st = (s && s.stages) || {}; return s ? { deep: st.deep_min || 0, core: st.light_min || 0, rem: st.rem_min || 0, awake: st.awake_min || 0, total: s.duration_min } : null; });
  const maxV = Math.max(360, ...rows.filter(Boolean).map((r) => r.deep + r.core + r.rem + r.awake));
  const t = niceTicks(0, maxV / 60, 3);
  const f = frame(dates, t.hi * 60, 0, t.ticks.map((x) => x * 60), (v) => `${Math.round(v / 60)} h`);
  const bw = Math.max(3, Math.min(26, f.sw * 0.62));
  let body = "";
  rows.forEach((r, i) => {
    if (!r) return;
    let acc = 0;
    for (const [k, cls] of [["deep", "s-deep"], ["core", "s-core"], ["rem", "s-rem"], ["awake", "s-awake"]]) {
      if (!r[k]) continue;
      const y1 = f.y(acc + r[k]); const y0 = f.y(acc);
      body += `<rect x="${(f.cx(i) - bw / 2).toFixed(1)}" y="${y1.toFixed(1)}" width="${bw.toFixed(1)}" height="${(y0 - y1).toFixed(1)}" class="${cls}"/>`;
      acc += r[k];
    }
  });
  return svgWrap(f.grid + body + selMark(f, dates, state.sel) + f.xl, dates) +
    `<div class="legend"><span><i class="s-deep"></i>Profondo</span><span><i class="s-core"></i>Core</span><span><i class="s-rem"></i>REM</span><span><i class="s-awake"></i>Sveglio</span></div>`;
}
function chartRange(dates, rows, opts) {
  const known = rows.filter(Boolean);
  let lo = Math.min(...known.map((r) => r.lo), opts.band ? opts.band[0] : Infinity);
  let hi = Math.max(...known.map((r) => r.hi), opts.band ? opts.band[1] : -Infinity);
  if (!known.length) { lo = 0; hi = 1; }
  const t = niceTicks(lo - (hi - lo) * 0.08, hi + (hi - lo) * 0.08, 3);
  const f = frame(dates, t.hi, t.lo, t.ticks, (v) => int(v));
  const bw = Math.max(4, Math.min(14, f.sw * 0.45));
  let body = "";
  if (opts.band) body += `<rect x="${PL}" width="${W - PL - PR}" y="${f.y(opts.band[1]).toFixed(1)}" height="${(f.y(opts.band[0]) - f.y(opts.band[1])).toFixed(1)}" class="band"/>`;
  rows.forEach((r, i) => {
    if (!r) return;
    const y1 = f.y(r.hi); const y0 = f.y(r.lo);
    body += `<rect x="${(f.cx(i) - bw / 2).toFixed(1)}" y="${(y1 - 2).toFixed(1)}" width="${bw}" height="${Math.max(bw, y0 - y1 + 4).toFixed(1)}" rx="${bw / 2}" style="fill:var(--k)" class="rbar"/>`;
    if (r.avg != null) body += `<rect x="${(f.cx(i) - bw / 2 + 1.5).toFixed(1)}" y="${(f.y(r.avg) - 1.5).toFixed(1)}" width="${bw - 3}" height="3" rx="1.5" fill="#fff"/>`;
  });
  return svgWrap(f.grid + body + selMark(f, dates, state.sel) + f.xl, dates);
}
function chartLine(dates, vals, opts = {}) {
  const known = vals.filter((v) => v != null);
  let lo = Math.min(...known); let hi = Math.max(...known);
  if (!known.length) { lo = 0; hi = 1; }
  if (hi - lo < (opts.minSpan || 1)) { const m = (hi + lo) / 2; lo = m - (opts.minSpan || 1) / 2; hi = m + (opts.minSpan || 1) / 2; }
  const t = niceTicks(lo - (hi - lo) * 0.1, hi + (hi - lo) * 0.1, 3);
  const f = frame(dates, t.hi, t.lo, t.ticks, opts.fmt || ((v) => dec(v, 1)));
  let d = ""; let pen = false; let dots = "";
  vals.forEach((v, i) => {
    if (v == null) { pen = opts.bridge ? pen : false; return; }
    d += `${pen ? "L" : "M"}${f.cx(i).toFixed(1)} ${f.y(v).toFixed(1)} `; pen = true;
    dots += `<circle cx="${f.cx(i).toFixed(1)}" cy="${f.y(v).toFixed(1)}" r="${dates[i] === state.sel ? 5 : 3.4}" class="ldot" style="fill:var(--k)"/>`;
  });
  if (opts.goal) d = d;
  return svgWrap(f.grid + `<path d="${d}" class="lline" style="stroke:var(--k)"/>` + dots + selMark(f, dates, state.sel) + f.xl, dates);
}

// ---------------------------------------------------------------- sheets
function sheetHero(key, ctx, opts = {}) {
  const mod = MODS[key] || opts.mod;
  const d = opts.data || cardData(key, ctx);
  const artBlock = key === "recupero" ? `<div class="ringart">${ring(d.ring, 104, 13)}</div>` : art(mod.art);
  return `<div class="card hero-card c-${mod.color}"><div class="ct"><i>${ICONS[mod.icon]}</i>${esc(opts.title || mod.title)}${d.when ? `<span class="when">${esc(d.when)}</span>` : ""}</div>
    <div class="cv">${d.big}</div>${d.line || ""}${artBlock}</div>`;
}
function rangeSeg(options = [7, 30]) {
  return `<div class="seg">${options.map((n) => `<button type="button" class="${state.range === n ? "on" : ""}" data-go="range:${n}">${n === 999 ? "Tutto" : n + "G"}</button>`).join("")}</div>`;
}
function trendCard(title, date, valueLine, breakdown, source, chartHtml, options) {
  return `<section class="panel trend" id="trend"><div class="ph"><h3>${esc(title)}</h3>${rangeSeg(options)}</div>
    <p class="tdate">${esc(fullDate(date))}</p>
    <p class="tval">${valueLine}</p>
    ${breakdown ? `<p class="tbreak">${breakdown}</p>` : ""}
    ${chartHtml}
    ${source ? `<p class="tsrc">${esc(source)}</p>` : ""}</section>`;
}
function windowDates(ctx, end) {
  const last = state.range === 30 ? 30 : 7;
  const e = end && end <= ctx.today ? end : ctx.today;
  return dayRange(ctx.today, last).includes(e) ? dayRange(ctx.today, last) : dayRange(e, last);
}
function srcOf(ctx, date, field) {
  const day = ctx.map.get(date);
  const p = day && day.provenance && (day.provenance[field] || day.provenance.sleep);
  const label = p ? String(p).replace(/\bfitbit\b/i, "Fitbit").replace(/\bringconn\b/i, "RingConn") : "";
  return label ? `Fonte: ${label} via Google Health` : "Fonte: Google Health";
}
function insight(metricId, ctx, date) {
  const c = compare(ctx, metricId, date);
  const m = metricById(metricId);
  const subj = metricId === "sleep_duration" ? (date === ctx.today ? "Il sonno di stanotte" : `Il sonno del ${shortDate(date)}`) : `${m.name} del ${shortDate(date)}`;
  if (c.z == null) return `${subj}: c'è ancora poca storia per un confronto.`;
  if (Math.abs(c.z) < METHOD.zMild) return `${subj} è vicino alla tua media personale.`;
  return `${subj} è ${c.z > 0 ? "sopra" : "sotto"} la tua media personale (${fmtMetric(metricId, c.base.median)}).`;
}
function exploreLink(date, color) {
  return `<button type="button" class="explore c-${color}" data-go="giorno:${date}">Esplora questo giorno ${ICONS.chev}</button>`;
}

function sheetMetric(metricId, ctx, key) {
  const m = metricById(metricId);
  if (!m) return sheetFrame("Non trovato", `<p class="muted">Misura sconosciuta.</p>`);
  const mod = key ? MODS[key] : { title: m.name, color: catOf(metricId).color, icon: "leaf", art: catOf(metricId).art };
  const def = refDate(metricId, ctx);
  ensureSel(def, "m:" + metricId);
  const date = state.sel;
  const dates = windowDates(ctx, date);
  const day = ctx.map.get(date) || {};
  const v = valueOf(day, metricId);
  let valueLine = fmtMetric(metricId, v); let breakdown = ""; let chartHtml; let field = metricId;
  const chartType = mod.chart || (m.kind === "int" || m.kind === "duration" ? "bars" : "line");
  if (chartType === "sleep") {
    const st = (day.sleep && day.sleep.stages) || {};
    valueLine = `<b>${esc(dur(v))}</b>`;
    breakdown = day.sleep ? `Profondo ${dur(st.deep_min)} · Core ${dur(st.light_min)} · REM ${dur(st.rem_min)} · Sveglio ${dur(st.awake_min)}` : "";
    if (day.sleep && day.sleep.start) breakdown += `<br>A letto ${hm(day.sleep.start)} → ${hm(day.sleep.end)}`;
    chartHtml = chartSleep(dates, ctx); field = "sleep";
  } else if (chartType === "hr") {
    const rows = dates.map((d) => { const x = ctx.map.get(d); return x && x.hr_min != null && x.hr_max != null ? { lo: x.hr_min, hi: x.hr_max, avg: x.hr_avg } : null; });
    valueLine = day.hr_min != null ? `<b>${int(day.hr_min)}–${int(day.hr_max)} BPM</b>, media ${int(day.hr_avg)}` : "<b>—</b>";
    breakdown = `FC a riposo ${int(day.resting_hr)} BPM · HRV ${dec(day.hrv_ms, 0)} ms`;
    chartHtml = chartRange(dates, rows, {});
  } else if (chartType === "spo2") {
    const rows = dates.map((d) => { const x = ctx.map.get(d); return x && x.spo2_pct != null ? { lo: x.spo2_low_pct ?? x.spo2_pct, hi: x.spo2_pct, avg: x.spo2_pct } : null; });
    valueLine = day.spo2_pct != null ? `<b>${dec(day.spo2_low_pct ?? day.spo2_pct, 0)}–${dec(day.spo2_pct, 0)}%</b>, media ${dec(day.spo2_pct, 0)}` : "<b>—</b>";
    breakdown = "La fascia chiara è l'intervallo abituale, 95–100%.";
    chartHtml = chartRange(dates, rows, { band: [95, 100] });
  } else if (chartType === "bars") {
    const vals = dates.map((d) => valueOf(ctx.map.get(d), metricId));
    valueLine = `<b>${esc(fmtMetric(metricId, v))}</b>`;
    if (metricId === "steps") breakdown = `Distanza ${fmtMetric("distance_m", day.distance_m)} · Piani ${int(day.floors)} · Zona attiva ${int(day.active_zone_minutes)} min`;
    const known = vals.filter((x) => x != null);
    if (known.length) breakdown += `${breakdown ? "<br>" : ""}Media del periodo ${fmtMetric(metricId, known.reduce((a, b) => a + b, 0) / known.length)} (linea tratteggiata)`;
    chartHtml = chartBars(dates, vals, { avg: true, fmt: m.kind === "duration" ? (x) => `${Math.round(x / 60)} h` : (x) => int(x), partial: (i) => dates[i] === ctx.today && !MORNING.has(metricId) });
  } else {
    const vals = dates.map((d) => valueOf(ctx.map.get(d), metricId));
    valueLine = `<b>${esc(fmtMetric(metricId, v))}</b>`;
    chartHtml = chartLine(dates, vals, { minSpan: m.floor * 3, fmt: (x) => dec(x, m.kind === "num" ? 1 : 0) });
  }
  const color = mod.color;
  const heroData = key ? null : { big: bigMetric(metricId, valueOf(ctx.map.get(def), metricId)), line: avgLine((() => { const c = compare(ctx, metricId, def); return c.base ? `media ${fmtMetric(metricId, c.base.median)}` : "media in arrivo"; })(), compare(ctx, metricId, def).tone), when: dayWord(def, ctx) };
  const body = `${sheetHero(key || "_", ctx, { mod, data: heroData || undefined })}
    <div class="c-${color}">${trendCard("Andamento", date, valueLine, breakdown, srcOf(ctx, date, field), chartHtml)}</div>
    ${exploreLink(date, color)}
    <p class="insight">${esc(insight(metricId, ctx, date))}</p>
    <p class="muted small">${esc(m.name)}: ${esc(dirText(m))} Confronto con la mediana dei tuoi 30 giorni precedenti.</p>`;
  return sheetFrame(mod.title, body);
}
function dirText(m) {
  return m.dir === "up" ? "più alto del solito è il lato favorevole." : m.dir === "down" ? "più basso del solito è il lato favorevole." : "solo descrizione.";
}
function catOf(metricId) { return CATS.find((c) => (c.metrics || []).includes(metricId)) || CATS[0]; }
function ensureSel(def, forKey) {
  if (state.selFor !== forKey) { state.sel = def; state.selFor = forKey; }
}

function sheetRecovery(ctx) {
  const def = refDate("sleep_duration", ctx);
  ensureSel(def, "recupero");
  const date = state.sel;
  const dates = windowDates(ctx, date);
  const r = recovery(ctx.ds, date);
  const vals = dates.map((d) => { const x = recovery(ctx.ds, d); return x ? x.score : null; });
  const rows = (r ? r.parts : []).map((p) => `<li><span class="pn">${esc(p.name)} <small>${Math.round(p.weight * 100)}%</small></span>
      <span class="pv">${p.value == null ? "—" : esc(fmtMetric(p.id, p.value))}<small>${p.base ? ` · media ${esc(fmtMetric(p.id, p.base.median))}` : ""}</small></span>
      <span class="pbar"><i style="width:${p.points ?? 0}%"></i></span><b class="pp">${p.points ?? "—"}</b></li>`).join("");
  const body = `${sheetHero("recupero", ctx)}
    <div class="c-teal">${trendCard("Andamento", date, r && r.score != null ? `<b>${r.score}/100</b>, ${esc(r.label)}` : "<b>—</b>", "", "Calcolato sul telefono dai dati Google Health", chartLine(dates, vals, { minSpan: 20, fmt: (x) => int(x) }))}</div>
    <section class="panel"><h3>Da cosa nasce</h3><ul class="parts">${rows}</ul>
    <p class="muted small">Ogni voce vale ${RECOVERY.center} quando è uguale alla tua mediana dei ${RECOVERY.windowDays} giorni precedenti e si sposta di ${RECOVERY.perZ} punti per ogni scarto tipico (MAD × 1,4826), tra 0 e 100. Per la FC a riposo conta il lato basso. Il punteggio è la media pesata: sonno 40%, HRV 35%, FC a riposo 25%. Se manca una voce, si ripesano le altre. Servono almeno ${RECOVERY.minSamples} giorni di storia. Non è una diagnosi.</p></section>
    ${exploreLink(date, "teal")}`;
  return sheetFrame("Recupero", body);
}

function mealList(m) {
  if (!m || !m.meals.length) return `<p class="muted">Nessun pasto nel diario per questo giorno.</p>`;
  return `<ul class="rows">${m.meals.map((x) => `<li><div><b>${esc(x.slot)}${x.time ? ` · ${esc(x.time)}` : ""}</b><span>${esc(x.title)}</span></div>
    <div class="r">${x.kcal ? `${int((x.kcal[0] + x.kcal[1]) / 2)} kcal` : `<span class="muted">senza stima</span>`}${x.protein_g ? `<small>${int((x.protein_g[0] + x.protein_g[1]) / 2)} g prot.</small>` : ""}</div></li>`).join("")}</ul>`;
}
function sheetMeals(ctx) {
  const g = ctx.g;
  ensureSel(cardData("alimentazione", ctx).date || ctx.today, "alimentazione");
  const date = state.sel;
  const dates = windowDates(ctx, date);
  const m = mealsFor(ctx.ds, date);
  const kc = dates.map((d) => { const x = mealsFor(ctx.ds, d); return x ? x.kcal : null; });
  const pr = dates.map((d) => { const x = mealsFor(ctx.ds, d); return x ? x.protein_g : null; });
  const partial = (i) => { const x = mealsFor(ctx.ds, dates[i]); return x && (x.partial || x.n_estimated < x.n_meals); };
  const vline = m && m.kcal != null ? `<b>${int(m.kcal)} kcal</b>, ${int(m.protein_g)} g proteine` : "<b>—</b>";
  const brk = m ? `${m.n_estimated} ${m.n_estimated === 1 ? "pasto" : "pasti"} su ${m.n_meals} con una stima${m.partial ? " · giornata ancora aperta" : ""}<br>Obiettivo ${int(g.kcal[0])}–${int(g.kcal[1])} kcal e ${int(g.protein_g[0])}–${int(g.protein_g[1])} g di proteine` : "Nessun diario per questo giorno";
  const body = `${sheetHero("alimentazione", ctx)}
    <div class="c-green">${trendCard("Calorie", date, vline, brk, "Fonte: diario dei pasti di Max (stime a forbice, si usa il centro)", chartBars(dates, kc, { goal: g.kcal, partial, fmt: (x) => int(x) }))}</div>
    <section class="panel c-green"><div class="ph"><h3>Proteine</h3></div><p class="tval"><b>${m && m.protein_g != null ? int(m.protein_g) + " g" : "—"}</b> su ${int(g.protein_g[0])}–${int(g.protein_g[1])} g</p>
      ${chartBars(dates, pr, { goal: g.protein_g, partial, fmt: (x) => int(x) })}</section>
    <section class="panel"><div class="ph"><h3>Pasti del giorno</h3><span class="muted">${esc(shortDate(date))}</span></div>${mealList(m)}
    <p class="muted small">Le barre chiare sono giornate con pasti senza stima o ancora aperte: il totale è un minimo. La fascia verde è l'obiettivo massa (${esc(g.note || "")}).</p></section>`;
  return sheetFrame("Alimentazione", body);
}

function sheetSupp(ctx) {
  const local = readLocal("supp");
  const items = supplementsFor(ctx.ds, local, ctx.today);
  const streak = supplementStreak(ctx.ds, local, ctx.today);
  const days = dayRange(ctx.today, 14);
  const grid = (items.length ? items : []).map((s) => `<div class="dots"><span class="dl">${esc(s.name)}</span>${days.map((d) => { const it = supplementsFor(ctx.ds, local, d).find((x) => x.id === s.id); return `<i class="${it && it.done ? (it.from === "diario" ? "on" : "on man") : ""}" title="${esc(d)}"></i>`; }).join("")}</div>`).join("");
  const body = `${sheetHero("integratori", ctx)}
    <section class="panel"><div class="ph"><h3>Oggi</h3><span class="streak">${ICONS.flame}${streak} ${streak === 1 ? "giorno" : "giorni"} di fila</span></div>
    <ul class="checks">${items.map((s) => `<li><button type="button" class="chk ${s.done ? "on" : ""}" data-go="supp:${esc(s.id)}" ${s.from === "diario" ? "disabled" : ""} aria-pressed="${s.done}">${ICONS.check}</button>
      <div><b>${esc(s.name)}</b><span>${esc(s.dose)}${s.from === "diario" ? " · segnato dal diario" : s.from === "manuale" ? " · segnato da te" : ""}</span></div></li>`).join("")}</ul>
    <p class="muted small">Se il diario dice che li hai presi, la spunta arriva da sola. Altrimenti toccala tu: resta solo su questo telefono.</p></section>
    <section class="panel"><div class="ph"><h3>Ultimi 14 giorni</h3></div>${grid}<p class="muted small">Pieno: dal diario. Con bordo: segnato a mano.</p></section>`;
  return sheetFrame("Integratori", body);
}

function agendaList(list, ctx) {
  if (list == null) return `<p class="muted">Il calendario non è stato letto.</p>`;
  if (!list.length) return `<p class="muted">Nessun impegno.</p>`;
  return `<ul class="rows agenda">${list.map((e) => `<li><div class="time">${e.all_day ? "tutto il giorno" : `${esc(hm(e.start))}<small>${esc(hm(e.end))}</small>`}</div>
    <div><b>${esc(e.title)}</b><span>${esc(e.calendar)}${e.multi_day ? " · più giorni" : ""}</span></div></li>`).join("")}</ul>`;
}
function sheetAgenda(ctx) {
  const a = ctx.ds.life && ctx.ds.life.agenda;
  const t = agendaFor(ctx.ds, ctx.today); const tm = agendaFor(ctx.ds, addDays(ctx.today, 1));
  const stale = a && a.as_of && a.as_of !== ctx.today;
  const body = `${sheetHero("agenda", ctx)}
    <section class="panel"><div class="ph"><h3>Oggi</h3><span class="muted">${esc(fullDate(ctx.today))}</span></div>${agendaList(t, ctx)}</section>
    <section class="panel"><div class="ph"><h3>Domani</h3><span class="muted">${esc(fullDate(addDays(ctx.today, 1)))}</span></div>${agendaList(tm, ctx)}</section>
    <p class="muted small">Solo titoli e orari da Google Calendar${a && a.read_at ? `, letti il ${esc(shortDate(a.read_at.slice(0, 10)))} alle ${esc(a.read_at.slice(11, 16))}` : ""}.${stale ? " Non aggiornato a oggi." : ""}</p>`;
  return sheetFrame("Agenda", body);
}

function todoRows(list, ctx) {
  return `<ul class="checks">${list.map((i) => `<li><button type="button" class="chk ${i.done ? "on" : ""}" data-go="todo:${encodeURIComponent(i.key)}" aria-pressed="${i.done}">${ICONS.check}</button>
    <div><b>${esc(i.text)}</b><span>${esc(dayWord(i.date, ctx))}${i.priority ? ` · priorità ${esc(i.priority)}` : ""}</span></div></li>`).join("")}</ul>`;
}
function sheetTodo(ctx) {
  const v = todosView(ctx.ds, readLocal("todo"), ctx.today);
  const sec = (title, list) => list.length ? `<section class="panel"><div class="ph"><h3>${title}</h3><span class="muted">${list.length}</span></div>${todoRows(list, ctx)}</section>` : "";
  const body = v ? `${sheetHero("todo", ctx)}
    ${sec("In sospeso", v.overdue)}${sec("Oggi", v.today)}${sec("Prossimi giorni", v.upcoming)}${sec("Fatte", v.done)}
    ${v.total ? "" : `<p class="muted">Niente in lista questo mese.</p>`}
    <p class="muted small">Dalla lista delle cose da fare di lavoro. La spunta resta su questo telefono e non cambia la lista originale.</p>` : `<p class="muted">Lista non disponibile.</p>`;
  return sheetFrame("Cose da fare", body);
}

function sheetTraining(ctx) {
  ensureSel(ctx.lastComplete, "allenamenti");
  const date = state.sel;
  const dates = windowDates(ctx, date);
  const mins = dates.map((d) => { const t = trainingFor(ctx.ds, d); const dev = t.device.reduce((a, e) => a + (e.duration_min || 0), 0); return dev || null; });
  const dots = dates.map((d) => trainingFor(ctx.ds, d).diary.length > 0);
  const t = trainingFor(ctx.ds, date);
  const dev = t.device.length ? `<ul class="rows">${t.device.map((e) => `<li><div><b>${esc(e.name || "Sessione")}</b><span>${esc(hm(e.start))}–${esc(hm(e.end))}${e.avg_hr ? ` · FC media ${int(e.avg_hr)}` : ""}</span></div><div class="r">${dur(e.duration_min)}${e.calories ? `<small>${int(e.calories)} kcal</small>` : ""}</div></li>`).join("")}</ul>` : `<p class="muted">Nessuna sessione registrata dal dispositivo.</p>`;
  const dia = t.diary.length ? `<ul class="rows">${t.diary.map((s) => `<li class="col"><div><b>${esc(s.title)}</b><span>${esc([s.time ? s.time + (s.end ? "–" + s.end : "") : s.when, s.duration_min ? dur(s.duration_min) : ""].filter(Boolean).join(" · ") || "orario non detto")}</span></div>
      ${s.exercises && s.exercises.length ? `<div class="tags">${s.exercises.map((x) => `<span>${esc(x)}</span>`).join("")}</div>` : ""}</li>`).join("")}</ul>` : `<p class="muted">Niente nel diario di Max per questo giorno.</p>`;
  const tot = t.device.reduce((a, e) => a + (e.duration_min || 0), 0);
  const body = `${sheetHero("allenamenti", ctx)}
    <div class="c-orange2">${trendCard("Andamento", date, `<b>${dur(tot || null)}</b> dal dispositivo, ${t.diary.length} nel diario`, "Barre: minuti delle sessioni Fitbit. Pallino: allenamento scritto nel diario di Max.", "Fonti: Google Health e diario allenamenti", chartBars(dates, mins, { dots, fmt: (x) => int(x) }))}</div>
    <section class="panel"><div class="ph"><h3>Dal diario di Max</h3></div>${dia}</section>
    <section class="panel"><div class="ph"><h3>Dal dispositivo</h3></div>${dev}</section>
    ${exploreLink(date, "orange2")}`;
  return sheetFrame("Allenamenti", body);
}

function sheetWeight(ctx) {
  const ws = weightSeries(ctx.ds);
  if (![30, 90, 999].includes(state.range)) state.range = 90;
  const from = state.range === 999 ? (ws[0] ? ws[0].date : ctx.today) : addDays(ctx.today, -state.range + 1);
  const pts = ws.filter((w) => w.date >= from);
  const first = pts[0] ? pts[0].date : from;
  const t0 = Date.parse(first); const t1 = Date.parse(ctx.today); const span = Math.max(1, t1 - t0);
  let lo = Math.min(...pts.map((p) => p.kg)); let hi = Math.max(...pts.map((p) => p.kg));
  if (!pts.length) { lo = 80; hi = 100; }
  if (hi - lo < 2) { lo -= 1; hi += 1; }
  const tk = niceTicks(lo - 0.5, hi + 0.5, 3);
  const y = (v) => PT + (1 - (v - tk.lo) / (tk.hi - tk.lo)) * (H - PT - PB);
  const x = (d) => PL + 6 + ((Date.parse(d) - t0) / span) * (W - PL - PR - 12);
  const grid = tk.ticks.map((t) => `<line x1="${PL}" x2="${W - PR}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" class="gl"/><text x="${W - PR + 6}" y="${(y(t) + 3.5).toFixed(1)}" class="yl">${dec(t, 0)}</text>`).join("");
  const path = pts.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)} ${y(p.kg).toFixed(1)}`).join(" ");
  const dots = pts.map((p) => `<circle cx="${x(p.date).toFixed(1)}" cy="${y(p.kg).toFixed(1)}" r="4" class="ldot" style="fill:var(--k)"/>`).join("");
  const xl = `<text x="${PL + 6}" y="${H - 6}" class="xl">${esc(shortDate(first))}</text><text x="${W - PR - 6}" y="${H - 6}" class="xl" text-anchor="end">${esc(shortDate(ctx.today))}</text>`;
  const svg = `<svg class="chart" viewBox="0 0 ${W} ${H}">${grid}<path d="${path}" class="lline" style="stroke:var(--k)"/>${dots}${xl}</svg>`;
  const last = ws.at(-1);
  const list = `<ul class="rows">${ws.slice().reverse().slice(0, 8).map((w) => `<li><div><b>${esc(fullDate(w.date))}</b><span>${w.source === "bilancia" ? "bilancia via Google Health" : "pesata scritta nel diario"}</span></div><div class="r">${dec(w.kg, 1)} kg</div></li>`).join("")}</ul>`;
  const body = `${sheetHero("peso", ctx)}
    <section class="panel c-dark" id="trend"><div class="ph"><h3>Andamento</h3>${rangeSeg([30, 90, 999])}</div>
    <p class="tval">${last ? `<b>${dec(last.kg, 1)} kg</b> il ${esc(shortDate(last.date))}` : "<b>—</b>"}</p>
    <p class="tbreak">${pts.length} pesate nel periodo · obiettivo: massa (bulk)</p>${svg}</section>
    <section class="panel"><div class="ph"><h3>Pesate</h3></div>${list}</section>
    <p class="muted small">Le pesate sono poche: una linea con pochi punti dice poco. Pesarsi al mattino, sempre nello stesso modo, rende il trend leggibile.</p>`;
  return sheetFrame("Peso", body);
}

function sheetDay(date, ctx) {
  const d = ctx.map.get(date) || {};
  const m = mealsFor(ctx.ds, date);
  const t = trainingFor(ctx.ds, date);
  const supp = supplementsFor(ctx.ds, readLocal("supp"), date);
  const r = recovery(ctx.ds, date);
  const row = (label, value, go) => `<li${go ? ` data-go="${go}" class="tap"` : ""}><span>${esc(label)}</span><b>${value}</b></li>`;
  const body = `<p class="tdate big">${esc(fullDate(date))}</p>
    <section class="panel"><ul class="kv">
      ${row("Recupero", r && r.score != null ? `${r.score}/100 · ${esc(r.label)}` : "—", "x:recupero")}
      ${row("Sonno", d.sleep ? esc(dur(d.sleep.duration_min)) : "—", "x:sonno")}
      ${row("FC a riposo", d.resting_hr != null ? `${int(d.resting_hr)} BPM` : "—", "x:cuore")}
      ${row("HRV", d.hrv_ms != null ? `${dec(d.hrv_ms, 0)} ms` : "—", "x:hrv")}
      ${row("Passi", int(d.steps), "x:passi")}
      ${row("Zona attiva", d.active_zone_minutes != null ? `${int(d.active_zone_minutes)} min` : "—")}
      ${row("Calorie (dispositivo)", d.total_calories != null ? `${int(d.total_calories)} kcal` : "—")}
      ${row("Mangiato (diario)", m && m.kcal != null ? `${int(m.kcal)} kcal · ${int(m.protein_g)} g prot.` : "—", "x:alimentazione")}
      ${row("Allenamenti", `${t.device.length} dispositivo · ${t.diary.length} diario`, "x:allenamenti")}
      ${row("Integratori", supp.length ? `${supp.filter((s) => s.done).length} di ${supp.length}` : "—", "x:integratori")}
      ${row("Respiro", d.breathing_rate != null ? `${dec(d.breathing_rate, 1)} resp/min` : "—", "x:respiro")}
      ${row("Ossigeno", d.spo2_pct != null ? `${dec(d.spo2_pct, 1)}%` : "—", "x:ossigeno")}
    </ul></section>
    ${m ? `<section class="panel"><div class="ph"><h3>Pasti</h3></div>${mealList(m)}</section>` : ""}`;
  return sheetFrame("Questo giorno", body);
}

function metricRow(id, ctx) {
  const m = metricById(id);
  const date = refDate(id, ctx);
  const c = compare(ctx, id, date);
  const cat = catOf(id);
  const go = MOD_BY_METRIC[id] ? `x:${MOD_BY_METRIC[id]}` : `m:${id}`;
  return `<li class="mrow" data-go="${go}">${art(cat.art, "art sm")}<div><b>${esc(m.name)}</b>${statusPill(c.tone)}</div><div class="r big">${esc(fmtMetric(id, c.value))}</div></li>`;
}
function modRow(key, ctx) {
  const mod = MODS[key]; const d = cardData(key, ctx);
  const txt = d.big.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return `<li class="mrow" data-go="x:${key}">${art(mod.art, "art sm")}<div><b>${esc(mod.title)}</b><span class="st none">${esc((d.line || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || d.when || "")}</span></div><div class="r big">${esc(txt)}</div></li>`;
}
function catCount(cat, ctx) {
  if (cat.metrics && cat.metrics.length) {
    const rows = cat.metrics.map((id) => compare(ctx, id, refDate(id, ctx))).filter((c) => c.value != null);
    const hot = rows.filter((c) => c.z != null && Math.abs(c.z) >= METHOD.zMild).length;
    return `${hot} di ${rows.length} in evidenza`;
  }
  const k = cat.mods[0];
  if (k === "alimentazione") { const m = mealsFor(ctx.ds, ctx.today); if (!m) return "nessun pasto oggi"; const n = m.n_meals; return `${n} ${n === 1 ? "pasto" : "pasti"} oggi`; }
  if (k === "integratori") { const s = supplementsFor(ctx.ds, readLocal("supp"), ctx.today); return `${s.filter((x) => x.done).length} di ${s.length} presi oggi`; }
  if (k === "agenda") { const a = agendaFor(ctx.ds, ctx.today); return a ? `${a.filter((e) => !e.all_day).length} impegni oggi` : "non letto"; }
  if (k === "todo") { const v = todosView(ctx.ds, readLocal("todo"), ctx.today); return v ? `${v.overdue.length + v.today.length} da fare` : "—"; }
  return "";
}
function sheetLista(ctx) {
  const tiles = CATS.map((c) => `<button type="button" class="tile c-${c.color}" data-go="cat:${c.id}"><b>${esc(c.title)}</b><span>${esc(catCount(c, ctx))}</span>${art(c.art)}</button>`).join("");
  const body = `<label class="searchfield">${ICONS.search}<input id="q" type="search" placeholder="Cerca" value="${esc(state.q)}" autocomplete="off"></label>
    <div id="results"></div>
    <div class="tiles">${tiles}</div>
    <button type="button" class="done" data-go="home">Fatto</button>`;
  return sheetFrame("Lista", body, true);
}
function sheetCat(id, ctx) {
  const cat = CATS.find((c) => c.id === id) || CATS[0];
  const rows = [...(cat.mods || []).map((k) => modRow(k, ctx)), ...(cat.metrics || []).filter((mid) => metricById(mid)).map((mid) => metricRow(mid, ctx))].join("");
  return sheetFrame(cat.title, `<ul class="mrows">${rows}</ul>`);
}
function searchResults(q, ctx) {
  const s = q.trim().toLowerCase();
  if (!s) return "";
  const mods = Object.keys(MODS).filter((k) => MODS[k].title.toLowerCase().includes(s));
  const mets = METRICS.filter((m) => !MOD_BY_METRIC[m.id] && (m.name.toLowerCase().includes(s) || (m.aliases || []).some((a) => a.includes(s))) && CATS.some((c) => (c.metrics || []).includes(m.id)));
  const rows = [...mods.map((k) => modRow(k, ctx)), ...mets.map((m) => metricRow(m.id, ctx))];
  return rows.length ? `<ul class="mrows">${rows.join("")}</ul>` : `<p class="muted">Nessun risultato per «${esc(q)}».</p>`;
}
function sheetCerca(ctx) {
  return sheetFrame("Cerca", `<label class="searchfield">${ICONS.search}<input id="q" type="search" placeholder="Sonno, pasti, peso…" value="${esc(state.q)}" autocomplete="off"></label><div id="results">${searchResults(state.q, ctx)}</div>`);
}

const MOODS = [["😄", "Benissimo"], ["🙂", "Bene"], ["😐", "Così così"], ["😕", "Giù"], ["😫", "Stanco"]];
function sheetMedia(ctx) {
  const expr = ctx.rep.expression;
  const mood = readLocal("mood")[ctx.today];
  const ids = ["sleep_duration", "resting_hr", "hrv_ms", "steps", "active_zone_minutes", "breathing_rate", "spo2_pct"];
  const body = `<section class="panel media-head">${art("heart")}<h2>${esc(STATUS[expr])}</h2><p>${esc(ctx.rep.text)}</p></section>
    <ul class="mrows"><li class="mrow" data-go="umore">${art("smile", "art sm")}<div><b>Diario dell'umore</b><span class="st none">${mood ? esc(MOODS[mood.v] ? MOODS[mood.v][1] : "") + " oggi" : "Come ti senti oggi?"}</span></div><div class="r big">${mood && MOODS[mood.v] ? MOODS[mood.v][0] : ICONS.chev}</div></li></ul>
    <h3 class="sub">Le tue misure</h3><ul class="mrows">${ids.map((id) => metricRow(id, ctx)).join("")}</ul>
    <p class="muted small">«Nella tua media» vuol dire entro ${METHOD.zMild} scarti tipici dalla tua mediana dei 30 giorni prima. Non è una diagnosi.</p>`;
  return sheetFrame("Nella tua media", body);
}
function sheetUmore(ctx) {
  const map = readLocal("mood"); const cur = map[ctx.today] || {};
  const body = `<p class="muted">Come ti senti oggi, ${esc(longDate(ctx.today))}?</p>
    <div class="moods">${MOODS.map(([e, l], i) => `<button type="button" class="${cur.v === i ? "on" : ""}" data-go="mood:${i}"><span>${e}</span>${esc(l)}</button>`).join("")}</div>
    <label class="note">Una nota (resta su questo telefono)<textarea id="moodnote" rows="3" maxlength="500">${esc(cur.n || "")}</textarea></label>
    <h3 class="sub">Ultimi giorni</h3><ul class="kv">${dayRange(ctx.today, 7).reverse().map((d) => `<li><span>${esc(fullDate(d))}</span><b>${map[d] && MOODS[map[d].v] ? MOODS[map[d].v][0] : "—"}</b></li>`).join("")}</ul>`;
  return sheetFrame("Diario dell'umore", body);
}
function sheetFonti(ctx) {
  const life = ctx.ds.life || {};
  const src = life.sources || {};
  const body = `<section class="panel"><h3>Da dove arrivano i numeri</h3><ul class="kv">
    <li><span>Sonno, cuore, passi, respiro</span><b>Google Health: Fitbit Air, RingConn dove manca</b></li>
    ${Object.entries({ Pasti: src.meals, Allenamenti: src.training, Peso: src.weighins, Agenda: src.agenda, "Cose da fare": src.todos }).filter(([, v]) => v).map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join("")}
    </ul></section>
    <section class="panel"><h3>Come confronto</h3><p class="muted">Ogni misura è confrontata con la tua mediana dei ${METHOD.windowDays} giorni prima, con la dispersione robusta (MAD × ${METHOD.madScale}). Entro ${METHOD.zMild} scarti tipici è «nella tua media». La faccina riassume sonno, cuore e movimento del giorno completo più recente; servono almeno ${METHOD.minSamples} giorni di storia.</p>
    <p class="muted">Il recupero è 40% sonno, 35% HRV, 25% FC a riposo, ognuno 70 alla tua mediana e ±15 per scarto tipico.</p>
    <p class="muted">Restano fuori: finanze, referti medici, sedute con la psicologa.</p></section>
    <p class="muted small">I dati sono cifrati (AES-256-GCM, chiave da PBKDF2-SHA-256 con ${state.enc ? state.enc.i : 310000} giri). La frase segreta non lascia il telefono. Non è una diagnosi.</p>`;
  return sheetFrame("Fonti e metodo", body);
}
function sheetNovita() {
  return sheetFrame("Novità", `<section class="panel"><h3>Immy 2</h3><ul class="bul">
    <li>Nuova Home con la faccina e le schede colorate.</li><li>Recupero: un punteggio unico da sonno, HRV e FC a riposo.</li>
    <li>Alimentazione: calorie e proteine dal diario di Max, contro l'obiettivo massa.</li><li>Integratori: creatina e omega-3, con la serie di giorni.</li>
    <li>Agenda di oggi e domani, cose da fare, allenamenti dal diario accanto al Fitbit, trend del peso.</li>
    <li>Ogni scheda ha l'andamento a 7 o 30 giorni: tocca o scorri il grafico per leggere un giorno.</li><li>Lista e ricerca per categorie.</li></ul></section>`);
}
function sheetMigliora() {
  return sheetFrame("Migliora l'app", `<section class="panel"><p>Cosa vorresti vedere? Scrivilo a Marco in chat: l'app non manda niente da sola.</p>
    <p class="muted small">Idee già in lista: diario dell'umore nei grafici, idratazione, obiettivo passi.</p></section>`);
}

function sheetFrame(title, body, lista = false) {
  return `<div class="scrim" data-go="close"></div><section class="sheet${lista ? " lista" : ""}" role="dialog" aria-label="${esc(title)}">
    <div class="grab"></div><header class="sh"><h2>${esc(title)}</h2><button type="button" class="x" data-go="close" aria-label="Chiudi">${ICONS.close}</button></header>
    <div class="sbody">${body}</div></section>`;
}

// ---------------------------------------------------------------- routing / render
function parseRoute() {
  const h = decodeURIComponent((location.hash || "#/").slice(1));
  const parts = h.split("/").filter(Boolean);
  if (!parts.length) return { name: "home" };
  if (parts[0] === "x") return { name: "mod", id: parts[1] };
  if (parts[0] === "m") return { name: "metric", id: parts[1] };
  if (parts[0] === "lista" && parts[1]) return { name: "cat", id: parts[1] };
  if (parts[0] === "giorno") return { name: "giorno", id: parts[1] };
  return { name: parts[0] };
}
function sheetFor(route, ctx) {
  if (!ctx) return route.name === "novita" ? sheetNovita() : route.name === "migliora" ? sheetMigliora() : "";
  switch (route.name) {
    case "mod": {
      const k = route.id;
      if (k === "recupero") return sheetRecovery(ctx);
      if (k === "alimentazione") return sheetMeals(ctx);
      if (k === "integratori") return sheetSupp(ctx);
      if (k === "agenda") return sheetAgenda(ctx);
      if (k === "todo") return sheetTodo(ctx);
      if (k === "allenamenti") return sheetTraining(ctx);
      if (k === "peso") return sheetWeight(ctx);
      if (MODS[k] && MODS[k].metric) return sheetMetric(MODS[k].metric, ctx, k);
      return "";
    }
    case "metric": return sheetMetric(route.id, ctx, MOD_BY_METRIC[route.id]);
    case "lista": return sheetLista(ctx);
    case "cat": return sheetCat(route.id, ctx);
    case "cerca": return sheetCerca(ctx);
    case "media": return sheetMedia(ctx);
    case "umore": return sheetUmore(ctx);
    case "giorno": return sheetDay(route.id, ctx);
    case "fonti": return sheetFonti(ctx);
    case "novita": return sheetNovita();
    case "migliora": return sheetMigliora();
    default: return "";
  }
}
let lastRouteKey = "";
function render() {
  const route = parseRoute();
  const key = location.hash || "#/";
  const prev = app.querySelector(".sbody");
  const keep = prev && key === lastRouteKey ? prev.scrollTop : 0;
  const homeScroll = window.scrollY;
  if (key !== lastRouteKey && route.name !== "mod" && route.name !== "metric") state.selFor = "";
  if (state.range !== 7 && state.range !== 30 && !(route.name === "mod" && route.id === "peso")) state.range = 7;
  if (route.name === "mod" && route.id === "peso" && state.range === 7) state.range = 90;
  if (route.name === "mod" && route.id === "peso" && state.range === 30 && false) state.range = 30;
  let ctx = null;
  if (state.dataset) ctx = context();
  const err = state.error ? `<p class="banner err">${esc(state.error)}</p>` : "";
  const sheet = sheetFor(route, ctx);
  app.innerHTML = `<main class="home${sheet ? " under" : ""}">${err}${viewHome(ctx)}</main>${tabbar(route)}${sheet ? `<div class="layer">${sheet}</div>` : ""}`;
  document.body.classList.toggle("locked-scroll", Boolean(sheet));
  const body = app.querySelector(".sbody");
  if (body && keep) body.scrollTop = keep;
  if (!sheet) window.scrollTo(0, homeScroll);
  if (route.name === "lista" || route.name === "cerca") {
    const box = document.getElementById("results");
    if (box && ctx) box.innerHTML = searchResults(state.q, ctx);
  }
  lastRouteKey = key;
}

function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

function onClick(event) {
  const el = event.target.closest("[data-go]");
  if (!el || !app.contains(el)) return;
  if (dragMoved) { dragMoved = false; return; }
  const g = el.dataset.go;
  if (g === "close" || g === "home") return go("#/");
  if (g === "menu") return openMenu();
  if (g === "unlock") return openUnlock();
  if (g === "demo") return chooseDemo();
  if (["lista", "cerca", "media", "umore", "novita", "migliora", "fonti"].includes(g)) return go("#/" + g);
  if (g.startsWith("x:")) return go("#/x/" + g.slice(2));
  if (g.startsWith("m:")) return go("#/m/" + g.slice(2));
  if (g.startsWith("cat:")) return go("#/lista/" + g.slice(4));
  if (g.startsWith("giorno:")) return go("#/giorno/" + g.slice(7));
  if (g.startsWith("range:")) { state.range = Number(g.slice(6)); localStorage.setItem(RANGE_KEY, String(state.range)); return render(); }
  if (g.startsWith("supp:")) {
    const ctx = context(); const map = readLocal("supp"); const id = g.slice(5);
    const day = map[ctx.today] || {}; day[id] = !day[id]; map[ctx.today] = day; writeLocal("supp", map); return render();
  }
  if (g.startsWith("todo:")) {
    const k = decodeURIComponent(g.slice(5)); const map = readLocal("todo");
    if (map[k]) delete map[k]; else map[k] = true; writeLocal("todo", map); return render();
  }
  if (g.startsWith("mood:")) {
    const ctx = context(); const map = readLocal("mood"); const cur = map[ctx.today] || {};
    cur.v = Number(g.slice(5)); map[ctx.today] = cur; writeLocal("mood", map); return render();
  }
}

// Tap or swipe on a chart to pick a day.
let dragging = false; let dragMoved = false;
function pickFromChart(event) {
  const svg = app.querySelector("#trend svg.chart[data-dates]");
  if (!svg) return;
  const rect = svg.getBoundingClientRect();
  const dates = svg.dataset.dates.split(",");
  const x = ((event.clientX - rect.left) / rect.width) * W;
  const i = Math.max(0, Math.min(dates.length - 1, Math.floor((x - PL) / ((W - PL - PR) / dates.length))));
  if (dates[i] && dates[i] !== state.sel) { state.sel = dates[i]; render(); }
}
function onPointerDown(event) {
  const svg = event.target.closest("#trend svg.chart[data-dates]");
  if (!svg) return;
  dragging = true; dragMoved = false;
  pickFromChart(event);
}
function onPointerMove(event) { if (dragging) { dragMoved = true; pickFromChart(event); } }
function onPointerUp() { dragging = false; setTimeout(() => { dragMoved = false; }, 0); }

function onInput(event) {
  if (event.target.id === "q") {
    state.q = event.target.value;
    const box = document.getElementById("results");
    if (box && state.dataset) box.innerHTML = searchResults(state.q, context());
  }
  if (event.target.id === "moodnote") {
    const ctx = context(); const map = readLocal("mood"); const cur = map[ctx.today] || {};
    cur.n = event.target.value.slice(0, 500); map[ctx.today] = cur; writeLocal("mood", map);
  }
}

// ---------------------------------------------------------------- data, unlock, menu (same flow as v1)
function chooseDemo() {
  if (!state.demo) { state.error = "Non riesco a caricare i dati di esempio."; render(); return; }
  state.dataset = state.demo; state.mode = "demo"; state.error = "";
  localStorage.setItem(MODE_KEY, "demo");
  go("#/");
}
async function decryptPayload(key, payload) {
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(payload.v) }, key, b64ToBytes(payload.c));
  return new TextDecoder().decode(clear);
}
async function openMine(password, remember) {
  if (!state.enc) throw new Error("Nessun archivio cifrato su questo sito.");
  if (!crypto.subtle) throw new Error("Questo browser non decifra. Serve HTTPS.");
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64ToBytes(state.enc.s), iterations: state.enc.i, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, true, ["decrypt"]);
  const text = await decryptPayload(key, state.enc);
  state.dataset = JSON.parse(text); state.mode = "mine"; state.error = ""; state.banner = "";
  localStorage.setItem(MODE_KEY, "mine");
  if (remember) { const raw = await crypto.subtle.exportKey("raw", key); localStorage.setItem(KEY_KEY, bytesToB64(new Uint8Array(raw))); }
  else localStorage.removeItem(KEY_KEY);
}
async function openMineFromRaw(b64) {
  const key = await crypto.subtle.importKey("raw", b64ToBytes(b64), { name: "AES-GCM" }, false, ["decrypt"]);
  state.dataset = JSON.parse(await decryptPayload(key, state.enc));
  state.mode = "mine"; localStorage.setItem(MODE_KEY, "mine");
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
    ["demo", "Dati di esempio", state.mode === "demo"], ["mine", "I miei dati", state.mode === "mine"],
    ["fonti", "Fonti e metodo", false], ["share", "Esporta (zip sul telefono)", false],
  ];
  if (localStorage.getItem(KEY_KEY)) items.push(["forget", "Esci e dimentica la chiave", false]);
  dialog.innerHTML = items.map(([id, label, cur]) => `<button type="button" class="item" data-act="${id}" ${cur ? `aria-current="true"` : ""}>${esc(label)}</button>`).join("")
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
function onMenuClick(event) {
  const b = event.target.closest("[data-act]"); if (!b) return;
  document.getElementById("menu").close();
  const act = b.dataset.act;
  if (act === "demo") chooseDemo();
  else if (act === "mine") {
    if (state.mode === "mine") return;
    const raw = localStorage.getItem(KEY_KEY);
    if (raw && state.enc) openMineFromRaw(raw).then(render).catch(openUnlock); else openUnlock();
  } else if (act === "fonti") go("#/fonti");
  else if (act === "share") share();
  else if (act === "forget") forgetKey();
}
async function share() {
  const enc = new TextEncoder();
  const mode = state.mode === "mine" ? "miei" : state.mode === "locked" ? "non sbloccati" : "demo";
  const local = { integratori: readLocal("supp"), cose_fatte: readLocal("todo"), umore: readLocal("mood") };
  const files = [
    { name: "LEGGIMI.txt", data: enc.encode("Immy — esportazione locale\nCreata sul dispositivo. Non è un documento medico.\nLa frase segreta non è in questo file.\n") },
    { name: "mode.txt", data: enc.encode(mode + "\n") },
    { name: "locale.json", data: enc.encode(JSON.stringify(local, null, 2) + "\n") },
  ];
  if (state.dataset) files.splice(2, 0, { name: "dataset.json", data: enc.encode(JSON.stringify(state.dataset, null, 2) + "\n") });
  const file = new File([zipStore(files)], `immy-${todayFor()}.zip`, { type: "application/zip" });
  try { if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Immy" }); return; } }
  catch (err) { if (err && err.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
let seenVersion = "";
async function checkVersion() {
  try {
    const r = await fetch("./version.txt?t=" + Date.now(), { cache: "no-store" });
    if (!r.ok) return;
    const v = (await r.text()).trim();
    if (v && seenVersion && seenVersion !== v) location.reload();
    seenVersion = v || seenVersion;
  } catch { /* offline */ }
}

async function boot() {
  const saved = Number(localStorage.getItem(RANGE_KEY));
  if ([7, 30].includes(saved)) state.range = saved;
  const params = new URLSearchParams(location.search);
  try {
    const [d, e] = await Promise.all([fetch("./demo/dataset.json"), fetch("./dataset.enc.json", { cache: "no-store" })]);
    state.demo = d.ok ? await d.json() : null;
    state.enc = e.ok ? await e.json() : null;
  } catch { state.error = "Non riesco a leggere i file dell'app."; }
  const savedMode = localStorage.getItem(MODE_KEY);
  const raw = localStorage.getItem(KEY_KEY);
  const wantDemo = params.get("demo") === "1" || savedMode === "demo" || !state.enc;
  if (wantDemo && state.demo) { state.dataset = state.demo; state.mode = "demo"; }
  else if (state.enc && raw && crypto.subtle) {
    try { await openMineFromRaw(raw); }
    catch { localStorage.removeItem(KEY_KEY); state.mode = "locked"; state.banner = "Non riesco a leggere i dati salvati. Serve di nuovo la frase segreta, oppure la demo."; }
  } else if (state.enc) state.mode = "locked";
  else state.error = state.error || "Mancano i dati di esempio.";

  app.addEventListener("click", onClick);
  app.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  app.addEventListener("input", onInput);
  document.getElementById("menu").addEventListener("click", onMenuClick);
  document.getElementById("unlock-cancel").addEventListener("click", () => document.getElementById("unlock").close());
  document.getElementById("unlock-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = document.getElementById("unlock-go"); const err = document.getElementById("unlock-err");
    button.disabled = true; err.textContent = "Sto aprendo…";
    try {
      await openMine(document.getElementById("pw").value, document.getElementById("remember").checked);
      document.getElementById("pw").value = "";
      document.getElementById("unlock").close();
      render();
    } catch { err.textContent = "Frase segreta non riconosciuta."; }
    finally { button.disabled = false; }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && (location.hash || "#/") !== "#/") go("#/"); });
  window.addEventListener("hashchange", render);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkVersion(); });
  render();
  checkVersion();
  if ("serviceWorker" in navigator && params.get("nosw") !== "1" && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
  }
}

boot();
