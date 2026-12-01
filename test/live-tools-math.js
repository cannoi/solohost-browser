'use strict';
const assert = require('assert');
const { math } = require('../public/live-tools.js');

// letterbox: 1280x800 page in a 1000x1000 box -> 1000x625 centred (y offset 187.5)
const c = math.containRect(1000, 1000, 1280, 800);
assert.ok(Math.abs(c.w - 1000) < 1e-6 && Math.abs(c.h - 625) < 1e-6 && Math.abs(c.y - 187.5) < 1e-6);

// clientToFrac → fracToPage at a known point must hit the same page pixel for every zoom level / pan.
const PAGE = { w: 1280, h: 800 };
const target = { x: 640, y: 400 }; // page centre
for (const z of [1, 1.25, 1.5, 2, 2.5, 3]) {
  const W = 1000, H = 700;                       // overlay box
  const pan = math.clampPan(z, -(W * z - W) * 0.4, -(H * z - H) * 0.7, W, H);
  // transformed canvas rect as the browser would report it
  const box = { left: 20 + pan.tx, top: 50 + pan.ty, width: W * z, height: H * z };
  const cr = math.containRect(box.width, box.height, PAGE.w, PAGE.h);
  const cx = box.left + cr.x + (target.x / PAGE.w) * cr.w;
  const cy = box.top + cr.y + (target.y / PAGE.h) * cr.h;
  const f = math.clientToFrac(cx, cy, box, PAGE.w, PAGE.h);
  const p = math.fracToPage(f.fx, f.fy, PAGE.w, PAGE.h, 0, 0);
  assert.ok(Math.abs(p.x - target.x) <= 2 && Math.abs(p.y - target.y) <= 2, `zoom ${z}: got ${p.x},${p.y}`);
}

// clamp outside letterbox bars
const out = math.clientToFrac(5, 5, { left: 0, top: 0, width: 1000, height: 1000 }, 1280, 800);
assert.strictEqual(out.inside, false);
assert.ok(out.fy === 0 && out.fx > 0 && out.fx < 0.01, "clamped to the top edge of the picture");

// pan: clamped inside scaled canvas; z<=1 resets
assert.deepStrictEqual(math.clampPan(1, 50, 50, 800, 600), { tx: 0, ty: 0 });
assert.deepStrictEqual(math.clampPan(2, 100, 100, 800, 600), { tx: 0, ty: 0 });
assert.deepStrictEqual(math.clampPan(2, -5000, -5000, 800, 600), { tx: -800, ty: -600 });

// cursor at the far right while zoomed → pan follows so cursor stays visible
const k = math.panToKeep(2, 0, 0, 0.95, 0.5, 800, 600, 0.15);
const sx = 0.95 * 800 * 2 + k.tx;
assert.ok(sx <= 800 && sx >= 0 && k.tx === -800, 'cursor visible at the far edge, sx=' + sx);

// pad: finer when zoomed
const a = math.padDelta(50, 0, 1000, 800, 1, 2);
const b = math.padDelta(50, 0, 1000, 800, 2.5, 2);
assert.ok(b.dfx < a.dfx && a.dfx > 0);

// key table is complete for the on-screen row
for (const n of ['Escape', 'Tab', 'Enter', 'Backspace', 'Delete', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'Home', 'End']) assert.ok(math.KEYS[n] && math.KEYS[n].keyCode, n);

console.log('live-tools-math: OK (zoom 1..3 click accuracy ≤2px, letterbox, pan follow)');
