'use strict';

const { URL } = require('url');

function hostOf(url) {
  try { return new URL(String(url || '')).hostname.toLowerCase().replace(/^www\./, ''); }
  catch (_) { return ''; }
}

/**
 * Completion gate inspired by common browser-agent harnesses: judge the observed
 * outcome, not merely whether the model emitted a terminal `done` action.
 * The caller owns retries and decides whether to publish a partial report.
 */
function evaluate(task, ledger) {
  const history = Array.isArray(task && task.history) ? task.history : [];
  const entries = Array.isArray(ledger) ? ledger : [];
  const usable = entries.filter(e => e && e.verified === true && e.url && e.kind !== 'serp');
  const hosts = [...new Set(usable.map(e => hostOf(e.url)).filter(Boolean))];
  const successfulActions = history.filter(h => {
    if (!h || h.ok !== true || h.no_effect) return false;
    const type = String((h.action && h.action.type) || '').toLowerCase();
    return !['note', 'wait', 'wait_for', 'screenshot'].includes(type);
  });
  const kind = String((task && task.spec && task.spec.kind) || 'other').toLowerCase();
  const sourceTargets = { news: 2, research: 2, compare: 2, lookup: 1, work_doc: 1 };
  const requiredHosts = sourceTargets[kind] || 0;
  const missing = [];
  if (!successfulActions.length && !usable.length) missing.push('no_verified_effect');
  if (requiredHosts && hosts.length < requiredHosts) missing.push('independent_sources:' + hosts.length + '/' + requiredHosts);
  return {
    passed: missing.length === 0,
    kind,
    successfulActions: successfulActions.length,
    verifiedPages: usable.length,
    independentHosts: hosts.length,
    requiredHosts,
    missing,
    retryHint: kind === 'news' || kind === 'research' || kind === 'compare'
      ? 'Improve evidence quality: open and extract primary pages from independent domains, verify the facts, then compare/synthesize. Search snippets do not count as verified evidence.'
      : 'The requested outcome is not yet verified. Inspect the current page, perform the missing action, then observe the resulting state before concluding.'
  };
}

module.exports = { evaluate, hostOf };
