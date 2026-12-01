/* SoloHost AI dock (v11.2.1)
 * The AI chat used to be a modal pop-up that dimmed/covered the address bar and tabs ("two windows").
 * Now it is DOCKED inside the same window: address bar, tabs and page stay visible and usable,
 * the chat input sits in the same layout (side pane on wide screens, bottom pane on phones).
 * This script only mirrors the overlay's open state to <body class="ai-open">; layout is pure CSS.
 */
(function () {
  'use strict';
  var ov = document.getElementById('aiOverlay');
  if (!ov) return;
  function sync() {
    var open = !ov.hidden;
    document.body.classList.toggle('ai-open', open);
    // let layout-dependent parts (Live canvas, webview) re-measure after the shell resizes
    try { window.dispatchEvent(new Event('resize')); } catch (_) {}
  }
  new MutationObserver(sync).observe(ov, { attributes: true, attributeFilter: ['hidden'] });
  sync();
})();
