// Immy v3. Italian UI, offline PWA, no network calls except this site's static files.
// Home with the face, card grid, bottom sheets with 7G/30G trends, Lista, search.
import { METHOD, METRICS, analyze, formatValue, longDate, metricById, valueOf } from "./summary.js";
import {
  CONSIST, MOOD_LEVELS, RECOVERY, REG, addDays, agendaFor, baselineOf, clockText, dayMap, dayRange, goalState, goals, hasWorkout,
  mealsFor, meetingCorrelation, meetingsDay, moodLevel, recovery, refDays, regularity, sleepTimes, supplementStreak, supplementsFor,
  todosView, trainingFor, weekStart, weeksView, weightSeries, workoutCount,
} from "./life.js";
import { ICONS, art, avatar } from "./art.js";
import {
  BANDS, PARTS, SLEEP_GOAL_MIN, STAGES, bandOf, durationLabel, nightOf, sleepAdvice, sleepScore, sleepStressLabel, stageInsight,
  stressDay, stressNight, stressNights, stressOf,
} from "./sleepx.js";
import { BULK, balanceAverage, balanceBand, burnedOf, calorieDay, mealsStatus, signedKcal } from "./calories.js";
import { attachSheetDrag, countUp, drawCharts, popEl, reduced } from "./fx.js";
import { zipStore } from "./zip.js";

const MODE_KEY = "immy.mode";
const KEY_KEY = "immy.key";
const RANGE_KEY = "immy.range";
const LOCAL = (kind) => `immy.${kind}.${state.mode === "mine" ? "mine" : "demo"}`;

const state = { mode: "demo", dataset: null, demo: null, enc: null, range: 7, sel: null, selFor: "", sst: 1, banner: "", error: "", q: "" };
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

function shortLine(text, n = 28) {
  const s = String(text || "").trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > 12 ? cut.slice(0, sp) : cut).trim()}…`;
}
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
  stress: { title: "Stress", color: "sky", icon: "wave", art: "gauge" },
  passi: { title: "Passi", color: "orange", icon: "steps", art: "sneaker", metric: "steps", chart: "bars", when: "day" },
  allenamenti: { title: "Allenamenti", color: "orange2", icon: "bolt", art: "dumbbell" },
  alimentazione: { title: "Alimentazione", color: "green", icon: "fork", art: "plate" },
  calorie: { title: "Calorie", color: "gold", icon: "flame", art: "flame" },
  integratori: { title: "Integratori", color: "violet", icon: "pill", art: "pills" },
  peso: { title: "Peso", color: "dark", icon: "scale", art: "scale" },
  agenda: { title: "Agenda", color: "blue", icon: "cal", art: "calendar", wide: true },
  todo: { title: "Cose da fare", color: "indigo", icon: "todo", art: "checklist", wide: true },
  respiro: { title: "Frequenza respiratoria", short: "Respiro", color: "teal2", icon: "lungs", art: "lungs", metric: "breathing_rate", chart: "line", when: "morning" },
  ossigeno: { title: "Ossigeno", color: "blue2", icon: "drop", art: "oximeter", metric: "spo2_pct", chart: "spo2", when: "morning" },
  hrv: { title: "Variabilità cardiaca", color: "pink", icon: "wave", art: "wave", metric: "hrv_ms", chart: "line", when: "morning" },
  umore: { title: "Umore", color: "amber", icon: "smile", art: "smile" },
  riunioni: { title: "Carico riunioni", color: "blue2", icon: "video", art: "meet" },
  temperatura: { title: "Temperatura cutanea", short: "Temperatura", color: "rose", icon: "thermo", art: "thermo", metric: "skin_temp_delta", chart: "line", when: "morning" },
  regolarita: { title: "Regolarità del sonno", color: "purple", icon: "moon", art: "bed" },
  costanza: { title: "Costanza allenamenti", color: "orange2", icon: "flame", art: "flame" },
};
// Home card order. Recupero lives in the face and the status pill, not as a card.
// Regolarità and Costanza stay inside the Sonno and Allenamenti sheets. Luca changes this order in chat.
const HOME = ["sonno", "cuore", "stress", "alimentazione", "calorie", "allenamenti", "passi", "agenda", "integratori", "todo", "umore", "peso", "riunioni", "temperatura", "respiro", "ossigeno"];
const MOD_BY_METRIC = Object.fromEntries(Object.entries(MODS).filter(([, m]) => m.metric).map(([k, m]) => [m.metric, k]));
const MORNING = new Set(["sleep_duration", "sleep_efficiency", "sleep_deep", "sleep_rem", "sleep_light", "sleep_awake", "resting_hr", "hrv_ms", "spo2_pct", "spo2_low_pct", "breathing_rate", "skin_temp_delta", "weight_kg"]);
const CATS = [
  { id: "recupero", title: "Recupero", color: "teal", art: "leaf", mods: ["recupero"] },
  { id: "agenda", title: "Agenda", color: "blue", art: "calendar", mods: ["agenda"] },
  { id: "alimentazione", title: "Alimentazione", color: "green", art: "plate", mods: ["alimentazione", "calorie"] },
  { id: "integratori", title: "Integratori", color: "violet", art: "pills", mods: ["integratori"] },
  { id: "todo", title: "Cose da fare", color: "indigo", art: "checklist", mods: ["todo"] },
  { id: "umore", title: "Umore", color: "amber", art: "smile", mods: ["umore"] },
  { id: "sonno", title: "Sonno", color: "purple", art: "bed", mods: ["regolarita"], metrics: ["sleep_duration", "sleep_efficiency", "sleep_deep", "sleep_rem", "sleep_awake"] },
  { id: "cuore", title: "Cuore", color: "red", art: "heart", metrics: ["resting_hr", "hrv_ms", "hr_avg", "hr_min", "hr_max"] },
  { id: "stress", title: "Stress", color: "sky", art: "gauge", mods: ["stress"] },
  { id: "allenamenti", title: "Allenamenti", color: "orange2", art: "dumbbell", mods: ["allenamenti", "costanza"], metrics: ["exercise_min", "exercise_count"] },
  { id: "movimento", title: "Movimento", color: "orange", art: "sneaker", metrics: ["steps", "distance_m", "floors", "active_zone_minutes", "active_calories", "total_calories", "sedentary_min"] },
  { id: "riunioni", title: "Carico riunioni", color: "blue2", art: "meet", mods: ["riunioni"] },
  { id: "corpo", title: "Temperatura e corpo", color: "rose", art: "thermo", mods: ["temperatura"], metrics: ["body_fat_pct"] },
  { id: "vitali", title: "Parametri vitali", color: "teal2", art: "lungs", metrics: ["breathing_rate", "spo2_pct", "spo2_low_pct"] },
  { id: "peso", title: "Peso", color: "dark", art: "scale", mods: ["peso"] },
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
  if (key === "regolarita") {
    const date = refDate("sleep_duration", ctx);
    const r = regularity(ctx.ds, date);
    return { big: `<b>${r.score == null ? "—" : r.score}</b><small>/100</small>`, ring: r.score, line: avgLine(r.score == null ? "servono almeno 4 notti" : `${r.label} · ${r.n} notti`, r.score == null ? "none" : r.score >= 65 ? "in" : "downb"), when: dayWord(date, ctx) };
  }
  if (key === "stress") {
    const date = refDate("sleep_duration", ctx);
    const n = stressNight(ctx.ds, date);
    if (!n || n.avg == null) return { big: `<b>—</b>`, line: avgLine(stressOf(ctx.ds) ? "nessuna stima per stanotte" : "dati in arrivo", "none"), when: dayWord(date, ctx) };
    const l = sleepStressLabel(n.avg);
    return { big: `<b>${n.avg}</b><small>/100</small>`, line: avgLine(`${l.label} nel sonno · stima`, l.tone === "ok" ? "in" : "downb"), when: dayWord(date, ctx), date };
  }
  if (key === "umore") {
    const map = readLocal("mood"); const e = map[ctx.today];
    const levels = dayRange(ctx.today, 7).map((d) => moodLevel(map[d])).filter((x) => x != null);
    const mean = levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : null;
    const has = e && MOOD_LEVELS[e.v];
    return {
      big: has ? `<b class="emoji">${MOOD_LEVELS[e.v][0]}</b>` : `<b>—</b>`,
      line: avgLine(has ? MOOD_LEVELS[e.v][1] : "tocca per segnare", has ? "in" : "none"),
      when: "oggi",
    };
  }
  if (key === "riunioni") {
    const t = meetingsDay(ctx.ds, ctx.today); const tm = meetingsDay(ctx.ds, addDays(ctx.today, 1));
    if (!t && !tm) return { big: `<b>—</b>`, line: avgLine("calendario non letto", "none"), when: "" };
    const cur = t || { n: 0, min: 0 };
    const big = cur.min ? durParts(cur.min) : `<b>0</b><small>h</small>`;
    const line = tm ? avgLine(`domani ${tm.n} · ${dur(tm.min)}`, tm.min >= 240 ? "downb" : "in") : avgLine(`${cur.n} ${cur.n === 1 ? "riunione" : "riunioni"}`, "in");
    return { big, line, when: "oggi" };
  }
  if (key === "costanza") {
    const wv = weeksView(ctx.ds, ctx.today);
    const cur = wv.current;
    return { big: `<b>${wv.streak}</b><small>${wv.streak === 1 ? "settimana" : "settimane"} di fila</small>`, line: avgLine(cur ? `questa sett. ${cur.active} su ${CONSIST.targetDays} giorni` : "—", cur && cur.ok ? "in" : "none"), when: "" };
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
    return { big: `<b>${n}</b><small>su 7</small>`, line: avgLine(`media ${dec(avg, 1)} a sett.`, tone) };
  }
  if (key === "calorie") {
    const today = calorieDay(ctx.ds, ctx.today);
    const yest = calorieDay(ctx.ds, addDays(ctx.today, -1));
    const c = today.burned ? today : yest;
    const date = c.date;
    if (!c.burned) return { big: `<b>—</b>`, line: avgLine("dati in arrivo", "none"), when: "" };
    const finora = c.partialDay ? " · finora" : "";
    const st = mealsStatus(c);
    const band = balanceBand(c.balance);
    let line, tone;
    if (c.balance != null) {
      tone = band.tone === "ok" ? "in" : band.tone === "warn" ? "downb" : "none";
      line = `${band.label} ${signedKcal(c.balance)}${c.partialMeals || c.partialDay ? " · provvisorio" : ""}`;
    } else {
      tone = "none";
      const yb = yest.balance != null && date === ctx.today ? ` · ieri ${signedKcal(yest.balance)}` : "";
      line = `${st || "pasti non registrati"}${yb}`;
    }
    return { big: `<b>${int(c.burned.total)}</b><small>kcal${c.partialDay ? " finora" : ""}</small>`, line: avgLine(line, tone), when: dayWord(date, ctx) + (c.partialDay ? " · finora" : ""), date };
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
      line: avgLine(`obiettivo ${int(g.kcal[0])}`, st === "in" ? "in" : st ? "downb" : "none"),
      when: m ? dayWord(date, ctx) + (m.partial ? " · parziale" : "") : "", date,
    };
  }
  if (key === "integratori") {
    const items = supplementsFor(ctx.ds, readLocal("supp"), ctx.today);
    const done = items.filter((i) => i.done).length;
    const names = items.map((s) => (s.name || s.id || "").toLowerCase()).filter(Boolean).join(", ");
    return { big: items.length ? `<b>${done}</b><small>/${items.length}</small>` : `<b>—</b>`, line: `<div class="avg"><span>${esc(names || "nessun integratore")}</span></div>` };
  }
  if (key === "peso") {
    const ws = weightSeries(ctx.ds);
    const last = ws.at(-1);
    const old = last && ws.length >= 2 ? ws[ws.length - 2] : null;
    const delta = last && old ? last.kg - old.kg : null;
    const tone = delta == null ? "none" : Math.abs(delta) < 0.3 ? "in" : delta > 0 ? "upn" : "downn";
    const deltaTxt = delta == null ? "una pesata" : Math.abs(delta) < 0.15 ? `come il ${shortDate(old.date)}` : `${delta > 0 ? "+" : ""}${dec(delta, 1)} dal ${shortDate(old.date)}`;
    return { big: last ? `<b>${dec(last.kg, 1)}</b><small>kg</small>` : `<b>—</b>`, line: avgLine(deltaTxt, tone), when: last ? shortDate(last.date) : "" };
  }
  if (key === "agenda") {
    const t = agendaFor(ctx.ds, ctx.today);
    const tm = agendaFor(ctx.ds, addDays(ctx.today, 1));
    if (t == null) return { big: `<b>—</b>`, line: avgLine("calendario non letto", "none"), list: "" };
    const timed = (list) => (list || []).filter((e) => !e.all_day);
    const todayE = timed(t); const tomE = timed(tm);
    const next = todayE[0] ? { ...todayE[0], tomorrow: false } : tomE[0] ? { ...tomE[0], tomorrow: true } : null;
    if (!next) return { big: `<b>—</b>`, line: `<div class="avg"><span>Niente in agenda</span></div>` };
    return {
      big: next.tomorrow ? `<b>${esc(hm(next.start))}</b><small>domani</small>` : `<b>${esc(hm(next.start))}</b>`,
      line: `<div class="avg"><span>${esc(next.title)}</span></div>`,
    };
  }
  if (key === "todo") {
    const v = todosView(ctx.ds, readLocal("todo"), ctx.today);
    if (!v) return { big: `<b>—</b>`, line: avgLine("lista non letta", "none"), list: "" };
    const first = [...v.overdue, ...v.today, ...v.upcoming][0];
    const open = v.overdue.length + v.today.length;
    return {
      big: `<b>${open}</b><small>da fare</small>`,
      line: first ? `<div class="avg"><span>${esc(shortLine(first.text))}</span></div>` : avgLine("niente in lista", "in"),
    };
  }
  return { big: "", line: "" };
}

function ring(score, size = 64, stroke = 9) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  const p = score == null ? 0 : Math.max(0, Math.min(100, score)) / 100;
  return `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".16" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" class="arc" style="--c:${c.toFixed(1)}" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-size="${size * 0.3}" font-weight="800" fill="currentColor">${score == null ? "—" : score}</text></svg>`;
}

