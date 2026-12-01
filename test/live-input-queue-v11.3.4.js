'use strict';
const assert = require('assert');
const { enqueueInput } = require('../lib/engine/live-stream');
(async () => {
  const order = [];
  const entry = {
    inputQueue: Promise.resolve(),
    cdp: { send: async (method, params) => {
      if (method === 'Runtime.evaluate') return { result: { value: false } };
      await new Promise(r => setTimeout(r, params.type === 'mouseMoved' ? 12 : 2));
      order.push(params.type);
    } }
  };
  enqueueInput(entry, { type: 'mouse', eventType: 'mouseMoved', x: 10, y: 10 });
  enqueueInput(entry, { type: 'mouse', eventType: 'mousePressed', x: 10, y: 10, button: 'left', buttons: 1 });
  enqueueInput(entry, { type: 'mouse', eventType: 'mouseReleased', x: 10, y: 10, button: 'left', buttons: 0 });
  await entry.inputQueue;
  assert.deepStrictEqual(order, ['mouseMoved', 'mousePressed', 'mouseReleased']);
  console.log('live-input-queue-v11.3.4: OK');
})().catch(e => { console.error(e); process.exit(1); });
