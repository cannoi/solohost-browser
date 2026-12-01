'use strict';
/**
 * Real-Chromium E2E for the Live client (v11.2.0): coordinate accuracy under zoom + letterbox,
 * touch disabled, virtual mouse pad, buttons, IME/Unicode text, keys, first-run tour in 8 languages.
 * Skips (exit 0, clearly printed) when Playwright/Chromium is not installed.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
let pw;
try { pw = require('playwright'); } catch (_) { try { pw = require('playwright-core'); } catch (e) { console.log('e2e-live-tools: SKIPPED (playwright not installed)'); process.exit(0); } }
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

(async () => {
  let browser;
  try { browser = await pw.chromium.launch({ headless: true }); } catch (e) { console.log('e2e-live-tools: SKIPPED (chromium unavailable: ' + String(e.message).split('\n')[0] + ')'); process.exit(0); }
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 800 } })).newPage();
  await page.route('http://live.test/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body style="margin:0"><div id="stage" style="position:relative;width:900px;height:600px"><div id="live-overlay" class="live-overlay"><canvas id="live-canvas" class="live-canvas" width="1280" height="800" tabindex="0"></canvas></div></div></body></html>' }));
  await page.goto('http://live.test/');
  await page.addStyleTag({ content: read('public/style.css') });
  await page.addScriptTag({ content: read('public/i18n.js') });
  await page.addScriptTag({ content: read('public/live-view.js') });
  await page.addScriptTag({ content: read('public/live-tools.js') });
  await page.evaluate(() => {
    window.sent = [];
    const canvas = document.getElementById('live-canvas');
    const lv = new SoloHostLiveView({ canvas, sessionId: 's', token: 't' });
    lv.send = function (m) { window.sent.push(m); return true; };
    lv._pageW = 1280; lv._pageH = 800;
    lv._bindInput();
    window.lv = lv;
    localStorage.setItem('solohost.live.tour.v1', '1'); // skip tour for the interaction tests
    window.tools = new SoloLiveTools.LiveTools({ liveView: lv, overlay: document.getElementById('live-overlay'), canvas, t: (k) => SoloI18n.t(k) });
  });
  const clear = () => page.evaluate(() => { window.sent.length = 0; window.lv._lastMoveSent = 0; });
  const sent = () => page.evaluate(() => window.sent.slice());

  // --- 1) coordinate accuracy at several zoom levels + pans (real layout, CSS transform, letterbox)
  let checked = 0;
  for (const z of [1, 1.5, 2, 2.5]) {
    for (const panFrac of [0, 0.5, 1]) {
      await page.evaluate(([zz, pf]) => { const t = window.tools; t.tx = 0; t.ty = 0; t.setZoom(zz); const o = document.getElementById('live-overlay').getBoundingClientRect(); const p = SoloLiveTools.math.clampPan(zz, -(o.width * zz - o.width) * pf, -(o.height * zz - o.height) * pf * 0.6, o.width, o.height); t.tx = p.tx; t.ty = p.ty; t._applyZoom(true); }, [z, panFrac]);
      await page.waitForTimeout(60);
      for (const target of [{ x: 640, y: 400 }, { x: 300, y: 220 }, { x: 1000, y: 650 }, { x: 150, y: 120 }, { x: 1150, y: 300 }]) {
        const pos = await page.evaluate((t) => {
          const r = document.getElementById('live-canvas').getBoundingClientRect();
          const s = Math.min(r.width / 1280, r.height / 800), cw = 1280 * s, ch = 800 * s;
          const x = r.left + (r.width - cw) / 2 + (t.x / 1280) * cw, y = r.top + (r.height - ch) / 2 + (t.y / 800) * ch;
          const hit = document.elementFromPoint(x, y);
          return { x, y, onCanvas: !!hit && hit.id === 'live-canvas' };
        }, target);
        if (!pos.onCanvas) continue; // outside the visible stage or covered by a control at this zoom/pan
        await clear();
        await page.mouse.move(pos.x, pos.y);
        await page.mouse.down(); await page.mouse.up();
        const down = (await sent()).find((m) => m.eventType === 'mousePressed');
        assert.ok(down, 'no mousePressed at zoom ' + z);
        assert.ok(Math.abs(down.x - target.x) <= 2 && Math.abs(down.y - target.y) <= 2, `zoom ${z} pan ${panFrac}: wanted ${target.x},${target.y} got ${down.x},${down.y}`);
        checked++;
      }
    }
  }
  assert.ok(checked >= 15, 'too few accuracy points checked: ' + checked);
  await page.evaluate(() => { window.tools.tx = 0; window.tools.ty = 0; window.tools.setZoom(1); });

  // --- 1b) desktop mouse is absolute-positioned and clicks at the pointer
  const desktopPoint = await page.evaluate(() => {
    const r = document.getElementById('live-canvas').getBoundingClientRect();
    return { x: r.left + r.width * 0.28, y: r.top + (r.height - 562.5) / 2 + 562.5 * 0.32 };
  });
  await clear();
  await page.mouse.move(desktopPoint.x, desktopPoint.y);
  const desktopMove = (await sent()).filter(m => m.eventType === 'mouseMoved').pop();
  assert.ok(desktopMove, 'desktop hover sends mouseMoved');
  assert.ok(Math.abs(desktopMove.x - 358) <= 4 && Math.abs(desktopMove.y - 256) <= 4,
    'desktop mouse maps absolute pointer coordinates');
  await clear();
  await page.mouse.down(); await page.mouse.up();
  const desktopClick = await sent();
  assert.ok(desktopClick.some(m => m.eventType === 'mousePressed' && m.button === 'left'),
    'desktop mouse click sends mousePressed');
  assert.ok(desktopClick.some(m => m.eventType === 'mouseReleased' && m.button === 'left'),
    'desktop mouse click sends mouseReleased');
  assert.notStrictEqual(await page.evaluate(() => document.activeElement && document.activeElement.id), 'live-ime-input',
    'normal web click must not focus the hidden IME or trigger the device keyboard');

  // --- 2) direct touch is ignored; mouse/pen still work
  await clear();
  await page.evaluate(() => {
    const c = document.getElementById('live-canvas');
    c.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', clientX: 200, clientY: 200, bubbles: true, button: 0, buttons: 1 }));
    c.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', clientX: 200, clientY: 200, bubbles: true, button: 0 }));
  });
  assert.strictEqual((await sent()).length, 0, 'touch must not send input');

  // --- 3) virtual mouse pad: slide moves cursor, tap = left click
  const padBox = await page.locator('.lt-pad').boundingBox();
  const cx = padBox.x + padBox.width / 2, cy = padBox.y + padBox.height / 2;
  const before = await page.evaluate(() => ({ fx: window.tools.fx, fy: window.tools.fy }));
  await clear();
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 60, cy + 20, { steps: 4 }); await page.mouse.up();
  const after = await page.evaluate(() => ({ fx: window.tools.fx, fy: window.tools.fy }));
  assert.ok(after.fx > before.fx && after.fy > before.fy, 'pad slide must move the virtual cursor');
  assert.ok((await sent()).some((m) => m.eventType === 'mouseMoved'), 'pad slide sends mouseMoved');
  assert.ok(!(await sent()).some((m) => m.eventType === 'mousePressed'), 'a slide is not a click');
  await clear();
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.up();
  const tap = await sent();
  assert.ok(tap.some((m) => m.eventType === 'mousePressed' && m.button === 'left') && tap.some((m) => m.eventType === 'mouseReleased'), 'tap = left click');

  // --- 4) buttons: right, double, scroll, drag toggle
  await clear(); await page.click('[data-act="right"]');
  assert.ok((await sent()).some((m) => m.eventType === 'mousePressed' && m.button === 'right' && m.buttons === 2), 'right click');
  await clear(); await page.click('[data-act="double"]');
  assert.ok((await sent()).filter((m) => m.eventType === 'mousePressed').map((m) => m.clickCount).join() === '1,2', 'double click');
  await clear(); await page.click('[data-act="down"]');
  assert.ok((await sent()).some((m) => m.type === 'wheel' && m.deltaY > 0), 'scroll down');
  await clear(); await page.click('[data-act="drag"]'); await page.click('[data-act="drag"]');
  const dr = await sent(); assert.ok(dr[0].eventType === 'mousePressed' && dr[dr.length - 1].eventType === 'mouseReleased', 'drag toggle press/release');

  // --- 5) keyboard box: Unicode / IME text sent whole; function keys; select-all
  await page.click('[data-act="kbd"]');
  await page.fill('.lt-input', 'xin chào tiếng Việt 你好 नमस्ते مرحبا');
  await clear(); await page.click('.lt-send');
  const txt = (await sent()).find((m) => m.type === 'insertText');
  assert.strictEqual(txt.text, 'xin chào tiếng Việt 你好 नमस्ते مرحبا');
  assert.strictEqual(await page.inputValue('.lt-input'), '', 'box cleared after send');
  await clear(); await page.click('.lt-key[data-key="Enter"]'); await page.click('.lt-key[data-key="Backspace"]'); await page.click('.lt-key[data-combo="a"]');
  const keys = await sent();
  assert.ok(keys.some((m) => m.key === 'Enter' && m.eventType === 'keyDown' && m.keyCode === 13), 'Enter');
  assert.ok(keys.some((m) => m.key === 'Backspace' && m.eventType === 'keyUp'), 'Backspace up');
  assert.ok(keys.some((m) => m.key === 'a' && m.modifiers === 2), 'Ctrl+A');

  // --- 6) agent lock: tools send nothing
  await page.evaluate(() => document.body.classList.add('agent-live-lock'));
  await clear(); await page.click('[data-act="right"]', { force: true });
  assert.strictEqual((await sent()).length, 0, 'locked while agent works');
  await page.evaluate(() => document.body.classList.remove('agent-live-lock'));

  // --- 7) first-run tour appears in every UI language (and RTL for Arabic)
  const langs = ['en', 'vi', 'zh', 'es', 'fr', 'pt', 'hi', 'ar'];
  const seen = {};
  for (const l of langs) {
    const r = await page.evaluate((lang) => {
      localStorage.removeItem('solohost.live.tour.v1');
      SoloI18n.setLang(lang);
      window.tools.destroy();
      window.tools = new SoloLiveTools.LiveTools({ liveView: window.lv, overlay: document.getElementById('live-overlay'), canvas: document.getElementById('live-canvas'), t: (k) => SoloI18n.t(k) });
      const card = document.querySelector('.lt-tour-card');
      return card ? { h: card.querySelector('h3').textContent, p: card.querySelector('p').textContent, dir: document.querySelector('.lt-tour').getAttribute('dir'), next: card.querySelector('.lt-primary').textContent } : null;
    }, l);
    assert.ok(r, 'tour missing for ' + l);
    seen[l] = r;
  }
  for (const l of langs.slice(1)) assert.notStrictEqual(seen[l].p, seen.en.p, l + ' tour not translated');
  assert.strictEqual(seen.ar.dir, 'rtl');
  assert.strictEqual(seen.en.dir, 'ltr');
  await browser.close();
  console.log('e2e-live-tools: OK (real Chromium) — ' + checked + ' click points ≤2px at zoom 1/1.5/2/2.5 with pans, touch off, pad, buttons, Unicode text, keys, lock, tour ×8 languages');
})().catch((e) => { console.error(e); process.exit(1); });
