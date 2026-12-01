'use strict';
/**
 * SoloHost perf bench (v11.2.0)
 *  A) Scheduler benchmark (pure Node, always runs): legacy wave-based DAG vs event-driven runDag.
 *  B) Browser benchmark (only when Playwright + Chromium are installed): tab open / goto / settle timings.
 * Output: docs/perf-bench-latest.json + Markdown table on stdout.
 * Usage: node scripts/perf-bench.js [--url https://example.com] [--runs 5]
 */
const fs = require('fs');
const path = require('path');
const { runDag } = require('../lib/agent-runner');
const governor = require('../lib/resource-governor');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const args = process.argv.slice(2);
const argv = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };

// Legacy implementation (v11.1.x): runs ready jobs in "waves"; each wave waits for its slowest job.
async function legacyWaveDag(defs, exec, concurrency) {
  const st = {}; defs.forEach((j) => { st[j.id] = 'pending'; });
  const ready = () => defs.filter((j) => st[j.id] === 'pending' && (j.depends_on || []).every((d) => st[d] && st[d] !== 'pending' && st[d] !== 'running'));
  while (Object.values(st).some((s) => s === 'pending' || s === 'running')) {
    const batch = ready().slice(0, concurrency);
    if (!batch.length) break;
    await Promise.all(batch.map(async (j) => { st[j.id] = 'running'; try { await exec(j); } catch (_) {} st[j.id] = 'done'; }));
  }
}

async function schedulerBench() {
  // 12 jobs interleaved slow/fast (page loads ~600 ms vs quick reads ~80 ms), 3 workers.
  // Wave scheduling makes every wave wait for its slowest job; event-driven refills slots immediately.
  const dur = { s1: 600, s2: 550, s3: 620 };
  const order = ['s1', 'f1', 'f2', 's2', 'f3', 'f4', 's3', 'f5', 'f6', 'f7', 'f8', 'f9'];
  const defs = order.map((id) => ({ id, depends_on: [] }));
  const exec = async (j) => { await sleep(dur[j.id] || 80); };
  const conc = 3;
  let t = Date.now(); await legacyWaveDag(defs, exec, conc); const legacy = Date.now() - t;
  t = Date.now(); await runDag(defs, exec, { concurrency: conc }); const event = Date.now() - t;
  return { jobs: defs.length, concurrency: conc, legacy_wave_ms: legacy, event_driven_ms: event, improvement_pct: Math.round((1 - event / legacy) * 100) };
}

async function browserBench() {
  let pw;
  try { pw = require('playwright'); } catch (_) { try { pw = require('playwright-core'); } catch (e) { return { skipped: 'playwright not installed' }; } }
  let browser;
  try { browser = await pw.chromium.launch({ headless: true }); } catch (e) { return { skipped: 'chromium not available: ' + String(e.message).split('\n')[0] }; }
  const url = argv('--url', 'https://example.com');
  const runs = Math.max(1, Number(argv('--runs', 5)));
  const out = { url, runs, tab_open_ms: [], goto_dcl_ms: [], parallel4_ms: null, serial4_ms: null };
  try {
    for (let i = 0; i < runs; i++) {
      let t = Date.now(); const ctx = await browser.newContext(); const page = await ctx.newPage(); out.tab_open_ms.push(Date.now() - t);
      t = Date.now(); await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {}); out.goto_dcl_ms.push(Date.now() - t);
      await ctx.close();
    }
    const one = async () => { const c = await browser.newContext(); const p = await c.newPage(); await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {}); await c.close(); };
    let t = Date.now(); for (let i = 0; i < 4; i++) await one(); out.serial4_ms = Date.now() - t;
    t = Date.now(); await Promise.all([one(), one(), one(), one()]); out.parallel4_ms = Date.now() - t;
  } finally { await browser.close().catch(() => {}); }
  const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  out.tab_open_p50 = med(out.tab_open_ms); out.goto_p50 = med(out.goto_dcl_ms);
  return out;
}

(async () => {
  const result = { at: new Date().toISOString(), machine: governor.snapshot() };
  result.scheduler = await schedulerBench();
  result.browser = await browserBench();
  const f = path.join(__dirname, '../docs/perf-bench-latest.json');
  try { fs.writeFileSync(f, JSON.stringify(result, null, 2)); } catch (_) {}
  const s = result.scheduler;
  console.log('| Benchmark | Before (wave) | After (event-driven) | Gain |\n|---|---|---|---|');
  console.log(`| DAG ${s.jobs} jobs, concurrency ${s.concurrency} | ${s.legacy_wave_ms} ms | ${s.event_driven_ms} ms | ${s.improvement_pct}% |`);
  console.log(result.browser.skipped ? '\nBrowser bench: SKIPPED — ' + result.browser.skipped : '\nBrowser bench: tab_open p50 ' + result.browser.tab_open_p50 + ' ms, goto p50 ' + result.browser.goto_p50 + ' ms, 4 pages serial ' + result.browser.serial4_ms + ' ms vs parallel ' + result.browser.parallel4_ms + ' ms');
})();
