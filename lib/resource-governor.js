'use strict';
/**
 * Resource governor (v11.2.0) — picks a safe parallelism level from free RAM / CPU load
 * instead of a hard-coded 3/6/8. Pure Node (os), no dependencies.
 * Override with SOLOHOST_AGENT_CONCURRENCY (1..16).
 */
const os = require('os');

function envOverride() {
  const n = Number(process.env.SOLOHOST_AGENT_CONCURRENCY);
  return Number.isFinite(n) && n >= 1 ? Math.min(16, Math.floor(n)) : 0;
}

/**
 * @param {{ base?: number, min?: number, max?: number, perJobMb?: number, reserveMb?: number }} o
 * @returns {number} recommended concurrency
 */
function recommend(o = {}) {
  const min = Math.max(1, Number(o.min) || 1);
  const max = Math.max(min, Math.min(16, Number(o.max) || 8));
  const forced = envOverride();
  if (forced) return Math.max(min, Math.min(max, forced));
  const perJobMb = Math.max(64, Number(o.perJobMb) || 250);
  const reserveMb = Math.max(0, Number(o.reserveMb) || 600);
  let n = Math.max(min, Math.min(max, Number(o.base) || 3));
  try {
    const freeMb = os.freemem() / 1048576;
    const byMem = Math.floor((freeMb - reserveMb) / perJobMb);
    const cpus = Math.max(1, (os.cpus() || []).length || 1);
    const load1 = (os.loadavg() || [0])[0] || 0;
    const byCpu = Math.max(2, Math.floor(cpus * 2 + 2 - load1)); // jobs are mostly network-bound
    // Grow above `base` when the machine is idle; shrink below when it is busy.
    const ceiling = Math.max(min, Math.min(max, byMem, byCpu));
    n = ceiling;
  } catch (_) { /* keep base */ }
  return Math.max(min, Math.min(max, n));
}

function snapshot() {
  try {
    return {
      freeMb: Math.round(os.freemem() / 1048576),
      cpus: (os.cpus() || []).length,
      load1: Number(((os.loadavg() || [0])[0] || 0).toFixed(2)),
      recommended: recommend({})
    };
  } catch (_) { return { recommended: 3 }; }
}

module.exports = { recommend, snapshot };
