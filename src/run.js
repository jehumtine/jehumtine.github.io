// run.js — plate 02: the year, run.
//
// Every run of 2026 laid end to end is a mountain: x is the day, y the metres
// climbed so far. A plotter draws it just ahead of the runner, who climbs it
// at the year's real cadence while his pace is plotted on the strip below.
// Real mountains stand at their real heights and he passes them on the days
// he really did. At the top the camera pulls back to the whole year, the
// numbers come in, and the drawing can be read day by day.
//
// Scrolling makes him run faster (or back). `d` is the day, 0 to 365.

import { createPen, seeded } from './pen.js';
import { man, milestone, tree, tent, vexillum, eagle, drone, POSES } from './figures.js';
import { createRunner, STEP, CADENCE } from './runner.js';
import { RUNS, DAYS, AVG } from './rundata.js';

const sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, t) => { t = clamp((t - a) / (b - a)); return t * t * (3 - 2 * t); };
const chase = (v, to, dt, rate) => v + (to - v) * (1 - Math.exp(-dt * rate));

const MONO = '"JetBrains Mono", ui-monospace, monospace';
const SERIF = '"Noto Serif JP", serif';
const RED = '#d23b2a';

/* ---------------- the calendar ---------------- */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const KANJI = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
const FIRST = [1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];
const monthOf = (day) => { let m = 11; while (FIRST[m] > day) m--; return m; };
const dateOf = (day) => { const m = monthOf(day); return `${day - FIRST[m] + 1} ${MONTHS[m].slice(0, 3)}`; };
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const metres = (m) => Math.round(m).toLocaleString('en-US');

/* ---------------- the mountain ---------------- */
const CUM = new Float64Array(DAYS + 1);
RUNS.forEach(([d, up]) => { CUM[d] = up; });
for (let i = 1; i <= DAYS; i++) CUM[i] += CUM[i - 1];
const TOP = CUM[DAYS];
const PACES = RUNS.filter((r) => r[2]);
// lightly smoothed, and mirrored at both ends so it still runs from 0 to TOP
const cum = (i) => (i < 0 ? -CUM[-i] : i > DAYS ? 2 * TOP - CUM[2 * DAYS - i] : CUM[i]);
const SM = Array.from(CUM, (_, i) => (cum(i - 2) + 2 * cum(i - 1) + 3 * cum(i) + 2 * cum(i + 1) + cum(i + 2)) / 9);
const TAN = SM.map((v, i) => {
  const a = v - (i ? SM[i - 1] : -SM[1]), b = (i < DAYS ? SM[i + 1] : 2 * TOP - SM[DAYS - 1]) - v;
  return a * b > 0 ? (2 * a * b) / (a + b) : 0;   // never overshoots: the ground only climbs
});
function alt(d) {
  if (d <= 0) return 0;
  if (d >= DAYS) return TOP;
  const i = Math.floor(d), t = d - i, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * SM[i] + (t3 - 2 * t2 + t) * TAN[i] + (3 * t2 - 2 * t3) * SM[i + 1] + (t3 - t2) * TAN[i + 1];
}
const dayAt = (a) => { let lo = 0, hi = DAYS; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (alt(m) < a) lo = m; else hi = m; } return hi; };
const lastRun = (d) => { let i = PACES.length - 1; while (i > 0 && PACES[i][0] > d) i--; return PACES[i]; };

/* ---------------- what he passes ---------------- */
// outlines in units of 100px, summit at 0,0
const LEVELS = [
  { a: 108, en: 'Victoria Falls', falls: true, art: [] },
  { a: 1086, en: 'Table Mountain', art: [
    [[-5, -1.9], [-4.2, -1.5], [-3.6, -1.05], [-3.2, -0.55], [-3, -0.6], [-2.75, -1], [-2.4, -0.95], [-2.15, -0.4], [-2, -0.06], [-1.2, -0.02], [0, 0], [1.3, -0.03], [1.9, -0.05], [2.05, -0.35], [2.3, -0.8], [2.8, -1.1], [3.2, -1], [3.6, -1.3], [5, -1.9]],
    [[-1.6, -0.08], [-1.55, -0.6]], [[-1, -0.06], [-1.05, -0.72]], [[-0.35, -0.05], [-0.3, -0.62], [-0.4, -0.9]], [[0.35, -0.05], [0.3, -0.7]], [[0.95, -0.06], [1.05, -0.6]], [[1.5, -0.08], [1.45, -0.55]]] },
  { a: 2339, en: 'Mafinga Central', note: 'highest in Zambia', art: [
    [[-5, -1.5], [-4.2, -1.2], [-3.4, -0.72], [-2.6, -0.56], [-1.9, -0.72], [-1.2, -0.34], [-0.6, -0.08], [0, 0], [0.6, -0.07], [1.3, -0.34], [2, -0.42], [2.7, -0.3], [3.4, -0.5], [4.2, -0.95], [5.2, -1.4]],
    [[-4.6, -1.7], [-3.4, -1.2], [-2.2, -1.1], [-1, -0.75], [0.2, -0.85], [1.4, -0.7], [2.6, -0.95], [3.8, -1.3], [5, -1.7]]] },
  { a: 5199, en: 'Mount Kenya', art: [
    [[-4.4, -2.2], [-3, -1.5], [-1.9, -1.1], [-1.3, -0.92], [-0.8, -0.55], [-0.55, -0.5], [-0.22, -0.05], [0, 0], [0.08, -0.12], [0.17, -0.03], [0.32, -0.2], [0.5, -0.62], [0.8, -0.7], [0.98, -0.5], [1.2, -0.82], [1.8, -1.15], [3, -1.6], [4.4, -2.2]],
    [[0, 0], [-0.06, -0.4], [0.1, -0.75], [-0.05, -1.15]], [[0.17, -0.03], [0.3, -0.5], [0.24, -0.9]], [[-0.55, -0.5], [-0.5, -0.9], [-0.7, -1.3]]] },
  { a: 5895, en: 'Kilimanjaro', cut: 'The roof of Africa', art: [
    [[-5.2, -2.5], [-3.8, -1.7], [-2.7, -1.02], [-1.9, -0.56], [-1.25, -0.2], [-0.95, -0.06], [-0.4, -0.02], [0, 0], [0.45, -0.03], [0.8, -0.1], [1.15, -0.28], [1.9, -0.66], [2.9, -1.2], [4, -1.8], [5.2, -2.5]],
    [[-1.55, -0.36], [-1.3, -0.5], [-1.1, -0.4], [-0.85, -0.62], [-0.6, -0.42], [-0.3, -0.7], [0, -0.45], [0.3, -0.66], [0.55, -0.4], [0.85, -0.58], [1.05, -0.38], [1.35, -0.4]],
    [[-0.6, -0.42], [-0.75, -1]], [[0, -0.45], [0.05, -1.1]], [[0.55, -0.4], [0.75, -0.95]]] },
  { a: 8849, en: 'Everest', cut: 'Passed on Christmas Day', art: [
    [[-4.6, -2.6], [-3.6, -1.9], [-3, -1.75], [-2.2, -1.05], [-1.7, -0.95], [-1.1, -0.42], [-0.75, -0.4], [-0.3, -0.08], [0, 0], [0.22, -0.14], [0.5, -0.3], [0.95, -0.86], [1.3, -0.95], [1.9, -1.5], [2.6, -1.7], [3.4, -2.3], [4.4, -2.7]],
    [[0, 0], [-0.08, -0.3], [0.12, -0.62], [-0.05, -1], [0.2, -1.5], [0.05, -2.1]], [[0.22, -0.14], [0.3, -0.55], [0.55, -0.9], [0.6, -1.4]],
    [[-0.3, -0.08], [-0.5, -0.6], [-0.42, -1.1], [-0.8, -1.7]], [[-1.1, -0.42], [-1.25, -0.95], [-1.05, -1.4]], [[0.95, -0.86], [1, -1.35], [1.3, -1.8]]] },
];
LEVELS.forEach((L) => {
  L.d = dayAt(L.a);
  L.day = CUM.findIndex((c) => c >= L.a);   // the day it really happened
  L.segs = L.art.flatMap((pl) => pl.slice(1).map((b, i) => [...pl[i], ...b]));
});

