'use strict';
/**
 * Real-Chromium test (v11.2.2) with CLASSIC scrollbars enabled (like desktop Chrome/Windows):
 * the address-bar row must not own a scrollbar and everything must fit — so address bar, tabs and page
 * read as ONE window. Skips (exit 0) when Playwright/Chromium is unavailable.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
let pw;
try { pw = require('playwright'); } catch (_) { try { pw = require('playwright-core'); } catch (e) { console.log('e2e-one-frame: SKIPPED (playwright not installed)'); process.exit(0); } }
const PUB = path.join(__dirname, '../public');

(async () => {
  let browser;
  try { browser = await pw.chromium.launch({ headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] }); } catch (e) { console.log('e2e-one-frame: SKIPPED (chromium unavailable)'); process.exit(0); }
  const rows = [];
  for (const [w, h] of [[320, 560], [345, 430], [390, 760], [420, 760], [600, 700], [1280, 800]]) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    await page.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.hostname !== 'app.test') return r.abort();
      const f = path.join(PUB, u.pathname === '/' ? 'index.html' : u.pathname);
      if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ path: f });
      return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    });
    await page.goto('http://app.test/');
    await page.waitForTimeout(1000);
    await page.evaluate(() => { const s = document.getElementById('splash-screen'); if (s) s.remove(); });
    const m = await page.evaluate(() => {
      const hd = document.querySelector('.chrome-top');
      const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, w: b.width, vis: getComputedStyle(e).display !== 'none' }; };
      const btns = ['#btn-new-tab', '#btn-live-mode', '#btn-lang-toolbar', '#btn-menu'].map(r);
      return {
        headerOverflowX: getComputedStyle(hd).overflowX,
        headerScrollbarH: hd.offsetHeight - hd.clientHeight - parseFloat(getComputedStyle(hd).borderTopWidth) - parseFloat(getComputedStyle(hd).borderBottomWidth),
        headerFits: hd.scrollWidth <= hd.clientWidth + 1,
        docFits: document.documentElement.scrollWidth <= innerWidth,
        omniW: r('.omnibox').w,
        btns,
        vw: innerWidth
      };
    });
    assert.notStrictEqual(m.headerOverflowX, 'auto', w + 'px: header must not be a scroll container');
    assert.ok(m.headerScrollbarH <= 1, w + 'px: header shows its own scrollbar (' + m.headerScrollbarH + 'px)');
    assert.ok(m.headerFits, w + 'px: header content overflows');
    assert.ok(m.docFits, w + 'px: page scrolls horizontally');
    assert.ok(m.omniW >= 90, w + 'px: address bar too small (' + Math.round(m.omniW) + 'px)');
    for (const b of m.btns) assert.ok(b && b.vis && b.r <= m.vw + 0.5 && b.l >= 0, w + 'px: an action button is cut off');
    // language dropdown must be fully visible (was clipped by the old scrolling header)
    await page.click('#btn-lang-toolbar');
    const dd = await page.evaluate(() => { const l = document.getElementById('lang-dropdown-list'); const b = l.getBoundingClientRect(); const mid = document.elementFromPoint(b.left + b.width / 2, b.top + 20); return { l: b.left, r: b.right, t: b.top, b: b.bottom, hit: !!mid && !!mid.closest('#lang-dropdown-list'), vw: innerWidth, vh: innerHeight }; });
    assert.ok(dd.hit && dd.l >= -0.5 && dd.r <= dd.vw + 0.5, w + 'px: language list clipped/covered ' + JSON.stringify(dd));
    await page.keyboard.press('Escape');
    // every scroll container inside the page frame uses a thin scrollbar (no chunky system bars)
    const chunky = await page.evaluate(() => [...document.querySelectorAll('#viewport, #viewport *')].filter((e) => { const cs = getComputedStyle(e); return cs.display !== 'none' && (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && e.offsetWidth - e.clientWidth > 12; }).map((e) => e.id || e.className));
    assert.deepStrictEqual(chunky, [], w + 'px: chunky scrollbars in the page frame');
    rows.push(`${w}px omnibox=${Math.round(m.omniW)}`);
    if (process.env.SHOTS && w === 345) await page.screenshot({ path: '/tmp/oneframe-345.png' });
  }
  await browser.close();
  console.log('e2e-one-frame: OK — ' + rows.join(' | '));
})().catch((e) => { console.error(e.message || e); process.exit(1); });
