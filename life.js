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