function card(key, ctx, idx = 0) {
  const mod = MODS[key];
  const d = cardData(key, ctx);
  const title = mod.short || mod.title;
  return `<button type="button" class="card c-${mod.color}" style="--i:${idx}" data-go="x:${key}">
    <div class="ct"><i>${ICONS[mod.icon]}</i>${esc(title)}</div>
    <div class="cv">${d.big}</div>
    ${d.line || ""}
    ${art(mod.art)}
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
  return `<div class="topbar"><span class="sp"></span>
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
  return `${topbar()}${hero(ctx)}${banner}
    <section class="grid">${HOME.map((k, i) => card(k, ctx, i)).join("")}</section>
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
function frame(dates, max, min, ticks, fmt, xlabel) {
  const sw = (W - PL - PR) / dates.length;
  const y = (v) => PT + (1 - (v - min) / (max - min || 1)) * (H - PT - PB);
  const grid = ticks.map((t) => `<line x1="${PL}" x2="${W - PR}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" class="gl"/><text x="${W - PR + 6}" y="${(y(t) + 3.5).toFixed(1)}" class="yl">${esc(fmt(t))}</text>`).join("");
  const xl = dates.map((d, i) => {
    const show = xlabel || dates.length <= 8 || i % 7 === (dates.length - 1) % 7;
    return show ? `<text x="${(PL + sw * i + sw / 2).toFixed(1)}" y="${H - 6}" class="xl" text-anchor="middle">${xlabel ? esc(xlabel(d, i)) : dates.length <= 8 ? initial(d) : Number(d.slice(8))}</text>` : "";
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
  const maxV = opts.max || Math.max(1, ...known, goal ? goal[1] * 1.08 : 0);
  let t;
  if (opts.fixedTicks) t = { hi: opts.max, ticks: opts.fixedTicks };
  else if (opts.hours) { const th = niceTicks(0, maxV / 60, 3); t = { hi: th.hi * 60, ticks: th.ticks.map((x) => x * 60) }; }
  else t = niceTicks(0, maxV, 3);
  const f = frame(dates, t.hi, 0, t.ticks, opts.fmt || (opts.hours ? (v) => `${Math.round(v / 60)} h` : (v) => int(v)), opts.xlabel);
  const bw = Math.max(3, Math.min(26, f.sw * 0.62));
  let body = "";
  if (goal) body += `<rect x="${PL}" width="${W - PL - PR}" y="${f.y(goal[1]).toFixed(1)}" height="${Math.max(2, f.y(goal[0]) - f.y(goal[1])).toFixed(1)}" class="band"/>`;
  vals.forEach((v, i) => {
    if (v == null) return;
    const y0 = f.y(v);
    body += `<rect x="${(f.cx(i) - bw / 2).toFixed(1)}" y="${y0.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1.5, H - PB - y0).toFixed(1)}" rx="${Math.min(5, bw / 2)}" class="bar${dates[i] === state.sel ? " on" : ""}${opts.partial && opts.partial(i) ? " partial" : ""}" style="fill:${opts.fill ? opts.fill(i) : "var(--k)"}"/>`;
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
    `<div class="legend"><span><i class="s-deep"></i>Profondo</span><span><i class="s-core"></i>Leggero</span><span><i class="s-rem"></i>REM</span><span><i class="s-awake"></i>Sveglio</span></div>`;
}
function chartRange(dates, rows, opts) {
  const known = rows.filter(Boolean);
  let lo = Math.min(...known.map((r) => r.lo), opts.band ? opts.band[0] : Infinity);
  let hi = Math.max(...known.map((r) => r.hi), opts.band ? opts.band[1] : -Infinity);
  if (!known.length) { lo = 0; hi = 1; }
  const t = opts.ticks ? { lo: Math.min(...opts.ticks), hi: Math.max(...opts.ticks), ticks: opts.ticks } : niceTicks(lo - (hi - lo) * 0.08, hi + (hi - lo) * 0.08, 3);
  const f = frame(dates, t.hi, t.lo, t.ticks, opts.fmt || ((v) => int(v)));
  const bw = Math.max(4, Math.min(14, f.sw * 0.45));
  let body = "";
  (opts.lines || []).forEach((v) => { body += `<line x1="${PL}" x2="${W - PR}" y1="${f.y(v).toFixed(1)}" y2="${f.y(v).toFixed(1)}" class="avgln"/>`; });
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
  const artBlock = d.ring != null ? `<div class="ringart">${ring(d.ring, 104, 13)}</div>` : art(mod.art);
  return `<div class="card hero-card c-${mod.color}"><div class="ct"><i>${ICONS[mod.icon]}</i>${esc(opts.title || mod.title)}${d.when ? `<span class="when">${esc(d.when)}</span>` : ""}</div>
    <div class="cv">${d.big}</div>${d.line || ""}${artBlock}</div>`;
}
function rangeSeg(options = [7, 30]) {
  if (!options.length) return "";
  return `<div class="seg">${options.map((n) => `<button type="button" class="${state.range === n ? "on" : ""}" data-go="range:${n}">${n === 999 ? "Tutto" : n + "G"}</button>`).join("")}</div>`;
}
function trendCard(title, date, valueLine, breakdown, source, chartHtml, options, dateLabel) {
  return `<section class="panel trend" id="trend"><div class="ph"><h3>${esc(title)}</h3>${rangeSeg(options)}</div>
    <p class="tdate">${esc(dateLabel || fullDate(date))}</p>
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
    breakdown = day.sleep ? `Profondo ${dur(st.deep_min)} · Leggero ${dur(st.light_min)} · REM ${dur(st.rem_min)} · Sveglio ${dur(st.awake_min)}` : "";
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
    chartHtml = chartLine(dates, vals, { minSpan: m.floor * 3, fmt: (x) => dec(x, m.kind === "num" || m.kind === "temp" ? 1 : 0) });
  }
  const color = mod.color;
  const heroData = key ? null : { big: bigMetric(metricId, valueOf(ctx.map.get(def), metricId)), line: avgLine((() => { const c = compare(ctx, metricId, def); return c.base ? `media ${fmtMetric(metricId, c.base.median)}` : "media in arrivo"; })(), compare(ctx, metricId, def).tone), when: dayWord(def, ctx) };
  const top = key === "sonno" ? sleepTop(ctx, date, def) : sheetHero(key || "_", ctx, { mod, data: heroData || undefined });
  const body = `${top}
    <div class="c-${color}">${trendCard("Andamento", date, valueLine, breakdown, srcOf(ctx, date, field), chartHtml)}</div>
    ${exploreLink(date, color)}
    ${key === "sonno" ? regLink(ctx) : ""}
    <p class="insight">${esc(insight(metricId, ctx, date))}</p>
    <p class="muted small">${esc(m.name)}: ${esc(dirText(m))} Confronto con la mediana dei tuoi 30 giorni precedenti.</p>`;
  return sheetFrame(mod.title, body);
}
function regLink(ctx) {
  const r = regularity(ctx.ds, refDate("sleep_duration", ctx));
  return `<button type="button" class="explore c-purple" data-go="x:regolarita"><span>Regolarità del sonno${r.score != null ? ` · <b>${r.score}</b>/100, ${esc(r.label.toLowerCase())}` : ""}</span>${ICONS.chev}</button>`;
}
// ---------------------------------------------------------------- deep sleep and stress (v3.2)
function dateStrip(ctx, date, def, has) {
  const win = dayRange(def, 7);
  const days = win.includes(date) ? win : dayRange(date, 7);
  return `<div class="dstrip">${days.map((d) => `<button type="button" class="${d === date ? "on" : ""}${has && !has(d) ? " off" : ""}" data-go="sel:${d}"><small>${esc(initial(d))}</small><b>${Number(d.slice(8))}</b></button>`).join("")}</div>`;
}
function hmm(min) {
  if (min == null) return "—";
  const m = Math.round(min); const h = Math.floor(m / 60); const r = m % 60;
  return h ? `${h} h${r ? " " + String(r).padStart(2, "0") : ""}` : `${r} min`;
}
// Half-circle gauge. The value arc draws in (same keyframes as the recovery ring); the number counts up.
function gauge(value, color, track) {
  const v = value == null ? 0 : Math.max(0, Math.min(100, value));
  const arc = "M24 128 A106 106 0 0 1 236 128";
  const tr = track
    ? track.map((b) => `<path d="${arc}" pathLength="100" fill="none" stroke="${b.color}" stroke-opacity=".38" stroke-width="16" stroke-dasharray="${Math.min(100, b.hi) - b.lo - 0.8} 100" stroke-dashoffset="${-b.lo}"/>`).join("")
    : `<path d="${arc}" pathLength="100" fill="none" stroke="currentColor" stroke-opacity=".14" stroke-width="16" stroke-linecap="round"/>`;
  return `<svg class="ring gauge" viewBox="0 0 260 140" aria-hidden="true" style="color:${color}">${tr}
    <path d="${arc}" pathLength="100" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" class="arc" style="--c:100" stroke-dasharray="${v.toFixed(1)} 100"/>
    ${track && value != null ? (() => { const t = Math.PI * (1 - v / 100); return `<circle cx="${(130 + 106 * Math.cos(t)).toFixed(1)}" cy="${(128 - 106 * Math.sin(t)).toFixed(1)}" r="11" fill="#fff" stroke="currentColor" stroke-width="5" class="gdot"/>`; })() : ""}
    <text x="130" y="112" text-anchor="middle" font-size="58" font-weight="800" fill="#0b0b0f">${value == null ? "—" : Math.round(value)}</text></svg>`;
}
function hypnogram(n) {
  const HW = 340, HH = 168, L = 62, R = 8, T = 10, RH = 32, BH = 18;
  const x = (m) => L + (Math.max(0, Math.min(n.inBed, m)) / (n.inBed || 1)) * (HW - L - R);
  const lv = { awake: 0, rem: 1, light: 2, deep: 3 };
  const yc = (l) => T + l * RH + RH / 2;
  const names = ["Sveglio", "REM", "Leggero", "Profondo"];
  let grid = names.map((t, i) => `<line x1="${L}" x2="${HW - R}" y1="${yc(i).toFixed(1)}" y2="${yc(i).toFixed(1)}" class="gl"/><text x="0" y="${(yc(i) + 4).toFixed(1)}" class="yl hl">${t}</text>`).join("");
  const st = new Date(n.start); const startMin = st.getHours() * 60 + st.getMinutes();
  for (let m = (120 - (startMin % 120)) % 120; m < n.inBed; m += 120) {
    if (x(m) - L < 40 || HW - R - x(m) < 40) continue;
    const hh = Math.round(((startMin + m) / 60) % 24);
    grid += `<text x="${x(m).toFixed(1)}" y="${HH - 4}" class="xl" text-anchor="middle">${String(hh).padStart(2, "0")}:00</text>`;
  }
  grid += `<text x="${L}" y="${HH - 4}" class="xl" text-anchor="start">${esc(hm(n.start))}</text><text x="${HW - R}" y="${HH - 4}" class="xl" text-anchor="end">${esc(hm(n.end))}</text>`;
  let rects = ""; let d = ""; let prevY = null;
  const cls = { awake: "s-awake", rem: "s-rem", light: "s-core", deep: "s-deep" };
  n.segs.forEach((g) => {
    const y = yc(lv[g.stage]); const x0 = x(g.s); const x1 = Math.max(x0 + 1.2, x(g.e));
    rects += `<rect x="${x0.toFixed(1)}" y="${(y - BH / 2).toFixed(1)}" width="${(x1 - x0).toFixed(1)}" height="${BH}" rx="3" class="${cls[g.stage]}"/>`;
    d += prevY == null ? `M${x0.toFixed(1)} ${y.toFixed(1)} ` : `L${x0.toFixed(1)} ${prevY.toFixed(1)} L${x0.toFixed(1)} ${y.toFixed(1)} `;
    d += `L${x1.toFixed(1)} ${y.toFixed(1)} `; prevY = y;
  });
  return `<svg class="chart hyp" viewBox="0 0 ${HW} ${HH}" role="img" aria-label="Ipnogramma: fasi del sonno nella notte">${grid}${rects}<path d="${d}" class="lline hline"/></svg>`;
}
function stageBars(n) {
  const SC = 60;
  return `<div class="stgs">${STAGES.map((s, i) => {
    const p = n.pct[s.id]; const min = n.stages[s.key];
    const ok = p == null ? "" : p < s.lo ? "lo" : p > s.hi ? "hi" : "ok";
    return `<div class="stg" style="--i:${i}"><span class="sl"><i class="${s.cls}"></i>${esc(s.label)}</span>
      <div class="trk"><i class="fill ${s.cls}" style="width:${Math.min(100, ((p || 0) / SC) * 100).toFixed(1)}%"></i><i class="opt" style="left:${((s.lo / SC) * 100).toFixed(1)}%;width:${(((s.hi - s.lo) / SC) * 100).toFixed(1)}%"></i></div>
      <span class="sv ${ok}"><b>${p == null ? "—" : p + "%"}</b><small>${esc(hmm(min))}</small></span></div>`;
  }).join("")}<p class="muted small stgnote">Il riquadro tratteggiato è l'intervallo tipico per un adulto, in % del tempo a letto.</p></div>`;
}
function vitalTile(ctx, date, id, label, unit, fmt) {
  const c = compare(ctx, id, date);
  const dot = c.value == null || c.tone === "none" ? "na" : c.tone === "in" || c.tone.endsWith("g") || c.tone.endsWith("n") ? "ok" : "warn";
  return `<div class="vit"><i class="vd ${dot}"></i><b>${c.value == null ? "—" : esc(fmt(c.value))}</b><small>${esc(unit)}</small><span>${esc(label)}</span></div>`;
}
function stressBar(label, v) {
  const l = sleepStressLabel(v);
  return `<div class="sbar"><span class="sl">${esc(label)}</span><div class="trk"><i class="fill ${l.tone}" style="width:${v == null ? 0 : Math.max(3, v)}%"></i></div><span class="sv"><b>${v == null ? "—" : v}</b><small class="${l.tone}">${esc(l.label)}</small></span></div>`;
}
function sleepStressPanel(ctx, date) {
  const one = stressNight(ctx.ds, date); const seven = stressNights(ctx.ds, date, 7);
  const src = state.sst === 7 ? seven : one;
  const body = !stressOf(ctx.ds) ? `<p class="muted">La stima dello stress arriva con il prossimo aggiornamento.</p>`
    : `<div class="sbars">${stressBar("Prima di dormire", src && src.pre)}${stressBar("Durante il sonno", src && src.avg)}</div>
      <p class="muted small">${state.sst === 7 ? `Media di ${seven ? seven.n : 0} notti. ` : ""}Stress stimato (da battito e HRV), 0–100. Più alto nel sonno vuol dire una notte meno riposante, per esempio dopo una cena tardi o pesante.</p>`;
  return `<section class="panel c-sky"><div class="ph stack"><h3>Stress nel sonno</h3><div class="seg"><button type="button" class="${state.sst === 1 ? "on" : ""}" data-go="sst:1">Ultima notte</button><button type="button" class="${state.sst === 7 ? "on" : ""}" data-go="sst:7">Ultime 7 notti</button></div></div>${body}
    <button type="button" class="explore c-sky inpanel" data-go="x:stress"><span>Stress durante il giorno</span>${ICONS.chev}</button></section>`;
}
function sleepTop(ctx, date, def) {
  const has = (d) => Boolean(nightOf(ctx.map.get(d) || null));
  const strip = dateStrip(ctx, date, def, has);
  const n = nightOf(ctx.map.get(date) || null);
  if (!n) return `<div class="sleeptop c-purple">${strip}<section class="panel"><p class="muted">Nessuna sessione di sonno per ${esc(fullDate(date).toLowerCase())}.</p></section></div>`;
  const sc = sleepScore(n, SLEEP_GOAL_MIN);
  const sn = stressNight(ctx.ds, date);
  const adv = sleepAdvice(n, sc, sn && sn.avg, SLEEP_GOAL_MIN);
  return `<div class="sleeptop c-purple">${strip}
    <section class="gwrap">${gauge(sc.score, "var(--purple)")}
      <div class="gends"><span><b>${esc(hm(n.start))}</b>a letto</span><em>${esc(sc.label)}</em><span><b>${esc(hm(n.end))}</b>sveglia</span></div></section>
    <div class="adv"><h3>${esc(adv.title)}</h3><p>${esc(adv.text)}</p></div>
    <section class="panel tri">
      <div><span>Tempo addormentato</span><b>${esc(hmm(n.asleep))}</b><small>obiettivo ${esc(hmm(SLEEP_GOAL_MIN))} · ${esc(durationLabel(n.asleep))}</small></div>
      <div><span>Tempo a letto</span><b>${esc(hmm(n.inBed))}</b><small>${n.wakeUps} ${n.wakeUps === 1 ? "risveglio" : "risvegli"}</small></div>
      <div><span>Efficienza</span><b>${n.eff == null ? "—" : n.eff + "%"}</b><small>addormentato / a letto</small></div>
    </section>
    <section class="panel"><h3>Dettagli sonno</h3>
      ${n.segs.length ? hypnogram(n) : `<p class="muted">Per questa notte il dispositivo non ha registrato le fasi.</p>`}
      ${n.hasStages ? stageBars(n) : ""}
      <p class="insight sm">${esc(stageInsight(n))}</p></section>
    <section class="panel"><h3>Parametri della notte</h3><div class="vits">
      ${vitalTile(ctx, date, "hr_min", "Battito min", "bpm", (v) => int(v))}
      ${vitalTile(ctx, date, "spo2_pct", "SpO₂", "%", (v) => dec(v, 0))}
      ${vitalTile(ctx, date, "hrv_ms", "HRV", "ms", (v) => dec(v, 0))}
      ${vitalTile(ctx, date, "breathing_rate", "Respiro", "resp/min", (v) => dec(v, 1))}
      ${vitalTile(ctx, date, "skin_temp_delta", "Temp.", "°C", (v) => (Math.abs(v) < 0.05 ? "0,0" : `${v > 0 ? "+" : ""}${dec(v, 1)}`))}
    </div><p class="muted small">Pallino verde: nella tua media dei 30 giorni. Arancio: fuori media. Grigio: poca storia.</p></section>
    ${sleepStressPanel(ctx, date)}
    <p class="muted small">Punteggio Immy, non quello del dispositivo: durata 40 punti, efficienza 20, sonno profondo 15, REM 15, pochi risvegli 10. 85+ ottimo, 70–84 buono, 55–69 discreto.</p></div>`;
}
function chartStressDay(sd) {
  const CW = 340, CH = 150, L = 4, R = 30, T = 8, B = 22;
  const sw = (CW - L - R) / 48; const bw = Math.max(2, sw * 0.7);
  const y = (v) => T + (1 - v / 100) * (CH - T - B);
  let body = `<defs><pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#fff"/><line x1="0" y1="0" x2="0" y2="5" stroke="#ff8a00" stroke-width="2.2" stroke-opacity=".55"/></pattern></defs>`;
  body += [30, 60, 80].map((t) => `<line x1="${L}" x2="${CW - R}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" class="gl"/><text x="${CW - R + 5}" y="${(y(t) + 3.5).toFixed(1)}" class="yl">${t}</text>`).join("");
  sd.slots.forEach((s) => {
    const x = L + sw * s.i + (sw - bw) / 2;
    if (s.f === "e" || s.f === "m") body += `<rect x="${(L + sw * s.i).toFixed(1)}" y="${T}" width="${sw.toFixed(1)}" height="${CH - T - B}" fill="url(#hatch)" class="hatch"/>`;
    if (s.f === "s") body += `<rect x="${(L + sw * s.i).toFixed(1)}" y="${CH - B + 2}" width="${sw.toFixed(1)}" height="3" fill="var(--purple)" opacity=".55"/>`;
    if (s.v == null) return;
    const v = Math.max(4, s.v);
    body += `<rect x="${x.toFixed(1)}" y="${y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(CH - B - y(v)).toFixed(1)}" rx="1.6" class="bar" style="fill:${bandOf(s.v).color}"/>`;
  });
  body += [0, 8, 16, 24].map((h) => `<text x="${(L + sw * h * 2).toFixed(1)}" y="${CH - 5}" class="xl" text-anchor="${h === 0 ? "start" : h === 24 ? "end" : "middle"}">${String(h).padStart(2, "0")}</text>`).join("");
  return `<svg class="chart sday" viewBox="0 0 ${CW} ${CH}" role="img" aria-label="Stress stimato a mezz'ore nella giornata">${body}</svg>
    <div class="legend">${BANDS.slice().reverse().map((b) => `<span><i style="background:${b.color}"></i>${b.label}</span>`).join("")}<span><i class="hatchk"></i>Allenamento o camminata</span><span><i style="background:var(--purple);opacity:.55;height:4px"></i>Sonno</span></div>`;
}
function sheetStress(ctx) {
  const s = stressOf(ctx.ds);
  if (!s) return sheetFrame("Stress", `<p class="muted">La stima dello stress arriva con il prossimo aggiornamento dei dati.</p>`);
  const def = ctx.today in (s.days || {}) ? ctx.today : Object.keys(s.days || {}).sort().at(-1) || ctx.today;
  ensureSel(def, "stress");
  const date = state.sel;
  const sd = stressDay(ctx.ds, date);
  const strip = dateStrip(ctx, date, def, (d) => Boolean(s.days && s.days[d]));
  const dates = windowDates(ctx, date);
  const nightVals = dates.map((d) => { const n = s.nights && s.nights[d]; return n && n.avg != null ? n.avg : null; });
  const sn = stressNight(ctx.ds, date);
  const trend = trendCard("Stress nel sonno", date, sn && sn.avg != null ? `<b>${sn.avg}</b> ${esc(sleepStressLabel(sn.avg).label.toLowerCase())}` : "<b>—</b>",
    sn ? `Prima di dormire ${sn.pre == null ? "—" : sn.pre} · battito medio nel sonno ${sn.hr_avg == null ? "—" : dec(sn.hr_avg, 0)} BPM${sn.rmssd ? ` · HRV ${dec(sn.rmssd, 0)} ms` : ""}` : "",
    "Stima Immy da battito e HRV (Google Health)", chartBars(dates, nightVals, { max: 100, fixedTicks: [0, 50, 100], fill: (i) => { const v = nightVals[i]; const t = sleepStressLabel(v).tone; return t === "ok" ? "#7fb2ff" : t === "warn" ? "#ff9f43" : "#f0325a"; }, avg: true }));
  let top;
  if (!sd) top = `<section class="panel"><p class="muted">Nessuna stima per ${esc(fullDate(date).toLowerCase())}.</p></section>`;
  else {
    const isToday = date === ctx.today && sd.last;
    const val = isToday ? sd.last.v : sd.avg;
    const b = bandOf(val);
    const sentence = val == null ? "Non ci sono abbastanza dati da sveglio per questo giorno."
      : `${isToday ? `Ultimo valore alle ${sd.last.time}` : "Media da sveglio"}: ${val}. ${b.id === "teso" ? "Battito alto rispetto al tuo riposo, senza movimento: una pausa e qualche respiro lento aiutano." : b.id === "concentrato" ? "Un po' di attivazione: normale nelle ore di lavoro." : "Il corpo era tranquillo."}`;
    top = `<section class="gwrap">${gauge(val, b ? b.color === "#cfe0ff" ? "#8fb6f5" : b.color : "#9aa3b5", BANDS)}
        <div class="gends"><span><b>0</b></span><em>${esc(b ? b.label : "—")}</em><span><b>100</b></span></div></section>
      <div class="adv"><p>${esc(sentence)}</p></div>
      <section class="panel tri two">
        <div><span>Rilassato</span><b>${esc(hmm(sd.relaxed))}</b><small>sotto 60</small></div>
        <div><span>Impegnato</span><b>${esc(hmm(sd.busy))}</b><small>60 e oltre</small></div></section>
      <section class="panel"><h3>Stress durante il giorno</h3>${chartStressDay(sd)}
        <ul class="kv bands">${sd.bands.slice().reverse().map((x) => `<li><span><i style="background:${x.color}"></i>${esc(x.label)} <small>${x.lo}–${Math.min(100, x.hi - 1)}</small></span><b>${x.pct}% · ${esc(hmm(x.min))}</b></li>`).join("")}</ul>
        ${sd.exerciseMin || sd.moveMin ? `<p class="muted small">Esclusi: ${sd.exerciseMin ? `${hmm(sd.exerciseMin)} di allenamento (più la mezz'ora dopo)` : ""}${sd.exerciseMin && sd.moveMin ? " e " : ""}${sd.moveMin ? `${hmm(sd.moveMin)} di camminata` : ""}.</p>` : ""}</section>
      <div class="ptiles">${sd.parts.map((p) => `<div class="pt"><span>${esc(p.label)}</span><b style="color:${p.avg == null ? "var(--ink3)" : bandOf(p.avg).id === "sereno" ? "#5f8fe0" : bandOf(p.avg).color}">${p.avg == null ? "—" : p.avg}</b><small>${esc(p.avg == null ? "nessun dato" : bandOf(p.avg).label)} · ${String(p.from).padStart(2, "0")}–${p.to}</small></div>`).join("")}</div>`;
  }
  const f = s.formula || {};
  const body = `<div class="sleeptop c-sky">${strip}${top}</div>
    <div class="c-sky">${trend}</div>
    <section class="panel"><h3>Come lo stimiamo</h3>
      <p class="muted small">${esc(s.label || "Stress stimato (da battito e HRV)")}. Né Fitbit né RingConn passano un valore di stress a Google Health, quindi Immy lo stima ogni mezz'ora, da 0 a 100.</p>
      <ul class="kv"><li><span>Da sveglio</span><b>${esc(f.sveglio || "")}</b></li><li><span>Nel sonno</span><b>${esc(f.sonno || "")}</b></li><li><span>Basi</span><b>${esc(f.basi || "")}</b></li><li><span>Esclusi</span><b>${esc(f.esclusi || "")}</b></li></ul>
      <p class="muted small">Fasce: sotto 30 sereno, 30–59 calmo, 60–79 concentrato, 80+ teso. Nel sonno: sotto 30 eccellente, 30–49 buono, 50–69 migliorabile, 70+ alto. L'HRV notturna arriva dal Fitbit (dall'11/11): prima, e nelle notti con poca HRV, conta solo il battito. È una stima, non una diagnosi.</p></section>`;
  return sheetFrame("Stress", body);
}

