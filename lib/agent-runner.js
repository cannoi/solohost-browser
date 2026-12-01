'use strict';
/**
 * Bounded parallel task runner — independent jobs with timeout, no cascade failure.
 * status: pending | running | succeeded | failed | timed_out | skipped
 */
function createJob(id, label, fn, meta) {
  return {
    id: String(id),
    label: String(label || id),
    fn,
    meta: meta || {},
    status: 'pending',
    result: null,
    error: null,
    startedAt: null,
    finishedAt: null,
    ms: 0
  };
}

async function runWithTimeout(fn, ms) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(fn),
      new Promise((_, rej) => {
        timer = setTimeout(() => rej(Object.assign(new Error('timed_out'), { code: 'timed_out' })), ms);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Run jobs with concurrency limit. Failed jobs do not stop others.
 * @param {Array} jobs from createJob
 * @param {{ concurrency?: number, timeoutMs?: number, onProgress?: function }} opts
 */
async function runParallel(jobs, opts = {}) {
  const governor = require('./resource-governor');
  const concurrency = Number(opts.concurrency) > 0
    ? Math.max(1, Math.min(12, Number(opts.concurrency)))
    : governor.recommend({ base: 3, max: 8 });
  const timeoutMs = Math.max(1000, Number(opts.timeoutMs) || 45000);
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
  const queue = jobs.slice();
  let idx = 0;

  async function worker() {
    while (idx < queue.length) {
      const i = idx++;
      const job = queue[i];
      if (!job || job.status === 'skipped') continue;
      job.status = 'running';
      job.startedAt = Date.now();
      if (onProgress) try { onProgress(job); } catch (_) {}
      try {
        const result = await runWithTimeout(() => job.fn(job), timeoutMs);
        job.result = result;
        job.status = 'succeeded';
      } catch (e) {
        job.error = String(e && e.message || e).slice(0, 300);
        job.status = (e && e.code === 'timed_out') ? 'timed_out' : 'failed';
      }
      job.finishedAt = Date.now();
      job.ms = job.finishedAt - (job.startedAt || job.finishedAt);
      if (onProgress) try { onProgress(job); } catch (_) {}
    }
  }

  const workers = [];
  for (let w = 0; w < concurrency; w++) workers.push(worker());
  await Promise.all(workers);

  return {
    jobs,
    succeeded: jobs.filter((j) => j.status === 'succeeded'),
    failed: jobs.filter((j) => j.status === 'failed' || j.status === 'timed_out'),
    summary: {
      total: jobs.length,
      ok: jobs.filter((j) => j.status === 'succeeded').length,
      failed: jobs.filter((j) => j.status === 'failed').length,
      timed_out: jobs.filter((j) => j.status === 'timed_out').length,
      skipped: jobs.filter((j) => j.status === 'skipped').length
    }
  };
}

module.exports = { createJob, runParallel };


/**
 * Run jobs respecting depends_on — EVENT-DRIVEN (v11.2.0).
 * As soon as any job finishes, the next ready job starts (no waiting for a whole "wave").
 * A failed / timed-out dependency still unblocks dependants (same semantics as before).
 * Jobs whose dependencies can never be satisfied (unknown id / cycle) are marked "skipped".
 */
async function runDag(jobDefs, execFn, opts = {}) {
  const governor = require('./resource-governor');
  const concurrency = Number(opts.concurrency) > 0
    ? Math.max(1, Math.min(12, Number(opts.concurrency)))
    : governor.recommend({ base: 3, max: 8 });
  const timeoutMs = Math.max(1000, Number(opts.timeoutMs) || 45000);
  const states = {};
  for (const j of jobDefs) states[j.id] = { status: 'pending', result: null, error: null, ms: 0 };
  const DONE = new Set(['succeeded', 'failed', 'timed_out', 'skipped']);

  function depsDone(j) {
    return (j.depends_on || []).every((d) => states[d] && DONE.has(states[d].status));
  }

  return new Promise((resolve) => {
    let running = 0;
    let settled = false;

    function finish() {
      if (settled) return;
      settled = true;
      resolve({ jobStates: states });
    }

    function pump() {
      if (settled) return;
      for (const j of jobDefs) {
        if (running >= concurrency) break;
        if (states[j.id].status !== 'pending' || !depsDone(j)) continue;
        states[j.id].status = 'running';
        running++;
        const t0 = Date.now();
        Promise.resolve()
          .then(() => runWithTimeout(() => execFn(j), timeoutMs))
          .then((result) => { states[j.id].result = result; states[j.id].status = 'succeeded'; })
          .catch((e) => {
            states[j.id].error = String(e && e.message || e).slice(0, 300);
            states[j.id].status = (e && e.code === 'timed_out') ? 'timed_out' : 'failed';
          })
          .then(() => {
            states[j.id].ms = Date.now() - t0;
            running--;
            pump();
          });
      }
      if (running === 0) {
        // Nothing running and nothing startable: remaining pending jobs are unreachable.
        let progressed = false;
        for (const j of jobDefs) {
          if (states[j.id].status === 'pending' && !depsDone(j)) {
            // only skip when no running job can still unblock it
            progressed = true;
            states[j.id].status = 'skipped';
            states[j.id].error = 'unresolved_dependency';
          }
        }
        if (progressed) { pump(); return; }
        if (jobDefs.every((j) => DONE.has(states[j.id].status))) finish();
      }
    }

    if (!jobDefs.length) return finish();
    pump();
  });
}

module.exports.runDag = runDag;
