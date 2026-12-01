'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');

async function main() {
  // i18n must not re-emit solo:lang when asked to set the active locale again.
  const i18nSource = fs.readFileSync(path.join(ROOT, 'public/i18n.js'), 'utf8');
  let langEvents = 0;
  const document = {
    readyState: 'complete',
    documentElement: { lang: 'en', dir: 'ltr' },
    querySelectorAll: () => []
  };
  const window = { dispatchEvent: () => { langEvents++; } };
  const context = {
    window, document,
    navigator: { language: 'en-US' },
    localStorage: { getItem: () => 'en', setItem: () => {} },
    CustomEvent: function (name, options) { this.type = name; this.detail = options && options.detail; }
  };
  vm.runInNewContext(i18nSource, context, { filename: 'public/i18n.js' });
  window.SoloI18n.setLang('en');
  assert.strictEqual(langEvents, 0, 'same locale must not emit solo:lang');
  window.SoloI18n.setLang('vi');
  assert.strictEqual(langEvents, 1, 'changed locale emits one event');
  window.SoloI18n.setLang('vi');
  assert.strictEqual(langEvents, 1, 'repeated locale must not recurse');

  // Startup: no delayed multi-second gate/splash timers; sync is idempotent.
  const app = fs.readFileSync(path.join(ROOT, 'public/app.js'), 'utf8');
  const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
  assert(app.includes("activeI18nLang !== lang"), 'toolbar sync checks current i18n locale');
  assert(app.includes('window.requestAnimationFrame(function () { window.requestAnimationFrame(finishStartup); })'), 'splash hides after app paint');
  const startupFn = app.slice(app.indexOf('function startSplash()'), app.indexOf('function showStart()', app.indexOf('function startSplash()')));
  assert(!/setTimeout\([^\n]*(?:5000|6500|8000)/.test(startupFn), 'old delayed access checks removed');
  assert(html.includes('setTimeout(killSplash, 1800)'), 'short splash fail-safe exists');
  assert(!html.includes('setTimeout(killSplash, 5000)'), 'duplicate 5s splash timer removed');

  // The repeated login/session hint is now dismissible and suppressed while Live is active.
  assert(app.includes('dismissedSessionNoticeKey'), 'session toast dismissal state exists');
  assert(app.includes('if (isLiveActive()) {\n          hideToast();'), 'session toast hidden in Live');
  const css = fs.readFileSync(path.join(ROOT, 'public/style.css'), 'utf8');
  assert(css.includes('body.live-on #session-toast { display: none !important; }'), 'Live hides session reminder overlay');

  // Live input must dispatch a real mouse-down on desktop, a mouse-up at the final point,
  // and map touch swipe to wheel without generating a click.
  const liveSource = fs.readFileSync(path.join(ROOT, 'public/live-view.js'), 'utf8');
  const listeners = Object.create(null);
  const host = {
    style: {},
    appendChild() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    addEventListener(type, fn) { (listeners[type] || (listeners[type] = [])).push(fn); },
    removeEventListener() {}, setPointerCapture() {}, releasePointerCapture() {}
  };
  const fakeDoc = {
    activeElement: null,
    getElementById: id => id === 'live-overlay' ? host : null,
    createElement: tag => ({ tagName: tag.toUpperCase(), style: {}, classList: { add() {} },
      setAttribute() {}, addEventListener() {}, remove() {}, focus() { fakeDoc.activeElement = this; }, blur() {} })
  };
  const fakeWindow = { addEventListener() {}, removeEventListener() {} };
  const liveContext = { window: fakeWindow, document: fakeDoc, location: { protocol: 'http:', host: 'localhost' },
    WebSocket: function () {}, Blob: function () {}, Image: function () {}, URL: { createObjectURL: () => '', revokeObjectURL() {} },
    setTimeout, clearTimeout, Date, Math, Number, String, Array, Object };
  vm.runInNewContext(liveSource, liveContext, { filename: 'public/live-view.js' });
  const sent = [];
  const canvas = { width: 800, height: 600, style: {}, parentElement: host,
    getContext: () => ({ drawImage() {} }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    setAttribute() {}, addEventListener() {} };
  const live = new liveContext.window.SoloHostLiveView({ canvas });
  live.connected = true;
  live.ws = { readyState: 1, send: raw => sent.push(JSON.parse(raw)) };
  live._ensureChrome();
  live._bindInput();
  const fire = (type, event) => (listeners[type] || []).forEach(fn => fn(Object.assign({
    preventDefault() {}, pointerId: 1, pointerType: 'mouse', button: 0, clientX: 240, clientY: 180,
    altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, target: canvas
  }, event || {})));
  fire('pointerdown');
  live._lastMoveSent = 0; // allow the simulated drag movement through the 16 ms coalescer
  fire('pointermove', { clientX: 270, clientY: 190 });
  fire('pointerup', { clientX: 270, clientY: 190 });
  assert(sent.some(x => x.type === 'mouse' && x.eventType === 'mousePressed'), 'desktop mouse down sent');
  assert(sent.some(x => x.type === 'mouse' && x.eventType === 'mouseMoved' && x.buttons === 1), 'desktop drag keeps button held');
  assert(sent.some(x => x.type === 'mouse' && x.eventType === 'mouseReleased'), 'desktop mouse up sent');

  sent.length = 0;
  fire('pointerdown', { pointerType: 'touch', clientX: 300, clientY: 300 });
  fire('pointermove', { pointerType: 'touch', clientX: 300, clientY: 240 });
  fire('pointerup', { pointerType: 'touch', clientX: 300, clientY: 240 });
  assert(sent.some(x => x.type === 'wheel' && x.deltaY > 0), 'finger swipe up scrolls page down');
  assert(!sent.some(x => x.type === 'mouse' && x.eventType === 'mousePressed'), 'touch swipe does not click');
  sent.length = 0;
  fire('pointerdown', { pointerType: 'touch', clientX: 180, clientY: 150 });
  fire('pointerup', { pointerType: 'touch', clientX: 180, clientY: 150 });
  assert(sent.some(x => x.type === 'mouse' && x.eventType === 'mousePressed'), 'touch tap maps to click');
  assert(sent.some(x => x.type === 'mouse' && x.eventType === 'mouseReleased'), 'touch tap releases click');
  live.close();

  // Server must not add a fixed 80 ms wait after click; focus probe follows the release.
  const inputCalls = [];
  const notices = [];
  const fakeClient = { readyState: 1, send: value => notices.push(JSON.parse(value)) };
  const inputEntry = { cdp: { send: async (method, params) => {
    inputCalls.push(method);
    if (method === 'Runtime.evaluate') return { result: { value: true } };
    return {};
  } }, clients: new Set([fakeClient]) };
  const liveStream = require(path.join(ROOT, 'lib/engine/live-stream'));
  const focusStarted = Date.now();
  await liveStream.handleInput(inputEntry, { type: 'mouse', eventType: 'mouseReleased', button: 'left', x: 100, y: 100 });
  assert(Date.now() - focusStarted < 50, 'click handling has no fixed 80 ms delay');
  assert.deepStrictEqual(inputCalls, ['Input.dispatchMouseEvent', 'Runtime.evaluate'], 'focus probe runs after click release');
  assert(notices.some(x => x.type === 'focus' && x.editable === true), 'focused input status is forwarded');

  // Frame profile must request the first frame and cap delivery on the server.
  const oldProfile = process.env.SOLOHOST_PERF_PROFILE;
  delete process.env.SOLOHOST_PERF_PROFILE;
  const profile = liveStream.perfQuality();
  assert.strictEqual(profile.everyNthFrame, 1, 'balanced profile requests every frame');
  assert(profile.maxFps >= 12 && profile.maxFps <= 24, 'server forwarding is rate bounded');
  const frameEntry = { quality: { maxFps: 10 }, lastForwardedAt: null };
  assert.strictEqual(liveStream.shouldForwardFrame(frameEntry, 1000), true, 'first frame forwarded immediately');
  assert.strictEqual(liveStream.shouldForwardFrame(frameEntry, 1001), false, 'frame cap suppresses excess frames');
  assert.strictEqual(liveStream.shouldForwardFrame(frameEntry, 1101), true, 'next allowed frame forwarded');
  if (oldProfile == null) delete process.env.SOLOHOST_PERF_PROFILE; else process.env.SOLOHOST_PERF_PROFILE = oldProfile;

  console.log('[PASS] v11.3.6 runtime regression — i18n loop, splash/gate lifecycle, session toast, Live mouse/touch, first-frame delivery');
}

main().catch(err => { console.error(err); process.exit(1); });
