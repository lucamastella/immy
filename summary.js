// Descriptive comparison of the last complete day with a personal baseline.
// Median and MAD, not a diagnosis. The Fonti screen reads METHOD and METRICS
// so the words cannot drift from the numbers.

export const METHOD = {
  minSamples: 14,
  windowDays: 30,
  zMild: 0.8,
  zClear: 1.6,
  persistDays: 3,
  persistZ: 0.75,
  madScale: 1.4826,
  minFaceWeight: 3.5,
};

export const EXPR_LABEL = {
  raggiante: "Raggiante",
  bene: "Bene",
  normale: "Nella norma",
  stanco: "Stanco",
  giu: "Giù",
  insufficiente: "Dati insufficienti",
};

// dir: "up" higher than you is the favorable side, "down" lower is favorable,
// "flat" is described and does not move the face.
// face: weight on the avatar. The face stays neutral below minFaceWeight.
// floor: minimum dispersion, in the metric's own unit, so a tiny MAD does not
// turn a small wobble into a large z.
export const METRICS = [
  { id: "sleep_duration", name: "Sonno", unit: "min", kind: "duration", dir: "up", floor: 12, face: 1.4, group: "Sonno", aliases: ["durata", "ore di sonno"] },
  { id: "sleep_efficiency", name: "Efficienza del sonno", unit: "%", kind: "pct", dir: "up", floor: 2, face: 0.7, group: "Sonno", aliases: ["efficienza"] },
  { id: "sleep_deep", name: "Sonno profondo", unit: "min", kind: "duration", dir: "up", floor: 8, face: 0.35, group: "Sonno", aliases: ["deep"] },
  { id: "sleep_rem", name: "Sonno REM", unit: "min", kind: "duration", dir: "up", floor: 8, face: 0.35, group: "Sonno", aliases: ["rem"] },
  { id: "sleep_light", name: "Sonno leggero", unit: "min", kind: "duration", dir: "flat", floor: 10, face: 0, group: "Sonno", aliases: ["light"] },
  { id: "sleep_awake", name: "Sveglio a letto", unit: "min", kind: "duration", dir: "down", floor: 6, face: 0.25, group: "Sonno", aliases: ["risvegli"] },
  { id: "resting_hr", name: "FC a riposo", unit: "bpm", kind: "int", dir: "down", floor: 2, face: 1.2, group: "Cuore", aliases: ["battito", "rhr", "frequenza a riposo", "cuore"] },
  { id: "hr_avg", name: "FC media", unit: "bpm", kind: "int", dir: "flat", floor: 3, face: 0, group: "Cuore", aliases: ["frequenza media"] },
  { id: "hr_min", name: "FC minima", unit: "bpm", kind: "int", dir: "flat", floor: 2, face: 0, group: "Cuore", aliases: [] },
  { id: "hr_max", name: "FC massima", unit: "bpm", kind: "int", dir: "flat", floor: 5, face: 0, group: "Cuore", aliases: [] },
  { id: "hrv_ms", name: "HRV", unit: "ms", kind: "num", dir: "up", floor: 3, face: 1.2, group: "Cuore", aliases: ["variabilità", "variabilita"] },
  { id: "hr_intraday", name: "FC nel giorno", unit: "bpm", kind: "int", dir: "flat", floor: 3, face: 0, group: "Cuore", chart: "intraday", aliases: ["campioni", "battiti del giorno"] },
  { id: "steps", name: "Passi", unit: "", kind: "int", dir: "up", floor: 800, face: 0.9, group: "Giorno", aliases: ["camminata", "steps"] },
  { id: "distance_m", name: "Distanza", unit: "m", kind: "km", dir: "up", floor: 500, face: 0, group: "Giorno", aliases: ["km"] },
  { id: "floors", name: "Piani", unit: "", kind: "int", dir: "flat", floor: 2, face: 0, group: "Giorno", aliases: ["scale", "floors"] },
  { id: "total_calories", name: "Calorie", unit: "kcal", kind: "int", dir: "flat", floor: 120, face: 0, group: "Giorno", aliases: ["kcal", "energia"] },
  { id: "active_calories", name: "Calorie attive", unit: "kcal", kind: "int", dir: "up", floor: 40, face: 0.15, group: "Giorno", aliases: [] },
  { id: "basal_calories", name: "Calorie basali", unit: "kcal", kind: "int", dir: "flat", floor: 40, face: 0, group: "Giorno", aliases: [] },
  { id: "active_zone_minutes", name: "Minuti in zona attiva", unit: "min", kind: "int", dir: "up", floor: 8, face: 0.8, group: "Giorno", aliases: ["azm", "zona attiva"] },
  { id: "active_light", name: "Minuti attivi leggeri", unit: "min", kind: "int", dir: "flat", floor: 8, face: 0, group: "Giorno", aliases: [] },
  { id: "active_moderate", name: "Minuti attivi moderati", unit: "min", kind: "int", dir: "up", floor: 6, face: 0, group: "Giorno", aliases: [] },
  { id: "active_vigorous", name: "Minuti attivi intensi", unit: "min", kind: "int", dir: "up", floor: 4, face: 0, group: "Giorno", aliases: [] },
  { id: "sedentary_min", name: "Tempo sedentario", unit: "min", kind: "duration", dir: "down", floor: 20, face: 0.2, group: "Giorno", aliases: ["sedentario"] },
  { id: "zone_out", name: "FC fuori zona", unit: "min", kind: "duration", dir: "flat", floor: 20, face: 0, group: "Zone FC", aliases: [] },
  { id: "zone_fat_burn", name: "Zona brucia grassi", unit: "min", kind: "int", dir: "flat", floor: 6, face: 0, group: "Zone FC", aliases: ["fat burn"] },
  { id: "zone_cardio", name: "Zona cardio", unit: "min", kind: "int", dir: "flat", floor: 4, face: 0, group: "Zone FC", aliases: [] },
  { id: "zone_peak", name: "Zona picco", unit: "min", kind: "int", dir: "flat", floor: 2, face: 0, group: "Zone FC", aliases: ["peak"] },
  { id: "spo2_pct", name: "SpO2", unit: "%", kind: "num", dir: "up", floor: 0.6, face: 0.7, group: "Respiro", aliases: ["ossigeno", "saturazione"] },
  { id: "spo2_low_pct", name: "SpO2 minima", unit: "%", kind: "num", dir: "up", floor: 0.8, face: 0.25, group: "Respiro", aliases: ["ossigeno minimo"] },
  { id: "breathing_rate", name: "Frequenza respiratoria", unit: "/min", kind: "num", dir: "flat", floor: 0.4, face: 0, group: "Respiro", aliases: ["respiro", "respiri"] },
  { id: "skin_temp_delta", name: "Temperatura cutanea", unit: "°C", kind: "temp", dir: "flat", floor: 0.15, face: 0, group: "Corpo", aliases: ["temperatura", "pelle"] },
  { id: "vo2max", name: "VO2 max", unit: "ml/kg/min", kind: "num", dir: "up", floor: 0.8, face: 0, group: "Corpo", aliases: ["vo2"] },
  { id: "weight_kg", name: "Peso", unit: "kg", kind: "num", dir: "flat", floor: 0.4, face: 0, group: "Corpo", aliases: ["chili", "bilancia"] },
  { id: "body_fat_pct", name: "Grasso corporeo", unit: "%", kind: "num", dir: "flat", floor: 0.4, face: 0, group: "Corpo", aliases: ["body fat"] },
  { id: "exercise_min", name: "Allenamenti", unit: "min", kind: "int", dir: "up", floor: 10, face: 0.35, group: "Allenamento", aliases: ["workout", "sport", "corsa"] },
  { id: "exercise_count", name: "Numero di allenamenti", unit: "", kind: "int", dir: "flat", floor: 1, face: 0, group: "Allenamento", aliases: [] },
];

