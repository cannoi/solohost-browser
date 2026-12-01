'use strict';
/**
 * Intent router (v11.3.0): connects the unified classifier to the user's configured AI provider.
 *  - Tier 1 (rules/dictionary, 0 ms) answers most messages.
 *  - Only ambiguous messages (tier-1 confidence < 0.75) make ONE small LLM call (max 160 tokens, 3 s timeout).
 *  - SOLOHOST_INTENT_LLM_LEVEL=always → consult the LLM for every non-trivial message (best accuracy, more calls).
 *  - Guard rails: opt-out env SOLOHOST_INTENT_LLM=0, rate cap per minute, circuit breaker after repeated
 *    failures, result cache, strict JSON validation. Message text is never logged.
 *  - Privacy: the message goes to the same provider the user already configured for chat — nothing else is sent
 *    (no page content, no history).
 */
const { classifyIntent } = require('./classify');

function createIntentRouter(deps = {}) {
  const getAI = typeof deps.getAI === 'function' ? deps.getAI : () => deps.ai;
  const maxPerMin = Number(deps.maxPerMin) > 0 ? Number(deps.maxPerMin) : 30;
  const timeoutMs = Number(deps.timeoutMs) > 0 ? Number(deps.timeoutMs) : 3000;
  const now = typeof deps.now === 'function' ? deps.now : Date.now;
  const calls = [];
  let failures = 0;
  let openUntil = 0;
  const stats = { total: 0, llm_calls: 0, llm_ok: 0, llm_fail: 0, skipped_rate: 0, skipped_breaker: 0 };

  function enabled() {
    if (process.env.SOLOHOST_INTENT_LLM === '0') return false;
    try {
      const ai = getAI();
      return !!(ai && typeof ai.complete === 'function' && typeof ai.configured === 'function' && ai.configured());
    } catch (_) { return false; }
  }

  function allow() {
    const t = now();
    if (t < openUntil) { stats.skipped_breaker++; return false; }
    while (calls.length && t - calls[0] > 60000) calls.shift();
    if (calls.length >= maxPerMin) { stats.skipped_rate++; return false; }
    return true;
  }

  async function llm(msgs) {
    const ai = getAI();
    const t = now();
    calls.push(t);
    stats.llm_calls++;
    const r = await ai.complete({
      messages: [{ role: 'system', content: msgs.system }, { role: 'user', content: msgs.user }],
      maxTokens: 160
    });
    return r && r.text;
  }

  async function classify(text) {
    stats.total++;
    const useLlm = enabled() && allow();
    const always = process.env.SOLOHOST_INTENT_LLM_LEVEL === 'always';
    const r = await classifyIntent(text, { llm: useLlm ? llm : null, useLlm, timeoutMs, threshold: always ? 1.01 : 0.75 });
    if (r.source === 'llm') { stats.llm_ok++; failures = 0; }
    else if (r.llm_error) {
      stats.llm_fail++;
      failures++;
      if (failures >= 3) { openUntil = now() + 60000; failures = 0; }
    }
    r.llm_used = r.source === 'llm' || r.source === 'llm_cache';
    return r;
  }

  return { classify, stats: () => ({ ...stats, enabled: enabled() }) };
}

module.exports = { createIntentRouter };
