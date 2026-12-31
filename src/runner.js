// runner.js — the runner, drawn with a real gait.
//
// Lengths are in body heights, y up, origin on the ground under the hip.
// One cycle is two steps. While a foot is down it moves back at exactly
// ground speed, so it never slides; knees come from two-bone IK, so the
// legs find the ground on any slope. The red headband is the only colour.

export const STEP = 0.8;              // one step, in body heights
export const CADENCE = 177.5 / 60;    // steps a second: the 2026 average

const sin = Math.sin, cos = Math.cos, TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

const BONE = 0.245;                   // thigh and shin
const DUTY = 0.28;                    // share of the cycle a foot is down
const TOE0 = 0.21;                    // where the toe lands, ahead of the hip
const FOOT = [0.075, -0.032];         // ankle to toe, foot flat

const rot = ([x, y], a) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)];

// the ankle's path through the air: [phase, x, y, foot angle]
const SWING = (() => {
  const off = rot(FOOT, -0.95);
  return [
    [DUTY, TOE0 - 2 * STEP * DUTY - off[0], -off[1], -0.95],
    [0.38, -0.385, 0.235, -1.55],
    [0.50, -0.265, 0.345, -1.5],
    [0.64, 0.06, 0.285, -0.9],
    [0.78, 0.27, 0.185, -0.3],
    [0.90, 0.255, 0.075, 0.1],
    [1, TOE0 - FOOT[0], -FOOT[1], 0],
  ];
})();
const V0 = [-2 * STEP, 1.2, -4], V1 = [-2 * STEP, -0.2, 0];