// the hard cuts: the sheet turns to paper and time nearly stops
const CUTS = [
  { d: 51.5, day: 52, big: '19.56 km', sub: 'The longest run · 21 February' },
  { d: 144.5, day: 145, big: '3:45 /km', sub: 'Held for 18.3 km · 25 May' },
  ...LEVELS.filter((L) => L.cut).map((L) => ({ d: L.d, day: L.day, at: L.a, big: L.en, sub: `${L.cut} · ${metres(L.a)} m` })),
];
const CUT_LEN = 1.5;
const BEST = PACES.findIndex((r) => r[0] === 145);

const FLAGS = [
  { d: 149, t: '1,000,000 steps' },
  { d: 282, t: '457 m up in five days' },
];

// scenery along the way: [day, kind, size]
const SCENERY = (() => {
  const r = seeded(77), o = [];
  for (let d = -9; d < 84; d += 2.2 + r() * 4.5) o.push([d, 'tree', 0.75 + r() * 0.6]);
  o.push([239.2, 'tent', 1], [241.6, 'tent', 0.8], [350.4, 'tent', 1], [352.8, 'tent', 0.85], [354.6, 'tent', 0.7]);
  o.push([LEVELS[4].d + 1.6, 'flag', 1], [LEVELS[5].d + 1.6, 'flag', 1]);
  return o;
})();
const FLYERS = (() => {
  const r = seeded(12), o = [];
  for (let d = 66; d < 205; d += 13 + r() * 12) o.push({ d, up: 0.24 + r() * 0.24, k: 0.7 + r() * 0.6, ph: r() * 9 });
  for (let d = 214; d < 338; d += 15 + r() * 13) o.push({ d, up: 0.24 + r() * 0.22, k: 0.8 + r() * 0.5, ph: r() * 9, drone: true });
  return o;
})();
const CLOUDS = (() => { const r = seeded(5); return Array.from({ length: 16 }, (_, i) => ({ d: 96 + i * 12 + r() * 6, up: -0.1 + r() * 0.62, k: 0.6 + r() * 0.8 })); })();
const STARS = (() => { const r = seeded(9); return Array.from({ length: 300 }, () => [r(), r(), r() * 1.4 + 0.5, r() * 6]); })();
const FIGS = (() => {
  const r = seeded(31);
  return Array.from({ length: 9 }, () => {
    const pts = []; let x = 0, y = 0, a = r() * TAU;
    for (let j = 0, n = 4 + Math.floor(r() * 4); j < n; j++) { pts.push([x, y]); a += (r() - 0.5) * 2.2; const l = 50 + r() * 60; x += cos(a) * l; y += sin(a) * l; }
    return { u: r(), v: r(), pts };
  });
})();

/* ---------------- sizes, at a 900px-high sheet ---------------- */
const RH = 124;           // the runner
const ZX = 26;            // px a day
const ZY = 0.3;           // px a metre
const START = -8, EDGE = DAYS + 2.2;
const SPEED = (STEP * RH * CADENCE) / ZX;   // days a second, so his feet keep the real cadence