function mealBalancePanel(ctx, date) {
  const c = calorieDay(ctx.ds, date);
  const st = mealsStatus(c);
  const band = balanceBand(c.balance);
  let body;
  if (c.balance == null) body = `<p class="muted">${esc(st || "pasti non registrati")}.</p>`;
  else {
    const extra = c.partialMeals || c.partialDay ? " · provvisorio" : "";
    body = `<p class="tval"><b class="bal ${band.tone}">${esc(signedKcal(c.balance))}</b> <span>${esc(band.label)}${extra}</span></p>
      <p class="muted small">Mangiato ${int(c.eaten)} − consumato ${int(c.burned.total)} kcal${c.partialDay ? " (finora)" : ""}. Obiettivo massa: un eccesso di circa ${BULK.lo}–${BULK.hi} kcal.</p>`;
  }
  return `<section class="panel c-gold"><div class="ph"><h3>Bilancio del giorno</h3></div>${body}
    <button type="button" class="explore c-gold inpanel" data-go="x:calorie"><span>Calorie consumate e bilancio</span>${ICONS.chev}</button></section>`;
}
function chartBalance(dates, vals, opts = {}) {
  const known = (opts.scale || vals).filter((v) => v != null);
  const ext = Math.max(opts.minSpan || 800, ...(known.length ? known.map((v) => Math.abs(v)) : [0]));
  const t = niceTicks(-ext * 1.08, ext * 1.08, 4);
  const f = frame(dates, t.hi, t.lo, t.ticks, opts.fmt || ((v) => (v > 0 ? "+" : "") + int(v)));
  const bw = Math.max(3, Math.min(26, f.sw * 0.62));
  const y0 = f.y(0);
  let body = `<line x1="${PL}" x2="${W - PR}" y1="${y0.toFixed(1)}" y2="${y0.toFixed(1)}" class="zln"/>`;
  if (opts.band) body += `<rect x="${PL}" width="${W - PL - PR}" y="${f.y(opts.band[1]).toFixed(1)}" height="${Math.max(0, f.y(opts.band[0]) - f.y(opts.band[1])).toFixed(1)}" class="band"/>`;
  vals.forEach((v, i) => {
    if (v == null) return;
    const yv = f.y(v);
    const y = Math.min(y0, yv);
    const h = Math.max(1.6, Math.abs(y0 - yv));
    const tone = (opts.tone && opts.tone(v, i)) || (v < 0 ? "warn" : "ok");
    body += `<rect x="${(f.cx(i) - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(5, bw / 2)}" class="bbar ${v < 0 ? "neg" : "pos"} ${tone}${opts.partial && opts.partial(i) ? " partial" : ""}"/>`;
  });
  if (opts.avg != null) body += `<line x1="${PL}" x2="${W - PR}" y1="${f.y(opts.avg).toFixed(1)}" y2="${f.y(opts.avg).toFixed(1)}" class="avgln"/>`;
  return svgWrap(f.grid + body + selMark(f, dates, state.sel) + f.xl, dates, "balchart");
}
function sheetCalorie(ctx) {
  const def = ctx.lastComplete && burnedOf(ctx.map.get(ctx.lastComplete)) ? ctx.lastComplete : ctx.today;
  const todayBurn = burnedOf(ctx.map.get(ctx.today));
  const start = todayBurn ? ctx.today : def;
  ensureSel(start, "calorie");
  const date = state.sel;
  const c = calorieDay(ctx.ds, date);
  const has = (d) => Boolean(burnedOf(ctx.map.get(d)));
  const strip = dateStrip(ctx, date, start, has);
  const dates = windowDates(ctx, date);
  const bals = dates.map((d) => calorieDay(ctx.ds, d).balance);
  const avg = balanceAverage(ctx.ds, date, state.range === 30 ? 30 : 7);
  const band = balanceBand(c.balance);
  const st = mealsStatus(c);
  const finora = c.partialDay;
  let top;
  if (!c.burned) top = `<section class="panel"><p class="muted">Nessun consumo per ${esc(fullDate(date).toLowerCase())}.</p></section>`;
  else {
    const b = c.burned;
    const restPct = b.aligned ? (b.resting / b.total) * 100 : 0;
    const actPct = b.aligned ? (b.active / b.total) * 100 : 0;
    const split = b.aligned
      ? `<div class="burntrk" aria-hidden="true"><i class="rest" style="width:${restPct.toFixed(1)}%"></i><i class="act" style="width:${actPct.toFixed(1)}%"></i></div>
         <ul class="kv"><li><span><i class="dot rest"></i>Riposo</span><b>${int(b.resting)} kcal</b></li>
         <li><span><i class="dot act"></i>Attivo</span><b>${int(b.active)} kcal</b></li></ul>`
      : `<ul class="kv"><li><span>Attivo</span><b>${b.active == null ? "—" : int(b.active) + " kcal"}</b></li></ul>
         <p class="muted small">Il riposo non è calcolabile in questo giorno: attivo e totale non si sommano (fonti diverse).</p>`;
    const eat = c.eaten != null
      ? `<b>${int(c.eaten)}</b><small>kcal</small>${c.partialMeals ? "<small> · parziale</small>" : ""}`
      : `<b>—</b><small>${esc(st || "pasti non registrati")}</small>`;
    const bal = c.balance != null
      ? `<b class="bal ${band.tone}">${esc(signedKcal(c.balance))}</b><small>${esc(band.label)}${c.partialMeals || finora ? " · provvisorio" : ""}</small>`
      : `<b>—</b><small>${esc(st || "pasti non registrati")}</small>`;
    top = `<section class="panel hero-kcal">
        <p class="kcap">Consumate${finora ? " finora" : ""}</p>
        <p class="tval bigstat"><b>${int(b.total)}</b><small>kcal</small></p>
        ${split}
      </section>
      <section class="panel tri two">
        <div><span>Mangiate</span>${eat}</div>
        <div><span>Bilancio</span>${bal}</div>
      </section>`;
  }
  const avgl = avg.avg != null
    ? `<b class="bal ${avg.band.tone}">${esc(signedKcal(avg.avg))}</b> in media su ${avg.n} ${avg.n === 1 ? "giorno" : "giorni"} con pasti stimati`
    : "<b>—</b> nessun giorno con pasti stimati in questo periodo";
  const brk = c.balance != null
    ? `Mangiato ${int(c.eaten)} − consumato ${int(c.burned.total)}${finora ? " (finora)" : ""}. La fascia è l'eccesso moderato per la massa, ${BULK.lo}–${BULK.hi} kcal.`
    : (st ? st[0].toUpperCase() + st.slice(1) + "." : "Senza un diario dei pasti non c'è un bilancio.");
  const chart = chartBalance(dates, bals, {
    band: [BULK.lo, BULK.hi],
    scale: dates.map((d) => { const x = calorieDay(ctx.ds, d); return (x.partialMeals || x.partialDay) ? null : x.balance; }),
    avg: avg.avg,
    partial: (i) => { const x = calorieDay(ctx.ds, dates[i]); return x.partialMeals || x.partialDay; },
    tone: (v) => (balanceBand(v) || {}).tone === "warn" ? "warn" : (balanceBand(v) || {}).tone === "ok" ? "ok" : "plain",
  });
  const body = `<div class="sleeptop c-gold">${strip}${top}</div>
    <div class="c-gold">${trendCard("Bilancio", date, avgl, brk, "Consumo: totale calorie da Google Health (Fitbit). Pasti: diario di Max, stime a forbice (si usa il centro).", chart)}</div>
    <section class="panel"><h3>Come si legge</h3>
      <p class="muted small">Il consumo è il totale del giorno (riposo più movimento), non una stima. Il bilancio è mangiato meno consumato: un numero positivo è un eccesso, uno negativo un difetto. Per la massa, un eccesso di circa ${BULK.lo}–${BULK.hi} kcal è il lato favorevole; un difetto è in avviso. I giorni senza diario restano vuoti nel grafico; le barre chiare sono giornate parziali (oggi, o pasti incompleti) e non entrano nella media. Non è una diagnosi.</p></section>`;
  return sheetFrame("Calorie", body);
}
function dirText(m) {
  return m.dir === "up" ? "più alto del solito è il lato favorevole." : m.dir === "down" ? "più basso del solito è il lato favorevole." : "solo descrizione.";
}
function hasData(ctx, metricId) { return ctx.ds.days.some((d) => valueOf(d, metricId) != null); }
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
    <p class="muted small">Le barre chiare sono giornate con pasti senza stima o ancora aperte: il totale è un minimo. La fascia verde è l'obiettivo massa (${esc(g.note || "")}).</p></section>
    ${mealBalancePanel(ctx, date)}`;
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
    ${exploreLink(date, "orange2")}
    <button type="button" class="explore c-orange2" data-go="x:costanza"><span>Costanza settimanale · <b>${weeksView(ctx.ds, ctx.today).streak}</b> ${weeksView(ctx.ds, ctx.today).streak === 1 ? "settimana" : "settimane"} di fila</span>${ICONS.chev}</button>`;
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
  if (cat.metrics && cat.metrics.some((id) => hasData(ctx, id))) {
    const rows = cat.metrics.filter((id) => hasData(ctx, id)).map((id) => compare(ctx, id, refDate(id, ctx))).filter((c) => c.value != null);
    const hot = rows.filter((c) => c.z != null && Math.abs(c.z) >= METHOD.zMild).length;
    return `${hot} di ${rows.length} in evidenza`;
  }
  const k = cat.mods[0];
  if (k === "alimentazione") { const m = mealsFor(ctx.ds, ctx.today); if (!m) return "nessun pasto oggi"; const n = m.n_meals; return `${n} ${n === 1 ? "pasto" : "pasti"} oggi`; }
  if (k === "integratori") { const s = supplementsFor(ctx.ds, readLocal("supp"), ctx.today); return `${s.filter((x) => x.done).length} di ${s.length} presi oggi`; }
  if (k === "agenda") { const a = agendaFor(ctx.ds, ctx.today); return a ? `${a.filter((e) => !e.all_day).length} impegni oggi` : "non letto"; }
  if (k === "todo") { const v = todosView(ctx.ds, readLocal("todo"), ctx.today); return v ? `${v.overdue.length + v.today.length} da fare` : "—"; }
  if (k === "recupero") { const r = recovery(ctx.ds, refDate("sleep_duration", ctx)); return r && r.score != null ? `${r.score} su 100, ${r.label.toLowerCase()}` : "servono più notti"; }
  if (k === "umore") { const e = readLocal("mood")[ctx.today]; return e && MOOD_LEVELS[e.v] ? `oggi: ${MOOD_LEVELS[e.v][1].toLowerCase()}` : "segna come stai"; }
  if (k === "riunioni") { const t = meetingsDay(ctx.ds, ctx.today); return t ? `${dur(t.min)} oggi` : "non letto"; }
  if (k === "peso") { const l = weightSeries(ctx.ds).at(-1); return l ? `${dec(l.kg, 1)} kg il ${shortDate(l.date)}` : "nessuna pesata"; }
  if (k === "temperatura") { const v = valueOf(ctx.map.get(refDate("skin_temp_delta", ctx)), "skin_temp_delta"); return v == null ? "—" : `${v > 0 ? "+" : ""}${dec(v, 2)} °C`; }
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
  const rows = [...(cat.mods || []).map((k) => modRow(k, ctx)), ...(cat.metrics || []).filter((mid) => metricById(mid) && hasData(ctx, mid)).map((mid) => metricRow(mid, ctx))].join("");
  return sheetFrame(cat.title, `<ul class="mrows">${rows}</ul>`);
}
const MOD_ALIAS = { regolarita: ["orari", "sonno regolare", "bedtime"], costanza: ["serie", "streak", "palestra", "yoga"], riunioni: ["call", "meeting", "calendario"], umore: ["mood", "diario"], temperatura: ["pelle", "temp"], sonno: ["regolarità", "ipnogramma", "fasi"], stress: ["tensione", "rilassato", "relax"], calorie: ["bilancio", "consumate", "tdee", "eccesso", "difetto"] };
function searchResults(q, ctx) {
  const s = q.trim().toLowerCase();
  if (!s) return "";
  const mods = Object.keys(MODS).filter((k) => MODS[k].title.toLowerCase().includes(s) || (MOD_ALIAS[k] || []).some((a) => a.includes(s)));
  const mets = METRICS.filter((m) => !MOD_BY_METRIC[m.id] && (m.name.toLowerCase().includes(s) || (m.aliases || []).some((a) => a.includes(s))) && CATS.some((c) => (c.metrics || []).includes(m.id)));
  const rows = [...mods.map((k) => modRow(k, ctx)), ...mets.map((m) => metricRow(m.id, ctx))];
  return rows.length ? `<ul class="mrows">${rows.join("")}</ul>` : `<p class="muted">Nessun risultato per «${esc(q)}».</p>`;
}
function sheetCerca(ctx) {
  return sheetFrame("Cerca", `<label class="searchfield">${ICONS.search}<input id="q" type="search" placeholder="Sonno, pasti, peso…" value="${esc(state.q)}" autocomplete="off"></label><div id="results">${searchResults(state.q, ctx)}</div>`);
}

