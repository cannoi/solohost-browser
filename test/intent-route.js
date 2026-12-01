'use strict';
/** /api/intent handler (no express needed): routes through the AI provider only for ambiguous text. v11.3.0 */
const assert = require('assert');
const { makeIntentHandlers } = require('../lib/intent/route-handlers');
const c = require('../lib/intent/classify');
const call = (h, body) => new Promise((resolve) => { h({ body }, { status() { return this; }, json: resolve }); });
(async () => {
  let n = 0;
  const ai = { configured: () => true, complete: async () => { n++; return { text: '{"language":"vi","kind":"TASK","confidence":0.88,"needs_clarification":false,"clarify_question":null}' }; } };
  const h = makeIntentHandlers(() => ai);
  let r = await call(h.classify, { text: 'open youtube.com' });
  assert.strictEqual(r.kind, 'QUICK_LOOKUP'); assert.strictEqual(r.llm_used, false); assert.strictEqual(n, 0);
  c._clearLlmCache();
  r = await call(h.classify, { text: 'hãy đi lấy cho tôi bảng giá laptop Dell trên Shopee và Lazada' });
  assert.strictEqual(r.llm_used, true); assert.strictEqual(r.kind, 'TASK'); assert.strictEqual(r.language, 'vi'); assert.strictEqual(n, 1);
  assert.deepStrictEqual(Object.keys(r).sort(), ['clarify_question', 'confidence', 'kind', 'language', 'llm_used', 'needs_clarification', 'ok', 'reason', 'source']);
  const st = await call(h.stats, {});
  assert.strictEqual(st.ok, true); assert.strictEqual(st.llm_calls, 1); assert.strictEqual(st.total, 2);
  // missing / hostile bodies never throw
  for (const b of [undefined, null, {}, { text: 123 }, { text: 'x'.repeat(20000) }]) { const x = await call(h.classify, b); assert.ok(x.ok && ['CHAT', 'QUICK_LOOKUP', 'TASK'].includes(x.kind)); }
  // provider failure → still answers from rules
  const h2 = makeIntentHandlers(() => ({ configured: () => true, complete: async () => { throw new Error('boom'); } }));
  c._clearLlmCache();
  const f = await call(h2.classify, { text: 'dime el precio del bitcoin ahora' });
  assert.ok(f.ok && f.llm_used === false);
  console.log('intent-route: OK');
})().catch((e) => { console.error(e); process.exit(1); });