export const CARDS = [
  "sleep_duration",
  "resting_hr",
  "hrv_ms",
  "steps",
  "active_zone_minutes",
  "total_calories",
  "spo2_pct",
  "breathing_rate",
  "skin_temp_delta",
  "weight_kg",
  "exercise_min",
];

const BY_ID = new Map(METRICS.map((m) => [m.id, m]));

export function metricById(id) {
  return BY_ID.get(id) || null;
}

export function todayISO(timeZone = "Europe/Rome", now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

export function isComplete(day, today) {
  if (!day || typeof day.date !== "string" || day.date > today) return false;
  if (day.complete === false) return false;
  if (day.complete === true) return true;
  return day.date < today;
}

function num(v) {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function sleepEfficiency(sleep) {
  if (!sleep) return null;
  const given = num(sleep.efficiency_pct);
  if (given != null) return given;
  const dur = num(sleep.duration_min);
  const awake = num(sleep.stages && sleep.stages.awake_min);
  if (dur == null || awake == null) return null;
  const inBed = dur + awake;
  if (inBed <= 0) return null;
  return Math.round((dur / inBed) * 1000) / 10;
}

export function samplesOf(day) {
  if (!day || !Array.isArray(day.hr_samples)) return [];
  return day.hr_samples.filter((s) => s && num(s.bpm) != null && s.t);
}

export function valueOf(day, id) {
  if (!day) return null;
  const sleep = day.sleep || null;
  const stages = (sleep && sleep.stages) || {};
  const active = day.active_minutes || {};
  const zones = day.hr_zones_min || {};
  switch (id) {
    case "sleep_duration": return sleep ? num(sleep.duration_min) : null;
    case "sleep_efficiency": return sleepEfficiency(sleep);
    case "sleep_deep": return num(stages.deep_min);
    case "sleep_rem": return num(stages.rem_min);
    case "sleep_light": return num(stages.light_min);
    case "sleep_awake": return num(stages.awake_min);
    case "resting_hr": return num(day.resting_hr);
    case "hr_avg": return num(day.hr_avg);
    case "hr_min": return num(day.hr_min);
    case "hr_max": return num(day.hr_max);
    case "hrv_ms": return num(day.hrv_ms);
    case "hr_intraday": {
      const s = samplesOf(day);
      if (!s.length) return null;
      return s.reduce((a, p) => a + Number(p.bpm), 0) / s.length;
    }
    case "steps": return num(day.steps);
    case "distance_m": return num(day.distance_m);
    case "floors": return num(day.floors);
    case "total_calories": return num(day.total_calories);
    case "active_calories": return num(day.active_calories);
    case "basal_calories": return num(day.basal_calories);
    case "active_zone_minutes": return num(day.active_zone_minutes);
    case "active_light": return num(active.light);
    case "active_moderate": return num(active.moderate);
    case "active_vigorous": return num(active.vigorous);
    case "sedentary_min": return num(day.sedentary_min);
    case "zone_out": return num(zones.out_of_range);
    case "zone_fat_burn": return num(zones.fat_burn);
    case "zone_cardio": return num(zones.cardio);
    case "zone_peak": return num(zones.peak);
    case "spo2_pct": return num(day.spo2_pct);
    case "spo2_low_pct": return num(day.spo2_low_pct);
    case "breathing_rate": return num(day.breathing_rate);
    case "skin_temp_delta": return num(day.skin_temp_delta);
    case "vo2max": return num(day.vo2max);
    case "weight_kg": return num(day.weight_kg);
    case "body_fat_pct": return num(day.body_fat_pct);
    case "exercise_min":
      if (!Array.isArray(day.exercises)) return null;
      return day.exercises.reduce((a, e) => a + (num(e && e.duration_min) || 0), 0);
    case "exercise_count":
      return Array.isArray(day.exercises) ? day.exercises.length : null;
    default: return null;
  }
}

export function median(values) {
  const a = values.filter((v) => Number.isFinite(v)).slice().sort((x, y) => x - y);
  if (!a.length) return null;
  const i = Math.floor(a.length / 2);
  return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2;
}

export function mad(values, med = median(values)) {
  if (med == null) return null;
  return median(values.filter((v) => Number.isFinite(v)).map((v) => Math.abs(v - med)));
}

export function formatValue(metric, value) {
  if (!metric || value == null || !Number.isFinite(value)) return "—";
  if (metric.kind === "duration") {
    const sign = value < 0 ? "−" : "";
    const m = Math.round(Math.abs(value));
    const h = Math.floor(m / 60);
    const min = m % 60;
    if (h <= 0) return `${sign}${min} min`;
    return `${sign}${h}h ${String(min).padStart(2, "0")}m`;
  }
  if (metric.kind === "temp") {
    const n = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
    return `${value > 0 ? "+" : ""}${n} °C`;
  }
  if (metric.kind === "km") {
    const n = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value / 1000);
    return `${n} km`;
  }
  if (metric.kind === "pct" || metric.unit === "%") {
    const n = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(value);
    return `${n}%`;
  }
  const digits = metric.kind === "num" ? 1 : 0;
  const n = new Intl.NumberFormat("it-IT", { maximumFractionDigits: digits, minimumFractionDigits: metric.kind === "num" ? 0 : 0 }).format(value);
  return metric.unit ? `${n} ${metric.unit}` : n;
}

export function weekdayName(iso, timeZone = "Europe/Rome") {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  const name = new Intl.DateTimeFormat("it-IT", { weekday: "long", timeZone }).format(date);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function longDate(iso, timeZone = "Europe/Rome") {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "long", day: "numeric", month: "long", timeZone,
  }).format(date);
}