const MOODS = MOOD_LEVELS;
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
const moodColor = (lv) => ["#e03131", "#f08c00", "#f2c200", "#74b816", "#22a75a"][lv - 1];
function sheetUmore(ctx) {
  const map = readLocal("mood"); const cur = map[ctx.today] || {};
  ensureSel(ctx.today, "umore");
  const date = state.sel;
  const dates = windowDates(ctx, date);
  const vals = dates.map((d) => moodLevel(map[d]));
  const known = vals.filter((v) => v != null);
  const selE = map[date];
  const valueLine = selE && MOOD_LEVELS[selE.v] ? `<b>${MOOD_LEVELS[selE.v][0]} ${esc(MOOD_LEVELS[selE.v][1])}</b>` : "<b>—</b> non segnato";
  const mean = (n) => { const l = dayRange(ctx.today, n).map((d) => moodLevel(map[d])).filter((x) => x != null); return l.length ? { m: l.reduce((a, b) => a + b, 0) / l.length, n: l.length } : null; };
  const m7 = mean(7); const m30 = mean(30);
  const chart = known.length
    ? chartBars(dates, vals, { max: 5, fixedTicks: [1, 3, 5], fmt: (v) => (MOOD_LEVELS[5 - v] ? MOOD_LEVELS[5 - v][0] : ""), fill: (i) => (vals[i] ? moodColor(vals[i]) : "var(--k)") })
    : `<p class="muted empty">Ancora nessun giorno segnato. Tocca una faccina qui sopra: basta un tocco al giorno.</p>`;
  const body = `${sheetHero("umore", ctx)}
    <section class="panel"><div class="ph"><h3>Come stai oggi?</h3></div>
    <p class="muted small" style="margin:0 0 4px">${esc(fullDate(ctx.today))}. Un tocco, e puoi cambiarlo. Tocca di nuovo per toglierlo.</p>
    <div class="moods">${MOOD_LEVELS.map(([e, l], i) => `<button type="button" class="${cur.v === i ? "on" : ""}" data-go="mood:${i}"><span>${e}</span>${esc(l)}</button>`).join("")}</div>
    <label class="note">Una nota, se vuoi (resta su questo telefono)<textarea id="moodnote" rows="2" maxlength="500">${esc(cur.n || "")}</textarea></label></section>
    <div class="c-amber">${trendCard("Andamento", date, valueLine, selE && selE.n ? `Nota: ${esc(selE.n)}` : "", "Solo su questo telefono: l'umore non entra nei dati cifrati e non viene mai inviato.", chart)}</div>
    <section class="panel"><h3>Medie</h3><ul class="kv">
      <li><span>Ultimi 7 giorni</span><b>${m7 ? `${dec(m7.m, 1)} su 5 · ${m7.n} ${m7.n === 1 ? "giorno" : "giorni"}` : "—"}</b></li>
      <li><span>Ultimi 30 giorni</span><b>${m30 ? `${dec(m30.m, 1)} su 5 · ${m30.n} ${m30.n === 1 ? "giorno" : "giorni"}` : "—"}</b></li></ul>
    <p class="muted small">Scala a 5 livelli: 5 benissimo, 1 stanco. L'umore è salvato solo in questo browser (localStorage). Se cancelli i dati del sito o cambi telefono, si perde: l'esportazione zip dal menu lo include.</p></section>`;
  return sheetFrame("Umore", body);
}