function swing(p) {
  let i = 0;
  while (i < SWING.length - 2 && p > SWING[i + 1][0]) i++;
  const a = SWING[i], b = SWING[i + 1], dt = b[0] - a[0], t = (p - a[0]) / dt;
  const tan = (j, c) => {
    if (j === 0) return V0[c - 1];
    if (j === SWING.length - 1) return V1[c - 1];
    return (SWING[j + 1][c] - SWING[j - 1][c]) / (SWING[j + 1][0] - SWING[j - 1][0]);
  };
  const t2 = t * t, t3 = t2 * t;
  return [1, 2, 3].map((c) => (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * dt * tan(i, c)
    + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * dt * tan(i + 1, c));
}

// ankle and toe at phase p, for a step `st` times the usual length
function foot(p, st) {
  if (p >= DUTY) {
    const [x, y, a] = swing(p), f = rot(FOOT, a);
    return { an: [x * st, y], f };
  }
  const f = rot(FOOT, -0.95 * ease((p - 0.1) / (DUTY - 0.1)));
  return { an: [(TOE0 - 2 * STEP * p) * st - f[0], -f[1]], f };
}

function knee(hip, an) {
  const dx = an[0] - hip[0], dy = an[1] - hip[1], D = Math.hypot(dx, dy) || 1e-6;
  const l = Math.max(BONE, D / 1.996);                 // a hair of stretch rather than a lifted foot
  const h = Math.sqrt(Math.max(0, l * l - D * D / 4));
  return [hip[0] + dx / 2 - (dy / D) * h, hip[1] + dy / 2 + (dx / D) * h];   // knees point forward
}

const arm = (sh, u, f) => {
  const el = [sh[0] + sin(u) * 0.15, sh[1] - cos(u) * 0.15];
  return [sh, el, [el[0] + sin(f) * 0.14, el[1] - cos(f) * 0.14]];
};

// Every joint at phase `ph`. ground(x) is the height of the ground at x.
// `rest` blends to standing with both arms up, `wave` lifts the near arm.
export function joints(ph, { ground = () => 0, lean = 0.17, stride = 1, rest = 0, wave = 0, t = 0 } = {}) {
  const hop = rest * 0.05 * Math.max(0, sin(t * 7));
  const hip = [0, lerp(0.466 + 0.018 * cos(2 * TAU * (ph - 0.39)), 0.485 + hop, rest)];
  const tilt = lerp(lean, 0, rest);
  const neck = [hip[0] + sin(tilt) * 0.3, hip[1] + cos(tilt) * 0.3];
  const head = [neck[0] + sin(tilt * 0.6) * 0.088, neck[1] + cos(tilt * 0.6) * 0.088];
  const sh = [lerp(hip[0], neck[0], 0.9), lerp(hip[1], neck[1], 0.9)];

  const legs = [0, 0.5].map((off, i) => {
    const p = (((ph + off) % 1) + 1) % 1, r = foot(p, stride), d = i ? -0.055 : 0.055;
    const f = [lerp(r.f[0], FOOT[0], rest), lerp(r.f[1], FOOT[1], rest)];
    const an = [lerp(r.an[0], d, rest), lerp(r.an[1], -FOOT[1] + hop, rest)];
    an[1] += ground(an[0] + f[0]);
    return [hip, knee(hip, an), an, [an[0] + f[0], an[1] + f[1]]];
  });
  const arms = [0, 0.5].map((off, i) => {
    const c = cos(TAU * (ph + off - 0.3)), s = i ? -1 : 1;
    let u = -0.12 + 0.72 * c, f = u + 1.5 + 0.28 * c;
    if (!i && wave) { u = lerp(u, 2.5, wave); f = lerp(f, 2.9 + 0.5 * sin(t * 11), wave); }
    u = lerp(u, s * (2.25 + 0.08 * sin(t * 14)), rest);
    f = lerp(f, s * (2.7 + 0.12 * sin(t * 14)), rest);
    return arm(sh, u, f);
  });
  return { hip, neck, head, sh, legs, arms, tilt };
}

/* ---------------- drawing ---------------- */
export function createRunner() {
  // the headband's two tails: small ropes, blown back by the wind
  const N = 8;
  const tails = [0, 1].map(() => Array.from({ length: N }, () => ({ x: 0, y: 0, px: 0, py: 0 })));
  let live = false, clock = 0;

  function blow(knot, len, dt, wind, dir) {
    if (!live || Math.hypot(knot[0] - tails[0][0].x, knot[1] - tails[0][0].y) > len * 14) {   // new, or he has jumped
      tails.forEach((c) => c.forEach((n, i) => { n.x = n.px = knot[0] - dir * i * len; n.y = n.py = knot[1] + i * len * 0.3; }));
      live = true;
    }
    clock += dt;
    const k = Math.min(1, dt * 60);
    tails.forEach((c, j) => {
      c.forEach((n, i) => {
        if (!i) return;
        const vx = (n.x - n.px) * 0.9, vy = (n.y - n.py) * 0.9;
        const flap = sin(clock * 17 - i * 1.05 + j * 1.9) * (0.25 + 0.1 * i);
        n.px = n.x; n.py = n.y;
        n.x += (vx - dir * len * 0.34 * wind) * k;
        n.y += (vy + len * (0.09 + flap * 0.3 * Math.min(1.4, wind))) * k;
      });
      c[0].x = c[0].px = knot[0]; c[0].y = c[0].py = knot[1];
      for (let it = 0; it < 6; it++) for (let i = 1; i < N; i++) {
        const a = c[i - 1], b = c[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, q = (d - len) / d;
        if (i === 1) { b.x -= dx * q; b.y -= dy * q; } else {
          a.x += dx * q / 2; a.y += dy * q / 2; b.x -= dx * q / 2; b.y -= dy * q / 2;
        }
      }
    });
  }

  // x, y: the ground under him in px. h: his height in px. dir: 1 right, -1 left.
  function draw(ctx, { x, y, h, ph, dir = 1, dt = 0, wind = 1, ink = '#f6f4ee', bg = '#2a4357', red = '#d23b2a', ...pose }) {
    const J = joints(ph, { ...pose, t: clock });
    const P = ([a, b]) => [x + a * h * dir, y - b * h];
    const w = Math.max(1.5, h * 0.024);
    const path = (pts, close) => {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      if (close) ctx.closePath();
    };
    // each limb clears a little sheet around itself, so near passes over far
    const limb = (pts, n = pts.length) => {
      path(pts.map(P)); ctx.lineWidth = w + h * 0.04; ctx.strokeStyle = bg; ctx.stroke();
      path(pts.slice(0, n).map(P)); ctx.lineWidth = w; ctx.strokeStyle = ink; ctx.stroke();
    };
    const leg = (L) => {
      limb(L, 3);
      path(L.slice(2).map(P)); ctx.lineWidth = w * 1.7; ctx.stroke();   // the shoe
      // shorts, down half the thigh
      const [a, b] = [L[0], L[1]], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const q = [-(b[1] - a[1]) / n * 0.036, (b[0] - a[0]) / n * 0.036], m = [lerp(a[0], b[0], 0.55), lerp(a[1], b[1], 0.55)];
      path([[a[0] - q[0], a[1] - q[1]], [a[0] + q[0], a[1] + q[1]], [m[0] + q[0] * 1.15, m[1] + q[1] * 1.15], [m[0] - q[0] * 1.15, m[1] - q[1] * 1.15]].map(P), true);
      ctx.fillStyle = ink; ctx.fill();
    };

    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    const R = 0.062, knot = P([J.head[0] - R * 0.98, J.head[1] + 0.012]);
    blow(knot, h * 0.05, dt, wind, dir);
    tails.forEach((c, j) => {
      path(c.map((n) => [n.x, n.y]));
      ctx.lineWidth = Math.max(1.5, h * (j ? 0.019 : 0.026)); ctx.strokeStyle = red; ctx.stroke();
    });

    limb(J.arms[1]);
    leg(J.legs[1]);
    // the vest
    const nx = cos(J.tilt), ny = -sin(J.tilt), at = (p, d) => P([p[0] + nx * d, p[1] + ny * d]);
    path([at(J.hip, -0.036), at(J.sh, -0.05), at(J.neck, -0.012), at(J.neck, 0.014), at(J.sh, 0.05), at(J.hip, 0.036)], true);
    ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = w; ctx.strokeStyle = ink; ctx.stroke();
    leg(J.legs[0]);
    limb(J.arms[0]);
    // the head, and the band around it
    const hd = P(J.head);
    ctx.beginPath(); ctx.arc(hd[0], hd[1], R * h, 0, TAU);
    ctx.fillStyle = bg; ctx.fill(); ctx.lineWidth = w; ctx.strokeStyle = ink; ctx.stroke();
    path([knot, P([J.head[0] + R * 0.9, J.head[1] + 0.03])]);
    ctx.lineWidth = Math.max(1.6, h * 0.03); ctx.strokeStyle = red; ctx.stroke();
    ctx.restore();
    return { J, P };
  }

  return {
    draw,
    reset() { live = false; },
    // carry the headband over to a canvas with a different origin
    shift(dx, dy) { tails.forEach((c) => c.forEach((n) => { n.x += dx; n.px += dx; n.y += dy; n.py += dy; })); },
  };
}