export function createRun({ still = false, card = () => 0, onOpen = () => 0, onClose = () => 0 }) {
  const root = document.documentElement;
  const el = document.getElementById('run'), cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
  const $ = (s) => el.querySelector(s);
  const hud = { day: $('.r-day'), date: $('.r-date'), up: $('.r-up') };
  const hint = $('.r-hint'), needle = $('.r-gauge .now'), figures = [...el.querySelectorAll('.r-end b')];
  const texts = figures.map((f) => f.textContent);
  const runner = createRunner();

  let W = 1, H = 1, S = 1, dpr = 1, M = false, BH = 100;
  let isOpen = false, covers = false, raf = 0, last = 0, pushed = false;
  // the run
  let mode = 'run', d = START, v = 0, boost = 1, warp = 0, ts = 1, zoom = 1, ph = 0, clock = 0, tRun = 0, tEnd = 0;
  let cut = null, passed = null, away = false, held = false, done = new Set(), dust = [], probe = null, dir = 1, stride = 1, hudAt = 0, shown = 1;
  const cam = { a: 0 };
  const view = { ax: 0, ay: 0, zx: ZX, zy: ZY, e: 0 };

  const X = (day) => view.ax + (day - d) * view.zx;
  const Y = (m) => view.ay - (m - cam.a) * view.zy;
  const slope = (day) => ((alt(day + 0.4) - alt(day - 0.4)) / 0.8) * (view.zy / view.zx);

  /* ---------------- time ---------------- */
  function reset(at = START) {
    mode = 'run'; d = at; v = 0; boost = 1; warp = 0; ts = 1; zoom = 1; tRun = at > START ? 9 : 0; tEnd = 0;
    cut = passed = null; dust = []; probe = null; held = false; dir = 1; cam.a = alt(at); hudAt = 0;
    done = new Set(CUTS.filter((c) => c.d < at));
    runner.reset(); el.classList.remove('done', 'over', 'inv');
    root.classList.remove('run-inv');
    figures.forEach((f, i) => { f.textContent = texts[i]; });
  }
  function finish() { d = DAYS; mode = 'end'; tEnd = 99; cam.a = TOP; tRun = 9; cut = passed = null; runner.reset(); el.classList.add('over'); numbers(); }

  function step(dt) {
    clock += dt; tRun += dt;
    if (mode === 'run') {
      if (cut && (cut.t += dt * (boost > 2 ? 2.5 : 1)) > CUT_LEN) cut = null;
      const pace = cut ? 0.12 : 1;
      ts = chase(ts, pace, dt, pace < ts ? 40 : 7);
      boost = chase(boost, 1, dt, 1.1);
      warp = warp && chase(warp, 190, dt, 1.6);
      const sdt = dt * ts, hill = cos(Math.atan(slope(d)));
      const effort = Math.pow(clamp(258 / lastRun(d)[2], 0.8, 1.15), 1.4);   // a slow month looks like one
      v = SPEED * hill * effort * boost + warp;
      if (v > 0) v *= clamp((DAYS - d) / (warp ? 30 : 5), 0.12, 1);
      const nd = clamp(d + v * sdt, START, DAYS);
      stride = clamp(Math.abs(v) / SPEED, 0.7, 1.35);
      const was = Math.floor(ph * 2);
      ph += Math.min(0.09, (Math.abs(nd - d) * view.zx) / hill / (2 * STEP * stride * RH * S * zoom));
      if (Math.floor(ph * 2) !== was) dust.push({ d: nd, t: 0 });
      if (Math.abs(v) > 0.4) dir = v < 0 ? -1 : 1;
      if (nd > d) CUTS.forEach((c) => {
        if (done.has(c) || nd < c.d) return;
        done.add(c);
        if (!warp && !still) cut = { ...c, t: 0 };
      });
      LEVELS.forEach((L) => { if (!L.cut && !warp && d < L.d && nd >= L.d) passed = { L, t: 0 }; });
      if (passed && (passed.t += dt) > 1.5) passed = null;
      d = nd;
      zoom = chase(zoom, cut ? 1.55 : warp ? 0.62 : boost > 2 ? 0.86 : 1, dt, cut ? 16 : 4);
      if (d >= DAYS) { mode = 'end'; warp = 0; el.classList.add('over'); }
    } else {
      tEnd += dt; ts = 1;
      zoom = chase(zoom, 1, dt, 3);
      if (tEnd > 2.7 && !el.classList.contains('done')) numbers();
      if (!held && tEnd > 4.4) probe = Math.round(BEST * smooth(4.4, 6.4, tEnd));
    }
    cam.a = mode === 'end' ? chase(cam.a, TOP, dt, 12) : chase(cam.a, alt(d), dt, warp ? 30 : 10);
    dust = dust.filter((p) => (p.t += dt * ts) < 0.55);

    // the view: he holds still on the sheet; at the end it pulls back to the year
    const e = view.e = smooth(1, 3.2, tEnd);
    view.zx = Math.exp(lerp(Math.log(ZX * S * zoom), Math.log((W * (M ? 0.84 : 0.875)) / DAYS), e));
    const base = H - BH - 34 * S, top = H * (M ? 0.56 : H < 520 ? 0.5 : 0.235);
    view.zy = Math.exp(lerp(Math.log(ZY * S * zoom), Math.log((base - top) / TOP), e));
    const come = 1 - Math.pow(1 - clamp(tRun / 1.7), 2);       // he runs in from the left
    view.ax = lerp(lerp(-0.1, M ? 0.33 : 0.36, come) * W, W * (M ? 0.9 : 0.925), e);
    view.ay = lerp((H - BH) * 0.7, top, e);
  }

  // the figures lock in left to right, like a departures board
  function numbers() {
    el.classList.add('done');
    if (still) return;
    const t0 = performance.now();
    const tick = (now) => {
      const t = (now - t0) / 1000;
      let busy = false;
      figures.forEach((f, i) => {
        f.textContent = [...texts[i]].map((ch, j) => {
          if (!/\d/.test(ch) || t > 0.25 + i * 0.13 + j * 0.09) return ch;
          busy = true;
          return Math.floor(Math.random() * 10);
        }).join('');
      });
      if (busy && el.classList.contains('done')) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------------- drawing helpers ---------------- */
  let C = {};
  const solid = [], faint = [];
  const seg = (arr, x1, y1, x2, y2) => arr.push(x1, y1, x2, y2);
  function stroke(arr, width, color, dash) {
    if (!arr.length) return;
    ctx.beginPath();
    for (let i = 0; i < arr.length; i += 4) { ctx.moveTo(arr[i], arr[i + 1]); ctx.lineTo(arr[i + 2], arr[i + 3]); }
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
    arr.length = 0;
  }
  function line(pts, width, color, dy = 0) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) { if (i) ctx.lineTo(pts[i], pts[i + 1] + dy); else ctx.moveTo(pts[i], pts[i + 1] + dy); }
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  }
  function text(str, x, y, { size = 11, font = MONO, color = C.ink, align = 'left', base = 'alphabetic', weight = 400, spacing = 0 } = {}) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base;
    if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
    ctx.fillText(str, x, y);
    const w = ctx.measureText(str).width;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    return w;
  }
  // a figure from figures.js, its feet at a point on the screen
  function stamp(x, y, px, fn, arr = solid, flap = 1) {
    const p = createPen(); fn(p);
    const o = p.out.solid;
    for (let j = 0; j < o.length; j += 4) arr.push(x + o[j] * px, y - o[j + 1] * px * flap, x + o[j + 2] * px, y - o[j + 3] * px * flap);
  }

  /* ---------------- the sheet and the sky ---------------- */
  function palette() {
    if (cut) { C = { bg: '#f6f4ee', ink: '#0d1822', faint: 'rgba(13,24,34,.5)', ghost: 'rgba(13,24,34,.09)', tint: 'rgba(13,24,34,.05)', band: '#e9e6dd', night: 0 }; return; }
    const n = smooth(1500, TOP, cam.a), mix = (a, b) => Math.round(lerp(a, b, n));
    C = { bg: `rgb(${mix(42, 15)},${mix(67, 27)},${mix(87, 38)})`, ink: '#f6f4ee', faint: 'rgba(246,244,238,.5)', ghost: 'rgba(246,244,238,.055)', tint: 'rgba(8,16,24,.26)', band: `rgb(${mix(34, 12)},${mix(54, 21)},${mix(72, 30)})`, night: n };
  }

  function sky() {
    const ox = d * ZX * 0.05, oy = cam.a * ZY * 0.05, up = 0.2 + 0.8 * C.night;
    const wrap = (v0, n) => ((v0 % n) + n) % n;
    if (!cut) {
      ctx.fillStyle = C.ink;
      STARS.forEach(([u, w, r, tw]) => {
        ctx.globalAlpha = up * (0.42 + 0.3 * sin(clock * 1.4 + tw));
        ctx.fillRect(wrap(u * W - ox, W), wrap(w * H + oy, H), r, r);
      });
      ctx.lineWidth = 1; ctx.strokeStyle = C.ink;
      FIGS.forEach((f) => {
        const x = wrap(f.u * W * 1.3 - ox * 1.6, W * 1.3) - W * 0.12, y = wrap(f.v * H * 1.2 + oy * 1.6, H * 1.2) - H * 0.1;
        ctx.globalAlpha = 0.3 * up * (1 - 0.65 * view.e); ctx.beginPath();
        f.pts.forEach(([a, b], i) => (i ? ctx.lineTo(x + a * S, y + b * S) : ctx.moveTo(x + a * S, y + b * S))); ctx.stroke();
        ctx.globalAlpha = 0.75 * up * (1 - 0.55 * view.e);
        f.pts.forEach(([a, b]) => { ctx.beginPath(); ctx.arc(x + a * S, y + b * S, 1.8, 0, TAU); ctx.fill(); });
      });
      ctx.globalAlpha = 1;
    }
    // graph paper, moving with the drawing
    const g = 46 * S, gx = -((d * ZX * S) % g), gy = (cam.a * ZY * S) % g, k = 1 - view.e * 0.4;
    ctx.beginPath();
    for (let x = gx; x < W; x += g) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = gy; y < H; y += g) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.globalAlpha = k; ctx.lineWidth = 1; ctx.strokeStyle = C.ghost; ctx.stroke(); ctx.globalAlpha = 1;
  }

  function clouds() {
    const near = 1 - smooth(0, 0.3, view.e);
    if (!near) return;
    ctx.globalAlpha = near;
    CLOUDS.forEach((c) => {
      const x = view.ax + (c.d - d) * view.zx * 0.6, y = H * 0.34 - (c.up - 0.2) * H * 0.7 + (cam.a - alt(c.d)) * view.zy * 0.6, w = 120 * c.k * S * zoom;
      if (x < -w * 2 || x > W + w * 2 || y < -w || y > H) return;
      ctx.beginPath();
      ctx.arc(x - w * 0.52, y - w * 0.22, w * 0.22, Math.PI * 0.5, Math.PI * 1.55);
      ctx.arc(x - w * 0.1, y - w * 0.42, w * 0.36, Math.PI * 1.05, Math.PI * 1.85);
      ctx.arc(x + w * 0.46, y - w * 0.26, w * 0.26, Math.PI * 1.35, Math.PI * 0.5);
      ctx.closePath();
      ctx.fillStyle = C.bg; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = C.faint; ctx.stroke();
      seg(faint, x - w * 0.5, y + 7 * S, x + w * 0.35, y + 7 * S); seg(faint, x - w * 0.1, y + 13 * S, x + w * 0.7, y + 13 * S);
    });
    FLYERS.forEach((f) => {
      const x = view.ax + (f.d - d) * view.zx * 0.8 + clock * (f.drone ? 14 : 22) * S * 0.2, y = view.ay - f.up * H - (alt(f.d) - cam.a) * view.zy * 0.8 + sin(clock * 1.3 + f.ph) * 9 * S;
      if (x < -90 || x > W + 90 || y < -60 || y > H) return;
      if (f.drone) stamp(x, y, 330 * f.k * S * zoom, (p) => drone(p, 0, 0, 1));
      else stamp(x, y, 420 * f.k * S * zoom, (p) => eagle(p, 0, 0, 1), solid, 0.35 + 0.75 * sin(clock * 7 + f.ph));
    });
    stroke(faint, 1, C.faint); stroke(solid, 1.3, C.ink);
    ctx.globalAlpha = 1;
  }

  /* ---------------- the real mountains, at their real heights ---------------- */
  function levels() {
    const run = 1 - smooth(0, 0.25, view.e);
    if (run) LEVELS.forEach((L) => {
      const y = Y(L.a), past = d >= L.d;
      if (y > -30 && y < H) {
        const t = smooth(-760, -290, cam.a - L.a) || (L.a < 700 ? 1 : 0), far = smooth(0, 0.28, 1 - y / H);
        const sc = 100 * S * 1.15 * zoom, cx = W * (M ? 0.42 : 0.3) + (L.d - d) * view.zx * 0.3;
        ctx.globalAlpha = run * (cut ? 0.9 : 0.62) * (0.35 + 0.65 * far);
        const n = L.segs.length * t;
        L.segs.forEach(([x1, y1, x2, y2], i) => {
          const f = clamp(n - i);
          if (f) seg(solid, cx + x1 * sc, y - y1 * sc, cx + lerp(x1, x2, f) * sc, y - lerp(y1, y2, f) * sc);
        });
        if (L.falls) {
          // the smoke that thunders, to scale
          const h = L.a * view.zy, w = 210 * S * zoom;
          for (let i = 0; i <= 30; i++) {
            const x = cx - w + (i * 2 * w) / 30, a = ((clock * 1.6 + i * 0.37) % 1) * h, b = Math.min(h, a + h * 0.42);
            seg(solid, x, y + a, x, y + b); if (b >= h) seg(solid, x, y, x, y + Math.max(0, a + h * 0.42 - h));
          }
          for (let i = 0; i < 9; i++) {
            const u = (clock * 0.16 + i / 9) % 1, x = cx - w + ((i * 5) % 9) * (w / 4.5) + sin(clock + i) * 6, r = (10 + 34 * u) * S;
            ctx.globalAlpha = run * 0.5 * (1 - u); ctx.beginPath(); ctx.arc(x, y - u * 120 * S, r, Math.PI * 1.05, Math.PI * 1.95); ctx.lineWidth = 1.2; ctx.strokeStyle = C.ink; ctx.stroke();
          }
          ctx.globalAlpha = run * 0.8;
        }
        stroke(solid, 1.2, C.ink);
        // the level mark, as on any section drawing
        const x1 = W * (M ? 0.05 : 0.3), al = M ? 'left' : 'right', show = smooth(120 * S, 175 * S, y) * (1 - smooth(15 * S, 100 * S, y - view.ay))
          * smooth(0.9, 1, view.ax / (W * (M ? 0.33 : 0.36))) * (M ? smooth(RH * 1.25 * S, RH * 1.6 * S, view.ay - y) : 1);
        ctx.globalAlpha = run;
        seg(faint, 0, y, W, y); stroke(faint, 1, C.faint, [20, 5, 3, 5]);
        if (show > 0.01 && !cut && !past) {      // once passed, the stamp has said it and the hill covers the mark
          ctx.globalAlpha = run * show;
          const size = Math.max(19, 27 * S), sub = `${metres(L.a)} M${L.note ? ' · ' + L.note.toUpperCase() : ''}`;
          text(L.en, x1, y - 11 * S, { size, font: SERIF, weight: 900, align: al });
          text('▽ ' + sub, x1, y + 17 * S, { size: Math.max(9.5, 11 * S), align: al, spacing: 1.6, color: C.faint });
        }
        ctx.globalAlpha = 1;
      }
    });
  }

  // seen from the end: where on the year each of them was passed
  function marks() {
    const fin = smooth(0.8, 1, view.e);
    if (!fin) return;
    ctx.globalAlpha = fin;
    LEVELS.forEach((L) => {
      if (L.falls) return;
      const x = X(L.d), y = Y(L.a);
      const side = L.a > TOP * 0.9 ? -1 : 1;      // inside the mountain, clear of the numbers; Everest has no room there
      seg(faint, x, y, x + side * 30 * S, y); stroke(faint, 1, C.ink);
      ctx.beginPath(); ctx.arc(x, y, 3.4, 0, TAU); ctx.fillStyle = C.bg; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = C.ink; ctx.stroke();
      if ((!M && H > 520) || L.cut) text(L.en.toUpperCase() + (M ? '' : `  ${metres(L.a)}`), x + side * 38 * S, y, { size: Math.max(9, 10 * S), align: side > 0 ? 'left' : 'right', base: 'middle', spacing: 1.2 });
    });
    ctx.globalAlpha = 1;
  }

  // the moment he passes one: its name is stamped on the sheet
  function stamped() {
    if (!passed || cut || view.e) return;
    const { L, t } = passed, x = W * (M ? 0.05 : 0.305), y = M ? H * 0.24 : Y(L.a), s = Math.max(0.85, S);
    const sub = `▽ ${metres(L.a)} M · ${dateOf(L.day).toUpperCase()}${L.note && !M ? ' · ' + L.note.toUpperCase() : ''}`, size = 30 * s;
    ctx.font = `700 ${11 * s}px ${MONO}`; const w2 = ctx.measureText(sub).width + sub.length * 1.4;
    ctx.font = `900 ${size}px ${SERIF}`; const w = Math.max(ctx.measureText(L.en).width, w2) + 30 * s, h = 74 * s;
    const bx = M ? x : x - w, by = y - 52 * s;
    ctx.save(); ctx.translate(bx + w / 2, by + h / 2); const k = 1 + 0.14 * (1 - smooth(0, 0.12, t)); ctx.scale(k, k); ctx.translate(-w / 2, -h / 2);
    ctx.fillStyle = C.ink; ctx.fillRect(0, 0, w, h);
    text(L.en, 15 * s, 40 * s, { size, font: SERIF, weight: 900, color: C.bg });
    text(sub, 15 * s, 60 * s, { size: 11 * s, weight: 700, color: C.bg, spacing: 1.4 });
    ctx.restore();
  }

  // the giant type of a hard cut, standing behind him
  function type() {
    const t = cut.t, size = 100;
    ctx.font = `900 ${size}px ${SERIF}`;
    const w = ctx.measureText(cut.big).width * 0.82, k = Math.min((W * (M ? 0.9 : 0.78)) / w, (H * 0.4) / (size * 0.75)) * (1.05 - 0.05 * smooth(0, 0.14, t));
    const x = W * (M ? 0.05 : 0.045) - t * 10, y = H * (M ? 0.36 : 0.45);
    ctx.save(); ctx.translate(x, y); ctx.scale(k * 0.82, k);
    text(cut.big, 0, 0, { size, font: SERIF, weight: 900 });
    ctx.restore();
    text(cut.sub.toUpperCase(), x + 6, y + (M ? 50 : 34) * S, { size: Math.max(11, 14 * S), weight: 700, spacing: 2.4 });
  }

  /* ---------------- the ground ---------------- */
  function plotted() { return mode === 'end' ? EDGE : Math.min(EDGE, d + ((W * (M ? 0.88 : 0.8) - view.ax) / view.zx) * smooth(0, 1.8, tRun)); }

  function ground(pen) {
    const dL = Math.max(START - 40, d - view.ax / view.zx - 1), dR = Math.min(pen, d + (W - view.ax) / view.zx + 1);
    const st = view.zx > 14 ? 0.25 : view.zx > 6 ? 0.5 : 1, pts = [], floor = H - BH;
    for (let q = Math.floor(dL / st) * st; q < dR; q += st) pts.push(X(q), Y(alt(q)));
    pts.push(X(dR), Y(alt(dR)));
    ctx.beginPath(); ctx.moveTo(pts[0], floor);
    for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.lineTo(X(dR), floor); ctx.closePath();
    ctx.fillStyle = C.bg; ctx.fill(); ctx.fillStyle = C.tint; ctx.fill();

    ctx.save(); ctx.clip();
    // strata, and earth hatching under the surface
    [26, 60, 108, 172, 250].forEach((dy, i) => { ctx.globalAlpha = 0.5 - i * 0.09; line(pts, 1, C.faint, dy * S * lerp(1, 0.75, view.e)); });
    ctx.globalAlpha = 1;
    let hd = 0.34; while (hd * view.zx < 8.5 * S) hd *= 2;
    const h = 17 * S;
    for (let q = Math.floor(dL / hd) * hd; q < dR; q += hd) { const x = X(q), y = Y(alt(q)); seg(faint, x, y, x + h * 0.8, y + h); }
    stroke(faint, 1, C.faint);
    // station lines, one a month
    const deep = smooth(0.8, 1, view.e);
    FIRST.forEach((f) => { const x = X(f - 1); if (x > 0 && x < W && f - 1 <= dR) seg(faint, x, Y(alt(f - 1)), x, floor); });
    ctx.globalAlpha = lerp(0.5, 0.35, deep); stroke(faint, 1, C.faint, [2, 5]); ctx.globalAlpha = 1;
    ctx.restore();

    if (dR >= EDGE - 1e-6) {
      // the section stops here: a break line
      const x = X(EDGE), y0 = Y(TOP); let z = 1;
      const zig = [x, y0];
      for (let y = y0 + 26 * S; y < floor; y += 26 * S, z = -z) zig.push(x + z * 6 * S, y);
      zig.push(x, floor); line(zig, 1.2, C.faint);
    }
    line(pts, lerp(2.4, 2, view.e) * Math.max(0.8, S), C.ink);
    // a bolt for every day
    if (view.zx > 14) {
      ctx.fillStyle = C.bg; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2;
      for (let q = Math.max(1, Math.ceil(dL)); q <= Math.min(DAYS, dR); q++) { ctx.beginPath(); ctx.arc(X(q), Y(alt(q)), 2.4 * S, 0, TAU); ctx.fill(); ctx.stroke(); }
    }
  }

  // milestones, a cheering crew, trees, tents, flags
  function roadside(pen) {
    const near = 1 - smooth(0, 0.35, view.e);
    if (!near) return;
    const f = S * zoom, on = (day) => day <= pen && X(day) > -120 * S && X(day) < W + 60;
    const fan = (day, i) => {
      if (!on(day)) return;
      const close = 1 - clamp(Math.abs(day - d) / 9), t = clock * 9 + i * 2.1, a = 2.35 + 0.35 * sin(t) * (0.3 + close);
      const hop = Math.max(0, sin(t * 0.9)) * 9 * close * f;
      stamp(X(day), Y(alt(day)) - hop, 178 * f, (p) => man(p, 0, 0, { P: { lean: 0, l: POSES.stand.l, a: [[a, a + 0.35], [-a, -a - 0.35]] }, dir: i % 2 ? 1 : -1 }));
    };
    ctx.globalAlpha = near;
    SCENERY.forEach(([day, kind, k]) => {
      if (!on(day)) return;
      const x = X(day), y = Y(alt(day));
      if (kind === 'tree') stamp(x, y, 205 * k * f, (p) => tree(p, 0, 0, 1), faint);
      if (kind === 'tent') stamp(x, y, 330 * k * f, (p) => tent(p, 0, 0, 1));
      if (kind === 'flag') stamp(x, y, 260 * f, (p) => vexillum(p, 0, 0, 1));
    });
    FIRST.forEach((first, m) => {
      const day = first - 1;
      if (!on(day)) return;
      const x = X(day), y = Y(alt(day));
      stamp(x, y, 300 * f, (p) => milestone(p, 0, 0, ROMAN[m]));
      text(MONTHS[m].toUpperCase(), x + 9 * S, y + 58 * f, { size: Math.max(9.5, 11 * f), weight: 700, spacing: 2 });
      text(KANJI[m] + '月', x + 9 * S, y + 80 * f, { size: Math.max(11, 14 * f), font: SERIF, weight: 900, color: C.faint });
      fan(day + 0.95, m); if (m % 2) fan(day + 1.75, m + 3);
    });
    [DAYS - 2.9, DAYS - 2.1, DAYS + 1.35].forEach((day, i) => fan(day, i + 1));
    FLAGS.forEach((g) => {
      if (!on(g.d)) return;
      const x = X(g.d), y = Y(alt(g.d)), h = 196 * f;
      seg(solid, x, y, x, y - h);
      stroke(solid, 1.4, C.ink);
      ctx.font = `700 ${Math.max(10, 12 * f)}px ${MONO}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
      const w = ctx.measureText(g.t.toUpperCase()).width + 20 * f;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      const wave = (u) => sin(clock * 5 - u * 5) * 3 * f * u;
      ctx.beginPath(); ctx.moveTo(x, y - h);
      for (let u = 0; u <= 1.001; u += 0.1) ctx.lineTo(x + w * u, y - h + wave(u));
      for (let u = 1; u >= -0.001; u -= 0.1) ctx.lineTo(x + w * u, y - h + 25 * f + wave(u));
      ctx.closePath(); ctx.fillStyle = C.ink; ctx.fill();
      text(g.t.toUpperCase(), x + 10 * f, y - h + 17 * f + wave(0.5), { size: Math.max(10, 12 * f), weight: 700, color: C.bg, spacing: 1.5 });
    });
    stroke(faint, 1, C.faint); stroke(solid, 1.4, C.ink);
    ctx.globalAlpha = 1;
  }

  function star() {
    const x = X(DAYS), y0 = Y(TOP);
    if (x > W + 200 || y0 < -200) return;
    const e = view.e, y = y0 - lerp(270, 118, e) * S, got = smooth(0, 0.5, tEnd), r = lerp(26, 21, e) * S * (1 + 0.1 * sin(clock * 2.4)) * (1 + 0.5 * got * (1 - smooth(0.4, 1.4, tEnd)));
    seg(faint, x, y0 - lerp(150, 78, e) * S, x, y + r + 8 * S); stroke(faint, 1, C.faint, [9, 4, 2, 4]);
    for (let a = 0; a < 8; a++) {
      const an = (a * Math.PI) / 4, q = a % 2 ? r * 0.45 : r;
      seg(solid, x, y, x + cos(an) * q, y + sin(an) * q);
      // it goes off when he gets there
      const b = smooth(0, 0.9, tEnd), far = lerp(r * 1.4, 190 * S, b);
      if (tEnd > 0 && b < 1) for (let j = -1; j < 2; j++) { const aj = an + j * 0.22; seg(solid, x + cos(aj) * far, y + sin(aj) * far, x + cos(aj) * (far + 60 * S * (1 - b)), y + sin(aj) * (far + 60 * S * (1 - b))); }
    }
    stroke(solid, 1.6, C.ink);
    ctx.beginPath(); ctx.arc(x, y, 4 * S, 0, TAU); ctx.fillStyle = C.ink; ctx.fill();
  }

  /* ---------------- him ---------------- */
  function him(dt) {
    const e = view.e, h = RH * S * Math.pow(zoom, 0.85) * lerp(1, 0.46, e), x = X(d), y = Y(alt(d));
    const an = Math.atan(slope(d)) * (1 - e), rest = mode === 'end' ? smooth(0.05, 0.5, tEnd) : 0;
    dust.forEach((p) => {
      const u = p.t / 0.55, px = X(p.d), py = Y(alt(p.d));
      ctx.globalAlpha = (1 - u) * 0.8;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(px - dir * (8 + i * 9 + u * 26) * S, py - (2 + i * 2 + u * 7) * S, (3 + i * 2 + u * 5) * S, Math.PI, TAU); ctx.lineWidth = 1.2; ctx.strokeStyle = C.ink; ctx.stroke(); }
    });
    ctx.globalAlpha = 1;
    const fast = clamp((Math.abs(v) / SPEED - 1.4) / 2) * (mode === 'run' ? 1 : 0);
    if (fast > 0.02 && !cut) {
      const r = seeded(Math.floor(clock * 24));
      ctx.globalAlpha = fast * 0.75;
      for (let i = 0; i < 16; i++) { const yy = y - r() * h * 1.5, xx = x - dir * (h * 0.4 + r() * W * 0.4), l = (60 + r() * 200) * S; seg(solid, xx, yy, xx - dir * l, yy); }
      stroke(solid, 1.2, C.ink); ctx.globalAlpha = 1;
    }
    runner.draw(ctx, {
      x, y, h, ph, dir, dt: dt * ts, stride, rest, ink: C.ink, bg: C.bg, red: RED,
      wind: rest ? lerp(1, 0.3, rest) : clamp(Math.abs(v) / SPEED, 0.5, 1.9),
      lean: 0.15 + an * 0.45 * dir + Math.min(0.16, fast * 0.16),
      ground: (dx) => { const q = d + (dx * h * dir) / view.zx; return (y - Y(alt(q))) / h * (1 - rest); },
    });
  }

  /* ---------------- the pace strip and the plotter ---------------- */
  const paceY = (p) => H - BH + lerp(18, BH - 26, clamp((p - 215) / 115));
  // the height of the drawn line at any moment, between one run and the next
  const lineY = (at) => {
    const i = PACES.findIndex((r) => r[0] - 0.5 > at), b = PACES[i < 0 ? PACES.length - 1 : i], a = PACES[Math.max(0, i - 1)];
    return i < 1 ? paceY(b[2]) : lerp(paceY(a[2]), paceY(b[2]), (at + 0.5 - a[0]) / (b[0] - a[0]));
  };
  function strip(pen) {
    const y0 = H - BH;
    ctx.fillStyle = C.band; ctx.fillRect(0, y0, W, BH);
    seg(solid, 0, y0, W, y0); stroke(solid, 1.4, C.ink);
    [240, 300].forEach((p) => { seg(faint, 0, paceY(p), W, paceY(p)); });
    ctx.globalAlpha = 0.45; stroke(faint, 1, C.faint, [2, 6]); ctx.globalAlpha = 1;
    FIRST.forEach((f, m) => {
      const x = X(f - 1);
      if (x < -60 || x > W) return;
      seg(faint, x, y0, x, H);
      const lx = view.e > 0.5 ? x + 5 : x + 9;
      if (view.e > 0.5 ? W > 700 || m % 2 === 0 : f - 1 <= pen) text(MONTHS[m].slice(0, 3).toUpperCase(), lx, H - 8, { size: Math.max(8.5, 9.5 * S), color: C.faint, spacing: 1 });
    });
    ctx.globalAlpha = 0.5; stroke(faint, 1, C.faint); ctx.globalAlpha = 1;

    const lo = d - view.ax / view.zx - 6;
    ctx.save(); ctx.beginPath(); ctx.rect(0, y0, Math.min(W, X(Math.min(pen, DAYS)) + 1), BH); ctx.clip();
    ctx.beginPath(); let go = false;
    PACES.forEach(([day, , p]) => { if (day < lo || X(day) > W + 300) return; if (go) ctx.lineTo(X(day - 0.5), paceY(p)); else { ctx.moveTo(X(day - 0.5), paceY(p)); go = true; } });
    ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.strokeStyle = C.ink; ctx.stroke();
    if (view.zx > 14) { ctx.fillStyle = C.ink; PACES.forEach(([day, , p]) => { const x = X(day - 0.5); if (x > -5 && x < W + 5) { ctx.beginPath(); ctx.arc(x, paceY(p), 2.3, 0, TAU); ctx.fill(); } }); }
    ctx.restore();

    const lab = (s, y) => { ctx.fillStyle = C.band; ctx.fillRect(12, y - 7, s.length * 7 + 8, 14); text(s, 16, y, { size: 9.5, base: 'middle', color: C.ink }); };
    lab('4:00', paceY(240)); lab('5:00', paceY(300));
    ctx.fillStyle = C.band; ctx.fillRect(12, y0 + 3, 74, 11);
    text('PACE /KM', 16, y0 + 12, { size: 9, color: C.faint, spacing: 1.2 });

    const all = smooth(0.85, 1, view.e);
    if (all) {
      ctx.globalAlpha = all; seg(solid, X(0), paceY(AVG), X(DAYS), paceY(AVG)); stroke(solid, 1.2, RED, [7, 5]);
      if (!M) text(`AVG ${mmss(AVG)}`, X(DAYS) + 9, paceY(AVG), { size: 10, weight: 700, base: 'middle' });
      ctx.globalAlpha = 1;
    }
    if (mode === 'run' && d > 0) {
      // today's pace, under his feet
      const r = lastRun(shown), at = cut ? r[0] - 0.5 : d, x = X(at), y = lineY(at);      // a cut stays on its own run
      seg(faint, x, Y(alt(at)) + 8, x, y); stroke(faint, 1, C.faint, [2, 4]);
      ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fillStyle = RED; ctx.fill();
      const s = mmss(r[2]); ctx.fillStyle = C.band; ctx.fillRect(x + 9, y - 9, 42, 18);
      text(s, x + 13, y + 1, { size: 13, weight: 700, base: 'middle' });
    }
  }

  function plotter(pen) {
    const a = 1 - smooth(0, 0.3, view.e);
    if (!a || pen >= EDGE) return;
    const x = X(pen), y = Y(alt(pen)), r = lastRun(Math.max(1, pen)), py = pen > 0 ? paceY(r[2]) : paceY(270);
    ctx.globalAlpha = a;
    seg(faint, x - 3, 0, x - 3, H); seg(faint, x + 3, 0, x + 3, H); stroke(faint, 1, C.faint);
    [[y, 1], [py, 0.8]].forEach(([yy, k]) => {
      const w = 11 * S * k;
      ctx.fillStyle = C.bg; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.rect(x - w, yy - w * 1.5, w * 2, w * 3); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - w, yy); ctx.lineTo(x - w - 9 * S * k, yy - 4 * S * k); ctx.lineTo(x - w - 9 * S * k, yy + 4 * S * k); ctx.closePath(); ctx.fillStyle = RED; ctx.fill();
    });
    if (!M) text(`X ${String(Math.max(0, Math.round(pen))).padStart(3, '0')}  Y ${String(Math.round(alt(pen))).padStart(4, '0')}`, x + 18 * S, y + 4, { size: 9.5, color: C.faint, spacing: 1 });
    ctx.globalAlpha = 1;
  }

  // the finished drawing can be read: the nearest run to the pointer
  function reading() {
    if (probe === null || view.e < 1) return;
    const [day, up, p] = PACES[probe], x = X(day - 0.5), y = Y(alt(day - 0.5));
    seg(solid, x, y, x, paceY(p)); stroke(solid, 1, C.ink);
    [[y], [paceY(p)]].forEach(([yy]) => { ctx.beginPath(); ctx.arc(x, yy, 4.5, 0, TAU); ctx.fillStyle = RED; ctx.fill(); });
    const a = `${day - FIRST[monthOf(day)] + 1} ${MONTHS[monthOf(day)]}`, b = `${mmss(p)} /km · ${up} m up`, s = Math.max(1, S);
    ctx.font = `400 ${11 * s}px ${MONO}`;
    const w = ctx.measureText(b).width + 26, h = 47 * s, bx = clamp(x - w + 14, 10, W - w - 10), by = Math.max(10, y - h - 16);
    ctx.fillStyle = C.ink; ctx.fillRect(bx, by, w, h);
    text(a, bx + 13, by + 20 * s, { size: 15 * s, font: SERIF, weight: 900, color: '#0d1822' });
    text(b, bx + 13, by + 37 * s, { size: 11 * s, color: '#0d1822' });
  }

  /* ---------------- a frame ---------------- */
  function draw(dt = 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    palette();
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    const pen = plotted();
    sky(); if (!cut) clouds();
    levels(); if (cut) type();
    ground(pen); if (!cut) { roadside(pen); star(); }
    marks(); stamped(); if (!away) him(dt);
    const tick = clock - hudAt > 0.083 || mode === 'end' || (cut && shown !== cut.day);      // stepped at 12fps, like the tower's readout
    if (tick) { hudAt = clock; shown = cut ? cut.day : clamp(Math.floor(d) + 1, 1, DAYS); }   // the clock stops for a cut
    strip(pen); plotter(pen); reading();
    if (!M) { ctx.lineWidth = 1; ctx.strokeStyle = C.faint; ctx.strokeRect(8, 8, W - 16, H - 16); }
    el.classList.toggle('inv', !!cut); root.classList.toggle('run-inv', !!cut);
    if (tick) {
      hud.day.textContent = String(shown).padStart(3, '0'); hud.date.textContent = dateOf(shown); hud.up.textContent = metres(cut && cut.at ? cut.at : alt(d));
      needle.style.bottom = (alt(d) / TOP) * 100 + '%';
    }
  }

  function size() {
    W = el.clientWidth; H = el.clientHeight; M = W < H * 0.9;
    S = clamp(Math.min(H / 900, W / 560), 0.6, 1.5); BH = Math.round(clamp(H * 0.125, 66, 120));
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    step(dt); draw(dt);
  }
  const play = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop); };

  /* ---------------- in and out ---------------- */
  // he hauls the new sheet across by a rope, from wherever he was standing
  function haul(from) {
    return new Promise((ok) => {
      const hc = document.createElement('canvas'), g = hc.getContext('2d'), w = innerWidth, h = innerHeight, k = Math.min(2, devicePixelRatio || 1);
      hc.id = 'haul'; hc.width = w * k; hc.height = h * k; document.body.appendChild(hc);
      el.classList.add('haul');
      const box = { x: el.offsetLeft, w: el.offsetWidth }, T = 1.25, x1 = w + from.h * 3;
      let t = 0, x = from.x, p = from.ph, prev = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.04, (now - prev) / 1000); prev = now; t += dt;
        const u = clamp(t / T), nx = lerp(from.x, x1, Math.pow(u, 2.3)), vx = (nx - x) / Math.max(dt, 1e-3);
        x = nx; p += Math.min(0.075, Math.max(CADENCE / 2 * dt, (vx * dt) / (2 * STEP * 1.35 * from.h)));
        const edge = lerp(box.x, x1 - from.h * 3, Math.pow(u, 2.3)) - from.h * 0.35 * smooth(0, 0.12, u) * (1 - smooth(0.2, 0.7, u));
        el.style.transform = `translateX(${clamp(edge - box.x - box.w, -box.w, 0)}px)`;
        g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
        const r = from.runner.draw(g, { x, y: from.y, h: from.h, ph: p, dt, stride: lerp(1, 1.35, u), wind: lerp(1, 1.9, u), lean: lerp(0.17, 0.46, smooth(0, 0.3, u)), bg: 'rgba(42,67,87,.9)' });
        const [hx, hy] = r.P(r.J.hip), slack = (1 - smooth(0, 0.14, u)) * 46;
        g.lineWidth = 2; g.strokeStyle = '#f6f4ee'; g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo((hx + edge) / 2, hy + slack, edge, hy); g.stroke();
        for (let i = 0; i < 9 * u; i++) { const yy = from.y - from.h * (0.1 + ((i * 0.37) % 1) * 1.1), l = 90 + ((i * 71) % 160); g.globalAlpha = 0.6 * u; g.beginPath(); g.moveTo(x - from.h * 0.6 - i * 23, yy); g.lineTo(x - from.h * 0.6 - i * 23 - l, yy); g.lineWidth = 1.2; g.stroke(); }
        g.globalAlpha = 1;
        if (u < 1) requestAnimationFrame(tick); else { hc.remove(); el.classList.remove('haul'); el.style.transform = ''; ok(); }
      };
      requestAnimationFrame(tick);
    });
  }

  async function open(from) {
    if (isOpen) return;
    isOpen = true;
    if (location.hash !== '#run') { history.pushState({ run: true }, '', '#run'); pushed = true; }
    away = !!from && !still;
    el.hidden = false; root.classList.add('run-open'); size(); reset(); step(0); draw();
    document.querySelectorAll('.hud, .bar nav, .bar .menu').forEach((n) => { n.inert = true; });
    onOpen();
    // the display type, before it is needed on the canvas
    Promise.all([document.fonts.load(`900 40px ${SERIF}`, '0123456789 Kilimanjaro月一二三四五六七八九十'), document.fonts.load(`700 12px ${MONO}`)]).catch(() => 0);
    if (from && !still) { await haul(from); if (!isOpen) return; }
    covers = true; away = false;
    el.focus({ preventScroll: true });
    if (still) { finish(); play(); return; }
    card();
    setTimeout(() => { if (isOpen) { reset(); play(); } }, 820);
  }

  function shut() {
    if (!isOpen) return;
    isOpen = covers = pushed = false;
    root.classList.remove('run-inv'); el.classList.remove('inv');
    document.querySelectorAll('.hud, .bar nav, .bar .menu').forEach((n) => { n.inert = false; });
    const end = () => { if (isOpen) return; cancelAnimationFrame(raf); el.hidden = true; el.classList.remove('off'); root.classList.remove('run-open'); };
    if (still) end(); else { el.classList.add('off'); setTimeout(end, 620); }
    onClose();
  }
  const leave = () => { if (pushed) history.back(); else { history.replaceState(null, '', location.pathname + location.search); shut(); } };
  addEventListener('popstate', () => { if (location.hash === '#run') open(); else shut(); });
  addEventListener('resize', () => { if (isOpen) size(); });

  /* ---------------- hands on ---------------- */
  const push = (n) => { if (mode !== 'run') return; boost = clamp(boost + n, -3.2, 5); if (Math.abs(n) > 0.05) hint.classList.add('off'); };
  el.addEventListener('wheel', (e) => { e.preventDefault(); push(clamp(e.deltaY, -120, 120) / 110); }, { passive: false });
  let ty = 0, tx = 0;
  el.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const { clientX: x, clientY: y } = e.touches[0];
    push((ty - y + tx - x) * 0.022); tx = x; ty = y; point(x);
  }, { passive: false });
  function point(cx) {
    if (mode !== 'end' || view.e < 1) return;
    held = true;
    const day = d + (cx - el.getBoundingClientRect().left - view.ax) / view.zx + 0.5;
    probe = PACES.reduce((b, r, i) => (Math.abs(r[0] - day) < Math.abs(PACES[b][0] - day) ? i : b), 0);
  }
  el.addEventListener('pointermove', (e) => point(e.clientX));
  el.addEventListener('pointerdown', (e) => point(e.clientX));
  const skip = () => { if (mode === 'run') { cut = null; warp = 1; hint.classList.add('off'); } };
  const again = () => { card(); setTimeout(() => { if (isOpen) reset(); }, 820); };
  $('.r-skip').addEventListener('click', skip);
  $('.r-again').addEventListener('click', again);
  el.querySelectorAll('.r-close').forEach((b) => b.addEventListener('click', leave));
  addEventListener('keydown', (e) => {
    if (!isOpen || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); leave(); return; }
    const fwd = ['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key), back = ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key);
    if ((!fwd && !back) || (e.key === ' ' && e.target.closest('button'))) return;
    e.preventDefault();
    if (mode === 'run') push(fwd ? 1.1 : -1.7);
    else if (view.e >= 1) held = true, probe = clamp((probe ?? (fwd ? -1 : PACES.length)) + (fwd ? 1 : -1), 0, PACES.length - 1);
  });

  if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'Swipe to run faster';

  // the gauge: the mountains he will pass, on a rail
  const rail = $('.r-gauge .marks');
  LEVELS.forEach((L) => { const m = document.createElement('span'); m.style.bottom = (L.a / TOP) * 100 + '%'; m.textContent = L.en; rail.appendChild(m); });

  return {
    open, covers: () => covers,
    // for checks: jump to a day, or advance by hand
    debug: { seek(at) { reset(at); step(0); }, step(dt) { step(dt); draw(dt); }, stop() { cancelAnimationFrame(raf); }, play, finish() { finish(); step(0); draw(); }, get state() { return { d, mode, cut: cut && cut.big, boost, tEnd, e: view.e, tRun, probe, shown, pace: lastRun(shown)[2] }; }, get days() { return LEVELS.map((L) => [L.en, L.d]); } },
  };
}