function sheetRegularity(ctx) {
  const def = refDate("sleep_duration", ctx);
  ensureSel(def, "regolarita");
  const date = state.sel;
  const dates = windowDates(ctx, date);
  const rows = dates.map((d) => { const s = sleepTimes(ctx.ds, d); return s ? { lo: -(s.wake + 1440), hi: -s.bed } : null; });
  const r7 = regularity(ctx.ds, def, REG.windowDays); const r30 = regularity(ctx.ds, def, 30);
  const rw = state.range === 30 ? r30 : r7;
  const sel = sleepTimes(ctx.ds, date);
  const known = rows.filter(Boolean);
  const ticks = []; if (known.length) { const lo = Math.floor(Math.min(...known.map((x) => x.lo)) / 120) * 120; const hi = Math.ceil(Math.max(...known.map((x) => x.hi)) / 120) * 120; for (let v = lo; v <= hi; v += 120) ticks.push(v); }
  const chart = chartRange(dates, rows, { ticks: ticks.length ? ticks : [-1440, -1920], fmt: (v) => clockText(-v), lines: rw.score != null ? [-rw.bedMean, -(rw.wakeMean + 1440)] : [] });
  const valueLine = sel ? `<b>${clockText(sel.bed)} → ${clockText(sel.wake)}</b>` : "<b>—</b>";
  const breakdown = sel ? `${dur(sel.dur)} di sonno. Le linee tratteggiate sono l'orario medio a letto e di sveglia del periodo.` : "Nessuna sessione di sonno in questo giorno.";
  const kv = rw.score == null ? `<li><span>Notti</span><b>${rw.n}: ne servono almeno ${REG.minNights}</b></li>` : `
      <li><span>A letto, in media</span><b>${clockText(rw.bedMean)} · ±${dur(rw.sdBed)}</b></li>
      <li><span>Sveglia, in media</span><b>${clockText(rw.wakeMean)} · ±${dur(rw.sdWake)}</b></li>
      <li><span>Notti usate</span><b>${rw.n} su ${state.range === 30 ? 30 : REG.windowDays}</b></li>
      <li><span>Punteggio 7 giorni</span><b>${r7.score == null ? "—" : `${r7.score}/100`}</b></li>
      <li><span>Punteggio 30 giorni</span><b>${r30.score == null ? "—" : `${r30.score}/100`}</b></li>`;
  const body = `${sheetHero("regolarita", ctx)}
    <div class="c-purple">${trendCard("Orari delle notti", date, valueLine, breakdown, "Fonte: sessioni di sonno Fitbit (RingConn dove manca), via Google Health", chart)}</div>
    <section class="panel"><h3>Da cosa nasce</h3><ul class="kv">${kv}</ul>
    <p class="muted small">Il punteggio è 100 meno ${dec(REG.perMin, 1)} volte la media di due scarti tipici, quello dell'orario in cui vai a letto e quello della sveglia, in minuti: 0 min di variazione = 100, 30 min = ${Math.round(100 - REG.perMin * 30)}, 60 min = ${Math.round(100 - REG.perMin * 60)}. Si usa la finestra di ${REG.windowDays} giorni che finisce nel giorno di riferimento, con almeno ${REG.minNights} notti. Dopo mezzanotte conta come tardi: 23:40 e 00:20 distano 40 minuti. Un sonnellino lungo scelto come sessione principale può spostare la media. Non è una diagnosi.</p></section>
    <p class="muted small">Etichette: 80+ molto regolare, 65–79 abbastanza regolare, 50–64 variabile, sotto 50 irregolare.</p>`;
  return sheetFrame("Regolarità del sonno", body);
}

