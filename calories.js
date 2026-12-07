// Immy v3.3: daily energy and the eaten-minus-burned balance. Pure functions, tested in tests/calories.test.mjs.
// Burned = day.total_calories from Google Health (total-calories in the daily summary): TDEE, rest + active, not an estimate.
// Active = day.active_calories (active-energy-burned). Resting is total − active when total ≥ active.
// Eaten = life.meals[date].kcal (centre of Max's diary ranges). No kcal → no balance.

export const BULK = { lo: 200, hi: 500 }; // moderate surplus aimed at during the bulk

export function burnedOf(day) {
  if (!day || day.total_calories == null) return null;
  const total = day.total_calories;
  const active = day.active_calories == null ? null : day.active_calories;
  const aligned = active != null && total >= active;
  return { total, active, resting: aligned ? total - active : null, aligned, partial: day.complete === false };
}

export function calorieDay(dataset, date) {
  const day = dataset && dataset.days && (dataset.days.find((d) => d.date === date) || null);
  const meals = (dataset && dataset.life && dataset.life.meals && dataset.life.meals[date]) || null;
  const burned = burnedOf(day);
  const eaten = meals && meals.kcal != null ? meals.kcal : null;
  const logged = Boolean(meals && meals.n_meals);
  const partialMeals = Boolean(meals && meals.partial);
  const balance = eaten != null && burned ? eaten - burned.total : null;
  return { date, day, meals, burned, eaten, logged, partialMeals, partialDay: Boolean(day && day.complete === false), balance };
}

// Neutral labels; colour carries the judgment (good / warn / plain).
export function balanceBand(bal) {
  if (bal == null) return null;
  if (bal <= -50) return { id: "difetto", label: "Difetto", tone: "warn" };
  if (bal < 50) return { id: "pari", label: "In pari", tone: "none" };
  if (bal < BULK.lo) return { id: "lieve", label: "Lieve eccesso", tone: "none" };
  if (bal <= BULK.hi) return { id: "ok", label: "Eccesso", tone: "ok" };
  return { id: "ampio", label: "Ampio eccesso", tone: "none" };
}

export function mealsStatus(c) {
  if (!c) return "pasti non registrati";
  if (c.balance != null && c.partialMeals) return "pasti parziali";
  if (c.eaten == null && c.logged) return "kcal non stimate";
  if (c.eaten == null) return "pasti non registrati";
  return null;
}

export function signedKcal(n) {
  if (n == null || !Number.isFinite(n)) return null;
  const v = Math.round(n);
  if (v === 0) return "0 kcal";
  return `${v > 0 ? "+" : "−"}${Math.abs(v).toLocaleString("it-IT")} kcal`;
}

// Mean balance over days that have both a meal estimate and a burn figure.
// Partial meal days are left out (a half diary would pull the average down).
// An incomplete today is left out for the same reason.
export function balanceAverage(dataset, end, n = 7) {
  if (!dataset || !end) return { n: 0, avg: null, days: [] };
  const out = [];
  const endT = Date.parse(end + "T00:00:00Z");
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(endT - i * 86400000).toISOString().slice(0, 10);
    const c = calorieDay(dataset, d);
    if (c.balance == null || c.partialMeals || c.partialDay) continue;
    out.push(c);
  }
  const avg = out.length ? Math.round(out.reduce((a, c) => a + c.balance, 0) / out.length) : null;
  return { n: out.length, avg, days: out.map((c) => c.date), band: balanceBand(avg) };
}
