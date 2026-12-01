'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const live = read('public/live-view.js');
const agent = read('public/browser-agent.js');
const ai = read('public/ai-panel.js');
const html = read('public/index.html');
const app = read('public/app.js');
const i18n = read('public/i18n.js');
function assert(ok, msg) { if (!ok) throw new Error(msg); }
assert(live.includes("setAbsoluteMousePosition(e);") && live.includes("_queueTouchWheel(-dx * 1.15, -dy * 1.35)"), 'touch tap/scroll mapping missing');
assert(live.includes("self._clickAtCursor('left', 1)"), 'touch tap click dispatch missing');
assert(live.includes("eventType: 'mousePressed'") && live.includes("eventType: 'mouseReleased'"), 'desktop mouse down/up sequence missing');
assert(read('public/style.css').includes('.lt-root .lt-pad { display:none !important; }'), 'legacy pad still intercepts touch');
assert(agent.includes('const requestedLang') && agent.includes("'bn','fil','de'"), 'Agent language forwarding missing');
assert(!ai.includes('Agent đang dùng trình duyệt — bạn tạm thời không điều khiển được.'), 'persistent Agent chat hint remains');
for (const code of ['id','ko','ja','tr','th','bn','fil','ru','de']) {
  assert(html.includes('data-lang="' + code + '"'), 'UI language option missing: ' + code);
  assert(app.includes("'" + code + "'"), 'language selector allow-list missing: ' + code);
  assert(i18n.includes("'" + code + "'"), 'i18n allow-list missing: ' + code);
}
console.log('v11.3.5 regression: PASS');
