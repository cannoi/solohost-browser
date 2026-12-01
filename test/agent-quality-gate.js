'use strict';
const assert = require('assert');
const gate = require('../lib/agent-quality-gate');
const { publicTask } = require('../lib/backend-agent');

const task = { spec: { kind: 'research' }, history: [
  { ok: true, no_effect: false, action: { type: 'navigate' } },
  { ok: true, no_effect: false, action: { type: 'extract' } }
] };
let r = gate.evaluate(task, [
  { verified: true, kind: 'page', url: 'https://one.example/a' }
]);
assert.strictEqual(r.passed, false);
assert.ok(r.missing.includes('independent_sources:1/2'));
r = gate.evaluate(task, [
  { verified: true, kind: 'page', url: 'https://one.example/a' },
  { verified: true, kind: 'article', url: 'https://two.example/b' },
  { verified: false, kind: 'serp', url: 'https://search.example/?q=x' }
]);
assert.strictEqual(r.passed, true);
assert.strictEqual(r.independentHosts, 2);
r = gate.evaluate({ spec: { kind: 'other' }, history: [] }, []);
assert.strictEqual(r.passed, false, 'must not accept a model-only done with no observed effect');
r = gate.evaluate({ spec: { kind: 'other' }, history: [{ ok: true, no_effect: false, action: { type: 'click' } }] }, []);
assert.strictEqual(r.passed, true);
const pub = publicTask({ id: 'partial-check', status: 'done', partial: true, history: [], events: [], eventSeq: 0 });
assert.strictEqual(pub.partial, true, 'partial quality status must be exposed to the client');
console.log('agent-quality-gate: OK');
