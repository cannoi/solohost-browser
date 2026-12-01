/* SoloHost Live Tools (v11.2.0)
 * Live controls: click helpers, zoom + pan, explicit keyboard,
 * text box (IME / paste) + function-key row, first-run tour — all texts via SoloI18n.
 * Live canvas uses direct tap-to-click and swipe-to-scroll; keyboard is explicit.
 * Pure coordinate math is exported (module.exports) so it can be unit-tested in Node.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SoloLiveTools = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- pure math (tested in test/live-tools-math.js) ---------- */

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /** object-fit: contain rectangle of an image (iw×ih) inside a box (bw×bh). */
  function containRect(bw, bh, iw, ih) {
    if (!(bw > 0 && bh > 0 && iw > 0 && ih > 0)) return { x: 0, y: 0, w: bw || 0, h: bh || 0 };
    var s = Math.min(bw / iw, bh / ih);
    var w = iw * s, h = ih * s;
    return { x: (bw - w) / 2, y: (bh - h) / 2, w: w, h: h };
  }

  /**
   * Client (screen) point → fraction (0..1) of the page image.
   * `box` is canvas.getBoundingClientRect() — already includes any CSS zoom/pan transform.
   */
  function clientToFrac(cx, cy, box, iw, ih) {
    var c = containRect(box.width, box.height, iw, ih);
    var fx = (cx - box.left - c.x) / (c.w || 1);
    var fy = (cy - box.top - c.y) / (c.h || 1);
    return { fx: clamp(fx, 0, 1), fy: clamp(fy, 0, 1), inside: fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1 };
  }

  /** Fraction → CSS pixels of the remote page (CDP Input coordinates). */
  function fracToPage(fx, fy, pageW, pageH, offL, offT) {
    return {
      x: clamp(Math.round(fx * pageW) + (offL || 0), 0, pageW),
      y: clamp(Math.round(fy * pageH) + (offT || 0), 0, pageH)
    };
  }

  /** Keep translate inside the scaled canvas (z >= 1). */
  function clampPan(z, tx, ty, w, h) {
    if (z <= 1) return { tx: 0, ty: 0 };
    return { tx: clamp(tx, w - w * z, 0), ty: clamp(ty, h - h * z, 0) };
  }

  /** Pan so the virtual cursor (fraction of the canvas box) stays visible when zoomed. */
  function panToKeep(z, tx, ty, fx, fy, w, h, margin) {
    if (z <= 1) return { tx: 0, ty: 0 };
    var m = margin == null ? 0.15 : margin;
    var sx = fx * w * z + tx, sy = fy * h * z + ty;
    if (sx < m * w) tx += m * w - sx;
    else if (sx > (1 - m) * w) tx -= sx - (1 - m) * w;
    if (sy < m * h) ty += m * h - sy;
    else if (sy > (1 - m) * h) ty -= sy - (1 - m) * h;
    return clampPan(z, tx, ty, w, h);
  }

  /** Finger movement on the pad (px) → cursor movement as page fraction. Finer when zoomed. */
  function padDelta(dx, dy, boxW, boxH, z, gain) {
    var g = (gain || 1.8) / Math.max(1, z || 1);
    return { dfx: (dx * g) / (boxW || 1), dfy: (dy * g) / (boxH || 1) };
  }

  var KEYS = {
    Escape: { key: 'Escape', code: 'Escape', keyCode: 27 },
    Tab: { key: 'Tab', code: 'Tab', keyCode: 9 },
    Enter: { key: 'Enter', code: 'Enter', keyCode: 13, text: '\r' },
    Backspace: { key: 'Backspace', code: 'Backspace', keyCode: 8 },
    Delete: { key: 'Delete', code: 'Delete', keyCode: 46 },
    ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 },
    ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
    ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 },
    ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
    Home: { key: 'Home', code: 'Home', keyCode: 36 },
    End: { key: 'End', code: 'End', keyCode: 35 }
  };

  var math = {
    clamp: clamp, containRect: containRect, clientToFrac: clientToFrac, fracToPage: fracToPage,
    clampPan: clampPan, panToKeep: panToKeep, padDelta: padDelta, KEYS: KEYS
  };

  if (typeof document === 'undefined') return { math: math };

  /* ---------- UI ---------- */

  var TOUR_KEY = 'solohost.live.tour.v1';
  var ZMIN = 1, ZMAX = 3, ZSTEP = 0.25;

  function LiveTools(opts) {
    this.lv = opts.liveView;
    this.overlay = opts.overlay;
    this.canvas = opts.canvas;
    this.t = typeof opts.t === 'function' ? opts.t : function (k) { return k; };
    this.fx = 0.5; this.fy = 0.5;       // virtual cursor (fraction of page)
    this.z = 1; this.tx = 0; this.ty = 0;
    this.dragOn = false;
    this.root = null;
    this._off = [];
    this._build();
    this._applyZoom();
    this._moveCursor(0.5, 0.5, true);
    var self = this;
    this._langHandler = function () { self._label(); };
    window.addEventListener('solo:lang', this._langHandler);
    if (!this._tourSeen()) this.showTour();
  }

  LiveTools.prototype._tourSeen = function () {
    try { return localStorage.getItem(TOUR_KEY) === '1'; } catch (_) { return false; }
  };

  LiveTools.prototype._locked = function () {
    return document.body.classList.contains('agent-live-lock');
  };

  LiveTools.prototype._el = function (tag, cls, attrs) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };

  LiveTools.prototype._on = function (el, type, fn, o) {
    el.addEventListener(type, fn, o || false);
    this._off.push([el, type, fn, o]);
  };

  LiveTools.prototype._btn = function (act, glyph, labelKey, extra) {
    var b = this._el('button', 'lt-btn' + (extra ? ' ' + extra : ''), { type: 'button', 'data-act': act, 'data-k': labelKey });
    b.textContent = glyph;
    return b;
  };

  LiveTools.prototype._build = function () {
    var self = this;
    var root = this._el('div', 'lt-root', { dir: 'ltr' });
    this.root = root;

    this.cursor = this._el('div', 'lt-cursor', { 'aria-hidden': 'true' });
    this.overlay.appendChild(this.cursor);

    var bar = this._el('div', 'lt-bar', { role: 'toolbar' });
    bar.appendChild(this._btn('zin', '＋', 'lt_zoomIn'));
    bar.appendChild(this._btn('zout', '－', 'lt_zoomOut'));
    bar.appendChild(this._btn('zreset', '1:1', 'lt_zoomReset'));
    bar.appendChild(this._btn('kbd', '⌨', 'lt_keyboard', 'lt-toggle'));
    bar.appendChild(this._btn('help', '?', 'lt_help'));
    root.appendChild(bar);

    this.kbd = this._el('div', 'lt-kbd');
    this.kbd.hidden = true;
    this.input = this._el('textarea', 'lt-input', { rows: '2', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    this.sendBtn = this._el('button', 'lt-send', { type: 'button' });
    var row = this._el('div', 'lt-keys');
    [['Escape', 'Esc'], ['Tab', 'Tab'], ['Enter', 'Enter'], ['Backspace', '⌫'], ['Delete', 'Del'],
      ['ArrowLeft', '←'], ['ArrowUp', '↑'], ['ArrowDown', '↓'], ['ArrowRight', '→'], ['Home', 'Home'], ['End', 'End']]
      .forEach(function (p) {
        var b = self._el('button', 'lt-key', { type: 'button', 'data-key': p[0] });
        b.textContent = p[1];
        row.appendChild(b);
      });
    this.selAll = this._el('button', 'lt-key lt-key-wide', { type: 'button', 'data-combo': 'a', 'data-k': 'lt_selectAll' });
    this.undo = this._el('button', 'lt-key lt-key-wide', { type: 'button', 'data-combo': 'z', 'data-k': 'lt_undo' });
    row.appendChild(this.selAll);
    row.appendChild(this.undo);
    var line = this._el('div', 'lt-line');
    line.appendChild(this.input);
    line.appendChild(this.sendBtn);
    this.kbd.appendChild(line);
    this.kbd.appendChild(row);
    root.appendChild(this.kbd);

    this.overlay.appendChild(root);
    this._label();

    // toolbar
    this._on(bar, 'click', function (e) {
      var b = e.target.closest ? e.target.closest('.lt-btn') : null;
      if (!b) return;
      self._act(b.getAttribute('data-act'), b);
    });

    // keyboard panel
    this._on(this.sendBtn, 'click', function () { self._sendText(); });
    this._on(this.input, 'keydown', function (e) {
      // Ctrl/Cmd+Enter sends; plain Enter inserts newline in the box (IME-safe)
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing) { e.preventDefault(); self._sendText(); }
    });
    this._on(this.kbd, 'click', function (e) {
      var b = e.target.closest ? e.target.closest('.lt-key') : null;
      if (!b || self._locked()) return;
      var k = b.getAttribute('data-key');
      if (k) self._pressKey(k, 0);
      var c = b.getAttribute('data-combo');
      if (c) self._combo(c);
    });
  };

  LiveTools.prototype._label = function () {
    var t = this.t, self = this;
    var all = this.root.querySelectorAll('[data-k]');
    for (var i = 0; i < all.length; i++) {
      var k = all[i].getAttribute('data-k');
      var txt = t(k);
      all[i].setAttribute('title', txt);
      all[i].setAttribute('aria-label', txt);
      if (all[i].classList.contains('lt-key-wide')) all[i].textContent = txt;
    }
    this.input.setAttribute('placeholder', t('lt_typePlaceholder'));
    this.sendBtn.textContent = t('lt_send');
    if (this.tour) this._renderTour();
  };

  LiveTools.prototype._send = function (m) {
    if (this._locked()) return false;
    return this.lv && this.lv.send ? this.lv.send(m) : false;
  };

  LiveTools.prototype._pagePoint = function () {
    return fracToPage(this.fx, this.fy, this.lv._pageW || 1280, this.lv._pageH || 800, this.lv._offsetLeft, this.lv._offsetTop);
  };

  LiveTools.prototype._moveCursor = function (fx, fy, silent) {
    this.fx = fx; this.fy = fy;
    var r = this.canvas.getBoundingClientRect();
    var o = this.overlay.getBoundingClientRect();
    var iw = this.lv._pageW || 1280, ih = this.lv._pageH || 800;
    var c = containRect(r.width, r.height, iw, ih);
    this.cursor.style.left = (r.left - o.left + c.x + fx * c.w) + 'px';
    this.cursor.style.top = (r.top - o.top + c.y + fy * c.h) + 'px';
    if (this.z > 1) {
      var base = this.overlay.getBoundingClientRect();
      var p = panToKeep(this.z, this.tx, this.ty, fx, fy, base.width, base.height, 0.15);
      if (p.tx !== this.tx || p.ty !== this.ty) { this.tx = p.tx; this.ty = p.ty; this._applyZoom(true); }
    }
    if (silent) return;
    var pt = this._pagePoint();
    this._send({ type: 'mouse', eventType: 'mouseMoved', x: pt.x, y: pt.y, button: this.dragOn ? 'left' : 'none', buttons: this.dragOn ? 1 : 0, clickCount: 0, modifiers: 0 });
  };

  LiveTools.prototype._ripple = function () {
    var r = this._el('span', 'lt-ripple');
    r.style.left = this.cursor.style.left; r.style.top = this.cursor.style.top;
    this.overlay.appendChild(r);
    setTimeout(function () { if (r.parentNode) r.parentNode.removeChild(r); }, 450);
  };

  LiveTools.prototype._click = function (button, count) {
    var pt = this._pagePoint();
    var buttons = button === 'right' ? 2 : (button === 'middle' ? 4 : 1);
    this._ripple();
    this._send({ type: 'mouse', eventType: 'mouseMoved', x: pt.x, y: pt.y, button: 'none', buttons: 0, clickCount: 0, modifiers: 0 });
    for (var i = 1; i <= count; i++) {
      this._send({ type: 'mouse', eventType: 'mousePressed', x: pt.x, y: pt.y, button: button, buttons: buttons, clickCount: i, modifiers: 0 });
      this._send({ type: 'mouse', eventType: 'mouseReleased', x: pt.x, y: pt.y, button: button, buttons: 0, clickCount: i, modifiers: 0 });
    }
    try { this.canvas.focus(); } catch (_) {}
  };

  LiveTools.prototype._scroll = function (dir) {
    var pt = this._pagePoint();
    var h = (this.lv._pageH || 800) * 0.6;
    this._send({ type: 'wheel', x: pt.x, y: pt.y, deltaX: 0, deltaY: dir * h, modifiers: 0 });
  };

  LiveTools.prototype._pressKey = function (name, mods) {
    var d = KEYS[name];
    if (!d) return;
    this._send({ type: 'key', eventType: 'keyDown', key: d.key, code: d.code, keyCode: d.keyCode, text: d.text, modifiers: mods || 0 });
    this._send({ type: 'key', eventType: 'keyUp', key: d.key, code: d.code, keyCode: d.keyCode, modifiers: mods || 0 });
  };

  LiveTools.prototype._combo = function (letter) {
    var up = letter.toUpperCase();
    var kc = up.charCodeAt(0);
    this._send({ type: 'key', eventType: 'rawKeyDown', key: letter, code: 'Key' + up, keyCode: kc, modifiers: 2 });
    this._send({ type: 'key', eventType: 'keyUp', key: letter, code: 'Key' + up, keyCode: kc, modifiers: 2 });
  };

  LiveTools.prototype._sendText = function () {
    var v = this.input.value;
    if (!v) return;
    if (this._send({ type: 'insertText', text: String(v).slice(0, 4096) })) this.input.value = '';
  };

  LiveTools.prototype._setDrag = function (on, btn) {
    var pt = this._pagePoint();
    this.dragOn = !!on;
    if (btn) btn.classList.toggle('is-on', this.dragOn);
    if (this.dragOn) this._send({ type: 'mouse', eventType: 'mousePressed', x: pt.x, y: pt.y, button: 'left', buttons: 1, clickCount: 1, modifiers: 0 });
    else this._send({ type: 'mouse', eventType: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', buttons: 0, clickCount: 1, modifiers: 0 });
  };

  LiveTools.prototype._applyZoom = function (keepCursor) {
    var c = this.canvas;
    c.style.transformOrigin = '0 0';
    c.style.transform = this.z === 1 ? '' : 'translate(' + this.tx + 'px,' + this.ty + 'px) scale(' + this.z + ')';
    this.overlay.classList.toggle('lt-zoomed', this.z !== 1);
    if (!keepCursor) {
      var self = this;
      // cursor position depends on the transformed rect → recompute after layout
      (window.requestAnimationFrame || setTimeout)(function () { self._moveCursor(self.fx, self.fy, true); });
    } else {
      this._placeCursor();
    }
  };

  LiveTools.prototype._placeCursor = function () {
    var r = this.canvas.getBoundingClientRect();
    var o = this.overlay.getBoundingClientRect();
    var c = containRect(r.width, r.height, this.lv._pageW || 1280, this.lv._pageH || 800);
    this.cursor.style.left = (r.left - o.left + c.x + this.fx * c.w) + 'px';
    this.cursor.style.top = (r.top - o.top + c.y + this.fy * c.h) + 'px';
  };

  LiveTools.prototype.setZoom = function (z) {
    this.z = clamp(Math.round(z * 100) / 100, ZMIN, ZMAX);
    var o = this.overlay.getBoundingClientRect();
    var p = clampPan(this.z, this.tx, this.ty, o.width, o.height);
    this.tx = p.tx; this.ty = p.ty;
    if (this.z > 1) {
      var q = panToKeep(this.z, this.tx, this.ty, this.fx, this.fy, o.width, o.height, 0.2);
      this.tx = q.tx; this.ty = q.ty;
    }
    this._applyZoom();
  };

  LiveTools.prototype._act = function (act, btn) {
    if (this._locked() && act !== 'help' && act !== 'zin' && act !== 'zout' && act !== 'zreset') return;
    if (act === 'left') this._click('left', 1);
    else if (act === 'right') this._click('right', 1);
    else if (act === 'double') this._click('left', 2);
    else if (act === 'drag') this._setDrag(!this.dragOn, btn);
    else if (act === 'up') this._scroll(-1);
    else if (act === 'down') this._scroll(1);
    else if (act === 'zin') this.setZoom(this.z + ZSTEP);
    else if (act === 'zout') this.setZoom(this.z - ZSTEP);
    else if (act === 'zreset') { this.tx = 0; this.ty = 0; this.setZoom(1); }
    else if (act === 'kbd') {
      this.kbd.hidden = !this.kbd.hidden;
      btn.classList.toggle('is-on', !this.kbd.hidden);
      if (!this.kbd.hidden) { try { this.input.focus(); } catch (_) {} }
    } else if (act === 'help') this.showTour();
  };

  /* ---------- first-run tour (4 steps, user's language) ---------- */

  LiveTools.prototype.showTour = function () {
    if (this.tour) return;
    this.tourStep = 0;
    this.tour = this._el('div', 'lt-tour', { role: 'dialog', 'aria-modal': 'true' });
    this.overlay.appendChild(this.tour);
    this._renderTour();
  };

  LiveTools.prototype._renderTour = function () {
    var self = this, t = this.t;
    var steps = ['lt_tour1', 'lt_tour2', 'lt_tour3', 'lt_tour4'];
    var i = this.tourStep, last = i === steps.length - 1;
    this.tour.innerHTML = '';
    this.tour.setAttribute('dir', (document.documentElement.dir || 'ltr'));
    var card = this._el('div', 'lt-tour-card');
    var h = this._el('h3'); h.textContent = t('lt_tourTitle');
    var p = this._el('p'); p.textContent = t(steps[i]);
    var n = this._el('p', 'lt-tour-note'); n.textContent = i === 0 ? t('lt_touchNote') : (i + 1) + ' / ' + steps.length;
    var row = this._el('div', 'lt-tour-row');
    var skip = this._el('button', 'lt-tour-btn', { type: 'button' }); skip.textContent = t('lt_skip');
    var next = this._el('button', 'lt-tour-btn lt-primary', { type: 'button' }); next.textContent = last ? t('lt_done') : t('lt_next');
    skip.addEventListener('click', function () { self.closeTour(); });
    next.addEventListener('click', function () { if (last) self.closeTour(); else { self.tourStep++; self._renderTour(); } });
    row.appendChild(skip); row.appendChild(next);
    card.appendChild(h); card.appendChild(p); card.appendChild(n); card.appendChild(row);
    this.tour.appendChild(card);
  };

  LiveTools.prototype.closeTour = function () {
    try { localStorage.setItem(TOUR_KEY, '1'); } catch (_) {}
    if (this.tour && this.tour.parentNode) this.tour.parentNode.removeChild(this.tour);
    this.tour = null;
  };

  LiveTools.prototype.destroy = function () {
    if (this.dragOn) { try { this._setDrag(false, null); } catch (_) {} }
    this._off.forEach(function (a) { try { a[0].removeEventListener(a[1], a[2], a[3] || false); } catch (_) {} });
    this._off = [];
    window.removeEventListener('solo:lang', this._langHandler);
    [this.root, this.cursor, this.tour].forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
    this.canvas.style.transform = '';
    this.overlay.classList.remove('lt-zoomed');
    this.root = null; this.tour = null;
  };

  return { LiveTools: LiveTools, math: math };
});
