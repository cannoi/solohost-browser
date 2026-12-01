/* SoloHost Live View v11.3.6 — direct pointer control.
 * Desktop: native pointer position + real press/move/release sequence.
 * Touch: tap clicks; vertical swipe scrolls the remote page.
 * Keyboard opens only after Chromium confirms an editable element has focus.
 */
(function (global) {
  'use strict';

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function containRect(bw, bh, iw, ih) {
    if (!(bw > 0 && bh > 0 && iw > 0 && ih > 0)) return { x: 0, y: 0, w: bw || 1, h: bh || 1 };
    var s = Math.min(bw / iw, bh / ih);
    var w = iw * s, h = ih * s;
    return { x: (bw - w) / 2, y: (bh - h) / 2, w: w, h: h };
  }

  function LiveView(opts) {
    this.canvas = opts.canvas || null;
    this.ctx = this.canvas && this.canvas.getContext ? this.canvas.getContext('2d') : null;
    this.sessionId = opts.sessionId || '';
    this.token = opts.token || '';
    this.ws = null;
    this.connected = false;
    this.connecting = false;
    this.lastMeta = null;
    this.onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : function () {};
    this.onError = typeof opts.onError === 'function' ? opts.onError : function () {};
    this._bound = false;
    this._pageW = 1280;
    this._pageH = 800;
    this._offsetTop = 0;
    this._offsetLeft = 0;
    this._handlers = [];
    this._fx = 0.5;
    this._fy = 0.5;
    this._cursorEl = null;
    this._ime = null;
    this._drag = null;
    this._lastMoveSent = 0;
    this._lastWheelSent = 0;
    this._wheelPendingX = 0;
    this._wheelPendingY = 0;
    this._wheelTimer = null;
    this._imgW = 0;
    this._imgH = 0;
  }

  LiveView.prototype._status = function (s, extra) {
    try { this.onStatus(s, extra || {}); } catch (_) {}
  };

  LiveView.prototype.connect = function () {
    var self = this;
    if (!this.sessionId || !this.token) { this._status('missing_auth'); return; }
    if (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1)) return;
    this.connecting = true;
    this._status('connecting');
    var proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    var u = proto + '//' + location.host + '/api/browser/live?sessionId=' +
      encodeURIComponent(this.sessionId) + '&token=' + encodeURIComponent(this.token);
    try {
      this.ws = new WebSocket(u);
      this.ws.binaryType = 'arraybuffer';
      this.ws.onopen = function () {
        self.connected = true;
        self.connecting = false;
        self._status('connected');
        self._ensureChrome();
        self._bindInput();
        self._moveCursorVisual();
        self._sendMouseMove(true);
        try {
          if (self.canvas) {
            var r = self.canvas.getBoundingClientRect();
            self.resize(Math.round(r.width) || 1024, Math.round(r.height) || 720);
          }
        } catch (_) {}
      };
      this.ws.onclose = function () {
        self.connected = false;
        self.connecting = false;
        self._status('closed');
      };
      this.ws.onerror = function () {
        self.connecting = false;
        self._status('error');
        self.onError('ws_error');
      };
      this.ws.onmessage = function (ev) {
        if (typeof ev.data === 'string') {
          try {
            var msg = JSON.parse(ev.data);
            if (msg.type === 'meta' && msg.metadata) {
              self.lastMeta = msg.metadata;
              if (msg.metadata.deviceWidth) self._pageW = msg.metadata.deviceWidth;
              if (msg.metadata.deviceHeight) self._pageH = msg.metadata.deviceHeight;
              if (msg.metadata.offsetTop != null) self._offsetTop = msg.metadata.offsetTop;
              if (msg.metadata.offsetLeft != null) self._offsetLeft = msg.metadata.offsetLeft;
            } else if (msg.type === 'focus') {
              if (msg.editable) self._openDeviceKeyboard();
              else self._closeDeviceKeyboard();
            } else if (msg.type === 'error') {
              self.onError(msg.error || 'live_error');
            }
          } catch (_) {}
          return;
        }
        if (self.ctx && ev.data) {
          try {
            var blob = new Blob([ev.data], { type: 'image/jpeg' });
            var url = URL.createObjectURL(blob);
            var img = new Image();
            img.onload = function () {
              try {
                self._imgW = img.width;
                self._imgH = img.height;
                if (self.canvas.width !== img.width) self.canvas.width = img.width;
                if (self.canvas.height !== img.height) self.canvas.height = img.height;
                self.ctx.drawImage(img, 0, 0);
                self._moveCursorVisual();
              } catch (_) {}
              URL.revokeObjectURL(url);
            };
            img.src = url;
          } catch (_) {}
        }
      };
    } catch (e) {
      this.connecting = false;
      this._status('error');
      this.onError(String(e && e.message || e));
    }
  };

  LiveView.prototype.send = function (obj) {
    if (!this.ws || this.ws.readyState !== 1) return false;
    try { this.ws.send(JSON.stringify(obj)); return true; } catch (_) { return false; }
  };

  LiveView.prototype._contentBox = function () {
    if (!this.canvas) return { x: 0, y: 0, w: 1, h: 1, left: 0, top: 0 };
    var box = this.canvas.getBoundingClientRect();
    var iw = this._imgW || this.canvas.width || this._pageW || 1280;
    var ih = this._imgH || this.canvas.height || this._pageH || 800;
    var c = containRect(box.width, box.height, iw, ih);
    return {
      x: c.x, y: c.y, w: c.w, h: c.h,
      left: box.left + c.x, top: box.top + c.y,
      boxLeft: box.left, boxTop: box.top, boxW: box.width, boxH: box.height
    };
  };

  LiveView.prototype._pagePoint = function () {
    var pw = this._pageW || 1280;
    var ph = this._pageH || 800;
    return {
      x: clamp(Math.round(this._fx * pw) + (this._offsetLeft || 0), 0, pw),
      y: clamp(Math.round(this._fy * ph) + (this._offsetTop || 0), 0, ph)
    };
  };

  LiveView.prototype._ensureChrome = function () {
    var host = document.getElementById('live-overlay') || (this.canvas && this.canvas.parentElement);
    if (!host || !this.canvas) return;
    if (!this._cursorEl) {
      var c = document.createElement('div');
      c.className = 'live-virtual-cursor';
      c.id = 'live-virtual-cursor';
      c.setAttribute('aria-hidden', 'true');
      host.appendChild(c);
      this._cursorEl = c;
    }
    if (!this._ime) {
      var ime = document.createElement('textarea');
      ime.className = 'live-ime-input';
      ime.id = 'live-ime-input';
      ime.setAttribute('autocomplete', 'off');
      ime.setAttribute('autocapitalize', 'off');
      ime.setAttribute('spellcheck', 'false');
      ime.setAttribute('aria-label', 'Live keyboard input');
      host.appendChild(ime);
      this._ime = ime;
    }
  };

  LiveView.prototype._moveCursorVisual = function () {
    if (!this._cursorEl || !this.canvas) return;
    var host = document.getElementById('live-overlay') || this.canvas.parentElement;
    if (!host) return;
    var hostBox = host.getBoundingClientRect();
    var c = this._contentBox();
    var x = (c.left - hostBox.left) + this._fx * c.w;
    var y = (c.top - hostBox.top) + this._fy * c.h;
    this._cursorEl.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%, -50%)';
    this._cursorEl.classList.add('is-on');
  };

  LiveView.prototype._sendMouseMove = function (force, buttons) {
    var now = Date.now();
    if (!force && now - this._lastMoveSent < 16) return;
    this._lastMoveSent = now;
    var p = this._pagePoint();
    this.send({
      type: 'mouse', eventType: 'mouseMoved',
      x: p.x, y: p.y, button: 'none', buttons: Number(buttons) || 0, clickCount: 0, modifiers: 0
    });
  };

  LiveView.prototype._queueTouchWheel = function (deltaX, deltaY) {
    var self = this;
    this._wheelPendingX += Number(deltaX) || 0;
    this._wheelPendingY += Number(deltaY) || 0;
    function flush() {
      if (self._wheelTimer) { clearTimeout(self._wheelTimer); self._wheelTimer = null; }
      if (!self._wheelPendingX && !self._wheelPendingY) return;
      var dx = self._wheelPendingX, dy = self._wheelPendingY;
      self._wheelPendingX = 0; self._wheelPendingY = 0;
      self._lastWheelSent = Date.now();
      var p = self._pagePoint();
      self.send({ type: 'wheel', x: p.x, y: p.y, deltaX: dx, deltaY: dy, modifiers: 0 });
    }
    var wait = 28 - (Date.now() - this._lastWheelSent);
    if (wait <= 0) flush();
    else if (!this._wheelTimer) this._wheelTimer = setTimeout(flush, wait);
  };

  LiveView.prototype._flushTouchWheel = function () {
    if (this._wheelTimer) { clearTimeout(this._wheelTimer); this._wheelTimer = null; }
    if (!this._wheelPendingX && !this._wheelPendingY) return;
    var dx = this._wheelPendingX, dy = this._wheelPendingY;
    this._wheelPendingX = 0; this._wheelPendingY = 0;
    this._lastWheelSent = Date.now();
    var p = this._pagePoint();
    this.send({ type: 'wheel', x: p.x, y: p.y, deltaX: dx, deltaY: dy, modifiers: 0 });
  };

  LiveView.prototype._clickAtCursor = function (button, clickCount) {
    var p = this._pagePoint();
    var btn = button === 'right' || button === 'middle' ? button : 'left';
    var count = Math.max(1, Math.min(3, Number(clickCount) || 1));
    var buttons = btn === 'right' ? 2 : (btn === 'middle' ? 4 : 1);
    // Send an explicit move immediately before the press/release pair. This
    // avoids stale remote cursor coordinates after a fast pointer-up.
    this.send({
      type: 'mouse', eventType: 'mouseMoved',
      x: p.x, y: p.y, button: 'none', buttons: 0, clickCount: 0, modifiers: 0
    });
    this.send({
      type: 'mouse', eventType: 'mousePressed',
      x: p.x, y: p.y, button: btn, buttons: buttons, clickCount: count, modifiers: 0
    });
    this.send({
      type: 'mouse', eventType: 'mouseReleased',
      x: p.x, y: p.y, button: btn, buttons: 0, clickCount: count, modifiers: 0
    });
  };

  LiveView.prototype._openDeviceKeyboard = function () {
    if (this._ime && document.activeElement === this._ime) return;
    try { if (this.canvas) this.canvas.focus(); } catch (_) {}
    if (!this._ime) return;
    try {
      this._ime.value = '';
      this._ime.style.left = '50%';
      this._ime.style.bottom = '12px';
      this._ime.style.width = '1px';
      this._ime.style.height = '1px';
      this._ime.focus();
    } catch (_) {}
  };

  LiveView.prototype._closeDeviceKeyboard = function () {
    try { if (this._ime && document.activeElement === this._ime) this._ime.blur(); } catch (_) {}
  };

  LiveView.prototype._on = function (el, type, fn, opts) {
    el.addEventListener(type, fn, opts || false);
    this._handlers.push({ el: el, type: type, fn: fn, opts: opts });
  };

  LiveView.prototype._bindInput = function () {
    if (this._bound || !this.canvas) return;
    this._bound = true;
    var self = this;
    var canvas = this.canvas;
    var host = document.getElementById('live-overlay') || canvas.parentElement || canvas;
    canvas.setAttribute('tabindex', '0');
    canvas.style.outline = 'none';
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'none';
    host.style.touchAction = 'none';
    host.style.cursor = 'none';

    function mods(e) {
      return (e.altKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.metaKey ? 4 : 0) | (e.shiftKey ? 8 : 0);
    }

    function setAbsoluteMousePosition(e) {
      var c = self._contentBox();
      var fx = (e.clientX - c.left) / (c.w || 1);
      var fy = (e.clientY - c.top) / (c.h || 1);
      if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return false;
      self._fx = clamp(fx, 0, 1);
      self._fy = clamp(fy, 0, 1);
      return true;
    }

    this._on(host, 'pointerdown', function (e) {
      if (e.target && (e.target.id === 'live-ime-input' || (e.target.closest && e.target.closest('.lt-root')))) return;
      if (!setAbsoluteMousePosition(e)) return;
      e.preventDefault();
      try { host.setPointerCapture(e.pointerId); } catch (_) {}
      var pointerType = e.pointerType || 'mouse';
      var button = e.button === 2 ? 'right' : (e.button === 1 ? 'middle' : 'left');
      var buttonMask = button === 'right' ? 2 : (button === 'middle' ? 4 : 1);
      self._drag = {
        id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), moved: 0,
        type: pointerType, button: button, buttonMask: buttonMask,
        mouseDown: pointerType !== 'touch'
      };
      self._moveCursorVisual();
      self._sendMouseMove(true, 0);
      // Desktop gets a real down event immediately, so links, buttons, sliders
      // and drag targets receive the same sequence as a physical mouse.
      if (self._drag.mouseDown) {
        var p = self._pagePoint();
        self.send({ type: 'mouse', eventType: 'mousePressed', x: p.x, y: p.y,
          button: button, buttons: buttonMask, clickCount: 1, modifiers: mods(e) });
      }
    });

    this._on(host, 'pointermove', function (e) {
      if (!self._drag) {
        if ((e.pointerType || 'mouse') === 'mouse' &&
            !(e.target && e.target.closest && e.target.closest('.lt-root'))) {
          if (setAbsoluteMousePosition(e)) {
            self._moveCursorVisual();
            self._sendMouseMove(false, 0);
          }
        }
        return;
      }
      if (self._drag.id !== e.pointerId) return;
      var dx = e.clientX - self._drag.x;
      var dy = e.clientY - self._drag.y;
      self._drag.x = e.clientX;
      self._drag.y = e.clientY;
      self._drag.moved += Math.abs(dx) + Math.abs(dy);
      if (self._drag.type === 'touch') {
        // Touch starts as a tap; once movement crosses the threshold it becomes
        // a scroll gesture. Coalesce wheel deltas to keep the CDP queue bounded.
        if (self._drag.moved > 10) {
          self._queueTouchWheel(-dx * 1.15, -dy * 1.35);
          self._drag.scrolled = true;
        }
      } else {
        setAbsoluteMousePosition(e);
        self._moveCursorVisual();
        self._sendMouseMove(false, self._drag.buttonMask);
      }
    });

    function endPointer(e) {
      if (!self._drag || self._drag.id !== e.pointerId) return;
      var d = self._drag;
      self._drag = null;
      try { host.releasePointerCapture(e.pointerId); } catch (_) {}
      if (d.type === 'touch') {
        self._flushTouchWheel();
        if (d.scrolled) return;
        var touchDt = Date.now() - d.t;
        if (d.moved < 16 && touchDt >= 650) self._clickAtCursor('right', 1);
        else if (d.moved < 16) self._clickAtCursor('left', 1);
        return;
      }
      // Complete the native mouse sequence at the actual pointer-up coordinate.
      setAbsoluteMousePosition(e);
      self._moveCursorVisual();
      var p = self._pagePoint();
      self.send({ type: 'mouse', eventType: 'mouseReleased', x: p.x, y: p.y,
        button: d.button, buttons: 0, clickCount: 1, modifiers: mods(e) });
    }
    this._on(host, 'pointerup', endPointer);
    this._on(host, 'pointercancel', function (e) {
      if (self._drag && self._drag.id === e.pointerId) {
        var d = self._drag;
        self._drag = null;
        self._flushTouchWheel();
        if (d.mouseDown) {
          var p = self._pagePoint();
          self.send({ type: 'mouse', eventType: 'mouseReleased', x: p.x, y: p.y,
            button: d.button, buttons: 0, clickCount: 1, modifiers: 0 });
        }
      }
    });

    this._on(host, 'wheel', function (e) {
      e.preventDefault();
      var p = self._pagePoint();
      self.send({
        type: 'wheel', x: p.x, y: p.y,
        deltaX: e.deltaX || 0, deltaY: e.deltaY || 0, modifiers: mods(e)
      });
    }, { passive: false });

    this._on(host, 'contextmenu', function (e) { e.preventDefault(); });

    function onKeyDown(e) {
      if (document.activeElement === self._ime) return;
      // Ignore when typing in chrome UI
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)) return;
      e.preventDefault();
      e.stopPropagation();
      var key = e.key || '';
      if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        self.send({ type: 'insertText', text: key });
        return;
      }
      self.send({
        type: 'key', eventType: 'keyDown', key: key, code: e.code || '',
        keyCode: e.keyCode || e.which || 0,
        text: key.length === 1 ? key : undefined, modifiers: mods(e)
      });
    }
    this._on(window, 'keydown', function (e) {
      if (!self.connected) return;
      var ov = document.getElementById('live-overlay');
      if (ov && ov.hidden) return;
      onKeyDown(e);
    });
    this._on(window, 'keyup', function (e) {
      if (!self.connected || document.activeElement === self._ime) return;
      var ov = document.getElementById('live-overlay');
      if (ov && ov.hidden) return;
      var key = e.key || '';
      if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) return;
      self.send({
        type: 'key', eventType: 'keyUp', key: key, code: e.code || '',
        keyCode: e.keyCode || e.which || 0, modifiers: mods(e)
      });
    });

    if (this._ime) {
      this._on(this._ime, 'input', function () {
        var v = self._ime.value;
        if (!v) return;
        self.send({ type: 'insertText', text: v });
        self._ime.value = '';
      });
      this._on(this._ime, 'keydown', function (e) {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          self.send({ type: 'key', eventType: 'keyDown', key: 'Enter', code: 'Enter', keyCode: 13, text: '\r', modifiers: 0 });
          self.send({ type: 'key', eventType: 'keyUp', key: 'Enter', code: 'Enter', keyCode: 13, modifiers: 0 });
        } else if (e.key === 'Backspace' && !self._ime.value) {
          e.preventDefault();
          self.send({ type: 'key', eventType: 'keyDown', key: 'Backspace', code: 'Backspace', keyCode: 8, modifiers: 0 });
          self.send({ type: 'key', eventType: 'keyUp', key: 'Backspace', code: 'Backspace', keyCode: 8, modifiers: 0 });
        }
      });
    }

    this._on(host, 'paste', function (e) {
      if (!self.connected) return;
      e.preventDefault();
      var text = '';
      try { text = (e.clipboardData && e.clipboardData.getData('text')) || ''; } catch (_) {}
      if (text) self.send({ type: 'insertText', text: String(text).slice(0, 4096) });
    });
  };

  LiveView.prototype.resize = function (w, h) {
    this.send({
      type: 'resize',
      width: Math.max(320, Math.min(1920, w | 0)),
      height: Math.max(480, Math.min(1600, h | 0))
    });
  };

  LiveView.prototype.close = function () {
    var h;
    if (this._wheelTimer) { clearTimeout(this._wheelTimer); this._wheelTimer = null; }
    this._wheelPendingX = 0; this._wheelPendingY = 0;
    while ((h = this._handlers.pop())) {
      try { h.el.removeEventListener(h.type, h.fn, h.opts || false); } catch (_) {}
    }
    this._bound = false;
    this._drag = null;
    if (this._cursorEl) { try { this._cursorEl.remove(); } catch (_) {} this._cursorEl = null; }
    if (this._ime) { try { this._ime.remove(); } catch (_) {} this._ime = null; }
    try { if (this.ws) this.ws.close(); } catch (e) {}
    this.ws = null;
    this.connected = false;
    this.connecting = false;
    this._status('closed');
  };

  LiveView.prototype.setCursorFrac = function (fx, fy) {
    this._fx = clamp(fx, 0, 1);
    this._fy = clamp(fy, 0, 1);
    this._moveCursorVisual();
    this._sendMouseMove(true);
  };
  LiveView.prototype.clickCursor = function (button, n) {
    this._clickAtCursor(button || 'left', n || 1);
  };

  global.SoloHostLiveView = LiveView;
})(typeof window !== 'undefined' ? window : global);
