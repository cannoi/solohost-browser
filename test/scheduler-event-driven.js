'use strict';
const assert = require('assert');
const { runDag, runParallel, createJob } = require('../lib/agent-runner');
const governor = require('../lib/resource-governor');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // 1) Event-driven: slow job A must NOT hold back C (which only depends on fast B).
  const order = [];
  const defs = [
    { id: 'A', depends_on: [] }, { id: 'B', depends_on: [] },
    { id: 'C', depends_on: ['B'] }, { id: 'D', depends_on: ['A'] }
  ];
  const dur = { A: 400, B: 40, C: 40, D: 10 };
  const t0 = Date.now();
  const res = await runDag(defs, async (j) => { await sleep(dur[j.id]); order.push(j.id + '@' + (Date.now() - t0)); return j.id; }, { concurrency: 2 });
  const cAt = Number(order.find((x) => x.startsWith('C@')).split('@')[1]);
  assert.ok(cAt < 250, 'C must finish before slow A finishes (got ' + cAt + 'ms): ' + order.join(','));
  assert.deepStrictEqual(Object.values(res.jobStates).map((s) => s.status), ['succeeded', 'succeeded', 'succeeded', 'succeeded']);

  // 2) Concurrency cap respected
  let cur = 0, peak = 0;
  await runDag(Array.from({ length: 8 }, (_, i) => ({ id: 'j' + i })), async () => { cur++; peak = Math.max(peak, cur); await sleep(20); cur--; }, { concurrency: 3 });
  assert.ok(peak <= 3 && peak >= 2, 'peak=' + peak);

  // 3) Failed dependency unblocks dependants; unknown/cyclic deps are skipped, never hang
  const r3 = await runDag([
    { id: 'x', depends_on: [] }, { id: 'y', depends_on: ['x'] },
    { id: 'z', depends_on: ['nope'] }, { id: 'c1', depends_on: ['c2'] }, { id: 'c2', depends_on: ['c1'] }
  ], async (j) => { if (j.id === 'x') throw new Error('boom'); return 1; }, { concurrency: 2 });
  assert.strictEqual(r3.jobStates.x.status, 'failed');
  assert.strictEqual(r3.jobStates.y.status, 'succeeded');
  assert.strictEqual(r3.jobStates.z.status, 'skipped');
  assert.strictEqual(r3.jobStates.c1.status, 'skipped');

  // 4) Empty input resolves
  const r4 = await runDag([], async () => 1);
  assert.deepStrictEqual(r4.jobStates, {});

  // 5) runParallel: pull-based pool (no wave blocking) + timeout isolation
  const jobs = [createJob('s', 's', () => sleep(300)), createJob('f1', 'f1', () => sleep(20)), createJob('f2', 'f2', () => sleep(20)), createJob('f3', 'f3', () => sleep(20))];
  const t1 = Date.now();
  const p = await runParallel(jobs, { concurrency: 2, timeoutMs: 1000 });
  assert.strictEqual(p.summary.ok, 4);
  assert.ok(Date.now() - t1 < 450, 'pool should finish ~300ms, took ' + (Date.now() - t1));

  // 6) Governor bounds + env override
  const n = governor.recommend({ min: 1, max: 8 });
  assert.ok(n >= 1 && n <= 8);
  process.env.SOLOHOST_AGENT_CONCURRENCY = '5';
  assert.strictEqual(governor.recommend({ max: 8 }), 5);
  delete process.env.SOLOHOST_AGENT_CONCURRENCY;
  console.log('scheduler-event-driven: OK (peak=' + peak + ', recommended=' + n + ')');
})().catch((e) => { console.error(e); process.exit(1); });
