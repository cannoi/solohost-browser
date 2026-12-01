'use strict';
/** Express handlers for POST /api/intent and GET /api/intent/stats (v11.3.0) — kept out of server-app.js so they can be unit-tested. */
const { createIntentRouter } = require('./llm-router');

function makeIntentHandlers(getAI) {
  let router = null;
  const get = () => (router || (router = createIntentRouter({ getAI })));
  async function classify(req, res) {
    try {
      const text = (req.body && (req.body.text || req.body.message || req.body.q)) || '';
      const r = await get().classify(String(text).slice(0, 12000));
      res.json({
        ok: true, kind: r.kind, reason: r.reason, language: r.language, confidence: r.confidence,
        source: r.source, llm_used: !!r.llm_used,
        needs_clarification: !!r.needs_clarification, clarify_question: r.clarify_question || null
      });
    } catch (e) {
      res.status(200).json({ ok: true, kind: 'CHAT', reason: 'fallback', language: 'en', confidence: 0.5, source: 'fallback', llm_used: false });
    }
  }
  function stats(_req, res) {
    try { res.json({ ok: true, ...get().stats() }); } catch (e) { res.json({ ok: false }); }
  }
  return { classify, stats };
}

module.exports = { makeIntentHandlers };