function sidePhrase(z) {
  const mag = Math.abs(z);
  if (mag < METHOD.zMild) return "in linea con la tua mediana";
  const up = z > 0;
  if (mag < METHOD.zClear) return up ? "un po' sopra la tua mediana" : "un po' sotto la tua mediana";
  return up ? "sopra il tuo solito" : "sotto il tuo solito";
}

function toneScore(z, dir) {
  const mag = Math.abs(z) < METHOD.zMild ? 0 : Math.abs(z) < METHOD.zClear ? 1 : 2;
  if (mag === 0 || dir === "flat") return 0;
  const favorable = dir === "up" ? z > 0 : z < 0;
  return favorable ? mag : -mag;
}

function expressionOf(mean, faceWeight) {
  if (faceWeight < METHOD.minFaceWeight) return "insufficiente";
  if (mean >= 1.15) return "raggiante";
  if (mean >= 0.45) return "bene";
  if (mean >= -0.35) return "normale";
  if (mean >= -0.95) return "stanco";
  return "giu";
}

function sortedDays(dataset) {
  return ((dataset && dataset.days) || [])
    .filter((d) => d && typeof d.date === "string")
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function series(dataset, id, today) {
  return sortedDays(dataset).map((d) => ({
    date: d.date,
    value: valueOf(d, id),
    complete: isComplete(d, today),
    day: d,
  }));
}

function phraseFor(z, persistent) {
  const base = sidePhrase(z);
  if (!persistent) return base;
  if (Math.abs(z) < METHOD.zMild) return `${base}, e lo scarto dura da ${METHOD.persistDays} giorni`;
  return `${base} da ${METHOD.persistDays} giorni`;
}

function buildText(name, expression, rows) {
  if (expression === "insufficiente") {
    return "Non ho abbastanza storia per un giudizio. Servono almeno 14 giorni completi prima di questo, su abbastanza misure tra sonno, cuore e movimento. I numeri del giorno restano nelle card, senza un verdetto.";
  }
  const picked = rows
    .filter((r) => r.status === "ok" && (Math.abs(r.z) >= METHOD.zMild || r.persistent))
    .map((r) => ({
      ...r,
      // Measures that move the face lead the paragraph. A flat measure
      // (max heart rate, weight) is mentioned when nothing else stands out.
      rank: Math.abs(r.z) * (r.persistent ? 1.5 : 1) * (r.metric.face > 0 ? r.metric.face : 0.12),
    }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 3);
  if (!picked.length) {
    return `${name} è vicino alla tua mediana, sulle misure che posso confrontare.`;
  }
  const bits = picked.map((r) => `${r.metric.name} ${formatValue(r.metric, r.value)}, ${r.phrase}`);
  return `${name}: ${bits.join(". ")}.`;
}

export function analyze(dataset, now = new Date()) {
  const tz = (dataset && dataset.timezone) || "Europe/Rome";
  const today = todayISO(tz, now);
  const days = sortedDays(dataset);
  const complete = days.filter((d) => isComplete(d, today));
  const judged = complete.length ? complete[complete.length - 1] : null;
  const prior = judged ? complete.filter((d) => d.date < judged.date) : [];
  const window = prior.slice(-METHOD.windowDays);
  const recent = judged ? complete.slice(-METHOD.persistDays) : [];

  const metrics = {};
  for (const metric of METRICS) {
    const value = judged ? valueOf(judged, metric.id) : null;
    const history = window.map((d) => valueOf(d, metric.id)).filter((v) => v != null);
    const row = {
      id: metric.id,
      metric,
      value,
      baseline: null,
      scale: null,
      z: null,
      score: 0,
      persistent: false,
      status: "missing",
      samples: history.length,
      phrase: "nessun dato",
    };
    if (!judged || value == null) {
      metrics[metric.id] = row;
      continue;
    }
    if (history.length < METHOD.minSamples) {
      row.status = "withheld";
      row.phrase = "dati insufficienti";
      metrics[metric.id] = row;
      continue;
    }
    const baseline = median(history);
    const rawMad = mad(history, baseline);
    const scale = Math.max((rawMad || 0) * METHOD.madScale, metric.floor);
    const z = scale > 0 ? (value - baseline) / scale : 0;
    let persistent = false;
    if (recent.length >= METHOD.persistDays && recent[recent.length - 1].date === judged.date) {
      const zs = recent.map((d) => {
        const v = valueOf(d, metric.id);
        return v == null ? null : (v - baseline) / scale;
      });
      if (zs.every((x) => x != null && x >= METHOD.persistZ)) persistent = true;
      if (zs.every((x) => x != null && x <= -METHOD.persistZ)) persistent = true;
    }
    let score = toneScore(z, metric.dir);
    if (persistent && metric.dir !== "flat") {
      if (score > 0) score = Math.min(2, score + 1);
      else if (score < 0) score = Math.max(-2, score - 1);
      else score = z >= 0 ? (metric.dir === "up" ? 1 : -1) : (metric.dir === "down" ? 1 : -1);
    }
    row.baseline = baseline;
    row.scale = scale;
    row.z = z;
    row.score = score;
    row.persistent = persistent;
    row.status = "ok";
    row.phrase = phraseFor(z, persistent);
    metrics[metric.id] = row;
  }

  const rows = Object.values(metrics);
  let faceWeight = 0;
  let acc = 0;
  for (const row of rows) {
    if (row.status !== "ok" || !row.metric.face || row.metric.dir === "flat") continue;
    faceWeight += row.metric.face;
    acc += row.score * row.metric.face;
  }
  const mean = faceWeight ? acc / faceWeight : 0;
  const expression = judged ? expressionOf(mean, faceWeight) : "insufficiente";
  const name = judged ? weekdayName(judged.date, tz) : "";
  return {
    today,
    timezone: tz,
    judged,
    expression,
    label: EXPR_LABEL[expression],
    mean,
    faceWeight,
    text: judged ? buildText(name, expression, rows) : "Non c'è ancora un giorno completo in archivio.",
    metrics,
  };
}

export function dirLabel(metric) {
  if (metric.dir === "up") return "più alto del tuo solito è il lato favorevole";
  if (metric.dir === "down") return "più basso del tuo solito è il lato favorevole";
  return "solo descrizione, non sposta il volto";
}