function sheetMeetings(ctx) {
  const mt = ctx.ds.life && ctx.ds.life.meetings;
  if (!mt) return sheetFrame("Carico riunioni", `<p class="muted">Il calendario di lavoro non è ancora stato letto.</p>`);
  ensureSel(ctx.today, "riunioni");
  const date = state.sel;
  const dates = windowDates(ctx, date);
  const vals = dates.map((d) => { const x = meetingsDay(ctx.ds, d); return x ? x.min : null; });
  const day = meetingsDay(ctx.ds, date);
  const plural = (n) => `${n} ${n === 1 ? "riunione" : "riunioni"}`;
  const valueLine = day ? `<b>${esc(dur(day.min))}</b> in ${plural(day.n)}` : "<b>—</b>";
  const breakdown = day ? (day.weekday ? `Tempo libero tra le ${mt.window[0]} e le ${mt.window[1]}: ${dur(day.free_min)} · ${day.free_blocks} ${day.free_blocks === 1 ? "blocco" : "blocchi"} da almeno ${mt.min_free_block} min · il più lungo ${dur(day.longest_free_min)}` : "Fine settimana: non conto il tempo libero.") : "Nessun dato per questo giorno.";
  const tm = meetingsDay(ctx.ds, addDays(ctx.today, 1)); const td = meetingsDay(ctx.ds, ctx.today);
  const nextRow = (label, x) => `<li><span>${label}</span><b>${x ? `${esc(dur(x.min))} · ${plural(x.n)}${x.weekday ? ` · libero ${esc(dur(x.free_min))}` : ""}` : "—"}</b></li>`;
  const mc = meetingCorrelation(ctx.ds, ctx.today);
  let corr;
  if (!mc || !mc.enough) corr = `<p class="muted">Servono almeno 8 giorni feriali con la notte dopo misurata (adesso ${mc ? mc.n : 0}).</p>`;
  else {
    const f = (x) => (x == null ? "—" : dec(x, 2));
    const strength = (r) => (r == null ? "n.d." : Math.abs(r) < 0.2 ? "nessun legame netto" : `${Math.abs(r) < 0.4 ? "legame debole" : "legame moderato"} ${r < 0 ? "negativo" : "positivo"}`);
    corr = `<ul class="kv">
      <li><span>Giorni più pieni (da ${esc(dur(mc.medianMin))} in su), ${mc.heavy.n}</span><b>notte dopo ${esc(dur(mc.heavy.sleep))} · recupero ${mc.heavy.rec == null ? "—" : Math.round(mc.heavy.rec)}</b></li>
      <li><span>Giorni più leggeri, ${mc.light.n}</span><b>notte dopo ${esc(dur(mc.light.sleep))} · recupero ${mc.light.rec == null ? "—" : Math.round(mc.light.rec)}</b></li>
      <li><span>Ore in call e sonno della notte dopo</span><b>r = ${f(mc.rSleep)}: ${strength(mc.rSleep)}</b></li>
      <li><span>Ore in call e recupero del mattino dopo</span><b>r = ${f(mc.rRec)}: ${strength(mc.rRec)}</b></li></ul>
      <p class="muted small">${mc.n} giorni feriali. r va da −1 a +1, 0 vuol dire nessun legame. Con così pochi giorni è un indizio, non una prova, e non dice che le riunioni siano la causa.</p>`;
  }
  const body = `${sheetHero("riunioni", ctx)}
    <div class="c-blue2">${trendCard("Ore in riunione", date, valueLine, breakdown, "Fonte: calendario di lavoro (Google Calendar). Salvo solo durate e conteggi, mai i titoli.", chartBars(dates, vals, { hours: true, avg: true, partial: (i) => dates[i] === ctx.today }))}</div>
    <section class="panel"><h3>Oggi e domani</h3><ul class="kv">${nextRow("Oggi", td)}${nextRow("Domani", tm)}</ul></section>
    <section class="panel"><h3>Con il sonno e il recupero</h3>${corr}</section>
    <section class="panel"><h3>Come conto</h3><p class="muted small">Una riunione è un evento con orario, con altri invitati o un link di videochiamata, che non hai rifiutato né è annullato. Le sovrapposizioni contano una volta. Gli eventi senza invitati (blocchi per te) non sono riunioni ma occupano il calendario: il tempo libero è quello tra le ${mt.window[0]} e le ${mt.window[1]} nei giorni feriali, in blocchi da almeno ${mt.min_free_block} minuti.</p></section>`;
  return sheetFrame("Carico riunioni", body);
}

