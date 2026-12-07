// Immy v3 motion helpers. Everything here is optional polish: the app works without it.
// Rules: animate transform and opacity only (plus stroke-dash for the ring and line tracing),
// do nothing when the system asks for reduced motion.

export const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

const ease = (t) => 1 - Math.pow(1 - t, 3);

// Count numbers up from 0 to their value. Only elements whose whole text is a number are touched.
export function countUp(root, format, ms = 750) {
  if (reduced() || !root) return;
  const targets = [];
  root.querySelectorAll(".cv b, .tval b, .ring text, .bigstat b").forEach((el) => {
    if (el.children.length) return;
    const raw = el.textContent.trim();
    const m = /^([+\-−]?)(\d[\d.,]*)$/.exec(raw);
    if (!m) return;
    const body = m[2];
    let decimals = 0; let value;
    if (body.includes(",")) { decimals = body.split(",")[1].length; value = Number(body.replace(/\./g, "").replace(",", ".")); }
    else if (/^\d{1,3}(\.\d{3})+$/.test(body)) value = Number(body.replace(/\./g, ""));
    else value = Number(body);
    if (!Number.isFinite(value) || value === 0) return;
    el.textContent = m[1] + format(0, decimals);
    targets.push({ el, sign: m[1], value, decimals, final: raw });
  });
  if (!targets.length) return;
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    for (const t of targets) {
      if (!t.el.isConnected) continue;
      t.el.textContent = k >= 1 ? t.final : t.sign + format(t.value * ease(k), t.decimals);
    }
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Mark charts and rings so their CSS draw-in runs. Index bars so they grow one after the other.
export function drawCharts(root) {
  if (reduced() || !root) return;
  root.querySelectorAll("svg.chart").forEach((svg) => {
    const xs = new Map();
    svg.querySelectorAll(".bar, .rbar, .bbar, .s-deep, .s-core, .s-rem, .s-awake").forEach((r) => {
      const x = Math.round(Number(r.getAttribute("x")));
      if (!xs.has(x)) xs.set(x, xs.size);
      r.style.setProperty("--i", xs.get(x));
    });
    svg.querySelectorAll(".lline").forEach((p) => p.setAttribute("pathLength", "1"));
    svg.classList.add("draw");
  });
  root.querySelectorAll(".ring").forEach((r) => r.classList.add("draw"));
  root.querySelectorAll(".wk, .reg-bars, .stgs, .sbars, .burntrk").forEach((r) => r.classList.add("draw"));
}

export function popEl(app, goValue) {
  if (reduced() || !goValue) return;
  for (const el of app.querySelectorAll("[data-go]")) {
    if (el.dataset.go === goValue) { el.classList.add("pop"); break; }
  }
}

// Bottom sheet: the grabber and the title follow the finger; release springs back or dismisses.
export function attachSheetDrag(layer, dismiss) {
  const sheet = layer && layer.querySelector(".sheet");
  const scrim = layer && layer.querySelector(".scrim");
  if (!sheet) return;
  const handles = sheet.querySelectorAll(".grab, .sh");
  let y0 = 0; let dy = 0; let t0 = 0; let active = false; let lastY = 0; let lastT = 0; let v = 0;
  const down = (e) => {
    if (e.target.closest(".x")) return;
    active = true; y0 = e.clientY; dy = 0; t0 = performance.now(); lastY = y0; lastT = t0; v = 0;
    sheet.style.animation = "none"; sheet.style.transition = "none";
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    if (!active) return;
    const raw = e.clientY - y0;
    dy = raw > 0 ? raw : raw / 6;               // a little rubber band upwards
    const now = performance.now();
    if (now > lastT) v = (e.clientY - lastY) / (now - lastT);
    lastY = e.clientY; lastT = now;
    sheet.style.transform = `translate3d(0, ${dy}px, 0)`;
    if (scrim) scrim.style.opacity = String(Math.max(0, 1 - Math.max(0, dy) / (sheet.offsetHeight * 0.8)));
  };
  const up = () => {
    if (!active) return;
    active = false;
    if (dy > 110 || (v > 0.7 && dy > 24)) {
      if (reduced()) { dismiss("drag"); return; }
      sheet.style.transition = "transform .24s cubic-bezier(.4,0,1,1)";
      if (scrim) { scrim.style.transition = "opacity .24s"; scrim.style.opacity = "0"; }
      sheet.style.transform = "translate3d(0, 100%, 0)";
      setTimeout(() => dismiss("drag"), 230);
    } else {
      sheet.style.transition = "transform .45s cubic-bezier(.2,1.35,.4,1)";
      sheet.style.transform = "translate3d(0, 0, 0)";
      if (scrim) { scrim.style.transition = "opacity .3s"; scrim.style.opacity = "1"; }
    }
  };
  handles.forEach((h) => { h.addEventListener("pointerdown", down); h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up); });
}
