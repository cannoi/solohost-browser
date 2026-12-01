'use strict';
/**
 * Real-Chromium layout test (v11.2.1): the AI chat input must live in the SAME window as the
 * address bar, tab strip and page — docked, not a pop-up that covers/dims them.
 * Skips (exit 0) when Playwright/Chromium is unavailable.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
let pw;
try { pw = require('playwright'); } catch (_) { try { pw = require('playwright-core'); } catch (e) { console.log('e2e-ai-dock: SKIPPED (playwright not installed)'); process.exit(0); } }
const PUB = path.join(__dirname, '../public');

(async () => {
  let browser;
  try { browser = await pw.chromium.launch({ headless: true }); } catch (e) { console.log('e2e-ai-dock: SKIPPED (chromium unavailable)'); process.exit(0); }
  const out = [];
  for (const [name, w, h] of [['desktop', 1280, 800], ['laptop', 1000, 700], ['phone', 390, 800]]) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    await page.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.hostname !== 'app.test') return r.abort();
      const f = path.join(PUB, u.pathname === '/' ? 'index.html' : u.pathname);
      if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ path: f });
      return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    await page.goto('http://app.test/');
    await page.waitForTimeout(1200);
    await page.evaluate(() => { const s = document.getElementById('splash-screen'); if (s) s.remove(); });
    const q = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
    const closedViewport = await q('#viewport');
    await page.click('#aiFab');
    await page.waitForTimeout(400);
    assert.ok(await page.evaluate(() => document.body.classList.contains('ai-open')), name + ': body.ai-open');
    const vp = await q('#viewport'), chat = await q('#chatInput'), omni = await q('#url-input'), tabs = await q('#tab-strip'), panel = await q('#aiPanel');
    // 1) address bar and tab strip are NOT covered and NOT dimmed
    const hit = await page.evaluate(() => {
      const at = (sel) => { const e = document.querySelector(sel); const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + Math.min(20, r.width / 2), r.top + r.height / 2); return !!t && (t === e || e.contains(t) || t.closest(sel) === e); };
      return { omni: at('#url-input'), tabs: at('#tab-strip .browser-tab') || at('#tab-strip') };
    });
    assert.ok(hit.omni, name + ': address bar is covered by the AI window');
    assert.ok(hit.tabs, name + ': tab strip is covered by the AI window');
    const bg = await page.evaluate(() => getComputedStyle(document.getElementById('aiOverlay')).backgroundColor);
    assert.ok(/rgba\(0, 0, 0, 0\)|transparent/.test(bg), name + ': dimming backdrop must be gone, got ' + bg);
    // 2) chat input is inside the window and does not overlap the page area (same layout, side/bottom pane)
    assert.ok(chat.l >= 0 && chat.r <= w && chat.t >= 0 && chat.b <= h, name + ': chat input off-screen');
    const overlap = !(chat.r <= vp.l || chat.l >= vp.r || chat.b <= vp.t || chat.t >= vp.b);
    assert.ok(!overlap, name + ': chat input overlaps the page content');
    // 3) the page area shrank to make room (shared layout) but is still usable
    assert.ok(vp.w * vp.h < closedViewport.w * closedViewport.h, name + ': page area did not make room for the dock');
    assert.ok(vp.w >= 300 && vp.h >= 160, name + ': page area too small ' + Math.round(vp.w) + 'x' + Math.round(vp.h));
    // 4) address bar still works while the chat is open
    await page.click('#url-input');
    await page.keyboard.type('example.com');
    assert.strictEqual(await page.inputValue('#url-input'), 'example.com');
    // 5) closing restores the full layout
    await page.click('#aiClose');
    await page.waitForTimeout(300);
    const back = await q('#viewport');
    assert.ok(!(await page.evaluate(() => document.body.classList.contains('ai-open'))), name + ': ai-open removed');
    assert.ok(Math.abs(back.w - closedViewport.w) < 2 && Math.abs(back.h - closedViewport.h) < 2, name + ': layout not restored');
    out.push(`${name}: page ${Math.round(vp.w)}x${Math.round(vp.h)}, chat input at (${Math.round(chat.l)},${Math.round(chat.t)})`);
    if (process.env.SHOTS) { await page.click('#aiFab'); await page.waitForTimeout(300); await page.screenshot({ path: `/tmp/dock-${name}.png` }); }
  }
  await browser.close();
  console.log('e2e-ai-dock: OK — ' + out.join(' | '));
})().catch((e) => { console.error(e); process.exit(1); });
