// ran.js — the statement at the top of the front page, and the way in.
//
// On load the runner crosses the sheet and the words appear behind him; then
// he keeps running beside them, toward the button. Clicking anywhere on the
// statement sends him off with the next sheet in tow (see haul() in run.js).

import { createRunner, STEP, CADENCE } from './runner.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const chase = (v, to, dt, rate) => v + (to - v) * (1 - Math.exp(-dt * rate));

export function initRan({ still = false, onGo }) {
  const root = document.documentElement;
  const el = document.getElementById('ran'), cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
  const hero = el.closest('.hero'), hud = el.closest('.hud');
  const mark = el.querySelector('i'), go = el.querySelector('.ran-go'), lines = [...el.querySelectorAll('.ran-l')];
  const runner = createRunner();
  const isM = () => root.classList.contains('m');

  let W = 1, H = 1, dpr = 1, base = 0, h = 60, home = 0, from = 0, to = 0, box = null;
  let state = 'wait', x = 0, ph = 0, t = 0, clock = 0, slide = 0, speed = 1, hot = false, onScreen = true, last = 0;

  function size() {
    const a = el.getBoundingClientRect(), m = mark.getBoundingClientRect(), g = go.getBoundingClientRect(), s = (isM() ? hero : hud).getBoundingClientRect();
    if (!a.width) return;
    h = m.height ? m.height : parseFloat(getComputedStyle(lines[0]).fontSize) * 0.9;
    const left = a.left - s.left, inline = g.top < m.bottom - h * 0.2;       // is the button on the same line?
    W = left + a.width + 8; H = a.height + h;
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.cssText = `left:${-left}px;top:${-h * 0.6}px;width:${W}px;height:${H}px`;
    box = { left: a.left - left, top: a.top - h * 0.6 };
    base = m.bottom - box.top;
    from = m.right - box.left + h * 0.22;
    to = (inline ? g.left : s.right - 18) - box.left - h * 0.2;
    home = (from + to) / 2 + h * 0.12;
    if (state === 'jog') x = home;
    draw(0);
  }

  // the words are uncovered as he passes them
  function uncover(px) {
    lines.forEach((l) => {
      const r = l.getBoundingClientRect();
      l.style.clipPath = px === null ? '' : `inset(-20% ${clamp(r.right - (box.left + px), 0, r.width + 4)}px -20% -4%)`;
    });
  }

  function draw(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // the ground he runs on, sliding by underneath
    const end = state === 'in' ? Math.min(to, x) : to;
    if (end > from) {
      ctx.strokeStyle = '#f6f4ee'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(from, base); ctx.lineTo(end, base); ctx.stroke();
      ctx.beginPath(); ctx.lineWidth = 1; ctx.globalAlpha = 0.6;
      const g = h * 0.13;
      for (let k = Math.ceil((from + slide) / g); k * g - slide < end; k++) { const gx = k * g - slide; ctx.moveTo(gx, base); ctx.lineTo(gx - g * 0.6, base + (k % 5 ? g * 0.55 : g)); }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (state === 'gone' || state === 'wait') return;
    const fast = clamp(speed - 1);
    if (fast > 0.05 && state === 'jog') {
      ctx.globalAlpha = fast * 0.7; ctx.lineWidth = 1.1; ctx.strokeStyle = '#f6f4ee'; ctx.beginPath();
      for (let i = 0; i < 6; i++) { const y = base - h * (0.12 + ((i * 0.41 + Math.floor(clock * 16) * 0.27) % 1) * 0.95), a = x - h * 0.45 - ((i * 37) % 30); ctx.moveTo(Math.max(from, a), y); ctx.lineTo(Math.max(from, a - h * (0.3 + fast * 0.7)), y); }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    // now and then he waves you over
    const w = (clock % 6) - 3.4, wave = state === 'jog' && !still && !hot ? clamp(w * 5) * clamp((1.5 - w) * 5) : 0;
    runner.draw(ctx, { x, y: base, h, ph, dt, wave, stride: 1 + fast * 0.25, wind: 0.75 + fast, lean: 0.15 + fast * 0.2 + (state === 'in' ? 0.12 : 0) });
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    if (!box || root.classList.contains('run-open') || !(isM() ? onScreen : hero.classList.contains('on'))) return;
    clock += dt;
    if (state === 'in') {
      t += dt;
      const u = clamp(t / 1.15), nx = home + (-h * 1.2 - home) * (1 - u) * (1 - u);
      ph += Math.min(0.08, Math.max(dt * CADENCE / 2, (nx - x) / (2 * STEP * 1.2 * h)));
      slide += (nx - x) * 0; x = nx;
      if (!el.classList.contains('in')) uncover(x);
      if (u >= 1) { state = 'jog'; clock = 0; uncover(null); el.classList.add('in'); }
    } else if (state === 'jog') {
      speed = chase(speed, hot ? 2 : 1, dt, 9);
      ph += dt * CADENCE / 2 * (1 + (speed - 1) * 0.55);
      slide += dt * STEP * h * CADENCE * speed;
    }
    draw(dt);
  }
  const start = () => { size(); state = 'in'; t = 0; x = -h * 1.2; runner.reset(); };

  el.addEventListener('pointerenter', () => { hot = true; });
  el.addEventListener('pointerleave', () => { hot = false; });
  el.addEventListener('focus', () => { hot = el.matches(':focus-visible'); });
  el.addEventListener('blur', () => { hot = false; });
  el.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (still || !box) { onGo(); return; }
    size(); uncover(null); el.classList.add('in');
    const at = { x: box.left + x, y: box.top + base, h, ph, runner };
    runner.shift(box.left, box.top);
    state = 'gone'; hot = false; draw(0);
    onGo(at);
  });
  addEventListener('resize', size);
  new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; }).observe(el);

  // measure once the type has loaded, but don't wait on it for long
  Promise.race([document.fonts.ready, new Promise((k) => setTimeout(k, 1500))]).then(() => {
    size();
    if (still) { state = 'jog'; ph = 0.86; x = home; el.classList.add('in'); draw(0.016); return; }
    start(); last = performance.now(); requestAnimationFrame(frame);
  });

  return { back() { el.focus({ preventScroll: true }); if (!still) start(); } };
}
