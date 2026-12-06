// Hand-made SVG artwork for Immy (own drawings, no external assets).
// Each illustration uses soft gradients for a glossy, toy-like look.

let n = 0;
const id = (p) => `${p}${++n}`;

function lg(gid, stops, x2 = 0, y2 = 1) {
  return `<linearGradient id="${gid}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
}
function rg(gid, stops, cx = 0.35, cy = 0.3) {
  return `<radialGradient id="${gid}" cx="${cx}" cy="${cy}" r="0.8">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</radialGradient>`;
}
const shine = (x, y, rx, ry, op = 0.55, rot = -20) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity="${op}" transform="rotate(${rot} ${x} ${y})"/>`;
const shadow = (x, y, rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.16}" fill="#1b2340" opacity=".12"/>`;

const ART = {
  bed() {
    const a = id("b"), b = id("b"), c = id("b");
    return `<defs>${lg(a, [[0, "#b9a7ff"], [1, "#6c4ce0"]])}${lg(b, [[0, "#ffffff"], [1, "#dcd6f7"]])}${lg(c, [[0, "#8d6bf2"], [1, "#4a2fb8"]])}</defs>
      ${shadow(60, 104, 50)}
      <rect x="12" y="34" width="14" height="66" rx="7" fill="url(#${c})"/>
      <rect x="16" y="60" width="92" height="30" rx="12" fill="url(#${a})"/>
      <rect x="20" y="52" width="86" height="16" rx="8" fill="url(#${b})"/>
      <rect x="26" y="40" width="30" height="18" rx="9" fill="#fff"/>
      <path d="M52 50 h52 a8 8 0 0 1 8 8 v8 h-60z" fill="url(#${c})" opacity=".9"/>
      <rect x="96" y="70" width="12" height="32" rx="6" fill="url(#${c})"/>
      ${shine(38, 44, 9, 3.5, 0.9, 0)}${shine(70, 63, 22, 3, 0.35, 0)}`;
  },
  heart() {
    const a = id("h"), b = id("h");
    return `<defs>${rg(a, [[0, "#ff9db5"], [0.55, "#f2335d"], [1, "#a3102f"]])}${lg(b, [[0, "#ff6a8a"], [1, "#c2183c"]])}</defs>
      ${shadow(60, 106, 40)}
      <path d="M44 22 q-4 -12 6 -14 q6 0 6 10 M70 22 q2 -14 12 -12 q8 4 0 14" fill="none" stroke="url(#${b})" stroke-width="7" stroke-linecap="round"/>
      <path d="M60 100 C20 74 10 52 22 36 C34 20 54 26 60 40 C66 26 88 20 100 36 C112 54 98 76 60 100Z" fill="url(#${a})"/>
      <path d="M40 46 q8 18 22 24 M76 44 q-4 16 -14 26" stroke="#8c0d29" stroke-width="2.5" fill="none" opacity=".35" stroke-linecap="round"/>
      ${shine(38, 40, 10, 6)}`;
  },
  sneaker() {
    const a = id("s"), b = id("s");
    return `<defs>${lg(a, [[0, "#ffb15c"], [1, "#ff6a00"]])}${lg(b, [[0, "#ffffff"], [1, "#d9dde6"]])}</defs>
      ${shadow(62, 104, 50)}
      <path d="M14 78 C14 62 22 50 34 46 L52 40 C58 52 70 56 84 60 C100 64 110 70 110 84 L110 90 L14 90Z" fill="url(#${a})"/>
      <path d="M12 86 h100 a6 6 0 0 1 -6 12 h-90 a6 6 0 0 1 -4 -12z" fill="url(#${b})"/>
      <path d="M40 52 l8 8 M48 48 l8 8 M56 46 l8 8" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
      <path d="M20 74 q30 -6 62 2" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/>
      ${shine(30, 58, 10, 4)}`;
  },
  dumbbell() {
    const a = id("d"), b = id("d");
    return `<defs>${lg(a, [[0, "#ffa04d"], [1, "#e0550b"]])}${lg(b, [[0, "#f2f3f7"], [1, "#9aa1b2"]])}</defs>
      ${shadow(60, 104, 46)}
      <g transform="rotate(-28 60 64)">
        <rect x="30" y="58" width="60" height="12" rx="6" fill="url(#${b})"/>
        <rect x="14" y="40" width="18" height="48" rx="7" fill="url(#${a})"/>
        <rect x="4" y="48" width="12" height="32" rx="5" fill="url(#${a})"/>
        <rect x="88" y="40" width="18" height="48" rx="7" fill="url(#${a})"/>
        <rect x="104" y="48" width="12" height="32" rx="5" fill="url(#${a})"/>
        ${shine(22, 50, 4, 9, 0.6, 0)}${shine(96, 50, 4, 9, 0.6, 0)}
      </g>`;
  },
  scale() {
    const a = id("k"), b = id("k");
    return `<defs>${lg(a, [[0, "#5b6475"], [1, "#1f2430"]])}${lg(b, [[0, "#c9f1ff"], [1, "#6fc9ef"]])}</defs>
      ${shadow(60, 106, 50)}
      <path d="M14 60 L24 96 h72 L106 60 Q60 48 14 60Z" fill="url(#${a})"/>
      <path d="M14 60 Q60 48 106 60 Q60 72 14 60Z" fill="#3a4152"/>
      <rect x="46" y="54" width="28" height="10" rx="3" fill="url(#${b})"/>
      <text x="60" y="62" font-size="7" text-anchor="middle" fill="#0c3550" font-family="ui-rounded, system-ui" font-weight="700">kg</text>
      ${shine(32, 66, 12, 3, 0.25, 8)}`;
  },
  lungs() {
    const a = id("l"), b = id("l");
    return `<defs>${rg(a, [[0, "#9ff0f3"], [0.6, "#2cb9c9"], [1, "#0a7487"]])}${lg(b, [[0, "#7fd6e0"], [1, "#1593a6"]])}</defs>
      ${shadow(60, 106, 42)}
      <rect x="56" y="12" width="8" height="34" rx="4" fill="url(#${b})"/>
      <path d="M60 44 q-8 0 -14 6 M60 44 q8 0 14 6" stroke="url(#${b})" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M52 46 C34 38 18 58 18 82 C18 98 34 102 48 96 C54 92 54 78 54 66Z" fill="url(#${a})"/>
      <path d="M68 46 C86 38 102 58 102 82 C102 98 86 102 72 96 C66 92 66 78 66 66Z" fill="url(#${a})"/>
      ${shine(30, 62, 6, 10, 0.5, 15)}${shine(80, 60, 5, 9, 0.45, -15)}`;
  },
  oximeter() {
    const a = id("o"), b = id("o");
    return `<defs>${lg(a, [[0, "#7fb2ff"], [1, "#2457d6"]])}${lg(b, [[0, "#0f1a33"], [1, "#24365e"]])}</defs>
      ${shadow(60, 106, 42)}
      <rect x="22" y="40" width="76" height="56" rx="20" fill="url(#${a})"/>
      <rect x="34" y="50" width="52" height="28" rx="8" fill="url(#${b})"/>
      <text x="60" y="69" font-size="14" text-anchor="middle" fill="#6fe3ff" font-family="ui-rounded, system-ui" font-weight="800">97</text>
      <path d="M30 40 q30 -22 60 0" fill="#e9eef8"/>
      ${shine(36, 46, 10, 4)}`;
  },
  plate() {
    const a = id("p"), b = id("p"), c = id("p");
    return `<defs>${rg(a, [[0, "#ffffff"], [1, "#d6dbe4"]], 0.4, 0.35)}${rg(b, [[0, "#9be38a"], [1, "#2f9e44"]])}${rg(c, [[0, "#ffd08a"], [1, "#e8891c"]])}</defs>
      ${shadow(60, 106, 50)}
      <ellipse cx="60" cy="74" rx="52" ry="28" fill="url(#${a})"/>
      <ellipse cx="60" cy="72" rx="38" ry="19" fill="#eef1f5"/>
      <ellipse cx="46" cy="68" rx="14" ry="9" fill="url(#${c})"/>
      <circle cx="70" cy="64" r="8" fill="url(#${b})"/><circle cx="80" cy="70" r="7" fill="url(#${b})"/><circle cx="66" cy="74" r="6" fill="url(#${b})"/>
      <ellipse cx="54" cy="78" rx="10" ry="5" fill="#ff8f8f"/>
      ${shine(36, 62, 8, 3, 0.7, -10)}`;
  },
  pills() {
    const a = id("c"), b = id("c"), c = id("c");
    return `<defs>${lg(a, [[0, "#e1b6ff"], [1, "#9b3fe0"]])}${lg(b, [[0, "#ffffff"], [1, "#e3dcef"]])}${rg(c, [[0, "#fff3a8"], [1, "#f2b705"]])}</defs>
      ${shadow(60, 106, 44)}
      <g transform="rotate(-35 50 62)">
        <rect x="18" y="50" width="34" height="26" rx="13" fill="url(#${a})"/>
        <rect x="48" y="50" width="34" height="26" rx="13" fill="url(#${b})"/>
        <rect x="46" y="50" width="6" height="26" fill="url(#${a})"/>
        ${shine(30, 56, 8, 3, 0.7, 0)}
      </g>
      <ellipse cx="88" cy="84" rx="16" ry="12" fill="url(#${c})"/>
      ${shine(82, 79, 5, 3, 0.8, -20)}`;
  },
  calendar() {
    const a = id("a"), b = id("a");
    return `<defs>${lg(a, [[0, "#6fb7ff"], [1, "#0a6ce0"]])}${lg(b, [[0, "#ffffff"], [1, "#e4e9f2"]])}</defs>
      ${shadow(60, 106, 44)}
      <rect x="20" y="26" width="80" height="74" rx="16" fill="url(#${b})"/>
      <path d="M20 42 a16 16 0 0 1 16 -16 h48 a16 16 0 0 1 16 16 v6 h-80z" fill="url(#${a})"/>
      <rect x="36" y="16" width="8" height="20" rx="4" fill="#3d4c68"/><rect x="76" y="16" width="8" height="20" rx="4" fill="#3d4c68"/>
      <g fill="#c7d2e3">${[0, 1, 2, 3].map((c) => [0, 1, 2].map((r) => `<rect x="${32 + c * 15}" y="${56 + r * 13}" width="10" height="8" rx="2.5"/>`).join("")).join("")}</g>
      <rect x="62" y="69" width="10" height="8" rx="2.5" fill="#ff3b5c"/>
      ${shine(36, 32, 10, 3, 0.5, 0)}`;
  },
  checklist() {
    const a = id("t"), b = id("t");
    return `<defs>${lg(a, [[0, "#9e9cff"], [1, "#4b47d1"]])}${lg(b, [[0, "#ffffff"], [1, "#e6e8f2"]])}</defs>
      ${shadow(60, 106, 40)}
      <rect x="26" y="22" width="68" height="80" rx="14" fill="url(#${a})"/>
      <rect x="32" y="30" width="56" height="66" rx="9" fill="url(#${b})"/>
      <rect x="46" y="16" width="28" height="14" rx="6" fill="#2d2a8f"/>
      ${[0, 1, 2].map((i) => `<rect x="40" y="${42 + i * 17}" width="10" height="10" rx="3" fill="${i < 2 ? "#34c759" : "#d0d4e2"}"/><rect x="56" y="${45 + i * 17}" width="24" height="4" rx="2" fill="#c3c8d8"/>`).join("")}
      <path d="M42 47 l3 3 5 -6 M42 64 l3 3 5 -6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  },
  leaf() {
    const a = id("r"), b = id("r");
    return `<defs>${rg(a, [[0, "#8ff0c8"], [0.6, "#13b77e"], [1, "#067a52"]])}${lg(b, [[0, "#ffffff"], [1, "#d6f5e8"]])}</defs>
      ${shadow(60, 106, 40)}
      <path d="M60 100 C24 88 18 52 34 26 C60 30 98 40 96 74 C94 92 78 102 60 100Z" fill="url(#${a})"/>
      <path d="M40 34 C52 56 62 74 62 100" stroke="url(#${b})" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>
      ${shine(44, 46, 8, 13, 0.4, -25)}`;
  },
  wave() {
    const a = id("w");
    return `<defs>${rg(a, [[0, "#ffc1d2"], [1, "#e0336a"]])}</defs>
      ${shadow(60, 106, 40)}
      <circle cx="60" cy="62" r="40" fill="url(#${a})"/>
      <path d="M26 64 h16 l6 -16 8 30 8 -38 8 30 6 -6 h16" stroke="#fff" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
      ${shine(42, 40, 10, 6)}`;
  },
  gauge() {
    const a = id("g"), b = id("g");
    return `<defs>${rg(a, [[0, "#ffffff"], [1, "#dfe9ff"]])}${lg(b, [[0, "#9cc3ff"], [1, "#2f6ff0"]], 1, 0)}</defs>
      ${shadow(60, 104, 42)}
      <path d="M14 86 A46 46 0 0 1 106 86 Z" fill="url(#${a})"/>
      <path d="M22 86 A38 38 0 0 1 98 86" stroke="#e3ebfb" stroke-width="12" fill="none" stroke-linecap="round"/>
      <path d="M22 86 A38 38 0 0 1 77 52" stroke="url(#${b})" stroke-width="12" fill="none" stroke-linecap="round"/>
      <path d="M60 86 L80 58" stroke="#1c2a55" stroke-width="5" stroke-linecap="round"/>
      <circle cx="60" cy="86" r="8" fill="#1c2a55"/>
      ${shine(38, 60, 9, 5, 0.6, -35)}`;
  },
  smile() {
    const a = id("m");
    return `<defs>${rg(a, [[0, "#fff2a8"], [1, "#f5a623"]])}</defs>
      <circle cx="60" cy="60" r="40" fill="url(#${a})"/>
      <circle cx="46" cy="54" r="5" fill="#5a3b14"/><circle cx="74" cy="54" r="5" fill="#5a3b14"/>
      <path d="M42 70 q18 16 36 0" stroke="#5a3b14" stroke-width="5" fill="none" stroke-linecap="round"/>
      ${shine(44, 38, 10, 5)}`;
  },
  thermo() {
    const a = id("t"), b = id("t");
    return `<defs>${lg(a, [[0, "#ffd7a8"], [1, "#f08c00"]])}${rg(b, [[0, "#ffb199"], [1, "#e03131"]])}</defs>
      ${shadow(60, 106, 34)}
      <rect x="46" y="14" width="28" height="70" rx="14" fill="#fff" stroke="#f3d9b8" stroke-width="3"/>
      <rect x="55" y="34" width="10" height="52" rx="5" fill="url(#${b})"/>
      <circle cx="60" cy="88" r="19" fill="url(#${b})"/>
      <path d="M80 30 h12 M80 44 h8 M80 58 h12" stroke="url(#${a})" stroke-width="4" stroke-linecap="round"/>
      ${shine(53, 82, 5, 8, 0.6, 0)}`;
  },
  meet() {
    const a = id("v"), b = id("v");
    return `<defs>${lg(a, [[0, "#8fd0ff"], [1, "#2f6ff0"]])}${lg(b, [[0, "#b9d8ff"], [1, "#5b8def"]])}</defs>
      ${shadow(60, 104, 46)}
      <rect x="12" y="34" width="66" height="50" rx="14" fill="url(#${a})"/>
      <path d="M82 52 l26 -14 v44 l-26 -14z" fill="url(#${b})"/>
      <circle cx="45" cy="52" r="8" fill="#fff" opacity=".95"/><path d="M29 76 q16 -22 32 0z" fill="#fff" opacity=".95"/>
      ${shine(28, 42, 10, 4, 0.5, -15)}`;
  },
  flame() {
    const a = id("f"), b = id("f");
    return `<defs>${lg(a, [[0, "#ffd24a"], [1, "#ff5a1f"]])}${lg(b, [[0, "#fff6c9"], [1, "#ffb300"]])}</defs>
      ${shadow(60, 106, 32)}
      <path d="M60 10 C74 30 94 44 94 70 a34 34 0 0 1 -68 0 C26 56 36 46 42 38 C44 50 50 54 54 54 C52 38 54 24 60 10Z" fill="url(#${a})"/>
      <path d="M60 52 C68 62 78 68 78 80 a18 18 0 0 1 -36 0 C42 72 48 66 52 62 C54 68 58 68 58 68 C56 62 58 58 60 52Z" fill="url(#${b})"/>
      ${shine(44, 62, 5, 10, 0.35, -20)}`;
  },
  tick() {
    const a = id("k");
    return `<defs>${rg(a, [[0, "#9bf0b8"], [1, "#1f9d55"]])}</defs>
      ${shadow(60, 106, 36)}<circle cx="60" cy="58" r="40" fill="url(#${a})"/>
      <path d="M40 60 l14 14 l28 -30" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      ${shine(44, 38, 10, 5)}`;
  },
};

export function art(name, cls = "art") {
  const fn = ART[name] || ART.leaf;
  return `<svg class="${cls}" viewBox="0 0 120 120" aria-hidden="true">${fn()}</svg>`;
}

// Bald, bearded, friendly face. Our own drawing; the expression follows the day.
export function avatar(expr = "normale") {
  const s = id("f"), sh = id("f"), bd = id("f"), sht = id("f");
  const eyesOpen = expr !== "stanco" && expr !== "insufficiente";
  const eye = (cx) => eyesOpen
    ? `<g class="eye"><ellipse cx="${cx}" cy="104" rx="9" ry="11" fill="#fff"/><circle cx="${cx}" cy="106" r="6.2" fill="#5b3a24"/><circle cx="${cx}" cy="106" r="3.2" fill="#1a1008"/><circle cx="${cx - 2.4}" cy="102.6" r="2" fill="#fff"/></g>`
    : `<path d="M${cx - 9} 106 q9 6 18 0" stroke="#3a2516" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
  const browY = expr === "raggiante" ? 84 : expr === "giu" ? 90 : 88;
  const brow = (cx, flip) => {
    const tilt = expr === "giu" ? (flip ? 4 : -4) : expr === "stanco" ? (flip ? -2 : 2) : 0;
    return `<path d="M${cx - 12} ${browY + tilt} q12 -7 24 ${-tilt * 2}" stroke="#4a2f1d" stroke-width="5.5" fill="none" stroke-linecap="round"/>`;
  };
  let mouth;
  if (expr === "raggiante" || expr === "bene") {
    mouth = `<path d="M82 136 q18 ${expr === "raggiante" ? 22 : 16} 36 0 z" fill="#7a1f1f"/><path d="M85 137 h30 q-2 5 -15 5 q-13 0 -15 -5z" fill="#fff"/>`;
  } else if (expr === "normale" || expr === "insufficiente") {
    mouth = `<path d="M86 138 q14 8 28 0" stroke="#6b2a1c" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  } else if (expr === "stanco") {
    mouth = `<path d="M88 140 h24" stroke="#6b2a1c" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  } else {
    mouth = `<path d="M86 144 q14 -9 28 0" stroke="#6b2a1c" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;
  }
  return `<svg class="avatar" viewBox="0 0 200 200" role="img" aria-label="La tua faccina di oggi">
    <defs>${rg(s, [[0, "#ffd9b8"], [0.7, "#f0b48a"], [1, "#d9946a"]], 0.42, 0.32)}
      ${lg(sh, [[0, "#5ac8fa"], [1, "#1e88c8"]])}
      ${lg(bd, [[0, "#7a5235"], [1, "#4b2f1c"]])}
      ${rg(sht, [[0, "#fff"], [1, "rgba(255,255,255,0)"]])}</defs>
    <path d="M44 200 q6 -30 56 -34 q50 4 56 34z" fill="url(#${sh})"/>
    <rect x="86" y="150" width="28" height="22" rx="8" fill="#e8a679"/>
    <ellipse cx="46" cy="104" rx="11" ry="15" fill="#eaa77c"/><ellipse cx="154" cy="104" rx="11" ry="15" fill="#eaa77c"/>
    <ellipse cx="100" cy="96" rx="54" ry="64" fill="url(#${s})"/>
    <ellipse cx="84" cy="52" rx="24" ry="13" fill="url(#${sht})" opacity=".65"/>
    <path d="M48 108 q2 46 30 60 q22 10 44 0 q28 -14 30 -60 q-8 22 -24 26 q-28 -10 -56 0 q-16 -4 -24 -26z" fill="url(#${bd})"/>
    <path d="M78 128 q22 -12 44 0 q-6 6 -22 4 q-16 2 -22 -4z" fill="#4b2f1c"/>
    ${mouth}
    <path d="M96 112 q4 10 8 0" stroke="#c97c52" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${eye(78)}${eye(122)}${brow(78, false)}${brow(122, true)}
    ${expr === "raggiante" || expr === "bene" ? `<ellipse cx="64" cy="122" rx="9" ry="5" fill="#ff8a8a" opacity=".35"/><ellipse cx="136" cy="122" rx="9" ry="5" fill="#ff8a8a" opacity=".35"/>` : ""}
  </svg>`;
}

export const ICONS = {
  grip: `<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>`,
  home: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.2 2.8 11a1 1 0 0 0 1.3 1.5L5 11.7V19a2 2 0 0 0 2 2h3.5v-5.5h3V21H17a2 2 0 0 0 2-2v-7.3l.9.8A1 1 0 0 0 21.2 11z"/></svg>`,
  list: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.3" fill="currentColor"/><circle cx="4.5" cy="12" r="1.3" fill="currentColor"/><circle cx="4.5" cy="18" r="1.3" fill="currentColor"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>`,
  more: `<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/></svg>`,
  people: `<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="8" r="3.6"/><path d="M2.5 19.5c.6-3.6 3.3-5.6 6.5-5.6s5.9 2 6.5 5.6z"/><circle cx="17" cy="9" r="2.8" opacity=".6"/><path d="M15.6 13.9c2.8-.4 5.2 1.3 5.9 4.6h-4.4c-.2-1.8-.7-3.3-1.5-4.6z" opacity=".6"/></svg>`,
  target: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>`,
  up: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>`,
  down: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14m-6-6 6 6 6-6"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>`,
  chev: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-8-5.2-8-11.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8C20 15.8 12 21 12 21z"/></svg>`,
  smile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.2c1.8 2 5.2 2 7 0"/><circle cx="9" cy="9.6" r=".8" fill="currentColor"/><circle cx="15" cy="9.6" r=".8" fill="currentColor"/></svg>`,
  video: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h7A2.5 2.5 0 0 1 16 6.5v2.7l4.2-2.6a.8.8 0 0 1 1.2.7v9.4a.8.8 0 0 1-1.2.7L16 14.8v2.7a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 4 17.5z"/></svg>`,
  thermo: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 3.5a2.5 2.5 0 0 1 5 0V13a4.5 4.5 0 1 1-5 0zm1.2 0V14l-.5.4a3.3 3.3 0 1 0 3.6 0l-.5-.4V3.5a1.3 1.3 0 0 0-2.6 0z" transform="translate(-2.5 0)"/></svg>`,
  flame: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2s5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-4 1-6.5 1-8.5z"/></svg>`,
  steps: `<svg viewBox="0 0 24 24" fill="currentColor"><ellipse cx="8" cy="8" rx="3" ry="4.5"/><ellipse cx="16" cy="13" rx="3" ry="4.5"/><circle cx="8" cy="15.5" r="1.8"/><circle cx="16" cy="20.5" r="1.8"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>`,
  scale: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm7 3a5 5 0 0 0-4.6 3h9.2A5 5 0 0 0 12 7z"/></svg>`,
  lungs: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 3h2v7l2 1.5c1-2 3-3.5 4.5-2 1.5 2 1.5 8 0 10.5-1.3 2-5 1-5.5-1.5L14 13l-1-.8V12h-2v.2l-1 .8-.1 5.5c-.4 2.5-4.2 3.5-5.4 1.5-1.5-2.5-1.5-8.5 0-10.5 1.5-1.5 3.5 0 4.5 2L11 10z"/></svg>`,
  drop: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5S5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.5 12 2.5z"/></svg>`,
  fork: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 2h1.5v6.5H10V2h1.5v6.5c0 1.6-1 2.8-2.3 3.2V22H7.7V11.7C6.4 11.3 5.5 10.1 5.5 8.5V2H7v6.5h-.0zM16.5 2c2 0 3 3 3 6.5 0 2.4-.9 3.8-2.2 4.2V22h-1.6V2z"/></svg>`,
  pill: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8.5 3.5a5 5 0 0 1 7 7l-5 5a5 5 0 0 1-7-7zm-3.6 6.4-.1.1a3 3 0 0 0 4.2 4.2l2.4-2.4-4.2-4.2z"/></svg>`,
  cal: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 2h2v2h6V2h2v2h1.5A2.5 2.5 0 0 1 21 6.5v12a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-12A2.5 2.5 0 0 1 5.5 4H7zm-2 7v9.5c0 .3.2.5.5.5h13c.3 0 .5-.2.5-.5V9z"/></svg>`,
  todo: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h16v16H4zm2 2v12h12V6zm2.3 5.3 1.7 1.6 4.3-4.3 1.4 1.4-5.7 5.7-3.1-3z"/></svg>`,
  leaf: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 3S8 3 5 10c-2 4.6.5 8 .5 8L4 21l1.5 1 1.5-2.6s4 2 8-1C21 13.5 20 3 20 3z"/></svg>`,
  wave: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h4l2-5 3 10 3-12 2.5 7H22"/></svg>`,
};
