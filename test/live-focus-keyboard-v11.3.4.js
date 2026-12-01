'use strict';
const assert = require('assert');
const { handleInput } = require('../lib/engine/live-stream');
(async () => {
  const notices = [];
  const entry = {
    clients: [{ readyState: 1, send: (s) => notices.push(JSON.parse(s)) }],
    cdp: { send: async (method) => {
      if (method === 'Runtime.evaluate') return { result: { value: entry.editable } };
      return {};
    } },
    editable: false
  };
  await handleInput(entry, { type: 'mouse', eventType: 'mouseReleased', button: 'left', x: 20, y: 30 });
  assert.deepStrictEqual(notices.pop(), { type: 'focus', editable: false }, 'link/button click must not request keyboard');
  entry.editable = true;
  await handleInput(entry, { type: 'mouse', eventType: 'mouseReleased', button: 'left', x: 20, y: 30 });
  assert.deepStrictEqual(notices.pop(), { type: 'focus', editable: true }, 'editable field focus should request device keyboard');
  entry.editable = true;
  await handleInput(entry, { type: 'mouse', eventType: 'mouseReleased', button: 'right', x: 20, y: 30 });
  assert.strictEqual(notices.length, 0, 'right click must not trigger keyboard detection');
  console.log('live-focus-keyboard-v11.3.4: OK');
})().catch(e => { console.error(e); process.exit(1); });
