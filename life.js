// Immy v2: the modules beyond the wearable (meals, supplements, agenda, to-dos,
// workouts from the diary, weight) and the single recovery score.
// Pure functions: no DOM, no storage. The app passes in local state.

import { isComplete, mad, median, valueOf } from "./summary.js";

export const RECOVERY = {
  windowDays: 30,
  minSamples: 10,
  center: 70,
  perZ: 15,
  madScale: 1.4826,
  parts: [
    { id: "sleep_duration", name: "Sonno", weight: 0.4, dir: 1, floor: 20 },
    { id: "hrv_ms", name: "HRV", weight: 0.35, dir: 1, floor: 4 },
    { id: "resting_hr", name: "FC a riposo", weight: 0.25, dir: -1, floor: 2 },
  ],
};

export function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function dayRange(end, n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(addDays(end, -i));
  return out;
}

export function dayMap(dataset) {
  const map = new Map();
  for (const d of (dataset && dataset.days) || []) if (d && d.date) map.set(d.date, d);
  return map;
}

// Median of the previous `windowDays` days (the day itself excluded) and a robust spread.
export function baselineOf(dataset, id, date, windowDays = RECOVERY.windowDays, floor = 0) {
  const map = dayMap(dataset);
  const vals = [];
  for (let i = 1; i <= windowDays; i++) {
    const v = valueOf(map.get(addDays(date, -i)), id);
    if (v != null) vals.push(v);
  }
  if (!vals.length) return null;
  const med = median(vals);
  const spread = Math.max((mad(vals, med) || 0) * RECOVERY.madScale, floor);
  return { median: med, spread, n: vals.length };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function recoveryLabel(score) {
  if (score == null) return "—";
  if (score >= 80) return "Ottimo";
  if (score >= 65) return "Buono";
  if (score >= 50) return "Discreto";
  return "Basso";
}

export function recovery(dataset, date) {
  const day = dayMap(dataset).get(date);
  if (!day) return null;
  const parts = [];
  for (const p of RECOVERY.parts) {
    const value = valueOf(day, p.id);
    const base = baselineOf(dataset, p.id, date, RECOVERY.windowDays, p.floor);
    if (value == null || !base || base.n < RECOVERY.minSamples) {
      parts.push({ ...p, value, base, z: null, points: null });
      continue;
    }
    const z = ((value - base.median) / base.spread) * p.dir;
    parts.push({ ...p, value, base, z, points: Math.round(clamp(RECOVERY.center + RECOVERY.perZ * z, 0, 100)) });
  }
  const used = parts.filter((p) => p.points != null);
  if (!used.some((p) => p.id === "sleep_duration") || used.length < 2) return { date, score: null, label: "—", parts };
  const w = used.reduce((a, p) => a + p.weight, 0);
  const score = Math.round(used.reduce((a, p) => a + p.points * p.weight, 0) / w);
  return { date, score, label: recoveryLabel(score), parts };
}

// --- meals -------------------------------------------------------------
export function goals(dataset) {
  return (dataset && dataset.life && dataset.life.goals) || null;
}

export function mealsFor(dataset, date) {
  const life = dataset && dataset.life;
  return (life && life.meals && life.meals[date]) || null;
}

export function goalMid(range) {
  return Array.isArray(range) ? (range[0] + range[1]) / 2 : null;
}

export function goalState(value, range) {
  if (value == null || !Array.isArray(range)) return null;
  if (value < range[0]) return "sotto";
  if (value > range[1]) return "sopra";
  return "in";
}

// --- supplements -------------------------------------------------------
export function supplementsFor(dataset, local, date) {
  const g = goals(dataset);
  const list = (g && g.supplements) || [];
  const diary = (mealsFor(dataset, date) || {}).supplements || {};
  const mine = (local && local[date]) || {};
  return list.map((s) => {
    const fromDiary = diary[s.id] === true;
    const manual = mine[s.id] === true;
    return { ...s, done: fromDiary || manual, from: fromDiary ? "diario" : (manual ? "manuale" : null) };
  });
}

export function supplementStreak(dataset, local, today) {
  let day = today;
  const allDone = (d) => {
    const items = supplementsFor(dataset, local, d);
    return items.length > 0 && items.every((i) => i.done);
  };
  if (!allDone(day)) day = addDays(day, -1);
  let n = 0;
  while (allDone(day) && n < 400) { n++; day = addDays(day, -1); }
  return n;
}

// --- agenda, to-dos ----------------------------------------------------
export function agendaFor(dataset, date) {
  const a = dataset && dataset.life && dataset.life.agenda;
  if (!a || !a.days) return null;
  return a.days[date] || [];
}

export function todosView(dataset, doneLocal, today) {
  const t = dataset && dataset.life && dataset.life.todos;
  if (!t) return null;
  const items = (t.items || []).map((i, idx) => {
    const key = i.date + "|" + i.text;
    return { ...i, key, idx, done: i.done || Boolean(doneLocal && doneLocal[key]) };
  });
  const open = items.filter((i) => !i.done);
  return {
    overdue: open.filter((i) => i.date < today),
    today: open.filter((i) => i.date === today),
    upcoming: open.filter((i) => i.date > today),
    done: items.filter((i) => i.done),
    total: items.length,
  };
}

// --- workouts ----------------------------------------------------------
export function trainingFor(dataset, date) {
  const day = dayMap(dataset).get(date);
  const life = dataset && dataset.life;
  return {
    device: (day && Array.isArray(day.exercises)) ? day.exercises : [],
    diary: (life && life.training && life.training[date]) || [],
  };
}

export function isCasualWalk(name) {
  const s = String(name || "").trim();
  if (/montagna|salita|hiking|trekking/i.test(s)) return false;
  return /^(camminata|camminate|walk|passeggiata)\b/i.test(s);
}

export function hasWorkout(dataset, date) {
  const t = trainingFor(dataset, date);
  const diary = t.diary.some((s) => !isCasualWalk(s.title) && !isCasualWalk(s.work));
  const device = t.device.some((e) => (e.duration_min || 0) >= 15 && !isCasualWalk(e.name));
  return diary || device;
}

export function workoutCount(dataset, end, n = 7) {
  return dayRange(end, n).filter((d) => hasWorkout(dataset, d)).length;
}

// --- weight ------------------------------------------------------------
export function weightSeries(dataset) {
  const byDate = new Map();
  const life = dataset && dataset.life;
  for (const w of (life && life.weighins) || []) {
    if (w && w.date && Number.isFinite(w.kg)) byDate.set(w.date, { date: w.date, kg: w.kg, source: "diario" });
  }
  for (const d of (dataset && dataset.days) || []) {
    const kg = valueOf(d, "weight_kg");
    const prov = d && d.provenance && d.provenance.weight_kg;
    // "manual" on the connector is often a profile weight repeated every day, not a weigh-in.
    if (kg != null && prov && prov !== "manual") byDate.set(d.date, { date: d.date, kg, source: "bilancia" });
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function refDays(dataset, today) {
  const days = ((dataset && dataset.days) || []).map((d) => d.date).sort();
  const last = days.at(-1) || today;
  const ref = last < today ? last : today;
  const complete = ((dataset && dataset.days) || []).filter((d) => isComplete(d, ref)).map((d) => d.date).sort();
  return { today: ref, lastComplete: complete.at(-1) || null };
}

// ======================================================================
// v3: sleep regularity, meeting load, weekly consistency, mood
// ======================================================================

// --- sleep regularity ---------------------------------------------------
// Bedtime and wake time are read from the sleep session of each wake-up day. A bedtime after
// midnight is placed after the evening ones (00:30 -> 24:30) so 23:40 and 00:20 are 40 min apart.
export const REG = { windowDays: 7, minNights: 4, perMin: 0.7 };

export function clockMin(iso) { return Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)); }
export function clockText(min) {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
export function sleepTimes(dataset, date) {
  const s = (dayMap(dataset).get(date) || {}).sleep;
  if (!s || !s.start || !s.end) return null;
  const bedRaw = clockMin(s.start);
  return { date, bed: bedRaw < 720 ? bedRaw + 1440 : bedRaw, wake: clockMin(s.end), dur: s.duration_min ?? null };
}
function sd(values) {
  if (values.length < 2) return 0;
  const m = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((a, b) => a + (b - m) ** 2, 0) / (values.length - 1));
}
export function regularityLabel(score) {
  if (score == null) return "—";
  if (score >= 80) return "Molto regolare";
  if (score >= 65) return "Abbastanza regolare";
  if (score >= 50) return "Variabile";
  return "Irregolare";
}
export function regularity(dataset, date, n = REG.windowDays) {
  const nights = dayRange(date, n).map((d) => sleepTimes(dataset, d)).filter(Boolean);
  if (nights.length < REG.minNights) return { date, n: nights.length, score: null, label: "—", nights };
  const bed = nights.map((x) => x.bed); const wake = nights.map((x) => x.wake);
  const sdBed = sd(bed); const sdWake = sd(wake);
  const score = Math.round(clamp(100 - (REG.perMin * (sdBed + sdWake)) / 2, 0, 100));
  return {
    date, n: nights.length, nights, sdBed, sdWake, score, label: regularityLabel(score),
    bedMean: bed.reduce((a, b) => a + b, 0) / bed.length, wakeMean: wake.reduce((a, b) => a + b, 0) / wake.length,
  };
}

// --- meeting load -------------------------------------------------------
export function meetingsDay(dataset, date) {
  const m = dataset && dataset.life && dataset.life.meetings;
  return (m && m.days && m.days[date]) || null;
}
function pearson(xs, ys) {
  const n = xs.length;
  if (n < 6) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n; const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0; let sxx = 0; let syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
// Call minutes of a weekday against the NEXT night's sleep and the next morning's recovery.
export function meetingCorrelation(dataset, today) {
  const m = dataset && dataset.life && dataset.life.meetings;
  if (!m || !m.days) return null;
  const rows = [];
  for (const [d, v] of Object.entries(m.days)) {
    if (!v.weekday || d >= today) continue;
    const next = addDays(d, 1);
    if (next > today) continue;
    const sl = valueOf(dayMap(dataset).get(next), "sleep_duration");
    const rec = recovery(dataset, next);
    if (sl == null) continue;
    rows.push({ d, min: v.min, sleep: sl, rec: rec && rec.score != null ? rec.score : null });
  }
  if (rows.length < 8) return { n: rows.length, enough: false };
  const sorted = rows.map((r) => r.min).sort((a, b) => a - b);
  const med = sorted[Math.floor(sorted.length / 2)];
  const heavy = rows.filter((r) => r.min >= med && r.min > 0); const light = rows.filter((r) => r.min < med || r.min === 0);
  const withRec = rows.filter((r) => r.rec != null);
  return {
    n: rows.length, enough: true, medianMin: med,
    heavy: { n: heavy.length, sleep: avg(heavy.map((r) => r.sleep)), rec: avg(heavy.filter((r) => r.rec != null).map((r) => r.rec)) },
    light: { n: light.length, sleep: avg(light.map((r) => r.sleep)), rec: avg(light.filter((r) => r.rec != null).map((r) => r.rec)) },
    rSleep: pearson(rows.map((r) => r.min), rows.map((r) => r.sleep)),
    rRec: pearson(withRec.map((r) => r.min), withRec.map((r) => r.rec)), nRec: withRec.length,
  };
}

// --- weekly consistency (gym, yoga, other sessions) ----------------------
export const CONSIST = { targetDays: 3 };
export function weekStart(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return addDays(iso, -wd);
}
export function classifySession(name) {
  const s = String(name || "");
  if (/yoga|pilates|stretching/i.test(s)) return "yoga";
  if (/forza|palestra|gym|pesi|strength|weight/i.test(s)) return "gym";
  if (isCasualWalk(s)) return null;
  return /basket|ping|tennis|padel|bici|cycl|corsa|run|nuoto|calcio|cardio|hiit|allenamento|escursion|salita|montagna|hiking/i.test(s) ? "sport" : null;
}
export function sessionKinds(dataset, date) {
  const kinds = new Set();
  const t = trainingFor(dataset, date);
  for (const s of t.diary) { const k = classifySession(`${s.title} ${s.work || ""}`); if (k) kinds.add(k); }
  for (const e of t.device) if ((e.duration_min || 0) >= 20) { const k = classifySession(e.name); if (k) kinds.add(k); }
  const y = dataset && dataset.life && dataset.life.yoga;
  if (y && (y.dates || []).includes(date)) kinds.add("yoga");
  return [...kinds];
}
export function weeksView(dataset, today, count = 8) {
  const first = weekStart(((dataset && dataset.days) || []).map((d) => d.date).sort()[0] || today);
  const cur = weekStart(today);
  const y = (dataset && dataset.life && dataset.life.yoga) || {};
  const weeks = [];
  for (let w = count - 1; w >= 0; w--) {
    const start = addDays(cur, -7 * w);
    if (start < first) continue;
    const days = dayRange(addDays(start, 6), 7).map((date) => ({
      date, future: date > today, kinds: date <= today ? sessionKinds(dataset, date) : [], planned: date > today && (y.upcoming || []).includes(date),
    }));
    const active = days.filter((d) => d.kinds.length).length;
    const count2 = (k) => days.filter((d) => d.kinds.includes(k)).length;
    weeks.push({ start, days, active, gym: count2("gym"), yoga: count2("yoga"), sport: count2("sport"), ok: active >= CONSIST.targetDays, current: start === cur, partial: start === first });
  }
  let streak = 0;
  const done = weeks.filter((w) => !w.current);
  for (let i = done.length - 1; i >= 0 && done[i].ok; i--) streak++;
  const curWeek = weeks.find((w) => w.current);
  if (curWeek && curWeek.ok) streak++;
  return { weeks, streak, current: curWeek || null };
}

// --- mood (stored on the phone only) ------------------------------------
// Stored as {v: 0..4} where 0 is the best. level = 5 - v, so 5 is the best.
export const MOOD_LEVELS = [["😄", "Benissimo"], ["🙂", "Bene"], ["😐", "Così così"], ["😕", "Giù"], ["😫", "Stanco"]];
export function moodLevel(entry) { return entry && Number.isInteger(entry.v) && entry.v >= 0 && entry.v <= 4 ? 5 - entry.v : null; }
