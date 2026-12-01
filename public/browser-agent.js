'use strict';
/**
 * Thin UI adapter for the backend-owned Browser Agent.
 * This module deliberately does not inspect iframe DOM or execute page actions.
 * It sends a task, polls progress, and renders status/confirmation requests only.
 */
(function () {
  const S = { running: false, stop: false, taskId: null, bridge: null, pollAbort: false, pendingAnswer: null };
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const browser = () => window.SoloBrowser || {};
  function resolveLang(taskText) {
    const supported = new Set(['en','vi','zh','es','fr','pt','hi','ar','ja','ko','ru','th','id','tr','bn','fil','de']);
    try {
      const t = String(taskText || '');
      if (/[\u3040-\u30ff]/.test(t)) return 'ja';
      if (/[\uac00-\ud7af]/.test(t)) return 'ko';
      if (/[\u4e00-\u9fff]/.test(t)) return 'zh';
      if (/[\u0900-\u097f]/.test(t)) return 'hi';
      if (/[\u0980-\u09ff]/.test(t)) return 'bn';
      if (/[\u0600-\u06ff]/.test(t)) return 'ar';
      if (/[\u0e00-\u0e7f]/.test(t)) return 'th';
      if (/[\u0400-\u04ff]/.test(t)) return 'ru';
      if (/[ạảãầấậẩẫằắặẳẵẹẻẽềếệểễịỉĩọỏõồốộổỗờớợụủũừứửữỳỵỷỹđơư]/i.test(t)) return 'vi';
      if (/[ğış]/i.test(t)) return 'tr';
      const detected = (window.SoloBrowser && window.SoloBrowser.state && window.SoloBrowser.state.lang) ||
        (window.SoloI18n && window.SoloI18n.getLang && window.SoloI18n.getLang()) ||
        String(document.documentElement.lang || '').slice(0, 2) || String(navigator.language || 'en').slice(0, 2);
      return supported.has(detected) ? detected : 'en';
    } catch (_) { return 'en'; }
  }
  function normalizeTaskText(s) {
    let t = String(s == null ? '' : s);
    try { t = t.normalize('NFC'); } catch (_) {}
    return t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '').trim();
  }
  async function api(url, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (S.bridge && S.bridge.token) headers['X-Session-Token'] = S.bridge.token;
    const response = await fetch(url, Object.assign({}, options, { headers }));
    const data = await response.json().catch(() => null);
    if (!data || !response.ok || data.ok === false) throw new Error((data && (data.error || data.message)) || ('HTTP ' + response.status));
    return data;
  }
  async function run(task, hooks, opts) {
    task = normalizeTaskText(task);
    if (S.running) return { status: 'error', message: 'Agent already running', history: [] };
    hooks = Object.assign({ onStatus() {}, onStep() {}, onConfirm(_text, answer) { answer(false); } }, hooks || {});
    opts = opts || {};
    const requestedLang = String(opts.lang || resolveLang(task)).toLowerCase().split('-')[0];
    const lang = /^[a-z]{2,3}$/.test(requestedLang) ? requestedLang : resolveLang(task);
    let bridge = browser().getActiveBridge && browser().getActiveBridge();
    if (!bridge || !bridge.sessionId || !bridge.token) {
      try {
        hooks.onStatus(lang === 'vi' ? 'Đang tạo phiên backend riêng cho Agent…' : 'Creating a dedicated backend session for the Agent…');
        if (browser().ensureBridgeSession) bridge = await browser().ensureBridgeSession();
        if (!bridge || !bridge.sessionId || !bridge.token) {
          await sleep(250);
          bridge = browser().getActiveBridge && browser().getActiveBridge();
        }
      } catch (e) { S.sessionError = String(e && e.message || e); }
      if (!bridge || !bridge.sessionId || !bridge.token) S.sessionError = S.sessionError || window.soloBridgeLastError || '';
    }
    if (!bridge || !bridge.sessionId || !bridge.token) {
      const detail = S.sessionError ? ' (' + S.sessionError + ')' : '';
      const vi = lang === 'vi';
      return { status: 'error', message: (vi ? 'Không tạo được phiên backend cho Agent. Hãy thử lại; nếu lỗi tiếp diễn, kiểm tra trạng thái Playwright/Chromium.' : 'Could not create a backend session for the Agent. Please retry; if it persists, check Playwright/Chromium status.') + detail, history: [] };
    }
    S.running = true; S.stop = false; S.pollAbort = false; S.bridge = bridge; S.taskId = null;
    let cursor = 0, history = Array.isArray(opts.history) ? opts.history.slice() : [];
    const seen = new Set();
    try {
      hooks.onStatus(lang === 'vi' ? 'Đang gửi nhiệm vụ đến Browser Backend…' : 'Sending task to Browser Backend…');
      if (!bridge || !bridge.sessionId || !bridge.token) {
        if (browser().ensureBridgeSession) await browser().ensureBridgeSession();
        bridge = browser().getBridgeSession ? browser().getBridgeSession() : bridge;
      }
      if (!bridge || !bridge.sessionId) throw new Error('browser_session_unauthorized');
      // Re-bind bridge session so Continue works after recovery / shared browser
      try {
        if (browser().ensureBridgeSession) await browser().ensureBridgeSession();
        const b2 = browser().getBridgeSession ? browser().getBridgeSession() : null;
        if (b2 && b2.sessionId && b2.token) { bridge = b2; S.bridge = bridge; }
      } catch (_) {}
      if (!bridge || !bridge.sessionId || !bridge.token) {
        throw new Error('browser_session_unauthorized');
      }
      async function startFreshTask() {
        return api('/api/browser/agent/tasks', {
          method: 'POST',
          body: JSON.stringify({
            sessionId: bridge.sessionId,
            token: bridge.token,
            task,
            lang: lang,
            history: [],
            maxSteps: opts.maxSteps || 200,
            maxMs: opts.maxMs || (Number(localStorage.getItem('solo_agent_time_min') || 60) * 60000)
          })
        });
      }
      let started;
      try {
        if (opts.resumeTaskId && opts.clarification) {
          started = await api('/api/browser/agent/sessions/' + encodeURIComponent(bridge.sessionId) + '/tasks/' + encodeURIComponent(opts.resumeTaskId) + '/answer', { method: 'POST', body: JSON.stringify({ token: bridge.token, text: opts.clarification }) });
        } else if (opts.resumeTaskId) {
          started = await api('/api/browser/agent/sessions/' + encodeURIComponent(bridge.sessionId) + '/tasks/' + encodeURIComponent(opts.resumeTaskId) + '/continue', { method: 'POST', body: JSON.stringify({ token: bridge.token }) });
        } else {
          started = await startFreshTask();
        }
      } catch (e) {
        const em = String(e && e.message || e || '');
        // Stale taskId after refresh/restart → start a new task with the same brief
        if (/task_not_found|task_not_resumable|resume_task_not_found|not_found|404/i.test(em) && opts.resumeTaskId) {
          try { hooks.onStatus(lang === 'vi' ? 'Nhiệm vụ cũ không còn — bắt đầu lại từ đầu…' : 'Previous task not found — starting fresh…'); } catch (_) {}
          started = await startFreshTask();
        } else {
          throw e;
        }
      }
      if (!started || (!started.taskId && started.error)) {
        const em = String((started && started.error) || 'task_start_failed');
        if (/task_not_found|task_not_resumable|resume_task/i.test(em) && opts.resumeTaskId) {
          try { hooks.onStatus(lang === 'vi' ? 'Nhiệm vụ cũ không còn — bắt đầu lại…' : 'Previous task missing — starting fresh…'); } catch (_) {}
          started = await startFreshTask();
        }
      }
      if (!started || !started.taskId) throw new Error((started && started.error) || 'task_start_failed');
      S.taskId = started.taskId;
      while (!S.pollAbort && !S.stop) {
        const st = await api('/api/browser/agent/sessions/' + encodeURIComponent(bridge.sessionId) + '/tasks/' + encodeURIComponent(S.taskId) + '?after=' + cursor, { method: 'GET' });
        cursor = Math.max(cursor, Number(st.cursor) || 0);
        for (const ev of (st.events || [])) {
          if (seen.has(ev.id)) continue; seen.add(ev.id);
          if (ev.type === 'status') {
            const msg = String(ev.message || '');
            if (/^no_effect$/i.test(msg)) hooks.onStatus((browser().state && lang === 'vi') ? ('Đang xử lý nền (bước ' + (ev.n || '') + ')…') : ('Working in background (step ' + (ev.n || '') + ')…'));
            else hooks.onStatus(msg || (lang === 'vi' ? 'Backend đang xử lý…' : 'Backend working…'));
          }
          else if (ev.type === 'step') { S._fastPoll = true; hooks.onStep({ n: ev.n, thought: ev.thought || '', action: ev.action || {}, text: describe(ev.action || {}, ev.url) }); }
          else if (ev.type === 'action_result') { hooks.onStatus((ev.ok ? '✓ ' : '⚠ ') + (ev.result || '')); if (browser().syncBackendState && ev.url) browser().syncBackendState(ev.url, ev.title || ''); }
          else if (ev.type === 'confirmation_required') {
            const answer = await new Promise(resolve => {
              let done = false;
              const finish = v => { if (done) return; done = true; S.pendingAnswer = null; resolve(!!v); };
              S.pendingAnswer = finish;
              hooks.onConfirm(ev.text || (lang === 'vi' ? 'Cho phép thao tác nhạy cảm?' : 'Allow this sensitive action?'), finish);
            });
            if (!S.stop) await api('/api/browser/agent/sessions/' + encodeURIComponent(bridge.sessionId) + '/tasks/' + encodeURIComponent(S.taskId) + '/confirm', { method: 'POST', body: JSON.stringify({ token: bridge.token, confirmationId: ev.confirmationId, approved: answer }) });
          } else if (ev.type === 'login_form') {
            const msg = ev.message || 'Login form — fill credentials in the browser viewport (not in chat).';
            hooks.onStatus('🔐 ' + msg + (ev.url ? ' · ' + ev.url : ''));
            if (typeof hooks.onLoginForm === 'function') hooks.onLoginForm(ev);
            // Refresh viewport so user sees live login fields from Playwright
            try {
              if (browser().refreshBridgeView) browser().refreshBridgeView();
              else if (browser().reload) browser().reload();
            } catch (_) {}
          } else if (ev.type === 'ask_user') {
            hooks.onStatus(ev.message || 'Need your action');
          } else if (ev.type === 'step' || ev.type === 'status' || ev.type === 'action_result') {
            if (ev.message) hooks.onStatus(ev.message);
            else if (ev.type === 'action_result' && ev.result) hooks.onStatus(String(ev.result));
            if (ev.type === 'step' && typeof hooks.onStep === 'function') hooks.onStep(ev);
            // Live mirror: show the page the Agent is viewing in the main browser UI
            try {
              const liveUrl = ev.url || (st && st.currentUrl) || '';
              if (liveUrl && browser().syncBackendState) browser().syncBackendState(liveUrl, (st && st.currentTitle) || '');
              if (browser().refreshBridgeView) browser().refreshBridgeView();
              else if (browser().reload) browser().reload();
            } catch (_) {}
          }
        }
        try {
          if (st.currentUrl && browser().syncBackendState) browser().syncBackendState(st.currentUrl, st.currentTitle || '');
        } catch (_) {}
        if (['done', 'failed', 'error', 'stopped', 'limit', 'waiting_user'].includes(st.status)) {
          history = Array.isArray(st.history) ? st.history : history;
          const status = st.status === 'waiting_user' ? 'ask' : st.status === 'failed' ? 'fail' : st.status === 'error' ? 'error' : st.status;
          return { status, message: st.message || st.error || '', history, workMemory: st.workMemory || null, report: st.report || null, partial: !!st.partial, taskId: S.taskId };
        }
        await sleep(S._fastPoll ? 280 : 400);
      }
      return { status: 'stopped', message: '', history };
    } catch (e) {
      return { status: 'error', message: String(e.message || e), history };
    } finally { S.running = false; S.taskId = null; S.bridge = null; }
  }
  function describe(a, url) {
    const t = a.type || 'action';
    if (t === 'navigate') return 'Backend mở ' + (a.url || 'trang');
    if (t === 'search') return 'Backend tìm kiếm ' + (a.query || '') + ' trên ' + (a.engine || 'Bing');
    if (t === 'click') return 'Backend bấm phần tử #' + a.id;
    if (t === 'type') return 'Backend nhập nội dung vào trường #' + a.id;
    if (t === 'select') return 'Backend chọn mục trong trường #' + a.id;
    if (t === 'done') return 'Hoàn tất';
    return 'Backend: ' + t + (url ? ' · ' + url : '');
  }
  async function stop() {
    S.stop = true; S.pollAbort = true;
    if (S.pendingAnswer) { const answer = S.pendingAnswer; S.pendingAnswer = null; answer(false); }
    if (S.taskId && S.bridge) {
      try { await api('/api/browser/agent/sessions/' + encodeURIComponent(S.bridge.sessionId) + '/tasks/' + encodeURIComponent(S.taskId) + '/stop', { method: 'POST', body: JSON.stringify({ token: S.bridge.token }) }); } catch (_) {}
    }
  }
  window.SoloAgent = { run, stop, isRunning: () => S.running };
})();