const KIND_LABEL = { gym: "Palestra", yoga: "Yoga", sport: "Altro sport" };
const KIND_COLOR = { gym: "var(--orange2)", yoga: "var(--violet)", sport: "var(--cyan)" };
function sheetConsistency(ctx) {
  const wv = weeksView(ctx.ds, ctx.today);
  const weeks = wv.weeks;
  const cur = wv.current || weeks.at(-1);
  ensureSel(cur ? cur.start : ctx.today, "costanza");
  const selWeek = weeks.find((w) => w.start === state.sel) || cur;
  const dates = weeks.map((w) => w.start);
  const vals = weeks.map((w) => w.active);
  const chart = chartBars(dates, vals, { goal: [CONSIST.targetDays, CONSIST.targetDays], max: 7, fixedTicks: [0, 3, 7], xlabel: (d) => shortDate(d).replace(".", ""), fill: (i) => (weeks[i].ok ? "var(--okc)" : "var(--k)"), partial: (i) => weeks[i].current && !weeks[i].ok });
  const dow = ["L", "M", "M", "G", "V", "S", "D"];
  const dots = (w) => `<div class="wk">${w.days.map((d, i) => `<i class="${d.future ? (d.planned ? "plan" : "fut") : d.kinds.length ? "on" : ""}" style="--d:${i}${d.kinds.length ? `;background:${KIND_COLOR[d.kinds[0]]}` : ""}">${d.kinds.length > 1 ? "+" : ""}</i>`).join("")}</div>`;
  const list = weeks.slice().reverse().map((w) => `<li class="wkrow ${w.ok ? "ok" : ""}"><div><b>${esc(shortDate(w.start))} – ${esc(shortDate(addDays(w.start, 6)))}</b><span>${w.current ? "in corso · " : ""}${w.active} ${w.active === 1 ? "giorno attivo" : "giorni attivi"}${w.gym ? ` · palestra ${w.gym}` : ""}${w.yoga ? ` · yoga ${w.yoga}` : ""}${w.sport ? ` · sport ${w.sport}` : ""}</span></div>${dots(w)}</li>`).join("");
  const sw = selWeek;
  const valueLine = sw ? `<b>${sw.active} ${sw.active === 1 ? "giorno" : "giorni"}</b> attivi su 7` : "<b>—</b>";
  const breakdown = sw ? sw.days.map((d, i) => `${dow[i]}: ${d.kinds.length ? d.kinds.map((k) => KIND_LABEL[k]).join(" + ") : d.planned ? "yoga in calendario" : d.future ? "da venire" : "riposo"}`).join(" · ") : "";
  const body = `${sheetHero("costanza", ctx)}
    <div class="c-orange2">${trendCard("Settimane", sw ? sw.start : ctx.today, valueLine, breakdown, "Fonti: diario di Max, calendario Yoga, sessioni Fitbit", chart, [], sw ? `Settimana dal ${shortDate(sw.start)} al ${shortDate(addDays(sw.start, 6))}` : "")}</div>
    <section class="panel"><div class="ph"><h3>Settimana per settimana</h3></div>
    <div class="legend wkl">${Object.entries(KIND_LABEL).map(([k, l]) => `<span><i style="background:${KIND_COLOR[k]}"></i>${l}</span>`).join("")}<span><i class="hol"></i>Yoga in arrivo</span></div>
    <div class="wkhead">${dow.map((x) => `<i>${x}</i>`).join("")}</div><ul class="wkrows">${list}</ul></section>
    <section class="panel"><h3>Come conto</h3><p class="muted small">Un giorno è attivo se c'è almeno una sessione: palestra o altro sport dal diario di Max, una sessione Fitbit di almeno 20 minuti (le camminate normali non contano) oppure lo Yoga in calendario. Una settimana, da lunedì a domenica, è «ok» con almeno ${CONSIST.targetDays} giorni attivi, e la serie conta le settimane ok di fila fino a oggi. Lo Yoga è preso dal calendario: conta anche se non c'è la conferma che tu ci sia andato.${weeks[0] && weeks[0].partial ? " La prima settimana ha dati solo dal 22/10." : ""}</p></section>`;
  return sheetFrame("Costanza", body);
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
  return sheetFrame("Novità", `<section class="panel"><h3>Immy 3.2</h3><ul class="bul">
    <li>Sonno: punteggio della notte, ipnogramma con le fasi, tempo a letto ed efficienza, parametri notturni e stress nel sonno. Cambi notte dalla striscia dei giorni.</li>
    <li>Nuova scheda Stress: stima da battito e HRV a mezz'ore, con fasce, ore rilassate e impegnate e media per parte del giorno.</li></ul></section>
    <section class="panel"><h3>Immy 3.3</h3><ul class="bul">
    <li>Calorie: quanto hai consumato (riposo e attivo) e il bilancio rispetto a ciò che hai mangiato, in eccesso o in difetto. Per la massa, un eccesso moderato è il lato favorevole.</li></ul></section>
    <section class="panel"><h3>Immy 3</h3><ul class="bul">
    <li>Home: faccina, stato del recupero e tutte le schede, uguali, in due colonne. L'ordine lo decidi tu in chat, non dall'app.</li>
    <li>Tocca «Andamento» per aprire il Recupero. Regolarità del sonno e costanza degli allenamenti stanno dentro Sonno e Allenamenti.</li>
    <li>Umore: un tocco al giorno, solo su questo telefono, con il grafico a 7 e 30 giorni.</li>
    <li>Ogni scheda ha l'andamento a 7 o 30 giorni: tocca o scorri il grafico per leggere un giorno.</li></ul></section>`);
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
      if (k === "calorie") return sheetCalorie(ctx);
      if (k === "integratori") return sheetSupp(ctx);
      if (k === "agenda") return sheetAgenda(ctx);
      if (k === "todo") return sheetTodo(ctx);
      if (k === "allenamenti") return sheetTraining(ctx);
      if (k === "peso") return sheetWeight(ctx);
      if (k === "umore") return sheetUmore(ctx);
      if (k === "regolarita") return sheetRegularity(ctx);
      if (k === "riunioni") return sheetMeetings(ctx);
      if (k === "costanza") return sheetConsistency(ctx);
      if (k === "stress") return sheetStress(ctx);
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
let lastRouteKey = ""; let lastHadSheet = false;
// What should animate in this render. Everything else re-renders silently, so a tap on a chart or a tick never replays an intro.
const fx = { intro: true, charts: false, pop: "", forceMode: "", unlock: false };
function render() {
  const route = parseRoute();
  const key = location.hash || "#/";
  const prev = app.querySelector(".sbody");
  const keep = prev && key === lastRouteKey ? prev.scrollTop : 0;
  const homeScroll = window.scrollY;
  if (key !== lastRouteKey && route.name !== "mod" && route.name !== "metric") state.selFor = "";
  if (state.range !== 7 && state.range !== 30 && !(route.name === "mod" && route.id === "peso")) state.range = 7;
  if (route.name === "mod" && route.id === "peso" && state.range === 7) state.range = 90;
  let ctx = null;
  if (state.dataset) ctx = context();
  const err = state.error ? `<p class="banner err">${esc(state.error)}</p>` : "";
  const sheet = sheetFor(route, ctx);
  let mode = "";
  if (sheet && key !== lastRouteKey) mode = fx.forceMode || (lastHadSheet ? "swap" : "up");
  const f = { intro: fx.intro, charts: fx.charts, pop: fx.pop, unlock: fx.unlock };
  fx.intro = false; fx.charts = false; fx.pop = ""; fx.forceMode = ""; fx.unlock = false;
  app.innerHTML = `<main class="home${sheet ? " under" : ""}${f.intro ? " intro" : ""}${f.unlock ? " unlock" : ""}">${err}${viewHome(ctx)}</main>${tabbar(route)}${sheet ? `<div class="layer ${mode}">${sheet}</div>` : ""}`;
  document.body.classList.toggle("locked-scroll", Boolean(sheet));
  const body = app.querySelector(".sbody");
  if (body && keep) body.scrollTop = keep;
  if (!sheet) window.scrollTo(0, homeScroll);
  if (route.name === "lista" || route.name === "cerca") {
    const box = document.getElementById("results");
    if (box && ctx) box.innerHTML = searchResults(state.q, ctx);
  }
  const layer = app.querySelector(".layer");
  if (layer) attachSheetDrag(layer, () => { fx.forceMode = ""; go("#/"); });
  if (mode) { countUp(layer, groupIt); drawCharts(layer); }
  else if (f.charts && layer) drawCharts(layer);
  if (f.intro && !sheet) countUp(app.querySelector(".home"), groupIt);
  if (f.pop) popEl(app, f.pop);
  lastHadSheet = Boolean(sheet);
  lastRouteKey = key;
}

// Close the sheet with an exit animation first (slide down, or crossfade for Lista), then navigate.
function dismiss() {
  const layer = app.querySelector(".layer");
  if (!layer || layer.classList.contains("leaving")) return go("#/");
  if (reduced()) return go("#/");
  const route = parseRoute();
  const fade = route.name === "lista" || route.name === "cerca";
  layer.classList.add("leaving", fade ? "fade" : "down");
  setTimeout(() => go("#/"), fade ? 190 : 230);
}

function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

function onClick(event) {
  const el = event.target.closest("[data-go]");
  if (!el || !app.contains(el)) return;
  if (dragMoved) { dragMoved = false; return; }
  const g = el.dataset.go;
  if (g === "close" || g === "home") return dismiss();
  if (g === "menu") return openMenu();
  if (g === "unlock") return openUnlock();
  if (g === "demo") return chooseDemo();
  if (g === "lista" && el.closest(".tabbar")) fx.forceMode = "fade";
  if (["lista", "cerca", "media", "umore", "novita", "migliora", "fonti"].includes(g)) return go("#/" + g);

  if (g.startsWith("x:")) return go("#/x/" + g.slice(2));
  if (g.startsWith("m:")) return go("#/m/" + g.slice(2));
  if (g.startsWith("cat:")) return go("#/lista/" + g.slice(4));
  if (g.startsWith("giorno:")) return go("#/giorno/" + g.slice(7));
  if (g.startsWith("sel:")) { state.sel = g.slice(4); fx.charts = true; return render(); }
  if (g.startsWith("sst:")) { state.sst = Number(g.slice(4)) === 7 ? 7 : 1; fx.charts = true; return render(); }
  if (g.startsWith("range:")) { state.range = Number(g.slice(6)); localStorage.setItem(RANGE_KEY, String(state.range)); fx.charts = true; return render(); }
  if (g.startsWith("supp:")) {
    const ctx = context(); const map = readLocal("supp"); const id = g.slice(5);
    const day = map[ctx.today] || {}; day[id] = !day[id]; map[ctx.today] = day; writeLocal("supp", map); if (day[id]) fx.pop = g; return render();
  }
  if (g.startsWith("todo:")) {
    const k = decodeURIComponent(g.slice(5)); const map = readLocal("todo");
    if (map[k]) delete map[k]; else { map[k] = true; fx.pop = g; } writeLocal("todo", map); return render();
  }
  if (g.startsWith("mood:")) {
    const ctx = context(); const map = readLocal("mood"); const cur = map[ctx.today] || {};
    const v = Number(g.slice(5));
    if (cur.v === v) delete cur.v; else { cur.v = v; fx.pop = g; }
    if (cur.v == null && !cur.n) delete map[ctx.today]; else map[ctx.today] = cur;
    writeLocal("mood", map); return render();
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
  fx.intro = true;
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
    if (raw && state.enc) openMineFromRaw(raw).then(() => { fx.intro = true; render(); }).catch(openUnlock); else openUnlock();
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
  try { localStorage.removeItem("immy.home.mine"); localStorage.removeItem("immy.home.demo"); } catch { /* ignore */ }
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
      const dlg = document.getElementById("unlock");
      if (!reduced()) { dlg.classList.add("closing"); await new Promise((r) => setTimeout(r, 220)); }
      dlg.close(); dlg.classList.remove("closing");
      fx.intro = true; fx.unlock = true;
      if ((location.hash || "#/") !== "#/") go("#/"); else render();
    } catch { err.textContent = "Frase segreta non riconosciuta."; }
    finally { button.disabled = false; }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && (location.hash || "#/") !== "#/") dismiss(); });
  window.addEventListener("hashchange", render);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkVersion(); });
  render();
  checkVersion();
  if ("serviceWorker" in navigator && params.get("nosw") !== "1" && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
  }
}

boot();
