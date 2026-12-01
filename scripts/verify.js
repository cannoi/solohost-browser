'use strict';
/**
 * SoloHost Browser — verify gate (v11.1.0)
 * 1) node --check on all JS under lib/ and public/ and root
 * 2) require() every lib module
 * 3) run a subset of critical unit tests that do not need Chromium
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
let failed = 0;
const results = [];

function ok(msg) { results.push({ ok: true, msg }); console.log('  ✓', msg); }
function fail(msg, err) {
  failed++;
  results.push({ ok: false, msg, err: String(err && err.message || err).slice(0, 200) });
  console.error('  ✗', msg, err && err.message ? err.message.slice(0, 120) : err);
}

function walkJs(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walkJs(p, acc);
    else if (name.endsWith('.js')) acc.push(p);
  }
  return acc;
}


console.log("=== 0) Critical file size guard ===");
(function () {
  const crit = ["server-app.js", "server.js", "lib/browser-agent.js", "lib/engine/playwright-engine.js", "public/app.js", "public/i18n.js"];
  for (const rel of crit) {
    const fp = path.join(ROOT, rel);
    if (!fs.existsSync(fp)) { fail("missing " + rel); continue; }
    const sz = fs.statSync(fp).size;
    if (sz < 100) fail("empty/tiny " + rel + " size=" + sz);
    else ok(rel + " size=" + sz);
  }
})();

console.log('=== 1) Syntax check (node --check) ===');
const jsFiles = walkJs(path.join(ROOT, 'lib'))
  .concat(walkJs(path.join(ROOT, 'public')))
  .concat(walkJs(path.join(ROOT, 'scripts')))
  .concat(['server.js', 'package.json'].filter((f) => fs.existsSync(path.join(ROOT, f))).map((f) => path.join(ROOT, f)).filter((f) => f.endsWith('.js')));
for (const f of jsFiles) {
  try {
    execSync(`node --check "${f}"`, { stdio: 'pipe' });
    // ok(path.relative(ROOT, f));
  } catch (e) {
    fail('syntax ' + path.relative(ROOT, f), e);
  }
}
if (failed === 0) ok(`syntax OK (${jsFiles.length} files)`);

console.log('\n=== 2) Require critical modules ===');
const critical = [
  './lib/agent-intent',
  './lib/intent/classify',
  './lib/wait-stable',
  './lib/resource-governor',
  './lib/intent/llm-router',
  './lib/intent/route-handlers',
  './lib/agent-runner',
  './lib/engine/static-crawler',
  './lib/browser-agent',
  './lib/engine/live-stream',
  './lib/agent-actions',
  './lib/backend-agent',
  './lib/agent-quality-gate',
  './lib/config',
  './server-app',
];
for (const m of critical) {
  try {
    require(path.join(ROOT, m));
    ok('require ' + m);
  } catch (e) {
    fail('require ' + m, e);
  }
}

console.log('\n=== 3) Intent multilang smoke ===');
try {
  const { classifyIntent, detectLanguage } = require(path.join(ROOT, 'lib/agent-intent'));
  const cases = [
    ['hello', 'CHAT'],
    ['mở https://example.com', 'QUICK_LOOKUP'],
    ['so sánh giá iPhone ở Shopee và Lazada', 'TASK'],
    ['こんにちは', 'CHAT'],
    ['abrir https://google.com', 'QUICK_LOOKUP'],
    ['compare prices of Pixel 9', 'TASK'],
    ['', 'CHAT'],
  ];
  let pass = 0;
  for (const [text, expect] of cases) {
    const r = classifyIntent(text);
    if (r.kind === expect) pass++;
    else fail(`intent "${text.slice(0,40)}" expected ${expect} got ${r.kind}`);
  }
  if (pass === cases.length) ok(`intent smoke ${pass}/${cases.length}`);
  // fuzz: never throw
  for (const bad of [null, undefined, 123, {}, [], 'a'.repeat(15000), '🔥🔥🔥', '\u0000']) {
    try { classifyIntent(bad); } catch (e) { fail('fuzz throw', e); }
  }
  ok('intent fuzz no-throw');
} catch (e) {
  fail('intent suite', e);
}

console.log('\n=== 4) Static assets & data ===');
(function () {
  // every <script src> in index.html must exist (catches a missing live-tools.js etc.)
  const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script[^>]+src="\/([^"?#]+)"/g)].map((m) => m[1]);
  const missing = srcs.filter((f) => !fs.existsSync(path.join(ROOT, 'public', f)) || fs.statSync(path.join(ROOT, 'public', f)).size < 50);
  if (missing.length) fail('index.html references missing/empty scripts: ' + missing.join(', ')); else ok('index.html scripts present (' + srcs.length + ')');
  for (const f of ['lib/intent/verbs.json', 'lib/intent/langid.json', 'public/locales/en.json', 'public/locales/vi.json', 'public/locales/ar.json']) {
    try { JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); ok('json ' + f); } catch (e) { fail('json ' + f, e); }
  }
  // every test listed in package.json must exist
  const pkg = require(path.join(ROOT, 'package.json'));
  const tests = String(pkg.scripts.test || '').split('&&').map((x) => x.trim().replace(/^node /, '')).filter(Boolean);
  const gone = tests.filter((t) => !fs.existsSync(path.join(ROOT, t)));
  if (gone.length) fail('npm test references missing files: ' + gone.join(', ')); else ok('npm test files exist (' + tests.length + ')');
})();

console.log('\n=== 5) Fast unit suites (no server needed) ===');
for (const t of ['test/scheduler-event-driven.js', 'test/live-tools-math.js', 'test/i18n-parity.js', 'test/intent-golden.js', 'test/intent-llm.js', 'test/intent-natural.js', 'test/intent-route.js']) {
  try { execSync('node ' + t, { cwd: ROOT, stdio: 'pipe', timeout: 60000 }); ok(t); } catch (e) { fail(t, e.stderr && e.stderr.toString() || e); }
}
// Real-Chromium E2E (Live tools + docked AI layout) run only when Playwright + Chromium exist (print SKIPPED otherwise)
for (const t of ['test/e2e-live-tools.js', 'test/e2e-ai-dock.js', 'test/e2e-one-frame.js']) {
  try {
    const out = execSync('node ' + t, { cwd: ROOT, stdio: 'pipe', timeout: 120000 }).toString().trim();
    ok(/SKIPPED/.test(out) ? out : t + ' passed in Chromium');
  } catch (e) { fail(t, e.stderr && e.stderr.toString() || e); }
}

console.log('\n=== Summary ===');
console.log(failed === 0 ? 'VERIFY PASSED' : `VERIFY FAILED (${failed} errors)`);
process.exit(failed === 0 ? 0 : 1);
