// Immy v3.2: deep sleep page and estimated stress. Pure functions, no DOM: tested in tests/sleepx.test.mjs.
// Sleep data: day.sleep {start, end, duration_min, stages, timeline[]} from Google Health (Fitbit, RingConn where missing).
// Stress: life.stress from health_v3.py, an ESTIMATE from heart rate and HRV (no device stress metric is exposed).

export const SLEEP_GOAL_MIN = 420;
// Share of the time in bed. Typical adult ranges, used as a guide, not a diagnosis.
export const STAGES = [
  { id: "awake", key: "awake_min", label: "Sveglio", lo: 0, hi: 10, cls: "s-awake" },
  { id: "rem", key: "rem_min", label: "REM", lo: 20, hi: 25, cls: "s-rem" },
  { id: "light", key: "light_min", label: "Leggero", lo: 45, hi: 55, cls: "s-core" },
  { id: "deep", key: "deep_min", label: "Profondo", lo: 13, hi: 23, cls: "s-deep" },
];
const LEVEL = { awake: 0, rem: 1, light: 2, deep: 3 };

const minsBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 60000;

export function nightOf(day) {
  const s = day && day.sleep;
  if (!s || !s.start || !s.end) return null;
  const inBed = Math.max(0, Math.round(minsBetween(s.start, s.end)));
  const st = s.stages || {};
  const asleep = s.duration_min != null ? s.duration_min : (st.deep_min || 0) + (st.light_min || 0) + (st.rem_min || 0);
  const segs = (s.timeline || []).map((g) => ({ s: minsBetween(s.start, g.start), e: minsBetween(s.start, g.end), stage: g.stage }))
    .filter((g) => g.e > g.s && LEVEL[g.stage] != null).sort((a, b) => a.s - b.s);
  const total = (st.deep_min || 0) + (st.light_min || 0) + (st.rem_min || 0) + (st.awake_min || 0);
  const pct = {};
  for (const k of STAGES) pct[k.id] = total ? Math.round(((st[k.key] || 0) / total) * 100) : null;
  const wakeUps = segs.filter((g) => g.stage === "awake" && g.s > 0 && g.e < inBed - 1 && g.e - g.s >= 5).length;
  return {
    date: day.date, start: s.start, end: s.end, inBed, asleep,
    eff: inBed ? Math.round(Math.min(100, (asleep / inBed) * 100)) : null,
    stages: st, pct, segs, wakeUps, hasStages: total > 0,
  };
}

// Immy sleep score 0-100 (not the device's): duration 40 (4 h = 0, 8 h = 40), efficiency 20 (75% = 0, 95% = 20),
// deep 15, REM 15 (full from the middle of the typical range), calm (wake-ups beyond 2) 10.
export function sleepScore(n, goal = SLEEP_GOAL_MIN) {
  if (!n) return null;
  const part = {};
  // full duration points at the goal + 1 h (8 h), none at 4 h
  part.duration = 40 * Math.max(0, Math.min(1, (n.asleep - 240) / (goal + 60 - 240)));
  part.efficiency = n.eff == null ? 10 : 20 * Math.max(0, Math.min(1, (n.eff - 75) / 20));
  // full points from the middle of the range up; 70% at its low end, falling to 0 at half of it
  const near = (v, lo, mid, hi, w) => {
    if (v == null) return w / 2;
    if (v >= mid && v <= hi) return w;
    if (v > hi) return w * Math.max(0, 1 - (v - hi) / 30);
    if (v >= lo) return w * (0.7 + 0.3 * (v - lo) / (mid - lo));
    return w * 0.7 * Math.max(0, (v - lo / 2) / (lo / 2));
  };
  part.deep = near(n.pct.deep, STAGES[3].lo, 17, STAGES[3].hi + 7, 15);
  part.rem = near(n.pct.rem, STAGES[1].lo, 22, STAGES[1].hi + 5, 15);
  part.calm = 10 * Math.max(0, Math.min(1, 1 - Math.max(0, n.wakeUps - 2) / 6));
  if (!n.hasStages) { part.deep = 7.5; part.rem = 7.5; }
  const score = Math.round(part.duration + part.efficiency + part.deep + part.rem + part.calm);
  return { score, part, label: score >= 85 ? "Ottimo" : score >= 70 ? "Buono" : score >= 55 ? "Discreto" : "Scarso" };
}

export function durationLabel(asleep, goal = SLEEP_GOAL_MIN) {
  if (asleep == null) return "—";
  return asleep >= goal ? "Nell'obiettivo" : asleep >= goal - 60 ? "Normale" : "Poco";
}

export function stageInsight(n) {
  if (!n || !n.hasStages) return "Questa notte non ha le fasi del sonno.";
  const off = STAGES.filter((s) => s.id !== "awake").map((s) => ({ s, gap: n.pct[s.id] < s.lo ? s.lo - n.pct[s.id] : 0 })).filter((x) => x.gap > 0).sort((a, b) => b.gap - a.gap);
  if (n.pct.awake > STAGES[0].hi) return "Il tempo da sveglio a letto ha margine di miglioramento.";
  if (!off.length) {
    if (n.pct.light > STAGES[2].hi) return "Il sonno leggero è sopra l'intervallo tipico: profondo e REM sono nella norma.";
    return "Le fasi sono nel range ottimale.";
  }
  return `La fase ${off[0].s.id === "rem" ? "REM" : off[0].s.label.toLowerCase()} ha margine di miglioramento.`;
}

