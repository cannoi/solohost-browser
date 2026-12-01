'use strict';
/**
 * Shared conditional wait (v11.1.0 / 11.1.1)
 * Replaces fixed sleeps. Never blocks page load longer than cap.
 * Extremely defensive: any evaluate failure falls back to short sleep.
 */
const DEFAULT_CAP_MS = 600;
const QUIET_MS = 100;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, Math.max(0, Number(ms) || 0)));
}

function isLiveEngine(session) {
  return !!(session && session.pwSessionId);
}

/**
 * @param {object} session
 * @param {{ capMs?: number, quietMs?: number }} opts
 */
async function waitStable(session, opts = {}) {
  const capMs = Math.min(Math.max(Number(opts.capMs) || DEFAULT_CAP_MS, 40), 2000);
  const quietMs = Number(opts.quietMs) || QUIET_MS;
  const start = Date.now();

  if (!isLiveEngine(session)) {
    await sleep(Math.min(150, capMs));
    return;
  }

  try {
    const pw = require('./engine/playwright-engine');
    if (typeof pw.evaluate !== 'function') {
      await sleep(Math.min(200, capMs));
      return;
    }

    // Use a short, self-contained function expression (Playwright evaluates string as function body).
    // Avoid MutationObserver on pages that may not allow it / about:blank.
    const expr = `
      (function(){
        return new Promise(function(resolve){
          var cap = ${capMs};
          var quiet = ${quietMs};
          var t0 = Date.now();
          var last = Date.now();
          function tick(){
            var now = Date.now();
            if (now - t0 >= cap) return resolve('cap');
            try {
              var rs = (document && document.readyState) || 'complete';
              if (rs === 'complete' && now - last >= quiet) return resolve('quiet');
              if (rs === 'interactive' && now - last >= quiet * 1.8) return resolve('interactive');
            } catch (e) { return resolve('err'); }
            setTimeout(tick, 50);
          }
          tick();
        });
      })()
    `;
    await Promise.race([
      pw.evaluate(session.pwSessionId, expr),
      sleep(capMs + 50)
    ]);
  } catch (_) {
    const elapsed = Date.now() - start;
    if (elapsed < 120) await sleep(120 - elapsed);
  }
}

module.exports = { waitStable, sleep };