export function sleepAdvice(n, sc, sleepStress, goal = SLEEP_GOAL_MIN) {
  if (!n || !sc) return { title: "Nessuna notte", text: "Non c'è una sessione di sonno per questo giorno." };
  const p = sc.part;
  const h = (m) => `${Math.floor(m / 60)} h${m % 60 ? " " + String(Math.round(m % 60)).padStart(2, "0") : ""}`;
  if (sleepStress != null && sleepStress >= 50) return { title: "Notte poco riposante", text: "Lo stress stimato nel sonno era alto: spesso dipende da una cena tardi o pesante, alcol o allenamento serale." };
  if (p.duration < 28) return { title: "Vai a letto un po' prima", text: `Hai dormito ${h(n.asleep)}, sotto l'obiettivo di ${h(goal)}: anticipare di mezz'ora aiuta.` };
  if (p.efficiency < 12) return { title: "Meno tempo sveglio a letto", text: `Efficienza ${n.eff}%: se non dormi dopo 20 minuti, alzati e torna quando hai sonno.` };
  if (n.hasStages && p.deep < 11) return { title: "Più sonno profondo", text: "Cena leggera e presto, stanza fresca e niente schermi nell'ultima ora aiutano il sonno profondo." };
  if (n.hasStages && p.rem < 11) return { title: "Il REM ha margine", text: "Orari regolari e meno alcol la sera favoriscono il sonno REM, che arriva soprattutto verso il mattino." };
  return { title: "Bella notte", text: "Durata, efficienza e fasi sono nella norma: continua così." };
}

// ---------------------------------------------------------------- stress (estimate)
export const BANDS = [
  { id: "sereno", label: "Sereno", lo: 0, hi: 30, color: "#cfe0ff" },
  { id: "calmo", label: "Calmo", lo: 30, hi: 60, color: "#7fb2ff" },
  { id: "concentrato", label: "Concentrato", lo: 60, hi: 80, color: "#2f6ff0" },
  { id: "teso", label: "Teso", lo: 80, hi: 101, color: "#f0325a" },
];
export function bandOf(v) { return v == null ? null : BANDS.find((b) => v >= b.lo && v < b.hi) || BANDS[3]; }
export function sleepStressLabel(v) {
  if (v == null) return { label: "—", tone: "none" };
  return v < 30 ? { label: "Eccellente", tone: "ok" } : v < 50 ? { label: "Buono", tone: "ok" } : v < 70 ? { label: "Migliorabile", tone: "warn" } : { label: "Alto", tone: "bad" };
}
export function stressOf(dataset) { return (dataset && dataset.life && dataset.life.stress) || null; }
export function stressNight(dataset, date) { const s = stressOf(dataset); return (s && s.nights && s.nights[date]) || null; }

export function stressNights(dataset, date, n = 7) {
  const s = stressOf(dataset);
  if (!s || !s.nights) return null;
  const keys = Object.keys(s.nights).filter((d) => d <= date).sort().slice(-n);
  const mean = (k) => { const v = keys.map((d) => s.nights[d][k]).filter((x) => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  return { n: keys.length, pre: mean("pre"), avg: mean("avg") };
}

export const PARTS = [
  { id: "presto", label: "Mattina presto", from: 5, to: 9 },
  { id: "mattina", label: "Mattina", from: 9, to: 12 },
  { id: "pomeriggio", label: "Pomeriggio", from: 12, to: 18 },
  { id: "sera", label: "Sera", from: 18, to: 24 },
];

export function stressDay(dataset, date) {
  const s = stressOf(dataset);
  const d = s && s.days && s.days[date];
  if (!d) return null;
  const v = d.v; const f = d.f || "";
  const slots = v.map((x, i) => ({ i, v: x, f: f[i] || "." }));
  const valid = slots.filter((x) => x.v != null);
  const awake = valid.filter((x) => x.f === ".");
  const relaxed = valid.filter((x) => x.v < 60).length * 30;
  const busy = valid.filter((x) => x.v >= 60).length * 30;
  const bands = BANDS.map((b) => { const n = valid.filter((x) => x.v >= b.lo && x.v < b.hi).length; return { ...b, min: n * 30, pct: valid.length ? Math.round((n / valid.length) * 100) : 0 }; });
  const parts = PARTS.map((p) => { const xs = awake.filter((x) => x.i >= p.from * 2 && x.i < p.to * 2).map((x) => x.v); return { ...p, avg: xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null }; });
  const avg = awake.length ? Math.round(awake.reduce((a, b) => a + b.v, 0) / awake.length) : null;
  const last = awake.length ? awake[awake.length - 1] : null;
  return {
    date, slots, avg, last: last ? { v: last.v, time: `${String(Math.floor(last.i / 2)).padStart(2, "0")}:${last.i % 2 ? "30" : "00"}` } : null,
    relaxed, busy, bands, parts, exerciseMin: slots.filter((x) => x.f === "e").length * 30, moveMin: slots.filter((x) => x.f === "m").length * 30,
  };
}
